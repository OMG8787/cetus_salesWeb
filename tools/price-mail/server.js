#!/usr/bin/env node
/**
 * tools/price-mail/server.js - 本機「讀價格信」視窗（由根目錄 讀價格信.bat 啟動）
 * ------------------------------------------------------------
 * 1. 用 IMAP 讀智邦 Webmail（要先在 Webmail「環境設定 → IMAP/POP3/SMTP 服務設定」啟用 IMAP），
 *    只看主旨含關鍵字（預設：牌價、報價）的信，從使用者選的日期讀到今天。
 * 2. 叫本機 Claude Code（claude -p，用 Pro / Max 訂閱額度）抽出「型號＋牌價」；系統沒有的型號再上網查規格與類別。
 * 3. 畫面預覽，使用者勾選確認後才寫入系統（tools/claude-api.js priceImport）：
 *    底價 = 牌價 ÷ 2；已有型號加價格紀錄＋更新底價、供應商沿用；新型號新增產品（供應商留空，查不到的規格 / 類別留空）。
 * 讀過的信記在 state.json（信件編號），每次讀完記下日期，下次預設從「上次讀取日的前一天」開始（預防漏信）；
 * 重疊的信本機和系統都會擋重複。信箱密碼只存在本機 .claude/mail-config.json（不進 git）。
 * ------------------------------------------------------------
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const lib = require('../lib/local');
const { ROOT, send, readBody, isSafePost, usageText, usageAdd, localDate } = lib;

const PORT0 = Number(process.env.PM_PORT) || 18960;
const WORK = path.join(os.tmpdir(), 'cetus-price-mail'); // claude 的工作資料夾：空的，不會讀到專案檔案
const CONFIG_FILE = process.env.PM_CONFIG || path.join(ROOT, '.claude', 'mail-config.json');
const STATE_FILE = process.env.PM_STATE || path.join(__dirname, 'state.json');
const MAX_MAILS = 200; // 一次最多處理幾封（讀全部歷史時分批：從最舊的開始，下次接著讀）
const EXTRACT_CHUNK = 15; // 每次請 Claude 整理幾封
const LOOKUP_CHUNK = 5; // 每次請 Claude 查幾個新型號的規格
const ALL_SINCE = '2000-01-01';
const CATEGORIES = ['相機', '鏡頭', '調光器', '光源', '線材', '工業主機', '軟體包', '其他'];
const SPEC_FIELDS = ['Brand', 'Interface', 'Resolution', 'PixelSize', 'SensorSize', 'FPS', 'Mount', 'FocalLength', 'Magnification', 'WD', 'DOF', 'FocusWD', 'EffectivePixels'];
fs.mkdirSync(WORK, { recursive: true });

const LOG_DIR = process.env.PM_LOG_DIR || path.join(__dirname, 'logs'); // 紀錄檔（本機，不進 git）：遇到問題時拿來修程式
const log = lib.makeLog(LOG_DIR, '讀價格信');
const CLAUDE = lib.findClaude();
const systemApi = (op, payload) => lib.systemApi(op, payload, WORK);

// ------------------------------------------------------------
// 設定與狀態（本機檔）
// ------------------------------------------------------------
const readJson = (f, d) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    return d;
  }
};
const writeJson = (f, o) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(o, null, 1), 'utf8');
};
const loadConfig = () => Object.assign({ host: '', port: 993, user: '', pass: '', folders: ['INBOX'], keywords: ['牌價', '報價'] }, readJson(CONFIG_FILE, {}));
const loadState = () => Object.assign({ lastRead: '', done: {} }, readJson(STATE_FILE, {}));

function addDays(ymd, n) {
  const d = new Date(ymd + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return localDate(d);
}
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

/** 預設從哪天讀：有讀過 → 上次讀取日的前一天（預防漏信）；第一次 → 30 天前 */
function defaultSince(st) {
  return isYmd(st.lastRead) ? addDays(st.lastRead, -1) : addDays(localDate(Date.now()), -30);
}

