#!/usr/bin/env node
/**
 * tools/prospect-finder/server.js - 本機「撈客戶」視窗（由根目錄 撈客戶.bat 啟動）
 * ------------------------------------------------------------
 * 只在本機 127.0.0.1 開一個小網頁：輸入條件 → 叫本機的 Claude Code（claude -p，用你登入的 Pro / Max 訂閱額度，
 * 不用 API 金鑰）上網找潛在客戶 → 跟系統開發名單比對重複 → 勾選後匯入開發名單庫。
 * 匯入走 tools/claude-api.js（Claude 專用金鑰，只新增、不覆蓋、已是客戶或隱藏的自動略過）。
 * 不需要安裝任何套件（Node 20 以上）。
 * ------------------------------------------------------------
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const lib = require('../lib/local');
const { usageText, fmtN, localDate, send, readBody, isSafePost } = lib;
const PORT0 = Number(process.env.PF_PORT) || 18940;
const WORK = path.join(os.tmpdir(), 'cetus-prospect-finder'); // claude 的工作資料夾：空的，不會讀到專案檔案
const JOB_TIMEOUT_MS = 25 * 60 * 1000;
fs.mkdirSync(WORK, { recursive: true });

const { buildPrompt, schemaFor, excludeFor, finishList, toRow } = require('./core');

const CLAUDE = lib.findClaude();
const systemApi = (op, payload) => lib.systemApi(op, payload, WORK);

// 系統名單索引（名稱、官網、統編），10 分鐘內重用
let indexCache = { at: 0, rows: null };
async function loadIndex() {
  if (indexCache.rows && Date.now() - indexCache.at < 10 * 60 * 1000) return indexCache.rows;
  const r = await systemApi('index');
  if (!r.success) throw new Error(r.message || '讀不到系統名單');
  indexCache = { at: Date.now(), rows: r.rows || [] };
  return indexCache.rows;
}

// 思考深度（claude --effort）：越高越仔細、越花額度
const EFFORT_NAMES = { low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' };

const jobs = new Map();

// ------------------------------------------------------------
// 用量紀錄：每次搜尋結束記一行到 usage-log.jsonl（本機檔，不進 git）
// ------------------------------------------------------------
const USAGE_LOG = process.env.PF_USAGE_LOG || path.join(__dirname, 'usage-log.jsonl');
/** 刪掉兩個月前的用量紀錄（只留這個月與上個月，跟讀價格信紀錄檔同一規則；看不懂的行不動）。回 { removed, kept, oldest } */
function pruneUsage(now) {
  let lines = [];
  try { lines = fs.readFileSync(USAGE_LOG, 'utf8').split('\n').filter((l) => l.trim()); } catch (e) { return { removed: 0, kept: 0, oldest: '' }; }
  const from = lib.keepFromDate(now);
  const dateOf = (l) => { try { const r = JSON.parse(l); return typeof r.date === 'string' ? r.date : ''; } catch (e) { return ''; } };
  const keep = lines.filter((l) => !(dateOf(l) && dateOf(l) < from));
  if (keep.length < lines.length) {
    try { fs.writeFileSync(USAGE_LOG, keep.map((l) => l + '\n').join(''), 'utf8'); } catch (e) { return { removed: 0, kept: lines.length, oldest: '', error: e.message }; }
  }
  const dates = keep.map(dateOf).filter(Boolean).sort();
  return { removed: lines.length - keep.length, kept: keep.length, oldest: dates[0] || '' };
}

/** 記一筆，回今天（本機日期）累計 { runs, total, costUsd } */
function recordUsage(entry) {
  pruneUsage(); // 順便清兩個月前的
  try { fs.appendFileSync(USAGE_LOG, JSON.stringify(entry) + '\n', 'utf8'); } catch (e) { return null; }
  const sum = { runs: 0, total: 0, costUsd: 0 };
  try {
    fs.readFileSync(USAGE_LOG, 'utf8').split('\n').forEach((l) => {
      if (!l.trim()) return;
      let r;
      try { r = JSON.parse(l); } catch (e) { return; }
      if (r.date !== entry.date || !r.usage) return;
      sum.runs++;
      sum.total += r.usage.total || 0;
      sum.costUsd += r.usage.costUsd || 0;
    });
  } catch (e) { /* 讀不到就只回本次 */ }
  return sum;
}

