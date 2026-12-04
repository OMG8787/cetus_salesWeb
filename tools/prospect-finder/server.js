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
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PORT0 = Number(process.env.PF_PORT) || 18940;
const WORK = path.join(os.tmpdir(), 'cetus-prospect-finder'); // claude 的工作資料夾：空的，不會讀到專案檔案
const JOB_TIMEOUT_MS = 25 * 60 * 1000;
fs.mkdirSync(WORK, { recursive: true });

// 本身做 AOI 的同業：不要找
const PEERS = ['由田', '牧德', '德律', '晶彩', '致茂', '久元'];

// ------------------------------------------------------------
// 找 claude 執行檔（npm 安裝的是 claude.cmd 外殼，直接執行裡面的 claude.exe，參數才不會被 cmd 弄亂）
// ------------------------------------------------------------
function findClaude() {
  if (process.env.CLAUDE_EXE && fs.existsSync(process.env.CLAUDE_EXE)) return process.env.CLAUDE_EXE;
  const cands = [];
  try {
    execFileSync('where', ['claude'], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean).forEach((p) => cands.push(p.trim()));
  } catch (e) {
    /* 不在 PATH */
  }
  cands.push(path.join(os.homedir(), '.local', 'bin', 'claude.exe'));
  for (const p of cands) {
    if (/\.exe$/i.test(p) && fs.existsSync(p)) return p;
    if (/\.cmd$/i.test(p)) {
      const exe = path.join(path.dirname(p), 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
      if (fs.existsSync(exe)) return exe;
    }
  }
  return '';
}
const CLAUDE = findClaude();

// ------------------------------------------------------------
// 呼叫系統（tools/claude-api.js：Claude 專用金鑰）
// ------------------------------------------------------------
function systemApi(op, payload) {
  return new Promise((resolve) => {
    const args = [path.join(ROOT, 'tools', 'claude-api.js'), op];
    let tmp = '';
    if (payload) {
      tmp = path.join(WORK, `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
      fs.writeFileSync(tmp, JSON.stringify(payload));
      args.push('@' + tmp);
    }
    const p = spawn(process.execPath, args, { cwd: ROOT });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', () => {
      if (tmp) fs.rm(tmp, () => {});
      try {
        resolve(JSON.parse(out));
      } catch (e) {
        resolve({ success: false, message: (err || out || '系統沒有回應').trim().slice(0, 300) });
      }
    });
  });
}

// 系統名單索引（名稱、官網、統編），10 分鐘內重用
let indexCache = { at: 0, rows: null };
async function loadIndex() {
  if (indexCache.rows && Date.now() - indexCache.at < 10 * 60 * 1000) return indexCache.rows;
  const r = await systemApi('index');
  if (!r.success) throw new Error(r.message || '讀不到系統名單');
  indexCache = { at: Date.now(), rows: r.rows || [] };
  return indexCache.rows;
}

const normName = (s) => String(s || '').toLowerCase().replace(/股份有限公司|有限公司|公司|co\.?,?\s*ltd\.?|inc\.?|corp(oration)?\.?|limited|taiwan|[\s\-_.,()（）]/gi, '');
const domainOf = (u) => {
  const m = String(u || '').trim().toLowerCase().match(/^(?:https?:\/\/)?(?:www\.)?([^/:?#]+)/);
  return m ? m[1] : '';
};

/** 標出系統裡已經有的（名稱、官網網域、統編任一相同） */
function markDuplicates(companies, index) {
  const names = new Set();
  const domains = new Set();
  const taxes = new Set();
  index.forEach(([n, w, t]) => {
    if (normName(n)) names.add(normName(n));
    if (domainOf(w)) domains.add(domainOf(w));
    if (String(t || '').trim()) taxes.add(String(t).trim());
  });
  companies.forEach((c) => {
    const why = [];
    if (names.has(normName(c.name)) || (c.nameEn && names.has(normName(c.nameEn)))) why.push('名稱');
    if (domainOf(c.website) && domains.has(domainOf(c.website))) why.push('官網');
    if (String(c.taxId || '').trim() && taxes.has(String(c.taxId).trim())) why.push('統編');
    c.dup = why.join('、');
  });
  return companies;
}

// ------------------------------------------------------------
// 找客戶：claude -p（結構化輸出，只開 WebSearch / WebFetch）
// ------------------------------------------------------------
const SCHEMA = {
  type: 'object',
  properties: {
    companies: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: '公司正式名稱（官網或可靠來源上的寫法，不可自己翻譯）' },
          nameEn: { type: 'string' },
          taxId: { type: 'string', description: '統一編號，查不到留空' },
          website: { type: 'string', description: '官方網站網址（要實際開過確認是這家公司）' },
          phone: { type: 'string' },
          email: { type: 'string', description: '官網或公開資料上的業務 / 聯絡信箱' },
          address: { type: 'string' },
          category: { type: 'string', description: '產業別，例如：半導體設備、PCB 製造、自動化整合' },
          products: { type: 'string', description: '主要產品，一句話' },
          contact: { type: 'string', description: '公開的窗口姓名職稱，沒有留空' },
          reason: { type: 'string', description: '為什麼適合用 AOI / 機器視覺（具體依據）' },
          peerRisk: { type: 'boolean', description: '本身也賣 AOI、機器視覺、檢測量測設備（可能是同業）' },
          sourceUrl: { type: 'string', description: '資料來源網址' },
        },
        required: ['name', 'website', 'category', 'products', 'reason', 'peerRisk', 'sourceUrl'],
      },
    },
    note: { type: 'string', description: '給使用者的簡短說明（找不到足夠家數的原因、資料源等）' },
  },
  required: ['companies'],
};

// 開發信草稿：用系統「寄信設定」裡的 4 款模板（同業 / 設備商 / 一般客戶 / 公版）
const MAIL_KINDS = ['peer', 'equip', 'user', 'other'];
const MAIL_FIELDS = {
  mailTemplate: { type: 'string', enum: MAIL_KINDS, description: '用哪款模板：peer 同業 / equip 設備商 / user 一般客戶 / other 公版' },
  mailSubject: { type: 'string', description: '開發信主旨' },
  mailBody: { type: 'string', description: '開發信內文（不含署名）' },
};
function schemaFor(q) {
  if (!q.mail) return SCHEMA;
  const s = JSON.parse(JSON.stringify(SCHEMA));
  const item = s.properties.companies.items;
  Object.assign(item.properties, MAIL_FIELDS);
  item.required = item.required.concat(Object.keys(MAIL_FIELDS));
  return s;
}

/** 這家該用哪款模板：可能同業 → peer；搜尋時指定設備商 / 一般使用者 → equip / user；其他照 Claude 判斷，判斷不了 → other */
function mailKindFor(c, type) {
  if (c.peerRisk) return 'peer';
  if (type === '設備商') return 'equip';
  if (type === '一般使用者') return 'user';
  return MAIL_KINDS.includes(c.mailTemplate) ? c.mailTemplate : 'other';
}

function mailPrompt(mc) {
  const tpls = mc.templates.map((t) => `### ${t.key}：${t.label}\n主旨：${t.subject}\n內文：\n${t.body}`).join('\n\n');
  return [
    '## 開發信草稿（每一家都要寫 mailTemplate / mailSubject / mailBody）',
    '1. 選模板：peerRisk 為 true → peer；自己蓋機台、可整合視覺的設備商 → equip；自己工廠要用檢測的製造業 → user；判斷不了 → other。',
    '2. 以選到的模板為骨架，保留它的重點與語氣；依你在官網查到的產品、製程，改寫 1～2 句讓信是針對這家寫的。',
    `3. {公司} 換成對方公司簡稱（照官網寫法，不可自己翻譯）、{寄件人} 換成「${mc.sender || '鑫堡業務'}」、{產品} 換成對方的產品。`,
    '4. 不要寫署名（系統會自動接在最後）；不可捏造合作案例、客戶名稱、數字或對方沒寫的需求。繁體中文（台灣用語）。',
    '',
    '### 模板',
    tpls,
  ].join('\n');
}

function buildPrompt(q, exclude) {
  const type = q.type === '一般使用者' ? '一般使用者（自己工廠會用到 AOI 檢測的製造業）' : q.type === '設備商' ? '設備商（自己蓋機台、可以把 AOI 整合進設備的公司）' : '設備商或一般使用者皆可';
  return [
    '你是鑫堡股份有限公司（AOI 視覺檢測、工業相機、鏡頭、光源代理與整合）的業務助理，要幫業務上網找「潛在客戶」。',
    '',
    '## 這次的條件',
    `- 客戶類型：${type}`,
    `- 產業 / 關鍵字：${q.keyword || '（不限，自行判斷適合 AOI 的產業）'}`,
    `- 地區：${q.region || '台灣'}`,
    `- 要找幾家：${q.count} 家`,
    q.extra ? `- 其他要求：${q.extra}` : '',
    '',
    '## 規則（一定要遵守）',
    '1. 每一家都要實際開過官網確認：公司存在、網址正確、產品跟條件相符。沒開過的不要列。',
    '2. 公司名稱只能用官網或可靠來源上的寫法。英文名稱的公司查不到中文名就用英文名，絕對不可以自己翻成中文。',
    '3. 電話、Email、地址、統編只填查到的，查不到就留空，不可以猜或編。',
    `4. 排除本身做 AOI 的同業：${PEERS.join('、')}。其他看起來也賣 AOI / 機器視覺 / 檢測量測設備的，可以列但 peerRisk 設 true。`,
    '5. 好的資料源：證交所 / 櫃買中心公開資料、展覽參展商名錄（自動化展、SEMICON Taiwan、TPCA 等）、產業公會會員名錄、公司官網。網站擋自動讀取的就跳過，不要硬抓。',
    '6. reason 要寫具體依據（例如：生產 PCB、自製點膠機台需要對位檢測），不要寫空話。',
    exclude.length ? `7. 下面這些公司系統裡已經有了，不要再列：${exclude.join('、')}` : '',
    '',
    q.mail ? mailPrompt(q.mail) : '',
    `找滿 ${q.count} 家就停；真的找不到那麼多，就把找到的交出來並在 note 說明原因。最後用指定的結構化格式回覆。`,
  ]
    .filter((l) => l !== '')
    .join('\n');
}

// 思考深度（claude --effort）：越高越仔細、越花額度
const EFFORT_NAMES = { low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' };

const jobs = new Map();

// ------------------------------------------------------------
// 用量紀錄：每次搜尋結束記一行到 usage-log.jsonl（本機檔，不進 git）
// ------------------------------------------------------------
const USAGE_LOG = process.env.PF_USAGE_LOG || path.join(__dirname, 'usage-log.jsonl');
const fmtN = (n) => Number(n || 0).toLocaleString('en-US');

/** claude 的 result 事件 → { input, output, cacheRead, cacheWrite, total, costUsd, turns, apiMs } */
function usageOf(ev) {
  const u = ev.usage || {};
  const x = {
    input: Number(u.input_tokens) || 0,
    output: Number(u.output_tokens) || 0,
    cacheRead: Number(u.cache_read_input_tokens) || 0,
    cacheWrite: Number(u.cache_creation_input_tokens) || 0,
    costUsd: Number(ev.total_cost_usd) || 0,
    turns: Number(ev.num_turns) || 0,
    apiMs: Number(ev.duration_api_ms) || 0,
  };
  x.total = x.input + x.output + x.cacheRead + x.cacheWrite;
  return x;
}

function usageText(u) {
  return `共 ${fmtN(u.total)} tokens（輸入 ${fmtN(u.input)}・輸出 ${fmtN(u.output)}・快取讀 ${fmtN(u.cacheRead)}・快取寫 ${fmtN(u.cacheWrite)}）`;
}

/** 記一筆，回今天（本機日期）累計 { runs, total, costUsd } */
function recordUsage(entry) {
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

function localDate(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
    // 只把關鍵字相關的既有公司名稱放進提示，避免提示太長浪費額度
    if (q.wantMail) {
      say('讀取系統的信件模板與署名…');
      const r = await systemApi('mailCfg');
      const mc = r.success && r.cfg;
      if (mc && Array.isArray(mc.templates) && mc.templates.length) {
        q.mail = mc;
        mailCache = mc;
        say(`信件模板 ${mc.templates.length} 款，會一起寫開發信草稿`);
      } else {
        say('⚠ 讀不到信件模板（' + ((r && r.message) || '系統的 Code.gs 可能還沒更新') + '），這次只找客戶、不寫信');
      }
    }
    const kw = String(q.keyword || '').split(/[\s,，、]+/).filter((w) => w.length >= 2);
    const exclude = kw.length ? index.map((r) => String(r[0] || '')).filter((n) => n && kw.some((w) => n.indexOf(w) > -1)).slice(0, 150) : [];

    const args = [
      '-p',
      '--output-format', 'stream-json', '--verbose',
      '--json-schema', JSON.stringify(schemaFor(q)),
      '--tools', 'WebSearch', 'WebFetch',
      '--allowedTools', 'WebSearch', 'WebFetch',
      '--setting-sources', '',
      '--strict-mcp-config',
      '--disable-slash-commands',
      '--no-session-persistence',
    ];
    if (q.model) args.push('--model', q.model);
    if (q.effort) args.push('--effort', q.effort);
    say(`開始請 Claude 找 ${q.count} 家（${q.model || '預設模型'}・思考深度 ${EFFORT_NAMES[q.effort] || '預設'}），通常要幾分鐘…`);
    const p = spawn(CLAUDE, args, { cwd: WORK, windowsHide: true });
    job.proc = p;
    p.stdin.end(buildPrompt(q, exclude), 'utf8');
    let buf = '';
    let err = '';
    const timer = setTimeout(() => { say('超過 25 分鐘，自動停止'); p.kill(); }, JOB_TIMEOUT_MS);
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) > -1) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let ev;
        try { ev = JSON.parse(line); } catch (e) { continue; }
        if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
          ev.message.content.forEach((c) => {
            if (c.type !== 'tool_use') return;
            if (c.name === 'WebSearch') say('🔍 搜尋：' + ((c.input && c.input.query) || ''));
            else if (c.name === 'WebFetch') say('🌐 開網頁：' + ((c.input && c.input.url) || ''));
            else if (c.name === 'StructuredOutput') say('📝 整理結果中…');
          });
        } else if (ev.type === 'result') {
          job.usage = usageOf(ev);
          if (ev.is_error || !ev.structured_output) {
            job.error = ev.result || ev.subtype || '沒有拿到結果';
          } else {
            job.result = ev.structured_output;
          }
        }
      }
    });
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { job.error = '無法執行 Claude Code：' + e.message; });
    p.on('close', (code) => {
      clearTimeout(timer);
      const logUsage = (status, found) => {
        if (!job.usage) return;
        const u = job.usage;
        say(`本次用量：${usageText(u)}，${u.turns} 輪；換算 API 價約 US$${u.costUsd.toFixed(2)}（Pro 方案不另收費，只佔用量額度）`);
        const day = recordUsage({ date: localDate(job.startedAt), at: new Date(job.startedAt).toISOString(), seconds: Math.round((Date.now() - job.startedAt) / 1000), status, type: q.type, keyword: q.keyword, region: q.region, count: q.count, found, model: q.model, effort: q.effort, mail: !!q.mail, usage: u });
        if (day && day.runs > 1) say(`今天累計 ${day.runs} 次、${fmtN(day.total)} tokens（約 US$${day.costUsd.toFixed(2)}）`);
      };
      if (job.status === 'cancelled') return;
      if (job.result) {
        const list = markDuplicates(job.result.companies || [], index);
        list.forEach((c) => {
          if (!q.mail || !c.mailBody) return;
          c.mailTemplate = mailKindFor(c, q.type);
          const t = q.mail.templates.find((x) => x.key === c.mailTemplate);
          c.mailLabel = t ? t.label : '';
        });
        say(`完成：找到 ${list.length} 家，其中 ${list.filter((c) => c.dup).length} 家系統已有`);
        logUsage('done', list.length);
        job.status = 'done';
      } else {
        job.status = 'error';
        job.error = job.error || (err.trim().slice(-400)) || `Claude Code 結束（代碼 ${code}）但沒有結果`;
        if (/login|log in|auth|401/i.test(job.error)) job.error += '\n→ 請先在命令提示字元執行 claude，用 /login 登入你的 Claude 帳號';
        if (/limit|usage|quota|429/i.test(job.error)) job.error += '\n→ 可能是 Pro 方案的用量上限到了，等額度重置後再試';
        say('❌ ' + job.error.split('\n')[0]);
        logUsage('error', 0);
      }
    });
  })();
  return job;
}

