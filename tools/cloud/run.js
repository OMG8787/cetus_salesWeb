#!/usr/bin/env node
/**
 * tools/cloud/run.js - 雲端工作的固定流程（給 Claude Code 雲端排程任務用；做法見 .claude/skills/cloud-jobs/SKILL.md）
 * ------------------------------------------------------------
 * 本機的 撈客戶.bat／讀價格信.bat 是「小網頁 + 本機 claude -p」；雲端沒有小網頁，AI 那段由雲端的 Claude 自己做，
 * 這支只做固定流程（讀系統、讀信、比對重複、寫回），規則跟本機共用 tools/prospect-finder/core.js、tools/price-mail/core.js。
 *
 * 撈客戶：
 *   node tools/cloud/run.js prospect-prepare '<工作 JSON>'   → 寫出 prompt.md、schema.json，Claude 照做後把結果寫成 result.json
 *   node tools/cloud/run.js prospect-finish <jobId>          → 比對重複、套模板、匯入開發名單（只新增、不覆蓋），回報完成
 * 讀價格信（IMAP 帳密用環境變數 PM_HOST／PM_USER／PM_PASS，可選 PM_PORT／PM_FOLDERS／PM_KEYWORDS，逗號分隔）：
 *   node tools/cloud/run.js price-prepare '<工作 JSON>'      → 讀信，寫出 extract-N.md，Claude 抽價格寫成 extract-N.json
 *   node tools/cloud/run.js price-lookup <jobId>             → 比對系統型號；新型號寫出 lookup-N.md，Claude 查規格寫成 lookup-N.json
 *   node tools/cloud/run.js price-finish <jobId>             → 價格送系統「待確認」（網頁勾選後才改底價），回報完成
 * 其他：
 *   node tools/cloud/run.js fail <jobId> "<原因>"            → 回報失敗
 * 工作資料夾：$CLOUD_WORK 或 <系統暫存>/cetus-cloud/<jobId>/。系統金鑰：環境變數 CLAUDE_KEY（tools/claude-api.js）。
 * ------------------------------------------------------------
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const lib = require('../lib/local');
const pf = require('../prospect-finder/core');
const pm = require('../price-mail/core');

const BASE = process.env.CLOUD_WORK || path.join(os.tmpdir(), 'cetus-cloud');

const fail = (msg) => {
  const e = new Error(msg);
  e.user = true;
  throw e;
};
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1), 'utf8');
const dirOf = (jobId) => {
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(String(jobId || ''))) fail('jobId 格式不對：' + jobId);
  return path.join(BASE, jobId);
};
const say = (t) => console.log(t);

async function api(op, payload) {
  const r = await lib.systemApi(op, payload, os.tmpdir());
  if (!r.success) fail(`系統 ${op} 失敗：${r.message || '沒有回應'}`);
  return r;
}
const report = (jobId, status, message, result) => api('jobUpdate', Object.assign({ jobId, status, message: String(message || '').slice(0, 1000) }, result === undefined ? {} : { result }));

/** '<JSON>' 或 '@檔案' → { jobId, kind, params } */
function parseJob(arg, kind) {
  if (!arg) fail('缺工作 JSON（雲端工作訊息裡「工作 JSON：」後面那段）');
  const job = JSON.parse(arg.startsWith('@') ? fs.readFileSync(arg.slice(1), 'utf8') : arg);
  dirOf(job.jobId);
  if (job.kind !== kind) fail(`這個工作是 ${job.kind}，不是 ${kind}`);
  return { jobId: job.jobId, kind: job.kind, params: job.params || {} };
}

/** Claude 寫的結果檔：沒有或格式錯就停下來說清楚 */
function readResult(file, key) {
  if (!fs.existsSync(file)) fail(`還沒有 ${path.basename(file)}：請照對應的 .md 做完、把結果照 schema 寫進這個檔再執行`);
  let o;
  try {
    o = readJson(file);
  } catch (e) {
    fail(`${path.basename(file)} 不是合法 JSON：${e.message}`);
  }
  if (!o || !Array.isArray(o[key])) fail(`${path.basename(file)} 要有 ${key} 陣列`);
  return o;
}