function startJob(q) {
  const id = Date.now().toString(36);
  const job = { id, status: 'running', log: [], startedAt: Date.now(), result: null, error: '', proc: null, usage: null };
  jobs.set(id, job);
  const say = (t) => job.log.push(`${new Date().toLocaleTimeString('zh-TW', { hour12: false })}  ${t}`);

  (async () => {
    let index = [];
    try {
      say('讀取系統開發名單（比對重複用）…');
      index = await loadIndex();
      say(`系統名單 ${index.length} 筆`);
    } catch (e) {
      say('⚠ 讀不到系統名單（' + e.message + '），找到後無法比對重複，匯入時系統仍會擋重複');
    }
    if (q.wantMail) {
      say('讀取系統的信件模板與署名…');
      const r = await systemApi('mailCfg');
      const mc = r.success && r.cfg;
      if (mc && Array.isArray(mc.templates) && mc.templates.length) {
        q.mail = mc;
        mailCache = mc;
        say(`信件模板 ${mc.templates.length} 款，會一起寫開發信草稿`);
        say(String(mc.capabilities || '').trim() ? `已讀公司技術與能力清單（${String(mc.capabilities).trim().split('\n').length} 行），推薦項目照清單挑` : '⚠ 沒讀到公司技術與能力清單（系統的 Code.gs 可能還沒重貼新版），這次照模板與寫法規定寫');
        say(mc.learn === false ? '學習範例已關閉（寄信設定沒有勾「參考我改過的信」）' : `已讀你改過的信 ${(mc.samples || []).length} 封，照這些信的語氣與寫法寫`);
      } else {
        say('⚠ 讀不到信件模板（' + ((r && r.message) || '系統的 Code.gs 可能還沒更新') + '），這次只找客戶、不寫信');
      }
    }
    const exclude = excludeFor(q, index);

    say(`開始請 Claude 找 ${q.count} 家（${q.model || '預設模型'}・思考深度 ${EFFORT_NAMES[q.effort] || '預設'}），通常要幾分鐘…`);
    const r = await lib.runClaude({
      claude: CLAUDE, schema: schemaFor(q), prompt: buildPrompt(q, exclude), tools: ['WebSearch', 'WebFetch'], model: q.model, effort: q.effort, cwd: WORK, timeoutMs: JOB_TIMEOUT_MS,
      onProc: (p) => (job.proc = p),
      onTool: (name, input) => {
        if (name === 'WebSearch') say('🔍 搜尋：' + (input.query || ''));
        else if (name === 'WebFetch') say('🌐 開網頁：' + (input.url || ''));
        else if (name === 'StructuredOutput') say('📝 整理結果中…');
      },
    });
    job.usage = r.usage;
    job.result = r.result;
    job.error = r.error;
    {
      const logUsage = (status, found) => {
        if (!job.usage) return;
        const u = job.usage;
        say(`本次用量：${usageText(u)}，${u.turns} 輪；換算 API 價約 US$${u.costUsd.toFixed(2)}（Pro 方案不另收費，只佔用量額度）`);
        const day = recordUsage({ date: localDate(job.startedAt), at: new Date(job.startedAt).toISOString(), seconds: Math.round((Date.now() - job.startedAt) / 1000), status, type: q.type, keyword: q.keyword, region: q.region, count: q.count, found, model: q.model, effort: q.effort, mail: !!q.mail, usage: u });
        if (day && day.runs > 1) say(`今天累計 ${day.runs} 次、${fmtN(day.total)} tokens（約 US$${day.costUsd.toFixed(2)}）`);
      };
      if (job.status === 'cancelled') return;
      if (job.result) {
        const list = finishList(job.result.companies, q, index);
        say(`完成：找到 ${list.length} 家，其中 ${list.filter((c) => c.dup).length} 家系統已有`);
        logUsage('done', list.length);
        job.status = 'done';
      } else {
        job.status = 'error';
        say('❌ ' + job.error.split('\n')[0]);
        logUsage('error', 0);
      }
    }
  })();
  return job;
}