const modelKey = (s) => String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' '); // 跟 Code.gs claudeModelKey_ 同規則
const mailKeyOf = (m) => crypto.createHash('sha1').update(String(m.messageId || `${m.folder}|${m.uid}|${m.date}|${m.subject}`)).digest('hex').slice(0, 12);

// ------------------------------------------------------------
// 讀信：IMAP（測試時可用 PM_FAKE_MAILS 指定一個 JSON 檔代替）
// ------------------------------------------------------------
function htmlToText(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)))
    .replace(/\n{3,}/g, '\n\n');
}

function imapClient(cfg) {
  const { ImapFlow } = require('imapflow');
  return new ImapFlow({ host: cfg.host, port: Number(cfg.port) || 993, secure: true, auth: { user: cfg.user, pass: cfg.pass }, logger: false, connectionTimeout: 20000 });
}

async function listFolders(cfg) {
  if (process.env.PM_FAKE_MAILS) return [{ path: 'INBOX', name: '收件匣' }, { path: 'Sent', name: '寄件備份' }];
  const c = imapClient(cfg);
  await c.connect();
  try {
    return (await c.list()).map((f) => ({ path: f.path, name: f.name, special: f.specialUse || '' }));
  } finally {
    await c.logout().catch(() => {});
  }
}

/** 讀 since（含）之後、主旨含關鍵字的信 → [{ folder, uid, messageId, date, subject, from, to, text }]（舊到新） */
async function readMails(cfg, since, say) {
  const kws = (cfg.keywords || []).map((k) => String(k).trim()).filter(Boolean);
  const hit = (subj) => !kws.length || kws.some((k) => String(subj || '').indexOf(k) > -1);
  if (process.env.PM_FAKE_MAILS) {
    return readJson(process.env.PM_FAKE_MAILS, [])
      .filter((m) => m.date >= since && hit(m.subject) && (cfg.folders || []).includes(m.folder))
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  const { simpleParser } = require('mailparser');
  const c = imapClient(cfg);
  await c.connect();
  const out = [];
  try {
    for (const folder of cfg.folders && cfg.folders.length ? cfg.folders : ['INBOX']) {
      let lock;
      try {
        lock = await c.getMailboxLock(folder, { readOnly: true });
      } catch (e) {
        say(`⚠ 打不開資料夾「${folder}」：${e.message}`);
        log('WARN', `打不開資料夾「${folder}」`, e);
        continue;
      }
      try {
        const uids = (await c.search({ since: new Date(since + 'T00:00:00') }, { uid: true })) || [];
        say(`資料夾「${folder}」：${since} 之後共 ${uids.length} 封，篩主旨中…`);
        if (!uids.length) continue;
        const heads = [];
        for await (const msg of c.fetch(uids, { envelope: true, internalDate: true }, { uid: true })) {
          const env = msg.envelope || {};
          if (!hit(env.subject)) continue;
          heads.push({ uid: msg.uid, messageId: env.messageId || '', subject: env.subject || '', date: env.date || msg.internalDate, from: ((env.from || [])[0] || {}).address || '', to: (env.to || []).map((a) => a.name || a.address).join(', ') });
        }
        say(`資料夾「${folder}」：主旨符合 ${heads.length} 封`);
        if (!heads.length) continue;
        const srcs = {};
        for await (const msg of c.fetch(heads.map((h) => h.uid), { source: true }, { uid: true })) srcs[msg.uid] = msg.source;
        for (const h of heads) {
          if (!srcs[h.uid]) {
            log('WARN', `讀不到信件內容：${folder} uid ${h.uid}「${h.subject}」`);
            continue;
          }
          let parsed;
          try {
            parsed = await simpleParser(srcs[h.uid]);
          } catch (e) {
            say(`⚠ 有一封信解析失敗，略過：「${h.subject}」`);
            log('WARN', `信件解析失敗：${folder} uid ${h.uid}「${h.subject}」`, e);
            continue;
          }
          const text = parsed.text || htmlToText(parsed.html || '');
          if (!String(text || '').trim()) log('WARN', `信件沒有文字內容（可能只有圖片或附件）：「${h.subject}」`, { folder, uid: h.uid, attachments: (parsed.attachments || []).map((a) => a.filename || a.contentType) });
          out.push({ folder, uid: h.uid, messageId: h.messageId, date: localDate(h.date || parsed.date || Date.now()), subject: h.subject || parsed.subject || '', from: h.from, to: h.to, text: String(text || '').trim() });
        }
      } finally {
        lock.release();
      }
    }
  } finally {
    await c.logout().catch(() => {});
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// ------------------------------------------------------------
// Claude：抽價格、查新型號規格
// ------------------------------------------------------------
const EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          mail: { type: 'integer', description: '第幾封信（題目裡的編號）' },
          model: { type: 'string', description: '產品型號，照信裡原本的寫法（不要改大小寫、不要加減字）' },
          listPrice: { type: 'number', description: '牌價（數字，不含千分位與幣別）' },
          currency: { type: 'string', description: 'TWD / USD / CNY / JPY / EUR；信裡寫 NT、NT$、台幣 → TWD' },
          note: { type: 'string', description: '補充（例如：含稅、數量級距、只限某客戶）；沒有留空' },
        },
        required: ['mail', 'model', 'listPrice', 'currency'],
      },
    },
  },
  required: ['items'],
};