// ------------------------------------------------------------
// 撈客戶
// ------------------------------------------------------------
async function prospectPrepare(arg) {
  const job = parseJob(arg, 'prospect');
  const dir = dirOf(job.jobId);
  fs.mkdirSync(dir, { recursive: true });
  await report(job.jobId, 'running', '讀取系統名單中');
  const q = Object.assign({}, job.params);
  const index = (await api('index')).rows || [];
  say(`系統名單 ${index.length} 筆`);
  if (q.mail !== false) {
    const r = await lib.systemApi('mailCfg', null, os.tmpdir());
    if (r.success && r.cfg && Array.isArray(r.cfg.templates) && r.cfg.templates.length) {
      q.mail = r.cfg;
      say(`信件模板 ${r.cfg.templates.length} 款，會一起寫開發信草稿`);
    } else {
      delete q.mail;
      say('⚠ 讀不到信件模板（' + ((r && r.message) || '') + '），這次只找客戶、不寫信');
    }
  } else delete q.mail;
  fs.writeFileSync(path.join(dir, 'prompt.md'), pf.buildPrompt(q, pf.excludeFor(q, index)), 'utf8');
  writeJson(path.join(dir, 'schema.json'), pf.schemaFor(q));
  writeJson(path.join(dir, 'ctx.json'), { job, q, index });
  say(`\n下一步：照 ${path.join(dir, 'prompt.md')} 上網找 ${q.count} 家，結果照 ${path.join(dir, 'schema.json')} 的格式寫成 ${path.join(dir, 'result.json')}，再執行：\n  node tools/cloud/run.js prospect-finish ${job.jobId}`);
}

async function prospectFinish(jobId) {
  const dir = dirOf(jobId);
  const { job, q, index } = readJson(path.join(dir, 'ctx.json'));
  const res = readResult(path.join(dir, 'result.json'), 'companies');
  const list = pf.finishList(res.companies, q, index);
  const fresh = list.filter((c) => !c.dup && String(c.name || '').trim());
  say(`找到 ${list.length} 家，系統已有 ${list.length - fresh.length} 家`);
  let imp = { added: 0, merged: 0, skipped: [] };
  if (fresh.length) {
    const sig = (q.mail && q.mail.signature) || '';
    imp = await api('import', { source: `雲端撈客戶 ${lib.localDate(Date.now())}`, rows: fresh.map((c) => pf.toRow(c, q.type, sig)) });
  }
  const peers = fresh.filter((c) => c.peerRisk).map((c) => c.name);
  const result = {
    found: list.length,
    dup: list.filter((c) => c.dup).map((c) => `${c.name}（${c.dup}）`),
    added: imp.added || 0,
    merged: imp.merged || 0,
    skipped: (imp.skipped || []).map((s) => `${s.name}（${s.status}）`),
    peers,
    withMail: fresh.filter((c) => c.mailBody).length,
    note: String(res.note || '').slice(0, 500),
  };
  const msg = `找到 ${result.found} 家：新增 ${result.added}、系統已有 ${result.dup.length}、略過 ${result.skipped.length}${peers.length ? `；${peers.length} 家可能是同業，寄信前先確認` : ''}`;
  await report(jobId, 'done', msg, result);
  say('完成：' + msg);
}

// ------------------------------------------------------------
// 讀價格信
// ------------------------------------------------------------
function mailCfgFromEnv() {
  const list = (s, d) => (s ? String(s).split(',').map((x) => x.trim()).filter(Boolean) : d);
  const cfg = { host: process.env.PM_HOST || '', port: Number(process.env.PM_PORT) || 993, user: process.env.PM_USER || '', pass: process.env.PM_PASS || '', folders: list(process.env.PM_FOLDERS, ['INBOX']), keywords: list(process.env.PM_KEYWORDS, ['牌價', '報價']) };
  if (!process.env.PM_FAKE_MAILS && (!cfg.host || !cfg.user || !cfg.pass)) fail('雲端環境沒有設定信箱：環境變數 PM_HOST、PM_USER、PM_PASS（在 claude.ai/code 的雲端環境設定）');
  return cfg;
}