// ------------------------------------------------------------
// 匯入：轉成系統開發名單欄位
// ------------------------------------------------------------
let mailCache = null; // 最近一次讀到的寄信設定（匯入時接署名用）

function toRow(c, type, signature) {
  const notes = [c.reason && '適合原因：' + c.reason, c.peerRisk && '⚠ 可能是同業（也賣 AOI / 機器視覺 / 檢測設備），聯繫前先確認', c.sourceUrl && '來源：' + c.sourceUrl, c.nameEn && c.nameEn !== c.name && '英文名：' + c.nameEn]
    .filter(Boolean)
    .join('\n');
  return {
    Name: c.name, TaxId: c.taxId || '', Website: c.website || '', Phone: c.phone || '', Email: c.email || '', Address: c.address || '',
    Category: c.category || '', Products: c.products || '', Contact: c.contact || '', Notes: notes, Type: type === '一般使用者' || type === '設備商' ? type : '',
    MailSubject: c.mailBody ? String(c.mailSubject || '').slice(0, 120) : '',
    MailBody: c.mailBody ? String(c.mailBody).trim() + (signature ? '\n\n' + signature : '') : '',
    Peer: c.peerRisk ? ('可能同業（本機撈客戶）：' + (c.products || c.category || '')).slice(0, 120) : '',
  };
}

