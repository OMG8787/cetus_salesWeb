/**
 * tools/price-mail/core.js - 讀價格信的共用邏輯（本機 讀價格信.bat 的 server.js 與雲端 tools/cloud/run.js 共用）
 * IMAP 讀信、抽價格／查規格的提示詞與結構化格式、比對系統型號、同型號以最新為主、轉成系統 priceImport 格式。
 */
const fs = require('fs');
const crypto = require('crypto');
const { localDate } = require('../lib/local');

const MAX_MAILS = 200; // 一次最多處理幾封（讀全部歷史時分批：從最舊的開始，下次接著讀）
const EXTRACT_CHUNK = 15; // 每次請 Claude 整理幾封
const LOOKUP_CHUNK = 5; // 每次請 Claude 查幾個新型號的規格
const ALL_SINCE = '2000-01-01';
const CATEGORIES = ['相機', '鏡頭', '調光器', '光源', '線材', '工業主機', '軟體包', '其他'];
const SPEC_FIELDS = ['Brand', 'Interface', 'Resolution', 'PixelSize', 'SensorSize', 'FPS', 'Mount', 'FocalLength', 'Magnification', 'WD', 'DOF', 'FocusWD', 'EffectivePixels'];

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
async function readMails(cfg, since, say, log) {
  log = log || (() => {});
  const kws = (cfg.keywords || []).map((k) => String(k).trim()).filter(Boolean);
  const hit = (subj) => !kws.length || kws.some((k) => String(subj || '').indexOf(k) > -1);
  if (process.env.PM_FAKE_MAILS) {
    return JSON.parse(fs.readFileSync(process.env.PM_FAKE_MAILS, 'utf8'))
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

/** Claude 抽出的一筆 → { model, listPrice, currency, note }；不完整回 null */
function normExtracted(it) {
  if (!it || !String(it.model || '').trim() || !(Number(it.listPrice) > 0)) return null;
  return { model: String(it.model).trim(), listPrice: Number(it.listPrice), currency: String(it.currency || 'TWD').toUpperCase(), note: it.note || '' };
}

/** 比對系統產品（productIndex 的 rows）：每筆加 match（已有型號）與 refPrice（牌價 ÷ 2），再標較舊的報價 */
function matchItems(items, rows) {
  const byModel = {};
  const bySup = {};
  rows.forEach(([im, sm, sup, cat, ref, , lastMail]) => {
    const o = { internalModel: im, supplierModel: sm, supplier: sup, category: cat, refPrice: ref, lastMailDate: lastMail || '' };
    if (modelKey(im) && !byModel[modelKey(im)]) byModel[modelKey(im)] = o;
    if (modelKey(sm) && !bySup[modelKey(sm)]) bySup[modelKey(sm)] = o;
  });
  items.forEach((it) => {
    it.match = byModel[modelKey(it.model)] || bySup[modelKey(it.model)] || null;
    it.refPrice = Math.round((it.listPrice / 2) * 100) / 100;
  });
  markOlder(items);
  return items;
}

/** 系統沒有的新型號（去重）→ [{ model, context }]，context = 那封信的內文（查規格時參考） */
function freshModels(items, mails) {
  const fresh = [];
  const freshSeen = new Set();
  items.forEach((it) => {
    if (it.match || freshSeen.has(modelKey(it.model))) return;
    freshSeen.add(modelKey(it.model));
    const m = mails.find((x) => x.key === it.mailKey);
    fresh.push({ model: it.model, context: m ? m.text : '' });
  });
  return fresh;
}

/** 把查到的規格（looked：modelKey → LOOKUP 結果）套到新型號；lookupOn = 這次有沒有勾上網查規格 */
function applyLookup(items, looked, lookupOn, log) {
  log = log || (() => {});
  items.forEach((it) => {
    if (it.match) return;
    const p = looked[modelKey(it.model)];
    if (!p || !p.found) {
      it.lookup = { found: false, note: p ? p.note || '' : lookupOn ? '' : '沒有勾選上網查規格' };
      if (lookupOn) log('INFO', `新型號查不到規格：${it.model}`, { note: it.lookup.note, returned: !!p });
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
  return items;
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
// 轉成系統 priceImport 的格式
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

module.exports = { MAX_MAILS, EXTRACT_CHUNK, LOOKUP_CHUNK, ALL_SINCE, CATEGORIES, SPEC_FIELDS, addDays, isYmd, defaultSince, modelKey, mailKeyOf, htmlToText, imapClient, listFolders, readMails, EXTRACT_SCHEMA, extractPrompt, LOOKUP_SCHEMA, lookupPrompt, normExtracted, matchItems, freshModels, applyLookup, markOlder, toImportItem };