async function pricePrepare(arg) {
  const job = parseJob(arg, 'price');
  const dir = dirOf(job.jobId);
  fs.mkdirSync(dir, { recursive: true });
  const cfg = mailCfgFromEnv();
  await report(job.jobId, 'running', '讀信中');
  const idx = await api('productIndex');
  const st = await api('mailState');
  const done = new Set(st.done || []);
  const since = pm.isYmd(job.params.since) ? job.params.since : pm.defaultSince({ lastRead: st.lastRead });
  say(`系統產品 ${idx.rows.length} 筆；讀信：${cfg.user}（${cfg.host}），從 ${since} 起，主旨含 ${cfg.keywords.join('、')}`);
  let mails = await pm.readMails(cfg, since, say);
  mails.forEach((m) => (m.key = pm.mailKeyOf(m)));
  const seen = new Set();
  mails = mails.filter((m) => !seen.has(m.key) && seen.add(m.key));
  const total = mails.length;
  mails = mails.filter((m) => !done.has(m.key));
  say(`主旨符合 ${total} 封，其中 ${total - mails.length} 封之前處理過（略過）`);
  let capped = false;
  if (mails.length > pm.MAX_MAILS) {
    capped = true;
    mails = mails.slice(0, pm.MAX_MAILS);
    say(`⚠ 一次最多處理 ${pm.MAX_MAILS} 封：先處理最舊的（到 ${mails[mails.length - 1].date}），下次接著讀`);
  }
  const chunks = [];
  for (let i = 0; i < mails.length; i += pm.EXTRACT_CHUNK) chunks.push(mails.slice(i, i + pm.EXTRACT_CHUNK));
  writeJson(path.join(dir, 'price-ctx.json'), { job, since, capped, mails, chunks: chunks.map((c) => c.map((m) => m.key)), productRows: idx.rows });
  if (!mails.length) {
    say('沒有新的價格信。直接執行：node tools/cloud/run.js price-finish ' + job.jobId);
    return;
  }
  writeJson(path.join(dir, 'extract-schema.json'), pm.EXTRACT_SCHEMA);
  chunks.forEach((c, n) => fs.writeFileSync(path.join(dir, `extract-${n}.md`), pm.extractPrompt(c), 'utf8'));
  say(`\n下一步：${chunks.length} 份抽價格題目 extract-0.md～extract-${chunks.length - 1}.md（${dir}）。每份照題目抽出型號與牌價，照 extract-schema.json 寫成同名的 extract-N.json（mail 是該份題目裡的編號），全部寫完再執行：\n  node tools/cloud/run.js price-lookup ${job.jobId}`);
}

/** 讀 extract-N.json → 價格明細（帶信件資料）、比對系統；回 { ctx, items } */
function collectItems(dir) {
  const ctx = readJson(path.join(dir, 'price-ctx.json'));
  const byKey = Object.fromEntries(ctx.mails.map((m) => [m.key, m]));
  const items = [];
  ctx.chunks.forEach((keys, n) => {
    const r = readResult(path.join(dir, `extract-${n}.json`), 'items');
    r.items.forEach((it) => {
      const m = byKey[keys[it.mail]];
      const x = m ? pm.normExtracted(it) : null;
      if (!x) return say(`⚠ 第 ${n} 份有一筆不完整，略過：${JSON.stringify(it).slice(0, 120)}`);
      items.push(Object.assign({ mailKey: m.key, date: m.date, subject: m.subject }, x));
    });
  });
  pm.matchItems(items, ctx.productRows);
  return { ctx, items };
}