// ------------------------------------------------------------
// HTTP
// ------------------------------------------------------------
function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch (e) { resolve({}); } });
  });
}

function makeServer(port) {
  return http.createServer(async (req, res) => {
    // 只接受本機網址開的頁面；POST 一定要帶自訂標頭（別的網站的頁面送不出來）
    const host = String(req.headers.host || '');
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return send(res, 403, { success: false, message: 'forbidden' });
    const url = new URL(req.url, `http://${host}`);
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html; charset=utf-8');
    }
    if (req.method === 'GET' && url.pathname === '/api/job') {
      const job = jobs.get(url.searchParams.get('id') || '');
      if (!job) return send(res, 404, { success: false, message: '找不到這次搜尋' });
      return send(res, 200, { success: true, status: job.status, log: job.log, result: job.result, error: job.error, usage: job.usage, elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
    }
    if (req.method === 'GET' && url.pathname === '/api/status') {
      return send(res, 200, { success: true, claude: CLAUDE, hasKey: fs.existsSync(path.join(ROOT, '.claude', 'claude-key.txt')) || !!process.env.CLAUDE_KEY });
    }
    if (req.method !== 'POST' || req.headers['x-pf'] !== '1') return send(res, 404, { success: false, message: 'not found' });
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
  });
}

function listen(port, tries) {
  const srv = makeServer(port);
  srv.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && tries > 0) return listen(port + 1, tries - 1);
    console.error('無法啟動：' + e.message);
    process.exit(1);
  });
  srv.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    console.log('撈客戶視窗已啟動：' + url);
    console.log(CLAUDE ? 'Claude Code：' + CLAUDE : '⚠ 找不到 Claude Code（claude），請先安裝並登入');
    console.log('關閉這個黑色視窗就會停止。');
    if (!process.env.PF_NO_OPEN) spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  });
}

listen(PORT0, 10);