function extractPrompt(mails) {
  return [
    '你是鑫堡股份有限公司（AOI 視覺檢測、工業相機、鏡頭、光源代理與整合）的業務助理。下面是公司信箱裡主旨含「牌價／報價」的信，請抽出每封信公告的「產品型號＋牌價」。',
    '規則：',
    '1. 只抽信裡明確寫出的型號與價格，不可猜、不可補。一封信可能有好幾個型號，每個型號一筆。',
    '2. 型號照信裡原本的寫法（例如「ICS-OC Module」）。',
    '3. 信裡寫的價格就是牌價；同一型號有多個價格（例如數量級距）取最基本的單價，其他寫在 note。',
    '4. 引用的舊信內容（回覆、轉寄下面的原信）不要抽，只抽這封信本身公告的價格。',
    '5. 不是價格公告的信（例如詢問、討論）就不要抽任何東西。',
    '',
    ...mails.map((m, i) => `### 第 ${i} 封\n日期：${m.date}\n主旨：${m.subject}\n寄件者：${m.from}\n內文：\n${m.text.slice(0, 3000)}\n`),
  ].join('\n');
}

const LOOKUP_SCHEMA = {
  type: 'object',
  properties: {
    products: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          model: { type: 'string', description: '題目給的型號（原樣）' },
          found: { type: 'boolean', description: '有沒有查到可靠的產品資料' },
          supplierModel: { type: 'string', description: '原廠型號（跟題目一樣或查不到就留空）' },
          category: { type: 'string', enum: CATEGORIES.concat(['']), description: '類別，判斷不了留空' },
          specs: {
            type: 'object',
            properties: Object.fromEntries(SPEC_FIELDS.map((f) => [f, { type: 'string' }])),
            description: '選型規格：Brand 品牌、Interface 介面、Resolution 解析度、PixelSize 像元尺寸 µm、SensorSize 靶面、FPS、Mount 接口、FocalLength 焦距 mm、Magnification 倍率、WD 工作距離、DOF 景深、FocusWD 最近對焦距離、EffectivePixels 有效像素；查不到的不要填',
          },
          specList: {
            type: 'array',
            items: { type: 'object', properties: { name: { type: 'string' }, value: { type: 'string' } }, required: ['name', 'value'] },
            description: '官網上的其他規格（名稱、值），最多 30 項',
          },
          sourceUrl: { type: 'string', description: '規格來源網址（實際開過的）' },
          note: { type: 'string', description: '簡短說明（例如：查到的是哪家的產品、為什麼判斷不了）' },
        },
        required: ['model', 'found', 'category'],
      },
    },
  },
  required: ['products'],
};