async function priceLookup(jobId) {
  const dir = dirOf(jobId);
  const { ctx, items } = collectItems(dir);
  const fresh = pm.freshModels(items, ctx.mails);
  say(`抽出 ${items.length} 筆；系統已有 ${items.filter((x) => x.match).length} 筆、新型號 ${fresh.length} 個`);
  if (!fresh.length || ctx.job.params.lookup === false) {
    say('不用查規格。直接執行：node tools/cloud/run.js price-finish ' + jobId);
    return;
  }
  writeJson(path.join(dir, 'lookup-schema.json'), pm.LOOKUP_SCHEMA);
  const n = Math.ceil(fresh.length / pm.LOOKUP_CHUNK);
  for (let i = 0; i < n; i++) fs.writeFileSync(path.join(dir, `lookup-${i}.md`), pm.lookupPrompt(fresh.slice(i * pm.LOOKUP_CHUNK, (i + 1) * pm.LOOKUP_CHUNK)), 'utf8');
  writeJson(path.join(dir, 'lookup-count.json'), { n });
  say(`\n下一步：${n} 份查規格題目 lookup-0.md～lookup-${n - 1}.md（${dir}）。每份上網查，照 lookup-schema.json 寫成 lookup-N.json；查不到的 found = false。全部寫完再執行：\n  node tools/cloud/run.js price-finish ${jobId}`);
}

async function priceFinish(jobId) {
  const dir = dirOf(jobId);
  const ctx0 = readJson(path.join(dir, 'price-ctx.json'));
  const { ctx, items } = ctx0.mails.length ? collectItems(dir) : { ctx: ctx0, items: [] };
  const lookupOn = ctx.job.params.lookup !== false;
  const looked = {};
  const cnt = path.join(dir, 'lookup-count.json');
  if (fs.existsSync(cnt)) {
    for (let i = 0; i < readJson(cnt).n; i++) readResult(path.join(dir, `lookup-${i}.json`), 'products').products.forEach((p) => (looked[pm.modelKey(p.model)] = p));
  }
  pm.applyLookup(items, looked, lookupOn, (lv, msg) => say(msg));
  const pending = items.map((it) => {
    const o = pm.toImportItem(it);
    o.view = it.match
      ? { match: it.match.internalModel, supplier: it.match.supplier, oldRefPrice: it.match.refPrice, olderThan: it.olderThan || '' }
      : { match: '', olderThan: it.olderThan || '', lookupFound: !!(it.lookup && it.lookup.found), specs: (it.lookup && it.lookup.specs) || {}, sourceUrl: (it.lookup && it.lookup.sourceUrl) || '', note: (it.lookup && it.lookup.note) || '' };
    return o;
  });
  const count = {};
  items.forEach((it) => (count[it.mailKey] = (count[it.mailKey] || 0) + 1));
  const mails = ctx.mails.map((m) => ({ key: m.key, date: m.date, subject: m.subject, items: count[m.key] || 0 }));
  const lastRead = ctx.capped && ctx.mails.length ? ctx.mails[ctx.mails.length - 1].date : lib.localDate(Date.now());
  const r = await api('pricePending', { jobId, items: pending, mails, lastRead });
  const result = { mails: mails.length, noPrice: mails.filter((m) => !m.items).length, items: items.length, known: items.filter((x) => x.match).length, fresh: items.filter((x) => !x.match).length, pending: r.added, dup: r.dup, invalid: r.invalid, capped: !!ctx.capped, since: ctx.since };
  const msg = mails.length ? `讀了 ${result.mails} 封、抽出 ${result.items} 筆價格（已有型號 ${result.known}、新型號 ${result.fresh}），${result.pending} 筆待確認${result.capped ? '；信太多，下次接著讀' : ''}` : '沒有新的價格信';
  await report(jobId, 'done', msg, result);
  say('完成：' + msg);
}

// ------------------------------------------------------------
const [, , cmd, arg, extra] = process.argv;
const cmds = {
  'prospect-prepare': () => prospectPrepare(arg),
  'prospect-finish': () => prospectFinish(arg),
  'price-prepare': () => pricePrepare(arg),
  'price-lookup': () => priceLookup(arg),
  'price-finish': () => priceFinish(arg),
  fail: () => report(dirOf(arg) && arg, 'error', extra || '失敗（沒有說明原因）').then(() => say('已回報失敗')),
};
if (!cmds[cmd]) {
  console.error('用法：node tools/cloud/run.js <' + Object.keys(cmds).join('|') + '> <工作 JSON 或 jobId>');
  process.exit(2);
}
cmds[cmd]().catch((e) => {
  console.error('❌ ' + e.message);
  if (!e.user) console.error(e.stack);
  process.exit(1);
});