// ------------------------------------------------------------
// 匯入：轉成系統開發名單欄位
// ------------------------------------------------------------
let mailCache = null; // 最近一次讀到的寄信設定（匯入時接署名用）


// ------------------------------------------------------------
// HTTP
// ------------------------------------------------------------
// 只接受本機網址開的頁面（lib.listenLocal 檢查 Host）；POST 一定要帶自訂標頭（別的網站的頁面送不出來）
async function handle(req, res, url) {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/job') {
      const job = jobs.get(url.searchParams.get('id') || '');
      if (!job) return send(res, 404, { success: false, message: '找不到這次搜尋' });
      return send(res, 200, { success: true, status: job.status, log: job.log, result: job.result, error: job.error, usage: job.usage, elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
    }
    if (req.method === 'GET' && url.pathname === '/api/status') {
      return send(res, 200, { success: true, claude: CLAUDE, hasKey: lib.hasKey(), usageLog: pruneUsage() }); // 開視窗時自動清一次
    }
    if (!isSafePost(req)) return send(res, 404, { success: false, message: 'not found' });
    const body = await readBody(req);
    if (url.pathname === '/api/search') {
      if (!CLAUDE) return send(res, 200, { success: false, message: '找不到 Claude Code（claude）。請先安裝並登入：npm i -g @anthropic-ai/claude-code，再執行 claude 用 /login 登入' });
      if ([...jobs.values()].some((j) => j.status === 'running')) return send(res, 200, { success: false, message: '上一次搜尋還在跑，等它結束或按「停止」' });
      const q = {
        type: ['設備商', '一般使用者'].includes(body.type) ? body.type : '',
        keyword: String(body.keyword || '').slice(0, 200),
        region: String(body.region || '').slice(0, 60),
        extra: String(body.extra || '').slice(0, 500),
        count: Math.min(30, Math.max(1, parseInt(body.count, 10) || 10)),
        model: ['sonnet', 'opus', 'haiku'].includes(body.model) ? body.model : '',
        effort: Object.keys(EFFORT_NAMES).includes(body.effort) ? body.effort : '',
        wantMail: body.mail === true,
      };
      return send(res, 200, { success: true, id: startJob(q).id });
    }
    if (url.pathname === '/api/prune-usage') {
      return send(res, 200, Object.assign({ success: true }, pruneUsage()));
    }
    if (url.pathname === '/api/cancel') {
      const job = jobs.get(String(body.id || ''));
      if (job && job.status === 'running' && job.proc) {
        job.status = 'cancelled';
        job.proc.kill();
        job.log.push('已停止');
      }
      return send(res, 200, { success: true });
    }
    if (url.pathname === '/api/import') {
      const list = Array.isArray(body.companies) ? body.companies.slice(0, 100) : [];
      const source = String(body.source || '').trim().slice(0, 40);
      if (!list.length) return send(res, 200, { success: false, message: '沒有勾選要匯入的公司' });
      if (!source) return send(res, 200, { success: false, message: '請填來源' });
      let sig = '';
      if (list.some((c) => c.mailBody)) {
        if (!mailCache) {
          const m = await systemApi('mailCfg');
          if (m.success && m.cfg) mailCache = m.cfg;
        }
        sig = (mailCache && mailCache.signature) || '';
      }
      const r = await systemApi('import', { source, rows: list.map((c) => toRow(c, body.type, sig)) });
      indexCache.at = 0; // 匯入後重新讀名單
      return send(res, 200, r);
    }
    return send(res, 404, { success: false, message: 'not found' });
}

lib.listenLocal(PORT0, 10, handle, (url) => {
  console.log('撈客戶視窗已啟動：' + url);
  console.log(CLAUDE ? 'Claude Code：' + CLAUDE : '⚠ 找不到 Claude Code（claude），請先安裝並登入');
  console.log('關閉這個黑色視窗就會停止。');
});