function lookupPrompt(models) {
  return [
    '你是鑫堡股份有限公司（AOI 視覺檢測、工業相機、鏡頭、光源、調光器、線材、工業主機、視覺軟體代理與整合）的產品助理。',
    '下面這些型號是公司價格信裡出現、但產品資料庫還沒有的。請上網查每個型號的規格與類別。',
    '規則：',
    '1. 只填實際在網頁上看到的規格，查不到的欄位不要填，不可以猜或編。',
    '2. 型號可能是自家（鑫堡 / Cetus）產品或代理品牌的產品；同名但明顯不是機器視覺相關的產品不算查到。',
    `3. category 只能是：${CATEGORIES.join('、')}；判斷不了就留空字串。`,
    '4. 查不到可靠資料就 found = false、其他留空。網站擋自動讀取就跳過。',
    '',
    '型號：',
    ...models.map((m) => `- ${m.model}${m.context ? `（信件內容片段：${m.context.slice(0, 200)}）` : ''}`),
  ].join('\n');
}

// ------------------------------------------------------------
// 工作（讀信 → 抽價格 → 比對 → 查規格）
// ------------------------------------------------------------
const jobs = new Map();

function startJob(q) {
  const id = Date.now().toString(36);
  const job = { id, status: 'running', log: [], startedAt: Date.now(), result: null, error: '', proc: null, usage: null };
  jobs.set(id, job);
  const say = (t) => {
    job.log.push(`${new Date().toLocaleTimeString('zh-TW', { hour12: false })}  ${t}`);
    log(/^❌/.test(t) ? 'ERROR' : /^⚠/.test(t) ? 'WARN' : 'INFO', `[讀取 ${id}] ${t}`);
  };
  const cancelled = () => job.status === 'cancelled';
  log('INFO', `[讀取 ${id}] 開始`, q);
  const ask = async (schema, prompt, tools) => {
    const r = await lib.runClaude({
      claude: CLAUDE, schema, prompt, tools, model: q.model, effort: q.effort, cwd: WORK, timeoutMs: 20 * 60 * 1000,
      onProc: (p) => (job.proc = p),
      onTool: (name, input) => {
        if (name === 'WebSearch') say('🔍 搜尋：' + (input.query || ''));
        else if (name === 'WebFetch') say('🌐 開網頁：' + (input.url || ''));
      },
    });
    job.usage = usageAdd(job.usage, r.usage);
    if (!r.result && !cancelled()) {
      log('ERROR', `[讀取 ${id}] Claude 沒有結果（${tools.length ? '查規格' : '抽價格'}）`, { error: r.error, usage: r.usage });
      throw new Error(r.error);
    }
    return r.result;
  };

  (async () => {
    const cfg = loadConfig();
    const st = loadState();
    say('檢查系統是否支援讀價格信…');
    const idx = await systemApi('productIndex');
    if (!idx.success) throw new Error('系統還不支援讀價格信：' + (idx.message || '') + '\n→ 請把 apps-script/Code.gs 整份重貼、執行 setup、發新部署版本後再讀');
    say(`系統產品 ${idx.rows.length} 筆`);
    say(`讀信：${cfg.user}（${cfg.host}），資料夾 ${cfg.folders.join('、')}，從 ${q.since} 起，主旨含 ${cfg.keywords.join('、') || '（不限）'}`);
    let mails = await readMails(cfg, q.since, say);
    mails.forEach((m) => (m.key = mailKeyOf(m)));
    const seen = new Set();
    mails = mails.filter((m) => !seen.has(m.key) && seen.add(m.key)); // 收件匣和寄件備份可能有同一封
    const total = mails.length;
    if (!q.includeDone) mails = mails.filter((m) => !st.done[m.key]);
    say(`主旨符合 ${total} 封，其中 ${total - mails.length} 封之前處理過${q.includeDone ? '（這次勾了重讀，一起處理）' : '（略過）'}`);
    let capped = false;
    if (mails.length > MAX_MAILS) {
      capped = true;
      mails = mails.slice(0, MAX_MAILS);
      say(`⚠ 一次最多處理 ${MAX_MAILS} 封：先處理最舊的 ${MAX_MAILS} 封（到 ${mails[mails.length - 1].date}），寫入後再按一次「讀取」接著讀`);
    }
    if (!mails.length) {
      job.result = { mails: [], items: [], capped };
      finishRead(st, q, mails, capped);
      say('沒有新的價格信');
      job.status = 'done';
      return;
    }
    if (!CLAUDE) throw new Error('找不到 Claude Code（claude）。請先安裝並登入：npm i -g @anthropic-ai/claude-code，再執行 claude 用 /login 登入');

    // 1. 抽價格（之前抽過的信直接沿用，重跑不再花額度）
    const items = [];
    st.extracted = st.extracted || {};
    const reuse = mails.filter((m) => Array.isArray(st.extracted[m.key]));
    reuse.forEach((m) => st.extracted[m.key].forEach((it) => items.push(Object.assign({ mailKey: m.key, date: m.date, subject: m.subject }, it))));
    if (reuse.length) say(`${reuse.length} 封之前抽過，直接沿用（${items.length} 筆），不再花額度`);
    const toAsk = mails.filter((m) => !Array.isArray(st.extracted[m.key]));
    for (let i = 0; i < toAsk.length && !cancelled(); i += EXTRACT_CHUNK) {
      const chunk = toAsk.slice(i, i + EXTRACT_CHUNK);
      say(`請 Claude 整理第 ${i + 1}～${i + chunk.length} 封…`);
      const r = await ask(EXTRACT_SCHEMA, extractPrompt(chunk), []);
      chunk.forEach((m) => (st.extracted[m.key] = []));
      ((r && r.items) || []).forEach((it) => {
        const m = chunk[it.mail];
        if (!m || !String(it.model || '').trim() || !(Number(it.listPrice) > 0)) {
          log('WARN', `[讀取 ${id}] Claude 回的資料不完整，略過`, { item: it, subject: m ? m.subject : '（信件編號不存在）' });
          return;
        }
        const x = { model: String(it.model).trim(), listPrice: Number(it.listPrice), currency: String(it.currency || 'TWD').toUpperCase(), note: it.note || '' };
        st.extracted[m.key].push(x);
        items.push(Object.assign({ mailKey: m.key, date: m.date, subject: m.subject }, x));
      });
      writeJson(STATE_FILE, st); // 每抽完一批就存，中途失敗也不用重抽
    }
    if (cancelled()) return;
    say(`抽出 ${items.length} 筆型號價格`);
    log('INFO', `[讀取 ${id}] 抽出明細`, items.map((x) => ({ date: x.date, subject: x.subject.slice(0, 60), model: x.model, listPrice: x.listPrice, currency: x.currency })));

    // 2. 比對系統產品（idx 開頭已讀）
    const byModel = {};
    const bySup = {};
    idx.rows.forEach(([im, sm, sup, cat, ref, , lastMail]) => {
      const o = { internalModel: im, supplierModel: sm, supplier: sup, category: cat, refPrice: ref, lastMailDate: lastMail || '' };
      if (modelKey(im) && !byModel[modelKey(im)]) byModel[modelKey(im)] = o;
      if (modelKey(sm) && !bySup[modelKey(sm)]) bySup[modelKey(sm)] = o;
    });
    items.forEach((it) => {
      it.match = byModel[modelKey(it.model)] || bySup[modelKey(it.model)] || null;
      it.refPrice = Math.round((it.listPrice / 2) * 100) / 100;
    });
    markOlder(items);
    const fresh = [];
    const freshSeen = new Set();
    items.forEach((it) => {
      if (it.match || freshSeen.has(modelKey(it.model))) return;
      freshSeen.add(modelKey(it.model));
      const m = mails.find((x) => x.key === it.mailKey);
      fresh.push({ model: it.model, context: m ? m.text : '' });
    });
    say(`系統已有 ${items.filter((x) => x.match).length} 筆；新型號 ${fresh.length} 個`);

    // 3. 新型號查規格
    const looked = {};
    if (fresh.length && q.lookup) {
      for (let i = 0; i < fresh.length && !cancelled(); i += LOOKUP_CHUNK) {
        const chunk = fresh.slice(i, i + LOOKUP_CHUNK);
        say(`上網查新型號規格：${chunk.map((x) => x.model).join('、')}`);
        let r = null;
        try {
          r = await ask(LOOKUP_SCHEMA, lookupPrompt(chunk), ['WebSearch', 'WebFetch']);
        } catch (e) {
          say('⚠ 查規格失敗（' + e.message.split('\n')[0] + '），這幾個型號會顯示「尚未填寫規格」');
          log('WARN', `[讀取 ${id}] 查規格失敗：${chunk.map((x) => x.model).join('、')}`, e);
        }
        ((r && r.products) || []).forEach((p) => (looked[modelKey(p.model)] = p));
      }
    }
    if (cancelled()) return;
    items.forEach((it) => {
      if (it.match) return;
      const p = looked[modelKey(it.model)];
      if (!p || !p.found) {
        it.lookup = { found: false, note: p ? p.note || '' : q.lookup ? '' : '沒有勾選上網查規格' };
        if (q.lookup) log('INFO', `[讀取 ${id}] 新型號查不到規格：${it.model}`, { note: it.lookup.note, returned: !!p });
        return;
      }
      const specs = {};
      SPEC_FIELDS.forEach((f) => {
        const v = p.specs && p.specs[f];
        if (v && String(v).trim()) specs[f] = String(v).trim();
      });
      const all = {};
      (p.specList || []).slice(0, 30).forEach((s) => {
        if (s && s.name && s.value) all[String(s.name).slice(0, 40)] = String(s.value).slice(0, 200);
      });
      it.lookup = { found: true, supplierModel: p.supplierModel || '', category: CATEGORIES.includes(p.category) ? p.category : '', specs, specsAll: all, sourceUrl: p.sourceUrl || '', note: p.note || '' };
    });

    // 沒抽到價格的信（不是價格公告）直接記成處理過，下次不再讀
    const withItems = new Set(items.map((x) => x.mailKey));
    const noItem = mails.filter((m) => !withItems.has(m.key));
    noItem.forEach((m) => (st.done[m.key] = { at: localDate(Date.now()), subject: m.subject, items: 0 }));
    finishRead(st, q, mails, capped);
    if (noItem.length) say(`${noItem.length} 封沒有價格（不是價格公告），記成已處理`);

    job.result = { mails: mails.map((m) => ({ key: m.key, date: m.date, subject: m.subject, from: m.from, folder: m.folder, hasItems: withItems.has(m.key), excerpt: m.text.slice(0, 600) })), items, capped };
    say(`完成：${items.length} 筆待確認（已有 ${items.filter((x) => x.match).length}、新型號 ${items.filter((x) => !x.match).length}）`);
    job.status = 'done';
  })()
    .catch((e) => {
      if (cancelled()) return;
      job.status = 'error';
      job.error = e.message;
      say('❌ ' + String(e.message).split('\n')[0]);
      log('ERROR', `[讀取 ${id}] 失敗`, e);
    })
    .finally(() => {
      if (job.usage) say(`本次用量：${usageText(job.usage)}；換算 API 價約 US$${job.usage.costUsd.toFixed(2)}（Pro 方案不另收費，只佔用量額度）`);
      log('INFO', `[讀取 ${id}] 結束：${job.status}，${Math.round((Date.now() - job.startedAt) / 1000)} 秒`);
    });
  return job;
}

/** 記下讀取日期：讀完全部 → 今天；只讀了一批（太多封）→ 這批最後一封的日期，下次從它前一天接著讀 */
function finishRead(st, q, mails, capped) {
  st.lastRead = capped && mails.length ? mails[mails.length - 1].date : localDate(Date.now());
  writeJson(STATE_FILE, st);
}

/**
 * 同型號分次報價以最新的為主（跟 Code.gs claudePriceImport_ 同規則）：比同批其他信或系統已記的信件牌價舊的，
 * 標 it.olderThan = 較新的日期 → 預覽顯示「只記價格紀錄、不改底價」。同一天的以後面那筆為主。只看台幣。
 */
function markOlder(items) {
  const twd = (c) => ['', 'TWD', 'NT', 'NTD'].includes(String(c || '').toUpperCase());
  const keyOf = (it) => modelKey(it.match ? it.match.internalModel : it.model);
  const newest = {};
  items.forEach((it) => {
    if (twd(it.currency) && (!newest[keyOf(it)] || it.date >= newest[keyOf(it)].date)) newest[keyOf(it)] = it;
  });
  items.forEach((it) => {
    delete it.olderThan;
    if (!twd(it.currency)) return;
    const top = newest[keyOf(it)];
    const sys = (it.match && it.match.lastMailDate) || '';
    const d = [top !== it ? top.date : '', sys > it.date ? sys : ''].sort().pop();
    if (d) it.olderThan = d;
  });
}

// ------------------------------------------------------------
// 寫入：送系統 priceImport；寫成功的信記成已處理
// ------------------------------------------------------------
function toImportItem(it) {
  const o = { model: String(it.model || '').trim(), listPrice: Number(it.listPrice), currency: it.currency || 'TWD', date: it.date, subject: it.subject, mailKey: it.mailKey, notes: it.note || '' };
  if (it.lookup && it.lookup.found) {
    o.supplierModel = it.lookup.supplierModel || '';
    o.category = it.lookup.category || '';
    o.specs = it.lookup.specs || {};
    o.specsAll = it.lookup.specsAll || {};
    o.sourceUrl = it.lookup.sourceUrl || '';
  }
  if (it.category) o.category = it.category; // 預覽時手動選的類別優先
  return o;
}

async function writeItems(items, mailKeys) {
  const r = await systemApi('priceImport', { items: items.map(toImportItem) });
  if (!r.success) {
    log('ERROR', '寫入系統失敗', { message: r.message, count: items.length });
    return r;
  }
  log('INFO', `寫入系統：新增 ${r.added}、更新 ${r.updated}、較舊只記紀錄 ${r.older || 0}、已記過 ${r.dup}、不合法 ${r.invalid}`);
  (r.results || []).filter((x) => x.status === 'invalid' || (x.message && x.status !== 'older')).forEach((x) => log('WARN', `寫入時 ${x.model || '（空白型號）'}：${x.status} ${x.message || ''}`, { sent: toImportItem(items[x.i] || {}) }));
  const st = loadState();
  const okKeys = new Set();
  (r.results || []).forEach((x) => {
    if (x.status === 'added' || x.status === 'updated' || x.status === 'older' || x.status === 'dup') okKeys.add(items[x.i].mailKey);
  });
  // mailKeys = 預覽裡「每一筆都勾了」的信；其中真的寫成功（或系統說已記過）的才記成已處理，沒勾完的信下次還會出現
  (mailKeys || []).forEach((k) => {
    if (okKeys.has(k)) st.done[k] = { at: localDate(Date.now()), items: items.filter((it) => it.mailKey === k).length };
  });
  writeJson(STATE_FILE, st);
  return r;
}

// ------------------------------------------------------------
// HTTP（lib.listenLocal 只接受本機網址；POST 要帶 X-PF 標頭）
// ------------------------------------------------------------
function publicConfig(cfg) {
  return { host: cfg.host, port: cfg.port, user: cfg.user, hasPass: !!cfg.pass, folders: cfg.folders, keywords: cfg.keywords };
}

async function handle(req, res, url) {
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html; charset=utf-8');
  }
  if (req.method === 'GET' && url.pathname === '/api/status') {
    const st = loadState();
    return send(res, 200, { success: true, claude: CLAUDE, hasKey: lib.hasKey(), config: publicConfig(loadConfig()), lastRead: st.lastRead, defaultSince: defaultSince(st), allSince: ALL_SINCE, doneCount: Object.keys(st.done).length, categories: CATEGORIES, logFile: log.file() });
  }
  if (req.method === 'GET' && url.pathname === '/api/job') {
    const job = jobs.get(url.searchParams.get('id') || '');
    if (!job) return send(res, 404, { success: false, message: '找不到這次讀取' });
    return send(res, 200, { success: true, status: job.status, log: job.log, result: job.result, error: job.error, usage: job.usage, elapsed: Math.round((Date.now() - job.startedAt) / 1000) });
  }
  if (!isSafePost(req)) return send(res, 404, { success: false, message: 'not found' });
  const body = await readBody(req);
  if (url.pathname === '/api/config') {
    const cfg = loadConfig();
    cfg.host = String(body.host || '').trim().slice(0, 100);
    cfg.port = Math.max(1, Math.min(65535, parseInt(body.port, 10) || 993));
    cfg.user = String(body.user || '').trim().slice(0, 120);
    if (body.pass) cfg.pass = String(body.pass); // 留空 = 沿用原本的密碼
    if (Array.isArray(body.folders) && body.folders.length) cfg.folders = body.folders.map(String).slice(0, 20);
    if (Array.isArray(body.keywords)) cfg.keywords = body.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 20);
    writeJson(CONFIG_FILE, cfg);
    return send(res, 200, { success: true, config: publicConfig(cfg) });
  }
  if (url.pathname === '/api/folders') {
    const cfg = loadConfig();
    if (!cfg.host || !cfg.user || !cfg.pass) return send(res, 200, { success: false, message: '請先填好 IMAP 主機、帳號、密碼並儲存' });
    try {
      return send(res, 200, { success: true, folders: await listFolders(cfg) });
    } catch (e) {
      log('ERROR', `連不上信箱 ${cfg.user}@${cfg.host}:${cfg.port}`, e);
      return send(res, 200, { success: false, message: '連不上信箱：' + e.message + '（確認 Webmail 已啟用 IMAP、主機名稱與密碼正確）' });
    }
  }
  if (url.pathname === '/api/read') {
    const cfg = loadConfig();
    if (!cfg.host || !cfg.user || !cfg.pass) return send(res, 200, { success: false, message: '請先填好 IMAP 主機、帳號、密碼並儲存' });
    if ([...jobs.values()].some((j) => j.status === 'running')) return send(res, 200, { success: false, message: '上一次讀取還在跑，等它結束或按「停止」' });
    const q = {
      since: isYmd(body.since) ? body.since : defaultSince(loadState()),
      includeDone: body.includeDone === true,
      lookup: body.lookup !== false,
      model: ['sonnet', 'opus', 'haiku'].includes(body.model) ? body.model : '',
      effort: ['low', 'medium', 'high'].includes(body.effort) ? body.effort : '',
    };
    return send(res, 200, { success: true, id: startJob(q).id, since: q.since });
  }
  if (url.pathname === '/api/cancel') {
    const job = jobs.get(String(body.id || ''));
    if (job && job.status === 'running') {
      job.status = 'cancelled';
      if (job.proc) job.proc.kill();
      job.log.push('已停止');
    }
    return send(res, 200, { success: true });
  }
  if (url.pathname === '/api/write') {
    const items = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    if (!items.length) return send(res, 200, { success: false, message: '沒有勾選要寫入的價格' });
    return send(res, 200, await writeItems(items, Array.isArray(body.mailKeys) ? body.mailKeys : []));
  }
  if (url.pathname === '/api/skip') {
    const st = loadState();
    (Array.isArray(body.mailKeys) ? body.mailKeys : []).forEach((k) => (st.done[String(k)] = { at: localDate(Date.now()), skipped: true }));
    writeJson(STATE_FILE, st);
    return send(res, 200, { success: true });
  }
  return send(res, 404, { success: false, message: 'not found' });
}

/** 網頁請求出錯時記下來、回 500，不讓整個程式掛掉 */
async function safeHandle(req, res, url) {
  try {
    await handle(req, res, url);
  } catch (e) {
    log('ERROR', `處理 ${req.method} ${url.pathname} 時出錯`, e);
    if (!res.headersSent) send(res, 500, { success: false, message: '程式出錯：' + e.message + '（已寫進紀錄檔）' });
  }
}

lib.listenLocal(PORT0, 10, safeHandle, (url) => {
  log('INFO', `啟動 ${url}，Node ${process.version}，Claude：${CLAUDE || '找不到'}，金鑰：${lib.hasKey() ? '有' : '沒有'}`);
  console.log('讀價格信視窗已啟動：' + url);
  console.log('紀錄檔：' + LOG_DIR);
  console.log(CLAUDE ? 'Claude Code：' + CLAUDE : '⚠ 找不到 Claude Code（claude），請先安裝並登入');
  console.log('關閉這個黑色視窗就會停止。');
});
