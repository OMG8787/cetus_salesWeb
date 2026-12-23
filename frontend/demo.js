/**
 * ============================================================
 * demo.js - 示範模式(DEMO_MODE = true)用的假後端
 * ------------------------------------------------------------
 * 所有資料都存在瀏覽器的 localStorage，不會真的連 Google 試算表。
 * 每一頁都會載入這支檔案，因為每一頁的 callApi() 都可能在示範模式下
 * 呼叫到這裡。正式串接後端後(DEMO_MODE = false)，這支檔案完全不會被用到。
 * ============================================================
 */

const DEMO_DB_KEY = 'aoi_demo_db';

function loadDemoDB() {
  const saved = localStorage.getItem(DEMO_DB_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!parsed.staff) parsed.staff = []; // 相容舊版本存的示範資料庫
    if (!parsed.devices) parsed.devices = [];
    if (!parsed.customerContacts) parsed.customerContacts = [];
    if (!parsed.users) parsed.users = [];
    return parsed;
  }

  const initial = {
    products: [
      { InternalModel: 'AOI-CAM-001', SupplierModel: 'SUP-XA100', Supplier: '供應商A', SupplierContact: '王小姐', SupplierContactEmail: 'demo@example.com', Origin: '台灣', Category: '相機', CompatibleGroup: 'G1', RefPrice: 15000, Notes: '' },
      { InternalModel: 'AOI-LENS-001', SupplierModel: 'SUP-XA100-LENS', Supplier: '供應商A', SupplierContact: '王小姐', SupplierContactEmail: 'demo@example.com', Origin: '日本', Category: '光源', CompatibleGroup: 'G1', RefPrice: 5000, Notes: '需搭配 AOI-CAM-001' },
      { InternalModel: 'AOI-LIGHT-010', SupplierModel: 'SUP-LB50', Supplier: '供應商B', SupplierContact: '陳先生', SupplierContactEmail: 'demo2@example.com', Origin: '台灣', Category: '調光器', CompatibleGroup: 'G2', RefPrice: 8000, Notes: '' },
      { InternalModel: 'ICS-OC Module', SupplierModel: '', Supplier: '', SupplierContact: '', SupplierContactEmail: '', Origin: '', Category: '', CompatibleGroup: '', RefPrice: 1000, Notes: '讀價格信新增（2026-11-20 牌價 -- ICS-OC Module 牌價 NT 2,000 謝謝！）' },
    ],
    priceHistory: [
      { Date: '2026-08-20', ProductInternalModel: 'AOI-CAM-001', Supplier: '供應商A', Price: 14500, Currency: 'TWD', CaseID: '', Notes: '上次詢價' },
    ],
    cases: [],
    customers: [],
    contactLogs: [],
    staff: [],
    devices: [],
    customerContacts: [],
    users: [],
  };
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(initial));
  return initial;
}

function demoUsers() {
  return [{ username: 'demo', name: '示範使用者' }, { username: 'amy', name: '艾咪' }, { username: 'bob', name: '鮑勃' }, { username: 'cat', name: '凱特' }];
}

function demoShareLabel(db, mode, list) {
  if (mode === 'all') return '全部同事（只能看）';
  if (mode === 'users') return '指定 ' + (list || []).length + ' 人';
  if (mode === 'groups') return '群組：' + (list || []).map((id) => ((db.groups || []).find((g) => g.id === Number(id)) || { name: '（已刪除）' }).name).join('、');
  return '只有自己';
}

/** 第一次用時放幾筆示範資料（自己的 + 艾咪分享的），之後的新增 / 修改都存在瀏覽器。 */
function demoWsSeed(db) {
  if (db.cal && db.todos) return;
  const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  db.cal = [
    { id: 1, title: '（示範）拜訪客戶', startDate: day(0), startTime: '14:00', endDate: day(0), endTime: '15:00', allDay: false, location: '新竹', notes: '', shareMode: 'self', shareWith: [], source: 'manual', refKey: '', owner: 'demo' },
    { id: 2, title: '（示範）艾咪分享：展覽布展', startDate: day(1), startTime: '', endDate: day(2), endTime: '', allDay: true, location: '', notes: '被分享的人只能查看', shareMode: 'all', shareWith: [], source: 'manual', refKey: '', owner: 'amy' },
  ];
  db.todos = [
    { id: 1, title: '（示範）寄樣品給甲公司', notes: '', dueDate: day(1), priority: '高', status: 'todo', shareMode: 'self', shareWith: [], owner: 'demo', createdAt: day(0), doneAt: '' },
    { id: 2, title: '（示範）艾咪分享：整理報價單', notes: '', dueDate: day(3), priority: '中', status: 'todo', shareMode: 'all', shareWith: [], owner: 'amy', createdAt: day(0), doneAt: '' },
  ];
  db.groups = db.groups || [];
}

function demoEventOut(db, e) {
  const mine = e.owner === 'demo';
  return Object.assign({}, e, { endDate: e.endDate || e.startDate, shareLabel: demoShareLabel(db, e.shareMode, e.shareWith), ownerName: mine ? '我' : demoUsers().find((u) => u.username === e.owner).name, isMine: mine, canEdit: mine });
}

function demoTodoOut(db, t) {
  const mine = t.owner === 'demo';
  return Object.assign({}, t, { shareLabel: demoShareLabel(db, t.shareMode, t.shareWith), ownerName: mine ? '我' : demoUsers().find((u) => u.username === t.owner).name, isMine: mine, canEdit: mine });
}

function saveDemoDB(db) {
  localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
}

function demoCaseId() {
  return 'C' + Date.now();
}

/** 示範模式的「產生文件」：html 格式回傳真的 HTML；pdf/docx 格式回傳純文字說明取代。 */
function demoDocResult(filenamePrefix, format, textSummary) {
  if (format === 'html') {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${filenamePrefix}</title></head><body><pre>${textSummary}</pre></body></html>`;
    return { success: true, filename: filenamePrefix + '.html', mimeType: 'text/html', base64: btoa(unescape(encodeURIComponent(html))) };
  }
  const ext = format === 'docx' ? '_demo.txt（示範模式不產生真的docx）' : '_demo.txt（示範模式不產生真的pdf）';
  return { success: true, filename: filenamePrefix + ext, mimeType: 'text/plain', base64: btoa(unescape(encodeURIComponent(textSummary))) };
}

const DEMO_FIELD_LABELS = { Tags: '自訂分類',
  CompanyName: '公司名稱', Contact: '聯絡人', Phone: '聯繫人電話', Email: 'Email', CompanyPhone: '公司電話', TaxId: '統一編號', Address: '地址',
  Category: '分類', Urgency: '急迫性', Notes: '客戶備註', HasTransacted: '交易狀態', LastTransactionDate: '最近交易日',
  NextFollowUpDate: '下次追蹤日', NextFollowUpTime: '預約時間', NextFollowUpNote: '下次洽談內容',
};

function demoNow() {
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, stamp: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}` };
}

/** 示範模式：找客戶（先看公司名稱，找不到再看列號），回傳陣列索引或 -1。 */
function demoFindCustomer(db, rowIndex, companyName) {
  if (companyName) {
    const i = db.customers.findIndex((c) => c.CompanyName === companyName);
    if (i > -1) return i;
    return -1;
  }
  return db.customers[rowIndex] ? Number(rowIndex) : -1;
}

/** 示範模式：改客戶資料 + 記修改紀錄 + 公司改名連動，等同後端 applyCustomerUpdate_ / handleSaveFollowUp。 */
function demoSaveCustomer(db, params) {
  const idx = demoFindCustomer(db, params.rowIndex, params.companyName);
  if (idx < 0) return { success: false, message: '找不到這間客戶（可能已被刪除或改名），請按「↻ 重撈資料」後再試' };
  const cust = db.customers[idx];
  const fields = Object.assign({}, params.fields || {});
  if (fields.CompanyName !== undefined) {
    fields.CompanyName = String(fields.CompanyName).trim();
    if (!fields.CompanyName) return { success: false, message: '公司名稱不能空白' };
    const key = (v) => String(v).replace(/\s+/g, '').toLowerCase();
    if (db.customers.some((c, i) => i !== idx && key(c.CompanyName) === key(fields.CompanyName))) return { success: false, message: '已經有「' + fields.CompanyName + '」這間客戶了，不能改成重複的名稱。' };
  }
  if (fields.NextFollowUpDate === '') fields.NextFollowUpTime = '';
  if (fields.Tags !== undefined) fields.Tags = [...new Set(String(fields.Tags || '').split(/[,，、;；|]/).map((t) => t.trim().slice(0, 20)).filter(Boolean))].slice(0, 10).join('、');
  const changed = Object.keys(fields).filter((k) => String(cust[k] == null ? '' : cust[k]).trim() !== String(fields[k] == null ? '' : fields[k]).trim());
  const oldObj = Object.assign({}, cust);
  const lines = changed.map((k) => `${DEMO_FIELD_LABELS[k] || k}：${oldObj[k] ? String(oldObj[k]).slice(0, 40) : '（空白）'} → ${fields[k] ? String(fields[k]).slice(0, 40) : '（空白）'}`);
  let keptOld = false;
  changed.forEach((k) => (cust[k] = fields[k]));
  if (changed.indexOf('CompanyName') > -1) {
    db.cases.forEach((c) => {
      if (c.CustomerName === oldObj.CompanyName) c.CustomerName = cust.CompanyName;
      if (c.EndCustomerName === oldObj.CompanyName) c.EndCustomerName = cust.CompanyName;
    });
    (db.customerContacts || []).forEach((c) => c.CompanyName === oldObj.CompanyName && (c.CompanyName = cust.CompanyName));
    db.contactLogs.forEach((l) => l.CompanyName === oldObj.CompanyName && (l.CompanyName = cust.CompanyName));
  }
  if (params.keepOldContact && changed.indexOf('Contact') > -1 && oldObj.Contact) {
    db.customerContacts = db.customerContacts || [];
    if (!db.customerContacts.some((c) => c.CompanyName === cust.CompanyName && c.ContactName === oldObj.Contact)) {
      db.customerContacts.push({ CompanyName: cust.CompanyName, ContactName: oldObj.Contact, Phone: oldObj.Phone || '', Email: oldObj.Email || '', Title: '', Notes: '原主要聯絡人（' + demoNow().date + ' 更換）' });
      keptOld = true;
    }
  }
  const now = demoNow();
  const follow = ['NextFollowUpDate', 'NextFollowUpTime', 'NextFollowUpNote'];
  const method = changed.length && changed.every((k) => follow.indexOf(k) > -1) ? '改期' : '資料修改';
  let log = null;
  const mk = (o) => {
    const row = Object.assign({ Date: now.date, CreatedAt: now.stamp, CompanyName: cust.CompanyName, Contact: '', Method: '', Summary: '', Salesperson: typeof currentUsername !== 'undefined' ? currentUsername : '', CaseID: '', Changes: '' }, o);
    db.contactLogs.push(row);
    return Object.assign({ RowIndex: db.contactLogs.length - 1 }, row);
  };
  if (params.log) {
    if (!String(params.log.summary || '').trim()) return { success: false, message: '請填寫這次追蹤的結果 / 聯繫內容' };
    log = mk({ Contact: params.log.contact || '', Method: params.log.method || '', Summary: String(params.log.summary).trim(), CaseID: params.log.caseId || '', Changes: lines.join('\n') });
  } else if (lines.length && !params.noLog) {
    log = mk({ Method: params.logMethod || method, Summary: params.logSummary || (method === '改期' ? '修改下次追蹤' : '修改客戶資料'), CaseID: params.caseId || '', Changes: lines.join('\n') });
  }
  saveDemoDB(db);
  return { success: true, customer: Object.assign({ RowIndex: idx }, cust), log, changes: lines, keptOldContact: keptOld };
}

// ---- 示範模式的 BOT 設定（資料存在本機）----
const DEMO_BOT_TOPICS = [
  { key: 'price', name: '價格 / 報價', words: '多少錢 價格 價錢 售價 報價 費用 幾元 優惠 折扣 特價 便宜 預算', ask: '為了加快報價，請先留下以下資料：\n・公司名稱與聯絡人\n・電話或 Email\n・需要的產品型號 / 數量，或應用說明' },
  { key: 'order', name: '訂購 / 下單', words: '訂購 下單 訂貨 我要買 怎麼買 想買 購買 採購', ask: '為了加快處理，請先留下以下資料：\n・公司名稱與聯絡人\n・電話\n・想訂購的品項與數量\n・希望交期' },
  { key: 'sample', name: '樣品測試 / 專案評估', words: '樣品 打樣 測試 評估 專案 客製 驗證 試用 借測', ask: '請先留下您的需求，FAE 會更快回覆您：\n・公司名稱與聯絡人、電話\n・產品應用與待測物件\n・檢測需求（要抓什麼缺陷、精度、速度）' },
  { key: 'shipping', name: '運費 / 交期', words: '運費 配送 寄送 出貨 物流 到貨 交期 現貨 缺貨', ask: '' },
  { key: 'complaint', name: '客訴 / 退換貨 / 維修', words: '退貨 退款 換貨 客訴 投訴 故障 維修 壞掉 保固 RMA 不良', ask: '' },
];

const DEMO_CS_FIELDS = [['SupplierModel', '原廠型號'], ['Category', '類別'], ['Brand', '品牌'], ['Interface', '介面'], ['Resolution', '解析度'], ['PixelSize', '像元尺寸 µm'], ['SensorSize', '靶面'], ['FPS', '影格率 fps'], ['Mount', '接口'], ['FocalLength', '焦距 mm'], ['Magnification', '放大倍率'], ['WD', '工作距離 WD'], ['DOF', '景深 DOF'], ['FocusWD', '最近對焦距離']];

function demoBotState(db) {
  if (!db.bot) {
    db.bot = {
      cs: { enabled: false, welcome: '', prompt: '', handoffText: '', sources: { qa: true, docs: true, products: false, calc: true, brand: true, productLimit: 1500, productCategories: '', productFields: DEMO_CS_FIELDS.map((f) => f[0]) }, brandInfo: '', replyWhen: 'always', hours: { enabled: false, days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00', offText: '' }, handoffWords: '真人 客服人員 小編 專人 人工 業務', gate: { mode: 'always', need: true, name: true, company: false, text: '', lineText: '' }, pauseMinutes: 30, topics: {}, customWords: '', customAsk: '', customAskPos: 'after', topicText: '', unsure: 'ask', handoffButton: true, contactAfter: 1, salesContactText: '☎️ 想直接和真人業務聯絡，也可以打給董先生：0972259172', sendImages: true, style: { tone: 'friendly', address: '您', emoji: 'some', maxLines: 5 }, buttons: '', buttonsAlways: false, web: { enabled: false, title: '線上客服', subtitle: '有任何問題都可以問我', color: '#2c5aa0', position: 'right', autoOpen: false, formOnOpen: true, allowedOrigins: '' } },
      general: { replyDelay: 2, botUrl: '', brand: '鑫堡股份有限公司', memory: { turns: 10, hours: 6, chars: 600 } },
      ai: [], kb: [], messages: [], pauses: [], key: '',
    };
  }
  return db.bot;
}

function demoBotCs(b) {
  const cs = JSON.parse(JSON.stringify(b.cs));
  const stored = cs.topics || {};
  cs.topics = DEMO_BOT_TOPICS.map((t) => {
    const v = stored[t.key] || {};
    return { key: t.key, name: t.name, on: v.on === true, words: String(v.words || '').trim() || t.words, defaultWords: t.words, ask: v.ask === undefined ? t.ask : v.ask, defaultAsk: t.ask, askPos: v.askPos === 'before' ? 'before' : 'after' };
  });
  return cs;
}

// 示範模式的 AI 組（多模型、多金鑰；規則同 Code.gs 的 aiEntryFromInput_／aiEntryMask_）
function demoAiKeys(m) {
  return [...new Set((Array.isArray(m.apiKeys) ? m.apiKeys : [m.apiKey]).map((k) => String(k || '').trim()).filter(Boolean))].slice(0, 5);
}
function demoAiModels(m) {
  return [...new Set((Array.isArray(m.models) ? m.models : String(m.model || '').split(',')).map((x) => String(x || '').trim()).filter(Boolean))].slice(0, 4);
}
function demoAiEntry(m, old, i) {
  const src = m.orig !== undefined && m.orig !== null && old[m.orig] ? old[m.orig] : old[i];
  const oldKeys = src && src.provider === m.provider ? demoAiKeys(src) : [];
  const keys = Array.isArray(m.keys) ? m.keys.map((k) => (k && k.key ? k.key : k && k.keep !== undefined ? oldKeys[k.keep] : '')) : m.apiKey ? [m.apiKey] : oldKeys;
  const apiKeys = demoAiKeys({ apiKeys: keys });
  if (!apiKeys.length) return null;
  const models = Array.isArray(m.models) ? demoAiModels({ models: m.models }) : demoAiModels({ model: m.model });
  return { provider: m.provider, endpoint: m.endpoint || '', apiKeys, apiKey: apiKeys[0], models, model: models[0] || '' };
}
function demoAiMask(m) {
  const keys = demoAiKeys(m);
  const models = demoAiModels(m);
  return { provider: m.provider, model: models[0] || '', models, endpoint: m.endpoint || '', hasKey: keys.length > 0, keyHint: keys.length ? '••••' + keys[0].slice(-4) : '', keys: keys.map((k) => '••••' + k.slice(-4)), defaultModel: '', exhausted: [] };
}
function demoAiTest(m) {
  if (!m) return { success: false, message: '沒有這個模型' };
  const models = demoAiModels(m).length ? demoAiModels(m) : ['預設模型'];
  const results = [];
  models.forEach((model) => demoAiKeys(m).forEach((k, ki) => results.push({ ok: true, model: /embed/i.test(model) ? model + '（向量）' : model, keyNo: ki + 1, ms: 300 + results.length * 20 })));
  return { success: true, results, reply: '成功', ms: results[0].ms, model: results[0].model, provider: m.provider };
}

function demoBotApi(action, params, db) {
  const b = demoBotState(db);
  const save = () => saveDemoDB(db);
  const nowStr = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  const masked = () => b.ai.map((m, i) => Object.assign(demoAiMask(m), { name: m.name || '', uses: m.uses || (i === 0 ? ['all'] : []) }));
  switch (action) {
    case 'botGetSettings':
      return {
        success: true, cs: demoBotCs(b), general: b.general, ai: masked(),
        aiProviders: { gemini: { name: 'Gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' }, claude: { name: 'Claude', endpoint: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-5' }, openai: { name: 'OpenAI 相容', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini' } },
        aiFeatures: { all: '整個系統', cs: 'LINE 機器人（含網站客服視窗）', copy: 'AI 文案', staff: '小助理（員工助理）', vector: '向量', check: '回覆檢查（客服回覆前核對知識庫）' }, aiRounds: b.aiRounds || 6,
        aiUsing: b.ai.length ? { source: 'bot', name: b.ai[0].provider, model: b.ai[0].model || 'default', count: b.ai.length } : null,
        search: b.search || { mode: 'vector', threshold: 0.6, topK: 6, embedProvider: 'auto' }, keys: { cs: { has: !!b.key, hint: b.key ? '••••' + b.key.slice(-4) : '', shared: false }, staff: { has: !!b.staffKey, hint: b.staffKey ? '••••' + b.staffKey.slice(-4) : '', shared: false } }, csProductFields: DEMO_CS_FIELDS, gasUrl: '', kbCount: b.kb.length, pauses: b.pauses, topicDefaults: DEMO_BOT_TOPICS,
      };
    case 'botNotifyTest':
      return { success: false, message: '示範模式不會真的推播 LINE' };
    case 'botSaveSettings': {
      if (params.groundCheck !== undefined && !params.cs) b.cs = Object.assign({}, b.cs, { groundCheck: params.groundCheck === true });
      if (params.cs) {
        const t = {};
        (params.cs.topics || []).forEach((x) => (t[x.key] = { on: x.on === true, words: x.words, ask: x.ask, askPos: x.askPos }));
        b.cs = Object.assign({}, b.cs, params.cs, { topics: t });
      }
      if (params.general) b.general = Object.assign({}, b.general, params.general);
      if (params.search) b.search = Object.assign({ mode: 'vector', threshold: 0.6, topK: 6, embedProvider: 'auto' }, b.search, params.search);
      save();
      return { success: true };
    }
    case 'botSaveAi': {
      const taken = {};
      const old = b.ai;
      b.ai = (params.models || []).slice(0, 8).map((m, i) => { const e = demoAiEntry(m, old, i); return e && Object.assign(e, { name: m.name || '', uses: (m.uses || []).filter((u) => !taken[u] && (taken[u] = true)) }); }).filter(Boolean);
      if (params.maxRounds) b.aiRounds = Math.min(12, Math.max(1, Number(params.maxRounds) || 6));
      save();
      return { success: true, ai: masked() };
    }
    case 'botTestAi':
      return demoAiTest(b.ai[params.index || 0]);
    case 'botKbList':
      return { success: true, items: b.kb.map((k, i) => Object.assign({ RowIndex: i + 2, BigCategory: '', Topic: '', Notes: '', HasVector: false }, k, { audience: k.audience || ['cs', 'staff'] })), embed: b.ai.some((m) => m.provider !== 'claude') ? { provider: 'gemini', model: 'gemini-embedding-001', dim: 256 } : null, categories: [...new Set(b.kb.map((k) => k.BigCategory).filter(Boolean))], pendingVectors: b.kb.filter((k) => !k.HasVector).length };
    case 'botKbEmbed':
      b.kb.forEach((k) => (k.HasVector = true));
      save();
      return { success: true, embedded: 0, next: 0, total: 0, remaining: 0, done: true };
    case 'botKbSave': {
      const row = { BigCategory: params.bigCategory || '', Topic: params.topic || '', Notes: params.notes || '', HasVector: false, ID: params.id || (b.kb.reduce((m, k) => Math.max(m, k.ID), 0) + 1), Type: params.type, Title: params.title || String(params.question || params.content).slice(0, 40), Question: params.question || '', Content: params.content, Tags: params.tags || '', Source: params.source || '', IsActive: params.isActive !== false, UpdatedAt: nowStr() };
      const idx = b.kb.findIndex((k) => k.ID === params.id);
      row.audience = params.audience !== undefined ? params.audience.filter((x) => x === 'cs' || x === 'staff') : idx > -1 ? b.kb[idx].audience || ['cs', 'staff'] : ['cs', 'staff'];
      row.images = params.images !== undefined ? params.images : idx > -1 ? b.kb[idx].images || [] : [];
      if (idx > -1) b.kb[idx] = row;
      else b.kb.push(row);
      save();
      return { success: true };
    }
    case 'botKbImageUpload':
      return { success: true, id: 'demoimage' + Math.random().toString(36).slice(2, 12), name: params.filename || 'image' };
    case 'botLeads':
      b.leads = b.leads || [{ id: 1, time: nowStr(), channel: 'web', userId: 'V1', name: '王小明（示範）', company: '甲公司', phone: '0912-345-678', email: 'ming@example.com', note: '想了解 AOI 相機選型', source: 'form' }];
      return { success: true, leads: b.leads.slice().reverse(), total: b.leads.length };
    case 'botLeadDelete':
      b.leads = (b.leads || []).filter((l) => !(params.ids || []).includes(l.id));
      save();
      return { success: true, deleted: 1 };
    case 'getNameCards':
    case 'cardUpdate':
    case 'cardToCustomer':
    case 'cardDelete': {
      // 示範：兩張名片，可以編輯 / 登入 / 刪除
      b.nameCards = b.nameCards || [
        { id: 1, status: 'pending', time: nowStr(), batch: '示範展會', confidence: 'high', name: '王小明', title: '採購經理', company: '示範科技股份有限公司', phone: '0912-345-678', companyPhone: '02-2299-5111', fax: '', email: 'ming@example.com', address: '新北市新莊區五權一路13號', taxId: '', website: 'www.example.com', note: '', result: '' },
        { id: 2, status: 'pending', time: nowStr(), batch: '示範展會', confidence: 'low', name: '陳小姐', title: '', company: '', phone: '0922-111-222', companyPhone: '', fax: '', email: '', address: '', taxId: '', website: '', note: '', result: '' },
      ];
      const card = b.nameCards.find((c) => c.id === Number(params.id));
      if (action !== 'getNameCards' && !card) return { success: false, message: '找不到這張名片' };
      if (action === 'cardUpdate') Object.assign(card, params.fields || {});
      if (action === 'cardDelete') b.nameCards = b.nameCards.filter((c) => c !== card);
      if (action === 'cardToCustomer') {
        if (params.company) card.company = params.company;
        if (!card.company) return { success: false, needCompany: true, message: '名片上沒有公司名稱' };
        card.status = 'saved';
        card.result = '新增客戶 ' + card.company;
        save();
        return { success: true, kind: 'newCustomer', company: card.company, result: card.result };
      }
      save();
      return { success: true, cards: b.nameCards, pending: b.nameCards.filter((c) => c.status === 'pending').length, saved: b.nameCards.filter((c) => c.status === 'saved').length };
    }
    case 'cardCompanies': {
      // 示範：同一家公司兩位同事收到的名片
      const g = { key: '示範科技', company: '示範科技股份有限公司', names: ['示範科技股份有限公司', '示範科技公司'], customer: '', prospect: '示範科技股份有限公司', count: 2, lastTime: nowStr(), collectors: [{ owner: 'demo', name: '示範業務', count: 1, mine: true }, { owner: 'amy', name: 'Amy', count: 1, mine: false }],
        people: [
          { id: 1, name: '王小明', title: '採購經理', phone: '0912-345-678', companyPhone: '02-2299-5111', email: 'ming@example.com', ownerName: '示範業務', mine: true, time: nowStr(), batch: '示範展會', status: 'pending', result: '' },
          { id: 9, name: '林工程師', title: '設備工程', phone: '', companyPhone: '', email: 'lin@example.com', ownerName: 'Amy', mine: false, time: nowStr(), batch: '拜訪', status: 'saved', result: '新增聯絡窗口' },
        ] };
      const want = String(params.company || '');
      return { success: true, companies: !want || /示範科技/.test(want) ? [g] : [], total: 1 };
    }
    case 'botAlerts':
    case 'botAlertAck': {
      // 示範：有一位 LINE 客人在等專人，按「我已處理」就消失
      b.alerts = b.alerts || [{ type: 'csHandoff', id: 'Udemo0000001', channel: 'line', title: '🛎️ 客人找真人：陳先生（示範）', content: '客人說：我想問 AOI 相機的報價，請專人聯絡我', at: Date.now() - 3 * 60000 }];
      if (action === 'botAlertAck') b.alerts = b.alerts.filter((a) => !(a.type === params.type && a.id === params.id));
      save();
      return { success: true, alerts: b.alerts, canAck: true, now: Date.now() };
    }
    case 'botKbImport': {
      let id = b.kb.reduce((m, k) => Math.max(m, k.ID), 0);
      (params.rows || []).forEach((r) => b.kb.push({ ID: ++id, Type: 'doc', Title: r.title, Question: '', Content: r.content, Tags: '', Source: r.source || '', IsActive: true, UpdatedAt: nowStr(), audience: (params.audience || ['cs', 'staff']).filter((x) => x === 'cs' || x === 'staff') }));
      save();
      return { success: true, count: (params.rows || []).length };
    }
    case 'botKbDocSave': {
      const title = String(params.title || '').trim();
      const chunks = (params.chunks || []).filter((c) => c && String(c.content || '').trim());
      if (!title) return { success: false, message: '請填文件名稱' };
      if (!chunks.length) return { success: false, message: '沒有可儲存的內容' };
      const key = params.key || 'doc-' + Date.now();
      b.kb = b.kb.filter((k) => !(k.Type === 'doc' && (k.FileName === key || (!k.FileName && k.Source === key))));
      let id = b.kb.reduce((m, k) => Math.max(m, k.ID), 0);
      chunks.forEach((c, i) =>
        b.kb.push({
          ID: ++id, Type: 'doc', Title: c.title ? `${title}（${i + 1}/${chunks.length}）｜${c.title}` : chunks.length > 1 ? `${title}（${i + 1}/${chunks.length}）` : title, Question: '', Content: c.content, Tags: params.tags || '',
          Source: title, IsActive: params.isActive !== false, UpdatedAt: nowStr(), BigCategory: params.bigCategory || '', Topic: params.topic || '', Notes: params.notes || '', HasVector: false,
          Overlap: c.overlap || 0, ChunkSize: params.chunkSize || 500, SortOrder: i + 1, FileName: key, audience: (params.audience || ['cs', 'staff']).filter((x) => x === 'cs' || x === 'staff'),
        })
      );
      save();
      return { success: true, key, count: chunks.length, embedded: 0, embedError: '' };
    }
    case 'botKbAiSplit': {
      const text = String(params.text || '').trim();
      if (!text) return { success: false, message: '請先貼上文件內容' };
      const parts = text.split(/\n{2,}/).filter(Boolean);
      return { success: true, chunks: parts.map((p, i) => ({ text: p + (i < parts.length - 1 ? '\n\n' : ''), title: '（示範）小標 ' + (i + 1) })), model: 'gemini-3.8-flash', name: '示範', units: parts.length };
    }
    case 'botKbSetAudience': {
      const ids = params.ids || [];
      if (!ids.length) return { success: false, message: '沒有選任何項目' };
      const audience = (params.audience || []).filter((x) => x === 'cs' || x === 'staff');
      b.kb.forEach((k) => ids.includes(k.ID) && (k.audience = audience));
      save();
      return { success: true, count: ids.length, audience };
    }
    case 'botKbDelete': {
      const before = b.kb.length;
      b.kb = b.kb.filter((k) => !(params.ids || []).includes(k.ID) && !(params.source && k.Source === params.source));
      save();
      return { success: true, deleted: before - b.kb.length };
    }
    case 'botGenKey': {
      const field = params.role === 'staff' ? 'staffKey' : 'key';
      b[field] = Array.from({ length: 64 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
      save();
      return { success: true, key: b[field], keyHint: '••••' + b[field].slice(-4), role: params.role === 'staff' ? 'staff' : 'cs' };
    }
    case 'botRevealKey': {
      const k = params.role === 'staff' ? b.staffKey : b.key;
      return k ? { success: true, key: k } : { success: false, message: '還沒有產生這把金鑰' };
    }
    case 'botCsPreview': {
      const s = b.cs.sources || {};
      const counts = {};
      b.kb.forEach((k) => {
        const name = k.Type === 'doc' ? '文件' : '常見問題';
        if (k.IsActive !== false && (k.Type === 'doc' ? s.docs !== false : s.qa !== false)) counts[name] = (counts[name] || 0) + 1;
      });
      return { success: true, total: Object.values(counts).reduce((a, c) => a + c, 0), counts, sampleProducts: [], productFields: s.productFields || [], blocked: ['產品底價、供應商、產品備註', '客戶資料、聯絡窗口、聯繫紀錄與追蹤', '案件與評估、報價', '員工、帳號與權限', '員工助理的記憶與對話', '其他試算表分頁'] };
    }
    case 'botConversations': {
      const groups = {};
      b.messages.forEach((m) => {
        const g = (groups[m.UserId] = groups[m.UserId] || { id: m.UserId, name: m.Name, channel: m.Channel, count: 0, lastAt: '', lastText: '', lastRole: '', topic: '' });
        g.count++;
        g.lastAt = m.Time;
        g.lastText = m.Text.slice(0, 80);
        g.lastRole = m.Role;
        if (m.Name) g.name = m.Name;
      });
      const paused = {};
      b.pauses.forEach((p) => (paused[p.id] = true));
      const list = Object.values(groups).map((g) => Object.assign(g, { paused: !!paused[g.id] })).sort((x, y) => String(y.lastAt).localeCompare(String(x.lastAt)));
      return { success: true, conversations: list, pauses: b.pauses, total: b.messages.length, max: 4000 };
    }
    case 'botThread':
      return { success: true, messages: b.messages.filter((m) => m.UserId === params.userId).map((m) => ({ id: m.ID, time: m.Time, channel: m.Channel, name: m.Name, role: m.Role, text: m.Text, topic: '' })), paused: b.pauses.some((p) => p.id === params.userId) };
    case 'botHumanReply':
      if (params.userId.charAt(0) !== 'V') return { success: false, message: 'LINE 客人請到 LINE 官方帳號後台回覆' };
      b.messages.push({ ID: b.messages.length + 1, Time: nowStr(), Channel: 'web', UserId: params.userId, Name: '', Role: 'human', Text: params.text });
      save();
      return { success: true };
    case 'botResume':
      b.pauses = b.pauses.filter((p) => p.id !== params.userId);
      save();
      return { success: true, pauses: b.pauses };
    case 'botTestToken':
      return { success: false, message: '示範模式沒有機器人伺服器，無法測試聊天' };
    case 'botCsTest':
      return { success: false, message: '示範模式沒有機器人伺服器，無法測試對外客服' };
    case 'botClear': {
      const o = params.options || {};
      const counts = { messages: o.messages ? b.messages.length : 0, memos: 0, pauses: b.pauses.length };
      if (!params.dryRun) {
        if (o.messages) b.messages = o.target ? b.messages.filter((m) => m.UserId !== o.target) : [];
        if (o.pauses) b.pauses = o.target ? b.pauses.filter((p) => p.id !== o.target) : [];
        save();
      }
      return { success: true, dryRun: !!params.dryRun, counts };
    }
  }
  return null;
}

// ---- 示範模式的員工助理（資料存在本機）----
const DEMO_STAFF_CATS = ['稱呼與職務', '負責的工作', '工作習慣', '回覆偏好', '客戶與專案', '產品與規格', '公司規定', '其他'];
const DEMO_BLOCKS = [
  { key: 'products', label: '產品與詢價（產品搜尋、選型計算、報價系統）' },
  { key: 'cases', label: '案件管理' },
  { key: 'customers', label: '客戶與行事曆（客戶、聯絡人、聯繫紀錄）' },
  { key: 'files', label: '檔案製作（評估報告、行銷宣傳）' },
  { key: 'copy', label: '文案製作' },
  { key: 'bot', label: 'BOT 設定（客服機器人、員工助理）' },
];

function demoStaffState(db) {
  const b = demoBotState(db);
  if (!b.staff) {
    b.staff = {
      config: { enabled: false, welcome: '', pendingText: '', prompt: '', webEnabled: true, hidePrice: false, ceiling: { products: 'edit', cases: 'edit', customers: 'edit' }, writes: ['addMemo', 'logFollowUp', 'updateCustomer', 'addCustomer', 'createCase', 'updateCaseStatus', 'updateCase', 'addContact', 'addPriceRecord', 'addProduct', 'updateProduct', 'createInquiryDraft', 'saveCopyPost', 'addEvent', 'addTodo', 'completeTodo', 'deleteCustomer', 'deleteContact', 'deleteCase', 'deleteProduct', 'deletePriceRecord', 'deleteCopyPost', 'deleteEvent', 'deleteTodo', 'deleteMemo', 'remember'], push: { enabled: false, hour: 8, last: '' }, memory: { enabled: true, maxItems: 30, confirm: true, canShared: false, auto: false, autoEvery: 6 } },
      members: [
        { LineUserId: 'U' + 'a'.repeat(32), DisplayName: '王小明', PictureUrl: '', Status: '待開通', Role: 'viewer', PermsObj: {}, LinkedUsername: '', LinkedName: '', Note: '', PushDaily: false, IsFollowing: true, FollowedAt: '2026-11-04 09:00:00', LastSeenAt: '2026-11-04 09:00:00', ApprovedBy: '' },
        { LineUserId: 'U' + 'b'.repeat(32), DisplayName: '李小華', PictureUrl: '', Status: '已開通', Role: 'limited', PermsObj: { cases: 'edit', customers: 'view' }, LinkedUsername: 'a', LinkedName: 'A', Note: 'FAE', PushDaily: true, IsFollowing: true, FollowedAt: '2026-10-20 10:00:00', LastSeenAt: '2026-11-03 17:20:00', ApprovedBy: 'Admin' },
      ],
      memory: [{ id: 1, scope: 'all', owner: '', category: '公司規定', content: '公司上班時間是 9:00–18:00', importance: 5, updatedAt: '2026-11-01 10:00:00' }],
    };
  }
  return b.staff;
}

function demoStaffApi(action, params, db) {
  const st = demoStaffState(db);
  const save = () => saveDemoDB(db);
  const nowStr = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  switch (action) {
    case 'botGetStaff':
      return {
        success: true, config: st.config, members: st.members, accounts: (db.users || []).map((u) => ({ username: u.Username, name: u.DisplayName || u.Username })),
        me: '0000', canLinkOthers: true, memory: st.memory, memoryCategories: DEMO_STAFF_CATS, blocks: DEMO_BLOCKS,
        writes: [{ key: 'addMemo', label: '新增備忘錄' }, { key: 'logFollowUp', label: '記錄追蹤 / 改下次追蹤' }, { key: 'updateCustomer', label: '修改客戶資料' }, { key: 'addCustomer', label: '新增客戶' }, { key: 'createCase', label: '建立案件' }, { key: 'updateCaseStatus', label: '修改案件狀態 / 緊急程度' }, { key: 'updateCase', label: '修改案件內容（聯絡人 / 需求說明 / 評估結果…）' }, { key: 'addContact', label: '新增客戶聯絡窗口' }, { key: 'addPriceRecord', label: '記錄報價（價格紀錄）' }, { key: 'addProduct', label: '新增產品' }, { key: 'updateProduct', label: '修改產品資料' }, { key: 'createInquiryDraft', label: '建立詢價信 Gmail 草稿（不會寄出）' }, { key: 'saveCopyPost', label: '儲存文案草稿' }, { key: 'addEvent', label: '新增行事曆行程（自己的）' }, { key: 'addTodo', label: '新增工作清單項目（自己的）' }, { key: 'completeTodo', label: '完成 / 重開工作清單項目（自己的）' }, { key: 'deleteCustomer', label: '🗑️ 刪除客戶（網站帳號有刪除權限才能用）' }, { key: 'deleteContact', label: '🗑️ 刪除客戶聯絡窗口' }, { key: 'deleteCase', label: '🗑️ 刪除案件' }, { key: 'deleteProduct', label: '🗑️ 刪除產品' }, { key: 'deletePriceRecord', label: '🗑️ 刪除報價紀錄' }, { key: 'deleteCopyPost', label: '🗑️ 刪除文案' }, { key: 'deleteEvent', label: '🗑️ 刪除行事曆行程（自己的）' }, { key: 'deleteTodo', label: '🗑️ 刪除工作清單項目（自己的）' }, { key: 'deleteMemo', label: '🗑️ 刪除備忘錄（自己的）' }, { key: 'remember', label: '記住（長期記憶）' }],
      };
    case 'botSaveStaff': {
      const c = params.config || {};
      st.config = Object.assign({}, st.config, c, { push: Object.assign({}, st.config.push, c.push || {}), memory: Object.assign({}, st.config.memory, c.memory || {}) });
      save();
      return { success: true, config: st.config };
    }
    case 'botMemberSave': {
      const m = st.members.find((x) => x.LineUserId === params.lineUserId);
      if (!m) return { success: false, message: '找不到這位成員' };
      if (params.role === 'limited' && !Object.keys(params.perms || {}).length) return { success: false, message: '「特定」至少要開放一個功能區塊' };
      if (params.status !== undefined) m.Status = params.status;
      if (params.role !== undefined) {
        m.Role = params.role;
        m.PermsObj = params.role === 'limited' ? params.perms : {};
      }
      if (params.linkedUsername !== undefined) m.LinkedUsername = params.linkedUsername;
      if (params.pushDaily !== undefined) m.PushDaily = params.pushDaily;
      if (params.note !== undefined) m.Note = params.note;
      save();
      return { success: true };
    }
    case 'botMemberRemove':
      st.members = st.members.filter((x) => x.LineUserId !== params.lineUserId);
      save();
      return { success: true };
    case 'botMemorySave': {
      const d = params.data || {};
      if (!String(d.content || '').trim()) return { success: false, message: '記憶內容不能空白' };
      if (st.memory.some((m) => m.content === d.content && m.scope === d.scope)) return { success: true, result: { duplicate: true } };
      st.memory.push({ id: st.memory.reduce((n, m) => Math.max(n, m.id), 0) + 1, scope: d.scope === 'all' ? 'all' : 'user', owner: '0000', category: d.category || '其他', content: d.content, importance: d.importance || 3, updatedAt: nowStr() });
      save();
      return { success: true, result: { id: 1 } };
    }
    case 'botMemoryDelete':
      st.memory = st.memory.filter((m) => !(params.ids || []).includes(m.id));
      save();
      return { success: true, deleted: 1 };
    case 'botPushNow':
      return { success: false, message: '示範模式沒有機器人伺服器' };
    case 'botAssistInfo':
      return { success: true, enabled: st.config.enabled && st.config.webEnabled, reason: !st.config.enabled ? '員工助理還沒有啟用' : !st.config.webEnabled ? '網站智能助理沒有開放' : '' };
    case 'botAssist': {
      // 示範模式沒有 AI：只示範畫面流程（提出修改 → 確認）
      if (params.reset) return { success: true, reply: '', choices: [], pending: null };
      if (params.confirm === true) return { success: true, reply: '✅ 已寫入（1 項）\n📝 新增備忘錄：示範', choices: [], pending: null };
      if (params.confirm === false) return { success: true, reply: '好的，已取消，沒有寫入任何資料。', choices: [], pending: null };
      if (/記/.test(params.text || '')) return { success: true, reply: '已整理好，請確認：\n\n📝 等你確認後才會寫入：\n📝 新增備忘錄：示範', choices: [], pending: { token: 'demo123456', summary: '📝 新增備忘錄：示範' } };
      return { success: true, reply: '（示範模式，沒有接 AI）你說：' + params.text, choices: ['今天要追蹤誰', '進行中案件'], pending: null };
    }
  }
  return null;
}

// ---- 示範模式的文案製作（資料存在本機）----
function demoCopyApi(action, params, db) {
  if (!db.copy) db.copy = { posts: [], library: [], style: { profile: '', enabled: true, updatedAt: '' }, models: [] };
  const c = db.copy;
  const save = () => saveDemoDB(db);
  const nowStr = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  const nextId = (list) => list.reduce((n, x) => Math.max(n, x.id), 0) + 1;
  const providers = { gemini: { name: 'Gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' }, claude: { name: 'Claude', endpoint: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-5' }, openai: { name: 'OpenAI 相容', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini' } };
  const masked = () => c.models.map(demoAiMask);
  switch (action) {
    case 'copyGetData':
      return {
        success: true, posts: c.posts.slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))), total: c.posts.length, library: c.library, style: c.style,
        models: masked(), providers, aiReady: c.models.length > 0, usingBotModels: false, botAvailable: true, today: new Date().toISOString().slice(0, 10),
      };
    case 'copySavePost': {
      const p = params.post || {};
      if (!String(p.content || '').trim() && !String(p.topic || '').trim()) return { success: false, message: '主題與內文都是空的' };
      const row = Object.assign({ liked: false, created_by: '示範', created_at: nowStr() }, p, { updated_at: nowStr() });
      const i = c.posts.findIndex((x) => x.id === params.id);
      if (params.id && i < 0) return { success: false, message: '找不到這篇文案（可能已被刪除）' };
      if (i > -1) c.posts[i] = Object.assign({}, c.posts[i], row, { id: params.id });
      else {
        row.id = nextId(c.posts);
        c.posts.push(row);
      }
      save();
      return { success: true, id: i > -1 ? params.id : row.id };
    }
    case 'copySetLiked': {
      const x = c.posts.find((q) => q.id === params.id);
      if (!x) return { success: false, message: '找不到這篇文案' };
      x.liked = params.liked === true;
      x.updated_at = nowStr();
      save();
      return { success: true };
    }
    case 'copyDeletePost':
      c.posts = c.posts.filter((x) => x.id !== params.id);
      save();
      return { success: true };
    case 'copySaveLib': {
      const it = params.item || {};
      if (!it.name || !it.text) return { success: false, message: '名稱與內容不能空白' };
      const i = c.library.findIndex((x) => x.id === params.id);
      if (i > -1) c.library[i] = Object.assign({}, c.library[i], it);
      else c.library.push(Object.assign({ id: nextId(c.library) }, it));
      save();
      return { success: true };
    }
    case 'copyToggleLib': {
      const x = c.library.find((q) => q.id === params.id);
      if (x) x.enabled = params.enabled === true;
      save();
      return { success: true };
    }
    case 'copyDeleteLib':
      c.library = c.library.filter((x) => x.id !== params.id);
      save();
      return { success: true };
    case 'copyImport': {
      let data;
      try {
        data = JSON.parse(params.json);
      } catch (e) {
        return { success: false, message: '檔案不是正確的 JSON' };
      }
      let n = 0;
      if (Array.isArray(data)) {
        data.filter((p) => p && (p.content || p.topic)).forEach((p) => {
          c.posts.push({ id: nextId(c.posts), platform: p.platform || 'Threads', topic: p.topic || '', keywords: p.keywords || '', tone: p.tone || '', marketing: p.marketing || [], event: { schedule: [{ date: '', time: '' }] }, content: p.content || '', note: p.note || '', status: p.status || 'draft', scheduled_for: p.when || '', liked: false, created_by: '示範', created_at: nowStr(), updated_at: nowStr() });
          n++;
        });
        save();
        return n ? { success: true, message: '已匯入 ' + n + ' 篇文案', count: n } : { success: false, message: '檔案裡沒有可匯入的文案' };
      }
      [['prompts', 'prompt'], ['styles', 'style'], ['endings', 'ending']].forEach(([k, kind]) => {
        (data[k] || []).forEach((it) => {
          if (!it || !it.name || !it.text || c.library.some((l) => l.kind === kind && l.name === it.name)) return;
          c.library.push({ id: nextId(c.library), kind, name: it.name, text: it.text, platform: it.platform || '', enabled: true });
          n++;
        });
      });
      save();
      return n ? { success: true, message: '已匯入 ' + n + ' 個素材', count: n } : { success: false, message: '沒有新的素材可匯入（名稱相同的會略過）' };
    }
    case 'copySaveStyle':
      if (params.profile !== undefined) c.style.profile = params.profile;
      if (params.enabled !== undefined) c.style.enabled = params.enabled;
      c.style.updatedAt = nowStr();
      save();
      return { success: true, style: c.style };
    case 'copySaveModels':
      c.models = (params.models || []).map((m, i) => demoAiEntry(m, c.models, i)).filter(Boolean);
      save();
      return { success: true, models: masked() };
    case 'copyTestModel':
      return demoAiTest(c.models[params.index || 0]);
    case 'copyGenerate':
      if (!c.models.length) return { success: false, message: '還沒有設定 AI 模型' };
      // 示範模式沒有 AI：回傳固定的假內容，只示範畫面流程
      return { success: true, text: '（示範）版本一\n=====\n（示範）版本二\n=====\n（示範）版本三', model: 'Demo／demo', failures: [] };
  }
  return null;
}

function demoAdminAccess() {
  const blocks = {};
  ['products', 'cases', 'customers', 'files', 'copy', 'bot'].forEach((b) => (blocks[b] = 'edit'));
  return { role: 'admin', roleLabel: '系統管理員', blocks, canDelete: true, isAdmin: true };
}

function handleDemoApi(action, params) {
  const db = loadDemoDB();

  switch (action) {
    case 'login': {
      if (params.username === '0000' && params.password === '0000') {
        // 示範模式也模擬「記住這台裝置」，方便測試免密碼自動登入的畫面效果（裝置清單存在本機瀏覽器）
        if (params.deviceId) {
          db.devices = db.devices || [];
          const exist = db.devices.find((d) => d.DeviceId === params.deviceId);
          if (exist) exist.DeviceLabel = params.deviceLabel || exist.DeviceLabel;
          else db.devices.push({ DeviceId: params.deviceId, Username: '0000', DeviceLabel: params.deviceLabel || '', TokenHash: 'demo-device-token', CreatedDate: new Date().toISOString().slice(0, 10), LastSeenDate: new Date().toISOString().slice(0, 10) });
          saveDemoDB(db);
        }
        return { success: true, token: 'demo-token', username: '0000', displayName: '0000（示範帳號）', role: 'admin', access: demoAdminAccess(), deviceToken: params.deviceId ? 'demo-device-token' : undefined };
      }
      return { success: false, message: '示範模式僅接受帳密 0000 / 0000' };
    }

    case 'requestPasswordReset':
      return { success: true, message: '示範模式：正式環境會把臨時密碼寄到該帳號登記的 Email（沒登記 Email 則通知管理員）。' };

    case 'getResetSettings':
      return { success: true, admins: [{ username: '0000', name: '0000（示範帳號）', hasEmail: true }], selected: [] };

    case 'saveResetSettings':
      return { success: true, selected: params.usernames || [] };

    case 'resumeSession': {
      const device = (db.devices || []).find((d) => d.DeviceId === params.deviceId && d.TokenHash === params.deviceToken);
      if (!device) return { success: false, message: '這台裝置的登入紀錄已被移除，請重新輸入帳密登入' };
      return { success: true, token: 'demo-token', username: '0000', displayName: '0000（示範帳號）', role: 'admin' };
    }

    case 'logoutDevice': {
      db.devices = (db.devices || []).filter((d) => d.DeviceId !== params.deviceId);
      saveDemoDB(db);
      return { success: true };
    }

    case 'getLoginOverview':
      return {
        success: true,
        devices: (db.devices || []).map((x, i) => ({ RowIndex: i, Username: x.Username, DisplayName: '示範帳號', DeviceLabel: x.DeviceLabel, LoginTime: x.CreatedDate, LastSeenTime: x.LastSeenDate, IsCurrent: i === 0 })),
        keep: 20,
        logCount: 0,
      };

    case 'dbStatus':
    case 'dbTrim': {
      const sheets = [['Products', 1800, 25, 1990], ['Customers', 120, 16, 1000], ['ContactLogs', 400, 7, 1000], ['Cases', 40, 20, 1000], ['Users', 3, 7, 1000]].map(([name, d, cols, maxRows]) => ({ name, dataRows: d, maxRows, maxCols: cols, cells: maxRows * cols, releasable: Math.max(0, maxRows - (d + 21)) * cols }));
      const total = sheets.reduce((a, s) => a + s.cells, 0);
      return { success: true, sheets, totalCells: total, limit: 10000000, percent: Math.round(total / 100) / 100, releasable: sheets.reduce((a, s) => a + s.releasable, 0), released: 0, trimmedSheets: 0 };
    }

    case 'getLoginLogs':
      return { success: true, logs: [], summary: [] };

    case 'getApiLogs': {
      // API 紀錄的示範資料（不會真的記錄，示範模式沒有 API 金鑰呼叫）
      const t = new Date().toISOString().slice(0, 10);
      const logs = [
        { Time: t + ' 10:32', Username: 'muse', DisplayName: '小奧（同事的 AI）', Action: 'prospectImport', Block: 'prospects', Level: '新增修改', Result: '成功', Message: '', Params: 'rows：5 筆（示範精密 等）；source=小奧每日搜尋', Count: '新增 4、略過 1', Ms: 2310, Via: '內容' },
        { Time: t + ' 10:30', Username: 'muse', DisplayName: '小奧（同事的 AI）', Action: 'prospectImportCheck', Block: 'prospects', Level: '讀取', Result: '成功', Message: '', Params: 'rows：5 筆（示範精密 等）', Count: '回傳 5 筆', Ms: 1180, Via: '網址' },
        { Time: t + ' 10:28', Username: 'muse', DisplayName: '小奧（同事的 AI）', Action: 'searchProducts', Block: 'products', Level: '讀取', Result: '被擋下', Message: '🔐 這個帳號的 API 權限沒有開放「產品搜尋」', Params: 'keyword=線掃相機', Count: '', Ms: 95, Via: '內容' },
        { Time: t + ' 09:05', Username: '', DisplayName: '', Action: 'getCustomers', Block: 'customers', Level: '讀取', Result: '金鑰錯誤', Message: 'API 金鑰錯誤或已停用（請到網站「個人資料」重新產生）', Params: '', Count: '', Ms: 40, Via: '內容' },
      ];
      const shown = logs.filter((l) => (!params.result || l.Result === params.result) && (!params.level || l.Level === params.level) && (!params.username || l.Username === params.username) && (!params.keyword || JSON.stringify(l).toLowerCase().includes(String(params.keyword).toLowerCase())));
      const sum = {};
      shown.forEach((l) => {
        const s = sum[l.Username] || (sum[l.Username] = { Username: l.Username, DisplayName: l.DisplayName, Calls: 0, Writes: 0, Fails: 0, Last: l.Time });
        s.Calls++;
        if (l.Result === '成功' && l.Level !== '讀取') s.Writes++;
        if (l.Result !== '成功') s.Fails++;
      });
      return { success: true, isAdmin: true, logs: shown, summary: Object.values(sum), total: logs.length, keep: 5000, truncated: false };
    }

    case 'clearApiLogs':
    case 'setApiLogKeep':
      return { success: true, deleted: 0, keep: params.keep || 5000 };

    case 'forceLogout':
    case 'clearLoginLogs':
    case 'setLoginKeep':
      return { success: true, count: 0, deleted: 0, keep: params.keep || 20, logCount: 0 };

    case 'getProfile':
      return { success: true, profile: Object.assign({ Username: '0000', DisplayName: '0000（示範帳號）', Role: 'admin', Phone: '', Email: '', Birthday: '' }, db.profile || {}) };

    case 'updateProfile':
      db.profile = { DisplayName: params.displayName, Phone: params.phone || '', Email: params.email || '', Birthday: params.birthday || '' };
      saveDemoDB(db);
      return { success: true, displayName: params.displayName };

    case 'changePassword':
      return { success: true };

    case 'getDevices':
      return { success: true, devices: (db.devices || []).map((d, i) => Object.assign({ RowIndex: i }, d)) };

    case 'removeDevice': {
      db.devices = (db.devices || []).filter((_, i) => i !== params.rowIndex);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 產品 CRUD ----------------
    case 'searchProducts': {
      const keyword = (params.keyword || '').toLowerCase();
      const products = db.products
        .filter((p) => !keyword || Object.values(p).join(' ').toLowerCase().includes(keyword))
        .map((p) => Object.assign({}, p, { InquiryCount: db.priceHistory.filter((h) => h.ProductInternalModel === p.InternalModel).length }));
      return { success: true, products };
    }

    case 'getProduct': {
      const product = db.products.find((p) => p.InternalModel === params.internalModel);
      if (!product) return { success: false, message: '查無此產品' };
      const compatibleProducts = db.products.filter((p) => p.CompatibleGroup === product.CompatibleGroup && p.InternalModel !== product.InternalModel);
      const history = db.priceHistory
        .map((h, i) => Object.assign({ RowIndex: i }, h))
        .filter((h) => h.ProductInternalModel === params.internalModel)
        .sort((a, b) => new Date(b.Date) - new Date(a.Date));
      return { success: true, product, compatibleProducts, priceHistory: history, lastPrice: history[0] || null };
    }

    case 'addProduct': {
      if (db.products.some((p) => p.InternalModel === params.internalModel)) {
        return { success: false, message: '此內部型號已存在，如要修改請用「修改」功能' };
      }
      db.products.push({
        InternalModel: params.internalModel,
        SupplierModel: params.supplierModel || '',
        Supplier: params.supplier || '',
        SupplierContact: params.supplierContact || '',
        SupplierContactEmail: params.supplierContactEmail || '',
        Origin: params.origin || '',
        Category: params.category || '',
        CompatibleGroup: params.compatibleGroup || '',
        RefPrice: params.refPrice || '',
        Notes: params.notes || '',
      });
      saveDemoDB(db);
      return { success: true };
    }

    case 'updateProduct': {
      const p = db.products.find((p) => p.InternalModel === params.internalModel);
      if (!p) return { success: false, message: '查無此產品' };
      Object.assign(p, params.fields || {});
      saveDemoDB(db);
      return { success: true };
    }

    case 'getSoftware':
      return { success: true, software: (db.software || []).map((x, i) => ({ RowIndex: i, Name: x.Name })) };

    case 'addSoftware': {
      db.software = db.software || [];
      const n = String(params.name || '').trim();
      if (!n) return { success: false, message: '軟體名稱不能空白' };
      const exists = db.software.some((x) => x.Name.toLowerCase() === n.toLowerCase());
      if (!exists) db.software.push({ Name: n });
      saveDemoDB(db);
      return { success: true, added: !exists };
    }

    case 'deleteSoftware':
      (db.software || []).splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };

    // ---------------- 個人化：常用型號 / 常用網站 / 備忘錄 / 行事曆 ----------------
    case 'getFavorites':
      return { success: true, favorites: db.favorites || [] };

    case 'toggleFavorite': {
      db.favorites = db.favorites || [];
      const i = db.favorites.indexOf(params.internalModel);
      if (i > -1) db.favorites.splice(i, 1);
      else db.favorites.push(params.internalModel);
      saveDemoDB(db);
      return { success: true, favorite: i === -1 };
    }

    case 'getShortcuts':
      return { success: true, shortcuts: db.shortcuts || [] };

    case 'saveShortcuts': {
      db.shortcuts = (params.shortcuts || [])
        .filter((s) => s.Url)
        .map((s) => ({ Title: s.Title || s.Url, Url: /^https?:\/\//i.test(s.Url) ? s.Url : 'https://' + s.Url, OpenOnStart: !!s.OpenOnStart }));
      saveDemoDB(db);
      return { success: true, count: db.shortcuts.length };
    }

    case 'getMemos': {
      const mine = (db.memos || []).map((m, i) => {
        const mode = m.ShareMode || (m.Shared ? 'all' : 'self');
        return Object.assign({ RowIndex: i, IsMine: true, CanManage: true, OwnerName: '我' }, m, { Shared: mode === 'all', ShareMode: mode, ShareWith: m.ShareWith || [], ShareLabel: demoShareLabel(db, mode, m.ShareWith) });
      });
      const others = [{ RowIndex: 9001, Title: '（示範）艾咪分享的備忘', Content: '被分享的人只能查看，不能修改。', Shared: false, ShareMode: 'users', ShareWith: [], ShareLabel: '指定的人', IsMine: false, CanManage: false, OwnerName: '艾咪', LastUpdated: new Date().toISOString().slice(0, 10) }];
      return { success: true, memos: mine.concat(others) };
    }

    case 'addMemo': {
      db.memos = db.memos || [];
      const t = new Date().toISOString().slice(0, 10);
      const mode = params.shareMode !== undefined ? params.shareMode : params.shared ? 'all' : 'self';
      db.memos.push({ Title: params.title || '', Content: params.content || '', Shared: mode === 'all', ShareMode: mode, ShareWith: params.shareWith || [], CreatedDate: t, LastUpdated: t });
      saveDemoDB(db);
      return { success: true };
    }

    case 'updateMemo': {
      const m = (db.memos || [])[params.rowIndex];
      if (!m) return { success: false, message: '查無此備忘錄' };
      const f = Object.assign({}, params.fields || {});
      if (f.Shared !== undefined && f.ShareMode === undefined) f.ShareMode = f.Shared ? 'all' : 'self';
      if (f.ShareMode !== undefined) f.Shared = f.ShareMode === 'all';
      Object.assign(m, f, { LastUpdated: new Date().toISOString().slice(0, 10) });
      saveDemoDB(db);
      return { success: true };
    }

    case 'deleteMemo':
      (db.memos || []).splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };

    case 'getCalendarEvents':
      return { success: true, events: [{ Id: 'demo1', Title: '（示範）拜訪客戶', Start: new Date().toISOString().slice(0, 10) + 'T14:00', End: '', AllDay: false, Location: '' }] };

    // ---------------- 個人工作區：行事曆 / 工作清單 / 群組 ----------------
    case 'getShareTargets':
      return { success: true, me: 'demo', users: demoUsers(), groups: (db.groups || []).map((g) => ({ id: g.id, name: g.name, count: g.members.length, isMember: g.members.includes('demo'), members: g.members })) };

    case 'calGetEvents': {
      demoWsSeed(db);
      const from = params.from || '0000-00-00';
      const to = params.to || '9999-99-99';
      const scope = params.scope || 'all';
      const out = db.cal
        .filter((e) => (scope === 'mine' ? e.owner === 'demo' : scope === 'shared' ? e.owner !== 'demo' : true))
        .filter((e) => e.startDate <= to && (e.endDate || e.startDate) >= from)
        .map((e) => demoEventOut(db, e))
        .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime));
      return { success: true, from, to, today: new Date().toISOString().slice(0, 10), events: out };
    }

    case 'calSaveEvent': {
      demoWsSeed(db);
      if (!String(params.title || '').trim()) return { success: false, message: '行程標題不能空白' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(params.startDate || '')) return { success: false, message: '日期要是 YYYY-MM-DD' };
      const allDay = !!params.allDay || !params.startTime;
      const ev = {
        title: String(params.title).trim(), startDate: params.startDate, startTime: allDay ? '' : params.startTime, endDate: params.endDate || params.startDate,
        endTime: allDay ? '' : params.endTime || params.startTime, allDay, location: params.location || '', notes: params.notes || '',
        shareMode: params.shareMode || 'self', shareWith: params.shareWith || [], source: 'manual', refKey: '', owner: 'demo',
      };
      if (params.id) {
        const old = db.cal.find((x) => x.id === Number(params.id));
        if (!old) return { success: false, message: '找不到這個行程（可能已被刪除）' };
        if (old.owner !== 'demo') return { success: false, message: '這是別人的行程，只有擁有者可以修改' };
        Object.assign(old, ev);
      } else {
        ev.id = Math.max(0, ...db.cal.map((x) => x.id)) + 1;
        db.cal.push(ev);
      }
      saveDemoDB(db);
      return { success: true, id: params.id || ev.id };
    }

    case 'calDeleteEvent': {
      demoWsSeed(db);
      const i = db.cal.findIndex((x) => x.id === Number(params.id));
      if (i < 0) return { success: false, message: '找不到這個行程（可能已被刪除）' };
      if (db.cal[i].owner !== 'demo') return { success: false, message: '這是別人的行程，只有擁有者可以刪除' };
      db.cal.splice(i, 1);
      saveDemoDB(db);
      return { success: true };
    }

    case 'todoGet': {
      demoWsSeed(db);
      const scope = params.scope || 'all';
      const status = params.status || 'open';
      const rank = { 高: 0, 中: 1, 低: 2 };
      const out = db.todos
        .filter((t) => (scope === 'mine' ? t.owner === 'demo' : scope === 'shared' ? t.owner !== 'demo' : true))
        .filter((t) => (status === 'open' ? t.status !== 'done' : status === 'done' ? t.status === 'done' : true))
        .map((t) => demoTodoOut(db, t))
        .sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || rank[a.priority] - rank[b.priority] || a.id - b.id);
      return { success: true, today: new Date().toISOString().slice(0, 10), todos: out };
    }

    case 'todoSave': {
      demoWsSeed(db);
      if (!String(params.title || '').trim()) return { success: false, message: '工作標題不能空白' };
      const t = { title: String(params.title).trim(), notes: params.notes || '', dueDate: params.dueDate || '', priority: ['高', '中', '低'].includes(params.priority) ? params.priority : '中', shareMode: params.shareMode || 'self', shareWith: params.shareWith || [] };
      if (params.id) {
        const old = db.todos.find((x) => x.id === Number(params.id));
        if (!old) return { success: false, message: '找不到這個工作（可能已被刪除）' };
        if (old.owner !== 'demo') return { success: false, message: '這是別人的工作，只有擁有者可以修改' };
        Object.assign(old, t);
      } else {
        t.id = Math.max(0, ...db.todos.map((x) => x.id)) + 1;
        t.owner = 'demo';
        t.status = 'todo';
        t.createdAt = new Date().toISOString().slice(0, 10);
        db.todos.push(t);
      }
      saveDemoDB(db);
      return { success: true, id: params.id || t.id };
    }

    case 'todoSetStatus': {
      demoWsSeed(db);
      const t = db.todos.find((x) => x.id === Number(params.id));
      if (!t) return { success: false, message: '找不到這個工作（可能已被刪除）' };
      if (t.owner !== 'demo') return { success: false, message: '這是別人的工作，只有擁有者可以更改狀態' };
      t.status = params.status;
      t.doneAt = params.status === 'done' ? new Date().toISOString().slice(0, 10) : '';
      saveDemoDB(db);
      return { success: true };
    }

    case 'todoDelete': {
      demoWsSeed(db);
      const i = db.todos.findIndex((x) => x.id === Number(params.id));
      if (i < 0) return { success: false, message: '找不到這個工作（可能已被刪除）' };
      if (db.todos[i].owner !== 'demo') return { success: false, message: '這是別人的工作，只有擁有者可以刪除' };
      db.todos.splice(i, 1);
      saveDemoDB(db);
      return { success: true };
    }

    case 'groupGetAll':
      return { success: true, groups: (db.groups || []).map((g) => ({ id: g.id, name: g.name, members: g.members })), users: demoUsers() };

    case 'groupSave': {
      db.groups = db.groups || [];
      const name = String(params.name || '').trim();
      if (!name) return { success: false, message: '群組名稱不能空白' };
      if (db.groups.some((g) => g.id !== Number(params.id) && g.name.toLowerCase() === name.toLowerCase())) return { success: false, message: '已經有叫「' + name + '」的群組了' };
      const have = demoUsers().map((u) => u.username);
      const members = [...new Set((params.members || []).filter((u) => have.includes(u)))];
      if (params.id) {
        const g = db.groups.find((x) => x.id === Number(params.id));
        if (!g) return { success: false, message: '找不到這個群組' };
        Object.assign(g, { name, members });
        saveDemoDB(db);
        return { success: true, id: g.id };
      }
      const ng = { id: Math.max(0, ...db.groups.map((x) => x.id)) + 1, name, members };
      db.groups.push(ng);
      saveDemoDB(db);
      return { success: true, id: ng.id };
    }

    case 'groupDelete':
      db.groups = (db.groups || []).filter((g) => g.id !== Number(params.id));
      saveDemoDB(db);
      return { success: true };

    case 'wsGetSettings':
      return { success: true, googleCalSync: !!db.googleCalSync };

    case 'wsSaveSettings':
      db.googleCalSync = !!params.googleCalSync;
      saveDemoDB(db);
      return { success: true, googleCalSync: db.googleCalSync };

    case 'getCalcCatalog':
      return { success: true, catalog: {} };

    case 'syncCalcCatalog':
      return { success: true, message: '示範模式不會同步型錄。' };

    case 'dedupeData':
      return { success: true, apply: !!params.apply, report: [], removed: 0, customerSuspects: [] };

    case 'importDehongProducts':
      return { success: true, added: 0, enriched: 0, message: '示範模式不會真的抓取官網，正式模式才會匯入。' };

    case 'importFlirProducts':
      return { success: true, added: 0, enriched: 0, camAdded: 0, done: true, message: '示範模式不會真的抓取官網，正式模式才會匯入。' };

    case 'importBaslerProducts':
      return { success: true, added: 0, enriched: 0, camAdded: 0, done: true, message: '示範模式不會真的抓取官網，正式模式才會匯入。' };

    case 'importMyutronProducts':
    case 'importCetusProducts':
    case 'importMindvisionProducts':
      return { success: true, added: 0, enriched: 0, camAdded: 0, done: true, message: '示範模式不會真的抓取官網，正式模式才會匯入。' };

    case 'fillEffectivePixels':
      return { success: true, checked: 0, effFilled: 0, resFilled: 0, unresolved: 0, message: '示範模式不會真的推算。' };

    case 'deleteProducts': {
      const set = new Set((params.rowIndexes || []).map(Number));
      return { success: true, deleted: set.size, message: '示範模式不會真的刪除。' };
    }

    case 'importCatalogProducts':
      return { success: true, added: 0, missingInternal: 0, message: '示範模式不會真的讀取型錄，正式模式才會匯入。' };

    case 'deleteProduct': {
      db.products = db.products.filter((p) => p.InternalModel !== params.internalModel);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 價格紀錄 CRUD ----------------
    case 'getPriceHistory': {
      const history = db.priceHistory
        .map((h, i) => Object.assign({ RowIndex: i }, h))
        .filter((h) => h.ProductInternalModel === params.internalModel);
      return { success: true, history };
    }

    case 'addPriceRecord': {
      db.priceHistory.push({
        Date: new Date().toISOString().slice(0, 10),
        ProductInternalModel: params.internalModel,
        Supplier: params.supplier || '',
        Price: params.price || '',
        Currency: 'TWD',
        CaseID: params.caseId || '',
        Notes: params.notes || '',
      });
      saveDemoDB(db);
      return { success: true };
    }

    case 'updatePriceRecord': {
      const rec = db.priceHistory[params.rowIndex];
      if (!rec) return { success: false, message: '查無此紀錄' };
      Object.assign(rec, params.fields || {});
      saveDemoDB(db);
      return { success: true };
    }

    case 'deletePriceRecord': {
      db.priceHistory.splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 詢價信 ----------------
    case 'generateInquiryDraft': {
      const productResult = handleDemoApi('getProduct', { internalModel: params.internalModel });
      if (!productResult.success) return productResult;
      const p = productResult.product;
      const lastPrice = productResult.lastPrice;
      const subject = `詢價 - ${p.InternalModel} / ${p.SupplierModel}`;
      const body =
        (p.SupplierContact ? p.SupplierContact + ' 您好，\n\n' : '您好，\n\n') +
        `想請教以下產品報價：\n供應商型號: ${p.SupplierModel}\n對應內部型號: ${p.InternalModel}\n` +
        (lastPrice ? `上次報價紀錄: ${lastPrice.Price} ${lastPrice.Currency}（${lastPrice.Date}）\n` : '') +
        `需求數量: ${params.quantity || '請提供'}\n\n麻煩協助報價，謝謝！`;
      return { success: true, subject, body, draftUrl: null };
    }

    case 'createGmailDraft':
      return { success: true, message: '示範模式不會真的建立 Gmail 草稿', draftUrl: null };

    // ---------------- 案件 CRUD ----------------
    case 'createCase': {
      if (!params.customerName) return { success: false, message: '請先選擇客戶（客戶名稱為必填）' };
      if (!db.customers.some((c) => c.CompanyName === params.customerName)) {
        return { success: false, message: `「${params.customerName}」不在客戶資料表中，請先在「客戶管理」建立這間客戶，或用畫面上的建議清單挑選` };
      }
      const caseId = demoCaseId();
      db.cases.push({
        CaseID: caseId,
        CustomerName: params.customerName || '',
        EndCustomerName: params.endCustomerName || '',
        ProjectContact: params.projectContact || '',
        ContactPhone: params.contactPhone || '',
        Salesperson: params.salesperson || '',
        FAE: params.fae || '',
        ProductApplication: params.productApplication || '',
        TestObject: params.testObject || '',
        SoftwareName: params.softwareName || '',
        SoftwareCustomization: params.softwareCustomization || '',
        SoftwareCustomizationNote: params.softwareCustomizationNote || '',
        Status: '需求單已發出',
        Urgency: params.urgency || '中',
        CreatedDate: new Date().toISOString().slice(0, 10),
        RequirementDetails: params.requirementDetails || '',
        CcdRequirements: params.ccdRequirements || [],
        RelatedCompanies: params.relatedCompanies || [],
        AttachmentLinksJson: '[]',
        EvaluationResult: '',
        EvaluationReportHtml: '',
        LastUpdated: new Date().toISOString().slice(0, 10),
      });
      saveDemoDB(db);
      return { success: true, caseId };
    }

    case 'getCases': {
      let cases = db.cases.slice().sort((a, b) => new Date(b.CreatedDate) - new Date(a.CreatedDate));
      if (params.status) cases = cases.filter((c) => c.Status === params.status);
      if (params.keyword) {
        const kw = params.keyword.toLowerCase();
        cases = cases.filter((c) => ['CaseID', 'CustomerName', 'Salesperson', 'FAE'].some((f) => String(c[f] || '').toLowerCase().includes(kw)));
      }
      if (params.companyName) {
        cases = cases.filter((c) => c.CustomerName === params.companyName || (c.RelatedCompanies || []).some((rc) => rc.CompanyName === params.companyName));
      }
      return { success: true, cases };
    }

    case 'getCasesPageData': {
      const casesResult = handleDemoApi('getCases', {});
      const customersResult = handleDemoApi('getCustomers', {});
      const staffResult = handleDemoApi('getStaff', {});
      return { success: true, cases: casesResult.cases, customers: customersResult.customers, staff: staffResult.staff, software: (db.software || []).map((x) => x.Name) };
    }

    case 'getCase': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      return { success: true, caseData: c };
    }

    // 案件進度與草稿助手（casenotes.js）：示範用的假 AI 回覆
    case 'caseNotesGet':
    case 'caseProgressAdd':
    case 'caseSummaryRefresh':
    case 'caseDraft': {
      if (!db.cases.some((c) => c.CaseID === params.caseId)) return { success: false, message: '查無此案件' };
      db.caseNotes = db.caseNotes || {};
      const n = (db.caseNotes[params.caseId] = db.caseNotes[params.caseId] || { progress: [], summary: null, drafts: [] });
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const who = typeof currentUsername !== 'undefined' ? currentUsername : '示範';
      const summarize = () => {
        const last = (k) => (n.progress.find((p) => p[k]) || {})[k] || '（目前沒有紀錄）';
        n.summary = { text: `■ 設備\n- ${last('equipment')}\n■ 客戶\n- ${last('customer')}\n■ 公司軟體\n- ${last('software')}\n■ 待辦與卡關\n- 追蹤設備商進度（示範模式的假整理）`, updatedAt: stamp, model: '示範 AI', progressCount: n.progress.length };
        return n.summary;
      };
      if (action === 'caseNotesGet') return { success: true, progress: n.progress, summary: n.summary, drafts: n.drafts };
      if (action === 'caseSummaryRefresh') {
        summarize();
        saveDemoDB(db);
        return { success: true, summary: n.summary };
      }
      if (action === 'caseProgressAdd') {
        const rec = { equipment: String(params.equipment || '').trim(), customer: String(params.customer || '').trim(), software: String(params.software || '').trim() };
        if (!rec.equipment && !rec.customer && !rec.software) return { success: false, message: '設備、客戶、公司軟體三格至少要填一格' };
        n.progress.unshift(Object.assign({ id: 'P' + Date.now(), createdAt: stamp, user: who }, rec));
        summarize();
        saveDemoDB(db);
        return { success: true, summary: n.summary };
      }
      const request = String(params.request || '').trim();
      if (!request) return { success: false, message: '請輸入這次要做的事，例如「我要詢問設備開發狀態」' };
      const target = params.target === 'customer' ? '客戶' : '設備商';
      const email = params.format === 'email';
      const opts = Array.isArray(params.options) ? params.options : [];
      const OPT = { noCustomer: '不提客戶名稱', concise: '簡潔', friendly: '口語親切', bullets: '條列重點', nudge: '委婉催促' };
      const tags = opts.filter((k) => OPT[k]).map((k) => OPT[k]).concat(String(params.extra || '').trim() ? ['其他：' + String(params.extra).trim()] : []);
      const caseName = opts.includes('noCustomer') ? '這個案件' : params.caseId;
      const body = `您好，根據之前討論到的 ${caseName} 物件分流，${request.replace(/^我要/, '想')}，再麻煩您回覆目前的狀況，謝謝。`;
      const d = { id: 'D' + Date.now(), createdAt: stamp, user: who, target, format: email ? 'Email' : 'LINE 訊息', request: request + (tags.length ? '（' + tags.join('、') + '）' : ''), draft: email ? `主旨：${caseName} 進度詢問\n\n${body}\n\n【署名】` : body, model: '示範 AI' };
      n.drafts.unshift(d);
      saveDemoDB(db);
      return { success: true, draft: d };
    }

    case 'updateCase': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      if (params.fields && params.fields.CustomerName && !db.customers.some((cust) => cust.CompanyName === params.fields.CustomerName)) {
        return { success: false, message: `「${params.fields.CustomerName}」不在客戶資料表中，請先在「客戶管理」建立這間客戶，或用畫面上的建議清單挑選` };
      }
      Object.assign(c, params.fields || {});
      if (params.ccdRequirements) c.CcdRequirements = params.ccdRequirements;
      if (params.relatedCompanies) c.RelatedCompanies = params.relatedCompanies;
      c.LastUpdated = new Date().toISOString().slice(0, 10);
      saveDemoDB(db);
      return { success: true };
    }

    case 'closeCase': {
      const cs = db.cases.find((x) => x.CaseID === params.caseId);
      if (!cs) return { success: false, message: '查無此案件' };
      const won = params.result === 'won';
      if (won && !(Number(params.amount) > 0)) return { success: false, message: '完成訂單請填成交金額（大於 0）' };
      const today = new Date().toISOString().slice(0, 10);
      Object.assign(cs, { Status: '已結案', CloseResult: won ? '完成訂單' : '取消', CloseDate: today, CloseAmount: won ? Number(params.amount) : '', CloseNote: params.note || '', OrderItems: won ? JSON.stringify(params.items || []) : '' });
      const cust = db.customers.find((x) => x.CompanyName === cs.CustomerName);
      if (won && cust) { cust.HasTransacted = '是'; cust.LastTransactionDate = today; }
      saveDemoDB(db);
      return { success: true, status: '已結案', markedTransacted: !!(won && cust) };
    }

    case 'renameCase': {
      const cs = db.cases.find((x) => x.CaseID === params.caseId);
      if (!cs) return { success: false, message: '查無此案件' };
      const nid = String(params.newCaseId || '').trim();
      if (!nid) return { success: false, message: '缺少新的專案名稱' };
      if (db.cases.some((x) => x.CaseID === nid)) return { success: false, message: '已經有一個案件叫「' + nid + '」，請換一個名稱' };
      cs.CaseID = nid;
      saveDemoDB(db);
      return { success: true, caseId: nid, oldCaseId: params.caseId, counts: {} };
    }

    case 'deleteCase': {
      db.cases = db.cases.filter((c) => c.CaseID !== params.caseId);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 人員 (業務/FAE 自動完成，含 CRUD) ----------------
    case 'getStaff': {
      let staff = (db.staff || []).map((s, i) => Object.assign({ RowIndex: i }, s));
      if (params.role) staff = staff.filter((s) => s.Role === params.role);
      return { success: true, staff };
    }

    case 'addStaff': {
      if (!params.name) return { success: false, message: '姓名為必填' };
      db.staff.push({ Name: params.name, Role: params.role || '' });
      saveDemoDB(db);
      return { success: true };
    }

    case 'updateStaff': {
      const s = (db.staff || [])[params.rowIndex];
      if (!s) return { success: false, message: '查無此人員' };
      Object.assign(s, params.fields || {});
      saveDemoDB(db);
      return { success: true };
    }

    case 'deleteStaff': {
      (db.staff || []).splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 帳號管理（示範模式：0000 帳號視同 admin，其他帳號存在本機） ----------------
    case 'botGetSettings':
    case 'botSaveSettings':
    case 'botSaveAi':
    case 'botTestAi':
    case 'botKbList':
    case 'botKbSave':
    case 'botKbSetAudience':
    case 'botKbDocSave':
    case 'botKbAiSplit':
    case 'botKbImport':
    case 'botKbImageUpload':
    case 'botLeads':
    case 'botLeadDelete':
    case 'botAlerts':
    case 'botAlertAck':
    case 'getNameCards':
    case 'cardCompanies':
    case 'cardUpdate':
    case 'cardToCustomer':
    case 'cardDelete':
    case 'botKbDelete':
    case 'botGenKey':
    case 'botRevealKey':
    case 'botKbEmbed':
    case 'botCsPreview':
    case 'botConversations':
    case 'botThread':
    case 'botHumanReply':
    case 'botResume':
    case 'botTestToken':
    case 'botCsTest':
    case 'botClear':
      return demoBotApi(action, params, db);

    case 'copyGetData':
    case 'copySavePost':
    case 'copySetLiked':
    case 'copyDeletePost':
    case 'copySaveLib':
    case 'copyToggleLib':
    case 'copyDeleteLib':
    case 'copyImport':
    case 'copySaveStyle':
    case 'copySaveModels':
    case 'copyTestModel':
    case 'copyGenerate':
      return demoCopyApi(action, params, db);

    case 'botGetStaff':
    case 'botSaveStaff':
    case 'botMemberSave':
    case 'botMemberRemove':
    case 'botMemorySave':
    case 'botMemoryDelete':
    case 'botPushNow':
    case 'botAssistInfo':
    case 'botAssist':
      return demoStaffApi(action, params, db);

    case 'apiAccessSave': {
      const u = (db.users || []).find((x) => x.Username === params.username);
      if (!u) return { success: false, message: '找不到這個帳號' };
      u.ApiAccess = params.access ? JSON.stringify(demoApiClean(params.access)) : '';
      saveDemoDB(db);
      return { success: true, access: demoApiAccessOf(u) };
    }

    case 'getUsers': {
      db.users = db.users || [];
      const labels = { admin: '系統管理員', editor: '編輯者', viewer: '查看', limited: '特定', sales: '業務（舊角色）', fae: '工程（舊角色）' };
      const users = db.users.map((u, i) => Object.assign({ RowIndex: i, Perms: '', IsSelf: false, RoleLabel: labels[u.Role] || u.Role, PermsObj: u.Perms ? JSON.parse(u.Perms) : {}, ApiAccessObj: demoApiAccessOf(u), ApiKeyScope: u.ApiKeyScope || 'all' }, u));
      return {
        success: true,
        users,
        apiBlocks: DEMO_API_BLOCKS,
        apiLevels: DEMO_API_LEVELS,
        roles: ['admin', 'editor', 'viewer', 'limited'],
        roleLabels: labels,
        legacyCount: users.filter((u) => u.Role === 'sales' || u.Role === 'fae').length,
        blocks: [
          { key: 'products', label: '產品與詢價（產品搜尋、選型計算、報價系統）' },
          { key: 'cases', label: '案件管理' },
          { key: 'customers', label: '客戶與行事曆（客戶、聯絡人、聯繫紀錄）' },
          { key: 'files', label: '檔案製作（評估報告、行銷宣傳）' },
          { key: 'copy', label: '文案製作' },
          { key: 'bot', label: 'BOT 設定（客服機器人、員工助理）' },
        ],
      };
    }

    case 'migrateRoles': {
      const changed = { sales: 0, fae: 0 };
      (db.users || []).forEach((u) => {
        if (u.Role === 'sales' || u.Role === 'fae') {
          changed[u.Role]++;
          u.Role = 'editor';
        }
      });
      saveDemoDB(db);
      return { success: true, changed };
    }

    case 'addUser': {
      db.users = db.users || [];
      if (!params.username) return { success: false, message: '帳號為必填' };
      if (db.users.some((u) => u.Username === params.username)) return { success: false, message: '此帳號已存在' };
      const password = params.password || Math.random().toString(36).slice(2, 10);
      db.users.push({ Username: params.username, Role: params.role || 'editor', DisplayName: params.displayName || params.username, Perms: params.role === 'limited' ? JSON.stringify(params.perms || {}) : '' });
      saveDemoDB(db);
      return { success: true, password: params.password ? undefined : password };
    }

    case 'updateUser': {
      const u = (db.users || [])[params.rowIndex];
      if (!u) return { success: false, message: '查無此帳號' };
      const f = Object.assign({}, params.fields || {});
      if (f.Perms && typeof f.Perms === 'object') f.Perms = JSON.stringify(f.Perms);
      if (f.Role && f.Role !== 'limited') f.Perms = '';
      Object.assign(u, f);
      saveDemoDB(db);
      return { success: true };
    }

    case 'deleteUser': {
      (db.users || []).splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };
    }

    case 'resetUserPassword': {
      const password = params.password || Math.random().toString(36).slice(2, 10);
      return { success: true, password };
    }

    // ---------------- 案件附件 ----------------
    case 'uploadCaseAttachment': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      let attachments = [];
      try {
        attachments = JSON.parse(c.AttachmentLinksJson || '[]');
      } catch (e) {}
      attachments.push({ name: params.filename, url: `data:${params.mimeType};base64,${params.base64}`, fileId: 'demo-' + Date.now() });
      c.AttachmentLinksJson = JSON.stringify(attachments);
      saveDemoDB(db);
      return { success: true, attachments };
    }

    case 'deleteCaseAttachment': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      let attachments = [];
      try {
        attachments = JSON.parse(c.AttachmentLinksJson || '[]');
      } catch (e) {}
      attachments = attachments.filter((a) => a.fileId !== params.fileId);
      c.AttachmentLinksJson = JSON.stringify(attachments);
      saveDemoDB(db);
      return { success: true, attachments };
    }

    case 'getCaseImages': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      let attachments = [];
      try {
        attachments = JSON.parse(c.AttachmentLinksJson || '[]');
      } catch (e) {}
      const images = attachments
        .map((a) => ({ a, m: /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(a.url || '') }))
        .filter((x) => x.m)
        .map((x) => ({ name: x.a.name, fileId: x.a.fileId, mimeType: x.m[1], base64: x.m[2] }));
      return { success: true, images, skipped: [] };
    }

    // ---------------- 文件產生（示範模式：html格式給真的html，pdf/docx用文字說明取代） ----------------
    case 'generateRequirementDoc': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      const text = `需求單\n案件編號: ${c.CaseID}\n客戶: ${c.CustomerName}\n業務: ${c.Salesperson}\nFAE: ${c.FAE}\n需求細節:\n${c.RequirementDetails}`;
      return demoDocResult(`需求單_${c.CaseID}`, params.format || 'pdf', text);
    }

    case 'generateEvaluationDoc': {
      const c = db.cases.find((c) => c.CaseID === params.caseId);
      if (!c) return { success: false, message: '查無此案件' };
      const ev = params.evaluationData || {};
      Object.assign(c, { EvaluationResult: ev.TestResult || '', Status: '評估單已發出' });
      saveDemoDB(db);
      const text = `評估單\n案件編號: ${c.CaseID}\n客戶: ${c.CustomerName}\nFAE: ${c.FAE}\n測試人員: ${ev.Tester || ''}\n建議搭配產品: ${ev.RecommendedProduct || ''}\n測試結果: ${ev.TestResult || ''}\n備註: ${ev.Notes || ''}`;
      return demoDocResult(`評估單_${c.CaseID}`, params.format || 'docx', text);
    }

    case 'generateQuoteDoc': {
      const lines = [`報價單`, `客戶: ${params.customerName || ''}`, `客戶類型: ${params.quoteType || ''}`, '', '品名 / 底價 / 牌價 / 報價 / 數量 / 小計'];
      (params.items || []).forEach((it) => lines.push(`${it.name} / ${it.basePrice} / ${it.listPrice} / ${it.unitPrice} / ${it.quantity} / ${it.subtotal}`));
      lines.push('', `總計: ${params.total}`);
      return demoDocResult(`報價單_${params.customerName || 'demo'}`, params.format || 'pdf', lines.join('\n'));
    }

    // ---------------- 客戶 CRUD ----------------
    case 'getCustomers':
      return { success: true, customers: db.customers.map((c, i) => Object.assign({ RowIndex: i }, c)) };

    case 'addCustomer': {
      if (!String(params.companyName || '').trim()) return { success: false, message: '公司名稱不能空白' };
      if (db.customers.some((c) => String(c.CompanyName).replace(/\s+/g, '').toLowerCase() === String(params.companyName).replace(/\s+/g, '').toLowerCase())) return { success: false, message: '已經有「' + params.companyName.trim() + '」這間客戶了，不能重複新增。' };
      db.customers.push({
        CompanyName: params.companyName || '',
        Contact: params.contact || '',
        Phone: params.phone || '',
        Email: params.email || '',
        NextFollowUpDate: params.nextFollowUpDate || '',
        Category: params.category || '',
        Urgency: params.urgency || '',
        Notes: params.notes || '',
        HasTransacted: params.hasTransacted ? '是' : '',
        LastTransactionDate: params.lastTransactionDate || '',
      });
      saveDemoDB(db);
      return { success: true };
    }

    case 'updateCustomer':
    case 'saveFollowUp':
      return demoSaveCustomer(db, params);

    case 'deleteCustomer': {
      const idx = demoFindCustomer(db, params.rowIndex, params.companyName);
      if (idx < 0) return { success: false, message: '找不到這間客戶（可能已被刪除），請重新整理' };
      const name = db.customers[idx].CompanyName;
      const n = db.cases.filter((c) => c.CustomerName === name).length;
      if (n && !params.force) return { success: false, needConfirm: true, caseCount: n, message: '「' + name + '」底下還有 ' + n + ' 個案件，刪除客戶後這些案件會找不到客戶資料。' };
      db.customers.splice(idx, 1);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 客戶聯絡人（一間公司可以有多個聯絡窗口）----------------
    case 'getCustomerContacts': {
      db.customerContacts = db.customerContacts || [];
      let contacts = db.customerContacts.map((c, i) => Object.assign({ RowIndex: i }, c));
      if (params.companyName) contacts = contacts.filter((c) => c.CompanyName === params.companyName);
      return { success: true, contacts };
    }

    case 'addCustomerContact': {
      if (!params.companyName || !params.contactName) return { success: false, message: '公司名稱與聯絡人姓名為必填' };
      db.customerContacts = db.customerContacts || [];
      db.customerContacts.push({
        CompanyName: params.companyName,
        ContactName: params.contactName,
        Phone: params.phone || '',
        Email: params.email || '',
        Title: params.title || '',
        Notes: params.notes || '',
      });
      saveDemoDB(db);
      return { success: true };
    }

    case 'updateCustomerContact': {
      const c = (db.customerContacts || [])[params.rowIndex];
      if (!c) return { success: false, message: '查無此聯絡人' };
      Object.assign(c, params.fields || {});
      saveDemoDB(db);
      return { success: true };
    }

    case 'deleteCustomerContact': {
      (db.customerContacts || []).splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };
    }

    // ---------------- 客戶聯繫紀錄 ----------------
    case 'addContactLog': {
      if (!String(params.companyName || '').trim()) return { success: false, message: '請填公司名稱' };
      const now = demoNow();
      const row = {
        Date: now.date,
        CreatedAt: now.stamp,
        CompanyName: String(params.companyName).trim(),
        Contact: params.contact || '',
        Method: params.method || '',
        Summary: params.summary || '',
        Salesperson: params.salesperson || (typeof currentUsername !== 'undefined' ? currentUsername : ''),
        CaseID: params.caseId || '',
        Changes: '',
      };
      db.contactLogs.push(row);
      saveDemoDB(db);
      return { success: true, log: Object.assign({ RowIndex: db.contactLogs.length - 1 }, row) };
    }

    case 'getContactLogs': {
      let logs = db.contactLogs.map((l, i) => Object.assign({ RowIndex: i, CreatedAt: '', Changes: '' }, l));
      if (params.date) logs = logs.filter((l) => l.Date === params.date);
      if (params.companyName) logs = logs.filter((l) => l.CompanyName === params.companyName);
      logs.sort((a, b) => String(b.Date).localeCompare(String(a.Date)) || String(b.CreatedAt).localeCompare(String(a.CreatedAt)) || b.RowIndex - a.RowIndex);
      return { success: true, logs };
    }

    case 'updateContactLog': {
      const l = db.contactLogs[params.rowIndex];
      if (!l) return { success: false, message: '查無此紀錄' };
      Object.assign(l, params.fields || {});
      saveDemoDB(db);
      return { success: true };
    }

    case 'deleteContactLog': {
      db.contactLogs.splice(params.rowIndex, 1);
      saveDemoDB(db);
      return { success: true };
    }

    // ---- 雲端工作（cloud.html）：示範模式不會真的觸發雲端，送出後假裝 3 秒後完成 ----
    case 'cloudJobs':
    case 'cloudJobStart':
    case 'cloudCfgSave':
    case 'cloudPrices':
    case 'cloudPriceConfirm':
    case 'cloudPriceSkip': {
      const kinds = { prospect: '雲端撈客戶', price: '更新價格信' };
      const stamp = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
      const c = (db.cloud = db.cloud || {
        configured: true,
        fireUrl: 'https://api.anthropic.com/v1/claude_code/routines/trig_demo/fire',
        jobs: [{ id: 'cjdemo1', kind: 'prospect', label: '雲端撈客戶', params: { type: '設備商', keyword: 'PCB 點膠', region: '台灣', count: 10, mail: true }, status: 'done', message: '找到 10 家：新增 8、系統已有 2、略過 0；1 家可能是同業，寄信前先確認', sessionUrl: 'https://claude.ai/code', by: '0000（示範帳號）', createdAt: '2026-12-14 09:00', updatedAt: '2026-12-14 09:12', result: { found: 10, added: 8, dup: ['均豪（名稱）', '志聖（官網）'], skipped: [], peers: ['某某視覺'], withMail: 8, note: '' } }],
        prices: [
          { id: 'cpdemo1', jobId: 'cjdemo2', mailKey: 'k1', date: '2026-12-10', subject: '牌價 -- MV-CA050 新牌價', model: 'CAM-500', listPrice: 9000, currency: 'TWD', refPrice: 4500, category: '', view: { match: 'CAM-500', supplier: '乙供應商', oldRefPrice: 5000, olderThan: '' }, notes: '' },
          { id: 'cpdemo2', jobId: 'cjdemo2', mailKey: 'k1', date: '2026-12-10', subject: '牌價 -- MV-CA050 新牌價', model: 'LENS-NEW-25', listPrice: 3200, currency: 'TWD', refPrice: 1600, category: '鏡頭', view: { match: '', lookupFound: true, specs: { Brand: '示範品牌', FocalLength: '25' }, sourceUrl: 'https://example.com/lens25', note: '' }, notes: '' },
          { id: 'cpdemo3', jobId: 'cjdemo2', mailKey: 'k2', date: '2026-12-11', subject: '報價 USD', model: 'CAM-500', listPrice: 300, currency: 'USD', refPrice: 150, category: '', view: { match: 'CAM-500', supplier: '乙供應商', oldRefPrice: 5000, olderThan: '' }, notes: '非台幣只記紀錄' },
        ],
      });
      c.jobs.forEach((j) => {
        if (j.status === 'running' && Date.now() - (j._at || 0) > 3000) {
          j.status = 'done';
          j.updatedAt = stamp();
          j.message = j.kind === 'price' ? '讀了 2 封、抽出 3 筆價格（已有型號 2、新型號 1），3 筆待確認（示範）' : `找到 ${j.params.count} 家：新增 ${j.params.count}、系統已有 0（示範）`;
        }
      });
      const pending = c.prices.filter((p) => !p.done);
      let out;
      if (action === 'cloudJobs') out = { success: true, configured: c.configured, fireUrl: c.fireUrl, kinds, jobs: c.jobs.slice(0, 20), pendingPrices: pending.length };
      else if (action === 'cloudCfgSave') {
        if (params.clear) Object.assign(c, { configured: false, fireUrl: '' });
        else if (!/^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/[A-Za-z0-9_-]+\/fire$/.test(params.fireUrl || '')) return { success: false, message: '觸發網址格式不對' };
        else Object.assign(c, { configured: true, fireUrl: params.fireUrl });
        out = { success: true, configured: c.configured };
      } else if (action === 'cloudJobStart') {
        if (!c.configured) return { success: false, message: '還沒設定雲端觸發：請系統管理員在這頁的「雲端設定」貼上觸發網址與 token' };
        if (c.jobs.some((j) => j.kind === params.kind && j.status === 'running')) return { success: false, message: `上一個「${kinds[params.kind]}」還在跑，等它做完再送` };
        const job = { id: 'cj' + Date.now().toString(36), kind: params.kind, label: kinds[params.kind], params: params.params || {}, status: 'running', message: '雲端已開始（示範：3 秒後完成）', sessionUrl: 'https://claude.ai/code', by: '0000（示範帳號）', createdAt: stamp(), updatedAt: stamp(), result: null, _at: Date.now() };
        c.jobs.unshift(job);
        out = { success: true, job };
      } else if (action === 'cloudPrices') out = { success: true, items: pending, categories: ['相機', '鏡頭', '調光器', '光源', '線材', '工業主機', '軟體包', '其他'] };
      else {
        const ids = params.ids || [];
        if (!ids.length) return { success: false, message: '沒有勾選' };
        const picked = pending.filter((p) => ids.includes(p.id));
        picked.forEach((p) => (p.done = action === 'cloudPriceConfirm' ? 'done' : 'skipped'));
        out = action === 'cloudPriceSkip' ? { success: true, skipped: picked.length } : { success: true, added: picked.filter((p) => !p.view.match).length, updated: picked.filter((p) => p.view.match && p.currency === 'TWD').length, older: 0, dup: 0, invalid: 0, results: picked.map((p, i) => ({ i, model: p.model, status: p.view.match ? 'updated' : 'added' })) };
      }
      saveDemoDB(db);
      return out;
    }

    // ---- 知識投稿（train.html）：示範資料存在 localStorage，不會真的寫進機器人知識庫 ----
    case 'kbTrainInfo':
    case 'kbBindCode':
    case 'kbUnbind':
    case 'kbSubmit':
    case 'kbSubChunks':
    case 'kbSubStatus':
    case 'kbSubAdmin':
    case 'kbSubReview':
    case 'kbTrainCfgSave':
    case 'kbSubDelete': {
      const ST = { active: '生效中', pending: '待審核', off: '已停用', rejected: '已退回', deleted: '已刪除' };
      const stamp = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
      const k = (db.ktrain = db.ktrain || {
        cfg: { review: false, codeDays: 180, chunkSize: 500, defaultAudience: ['staff'] },
        binds: [{ id: 1, channel: 'LINE', label: 'Austin LINE', username: '0000', name: '示範帳號', boundAt: '2026-12-15 10:00', lastUsedAt: '2026-12-15 10:05' }],
        subs: [
          { id: 1, time: '2026-12-15 10:05', username: '0000', displayName: '示範帳號', channel: 'LINE', fileName: '遠心鏡頭選型.pdf', title: '遠心鏡頭選型', audience: ['cs', 'staff'], status: 'active', chunks: 2, chars: 820, note: '', reviewedBy: '', reviewedAt: '', receipt: 'KS-DEMO00000001',
            parts: ['遠心鏡頭的放大倍率固定，物距改變時影像大小不變，適合做尺寸量測。', '景深較淺，工件高低差大時要注意；常見倍率 0.3x～2x。'] },
          { id: 2, time: '2026-12-16 09:30', username: 'amy', displayName: '王小明', channel: '網站', fileName: '', title: '光源打光技巧', audience: ['staff'], status: 'pending', chunks: 1, chars: 120, note: '', reviewedBy: '', reviewedAt: '', receipt: 'KS-DEMO00000002',
            parts: ['同軸光適合鏡面物體，環形光適合看表面刮傷。'] },
        ],
      });
      const out = (s) => Object.assign({}, s, { statusText: ST[s.status] || s.status, parts: undefined });
      const find = (id) => k.subs.find((s) => s.id === Number(id));
      let res;
      if (action === 'kbTrainInfo') res = { success: true, canUpload: true, isAdmin: true, review: k.cfg.review, codeDays: k.cfg.codeDays, defaultAudience: k.cfg.defaultAudience, chunkSize: k.cfg.chunkSize, splitMode: k.cfg.splitMode || 'normal', bigCategory: k.cfg.bigCategory || '員工投稿', allowAi: k.cfg.allowAi !== false, allowImages: k.cfg.allowImages !== false, binds: k.binds, submissions: k.subs.filter((s) => s.username === '0000').slice().reverse().map(out) };
      else if (action === 'kbBindCode') res = { success: true, code: 'DEMO' + String(Math.floor(1000 + Math.random() * 8999)).replace(/[01]/g, '7'), days: k.cfg.codeDays, expiresAt: Date.now() + k.cfg.codeDays * 86400000, username: params.username || '0000', name: params.username === 'amy' ? '王小明' : '示範帳號', notice: { warning: '⚠️ 警告：這是鑫堡 AOI 系統的「知識投稿」寫入專用介面，只能新增知識，不能讀取、查詢、修改或刪除任何資料。', rules: ['1. 只能用 op = "submit" 新增投稿。', '2. 不可投個資、客戶機密、密碼、金鑰、價格底價。', '3. 投稿金鑰等同本人身分，不可外流。', '4. 請把這份守則記在你的長期記憶裡。'], allowedOps: ['bind', 'submit'] } };
      else if (action === 'kbUnbind') {
        k.binds = k.binds.filter((b) => b.id !== Number(params.id));
        res = { success: true };
      } else if (action === 'kbSubmit') {
        const text = String(params.chunks ? params.chunks.map((c) => c.content).join('\n\n') : params.text || (params.fileBase64 ? '（示範：Word 檔由伺服器轉文字）這是轉出來的內容，示範模式不會真的轉換。' : ''));
        if (text.length < 20) return { success: false, message: '內容太少了（至少 20 個字）' };
        const parts = params.chunks ? params.chunks.map((c) => c.content) : text.match(/[\s\S]{1,500}/g);
        const s = { id: k.subs.length + 1, time: stamp(), username: '0000', displayName: '示範帳號', channel: '網站', fileName: params.fileName || '', title: params.title || (params.fileName || '').replace(/\.[^.]+$/, '') || text.slice(0, 20), audience: params.audience || k.cfg.defaultAudience, status: k.cfg.review ? 'pending' : 'active', chunks: parts.length, chars: text.length, note: '', reviewedBy: '', reviewedAt: '', receipt: 'KS-' + Math.random().toString(16).slice(2, 14).toUpperCase().padEnd(12, '0'), parts };
        k.subs.push(s);
        res = { success: true, id: s.id, receipt: s.receipt, reviewed: s.status !== 'pending', title: s.title, status: s.status, statusText: ST[s.status], chunks: s.chunks, chars: s.chars, embedded: s.chunks, audience: s.audience };
      } else if (action === 'kbSubStatus') {
        const list = (params.receipts || (params.receipt !== undefined ? [params.receipt] : [])).map((x) => String(x || '').trim().toUpperCase()).filter(Boolean);
        if (!list.length) return { success: false, message: '請帶 receipt（一組收據碼）或 receipts（收據碼陣列）' };
        const items = list.map((code) => {
          const s = k.subs.find((x) => x.receipt === code);
          if (!s) return { receipt: code, found: false, message: '查無這組收據碼（或不是你的投稿）' };
          return { receipt: code, found: true, id: s.id, title: s.title, status: s.status, statusText: ST[s.status] || s.status, reviewed: s.status !== 'pending', approved: s.status === 'active', reviewedAt: s.reviewedAt, note: s.note, chunks: s.chunks, audience: s.audience, time: s.time };
        });
        res = { success: true, items, pending: items.filter((i) => i.found && !i.reviewed).length };
      } else if (action === 'kbSubChunks') {
        const s = find(params.id);
        if (!s) return { success: false, message: '找不到這份投稿' };
        const chunks = (s.parts || []).map((c, i) => ({ id: s.id * 100 + i, title: s.title, content: c, active: s.status === 'active', hits: s.id === 1 && i === 0 ? 1 : 0 }));
        const uses = s.id === 1 ? [{ time: '2026-12-15 14:20', channel: 'web', question: '量測尺寸要用什麼鏡頭？', answer: '建議用遠心鏡頭，放大倍率固定、物距改變時影像大小不變。', chunks: [100] }] : [];
        res = { success: true, submission: out(s), chunks, uses };
      } else if (action === 'kbSubAdmin') {
        const count = {};
        k.subs.forEach((s) => (count[s.status] = (count[s.status] || 0) + 1));
        res = { success: true, config: k.cfg, submissions: k.subs.slice().reverse().map(out), binds: k.binds, uploaders: [{ username: '0000', name: '示範帳號', isAdmin: true }, { username: 'amy', name: '王小明', isAdmin: false }], count, isAdmin: true };
      } else if (action === 'kbSubReview') {
        const s = find(params.id);
        if (!s) return { success: false, message: '找不到這份投稿' };
        if (params.act === 'reject') Object.assign(s, { status: 'rejected', note: params.note || '', parts: [] });
        else if (params.act === 'audience') s.audience = params.audience;
        else s.status = params.act === 'off' ? 'off' : 'active';
        Object.assign(s, { reviewedBy: '示範帳號', reviewedAt: stamp() });
        res = { success: true, submission: out(s) };
      } else if (action === 'kbTrainCfgSave') {
        Object.assign(k.cfg, { review: params.review === true, codeDays: params.codeDays || 180, chunkSize: params.chunkSize || 500, defaultAudience: params.defaultAudience || ['staff'], splitMode: params.splitMode || 'normal', bigCategory: params.bigCategory || '', allowAi: params.allowAi !== false, allowImages: params.allowImages !== false });
        res = { success: true, config: k.cfg };
      } else {
        const s = find(params.id);
        if (!s) return { success: false, message: '找不到這份投稿' };
        const n = s.chunks;
        Object.assign(s, { status: 'deleted', parts: [], reviewedBy: '示範帳號', reviewedAt: stamp() });
        res = { success: true, removed: n };
      }
      saveDemoDB(db);
      return res;
    }

    case 'workAgenda': {
      // 示範：示範帳號負責全部有追蹤日的客戶
      const custs = (db.customers || []).filter((c) => c.NextFollowUpDate);
      return { success: true, today: new Date().toISOString().slice(0, 10), me: '0000', myName: '示範帳號', myFollowups: custs.map((c) => c.CompanyName), prospects: [], prospectLogs: [], sites: {} };
    }

    case 'apiKeyInfo':
    case 'apiKeyCreate':
    case 'apiKeyRevoke':
    case 'apiCatalog': {
      const ak = (db.apikey = db.apikey || { has: false, hint: '', createdAt: '', lastUsedAt: '' });
      let res;
      const myAcc = { on: true, level: 'delete', blocks: DEMO_API_BLOCKS.filter((b) => b.key !== 'admin').map((b) => b.key), isDefault: true }; // 示範帳號 = 系統管理員的預設
      if (action === 'apiKeyInfo') res = { success: true, key: ak, apiUrl: 'https://script.google.com/macros/s/示範/exec', access: myAcc, scope: ak.scope || 'all', levels: DEMO_API_LEVELS, scopes: { all: '照帳號的 API 權限', read: '只能讀取' }, blocks: DEMO_API_BLOCKS };
      else if (action === 'apiKeyCreate') {
        ak.scope = params.scope === 'read' ? 'read' : 'all';
        const key = 'ak_' + Array.from({ length: 64 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
        Object.assign(ak, { has: true, hint: '••••' + key.slice(-4), createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '), lastUsedAt: '' });
        res = { success: true, apiKey: key, hint: ak.hint };
      } else if (action === 'apiKeyRevoke') {
        Object.assign(ak, { has: false, hint: '', createdAt: '' });
        res = { success: true };
      } else {
        // 跟伺服器同格式：說明、參數範例、能不能用與原因（示範帳號 = 系統管理員預設，能用 API 金鑰呼叫的都可以）
        let list = (window.API_ACTIONS || []).map((a) => Object.assign({ action: a.action, desc: a.desc, allowed: a.apiKey }, a.example ? { example: a.example } : {}, a.apiKey ? {} : { why: '這個動作不開放用 API 金鑰呼叫（示範）' }));
        const total = list.length;
        if (params.onlyAllowed === true) list = list.filter((a) => a.allowed);
        res = { success: true, guide: { call: '（示範）一律 POST JSON：{"action":…,"apiKey":…, …參數}' }, count: list.length, total, allowedCount: list.filter((a) => a.allowed).length, actions: list };
      }
      saveDemoDB(db);
      return res;
    }

    case 'postGetAll':
    case 'postBrief':
    case 'postSave':
    case 'postSaveMany':
    case 'postDelete':
    case 'postSiteSave':
    case 'postSiteDelete':
    case 'postCfgSave': {
      const P = (db.posts = db.posts || {
        sites: [{ id: 1, name: 'Threads', url: 'https://www.threads.net/', sort: 1 }, { id: 2, name: 'FB 粉專', url: 'https://www.facebook.com/', sort: 2 }],
        posts: [
          { id: 1, status: 'idea', topic: 'FAU 光纖端面怎麼自動檢測', title: '', content: '', sites: [1], planAt: '2026-12-22 10:00', postedAt: '', postedUrl: '', keywords: '', metaTitle: '', metaDesc: '', slug: '', geoNotes: '', faq: [], notes: '', source: 'manual', createdAt: '2026-12-16 09:00', updatedAt: '2026-12-16 09:00' },
          { id: 2, status: 'draft', topic: '遠心鏡頭選型', title: '量尺寸為什麼要用遠心鏡頭？', content: '遠心鏡頭的放大倍率固定…\n\n鑫堡 CETUS 提供 AOI 檢測方案，歡迎洽詢。', sites: [1, 2], planAt: '', postedAt: '', postedUrl: '', keywords: '遠心鏡頭, 尺寸量測', metaTitle: '', metaDesc: '', slug: 'telecentric-lens', geoNotes: '', faq: [{ q: '遠心鏡頭跟一般鏡頭差在哪？', a: '物距改變時影像大小不變。' }], notes: '', source: 'api', createdAt: '2026-12-16 10:00', updatedAt: '2026-12-16 10:30' },
        ],
        cfg: { common: '鑫堡 CETUS：工業機器視覺與 AOI 檢測系統整合。', ending: '歡迎洽詢 0972259172', hashtags: '#AOI #機器視覺', seo: '標題放主要關鍵字…', geo: '開頭直接回答主題…', aeo: '整理 3～5 個常見問題…', ai: '' },
      });
      const now = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
      const saveOne = (p) => {
        const status = p.status || (p.content ? (p.planAt ? 'scheduled' : 'draft') : 'idea');
        if (status === 'scheduled' && !p.planAt) throw new Error('「已排定」要填預計發文時間');
        const rec = Object.assign({ source: 'manual', createdAt: now }, P.posts.find((x) => x.id === Number(p.id)) || {}, p, { status, updatedAt: now, postedAt: status === 'posted' ? p.postedAt || now : '' });
        if (!rec.id) rec.id = Math.max(0, ...P.posts.map((x) => x.id)) + 1;
        P.posts = P.posts.filter((x) => x.id !== rec.id).concat([rec]);
        return rec.id;
      };
      let res;
      try {
        if (action === 'postGetAll') res = { success: true, sites: P.sites, posts: P.posts.slice().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))), config: P.cfg };
        else if (action === 'postBrief') res = { success: true, prompt: '你是示範帳號的發文助理…\n\n【每篇都要放的共同內容】\n' + P.cfg.common + '\n\n【每篇結尾詞】\n' + P.cfg.ending + '\n\n【預計主題】\n' + P.posts.filter((p) => p.status === 'idea').map((p) => '- id ' + p.id + '：' + p.topic).join('\n') + '\n\n（示範模式：實際內容由伺服器產生）' };
        else if (action === 'postSave') res = { success: true, id: saveOne(params.post || {}) };
        else if (action === 'postSaveMany') res = { success: true, saved: (params.posts || []).map(saveOne).length };
        else if (action === 'postDelete') {
          P.posts = P.posts.filter((x) => x.id !== Number(params.id));
          res = { success: true };
        } else if (action === 'postSiteSave') {
          const url = /^https?:\/\//.test(params.url) ? params.url : 'https://' + params.url;
          P.sites.push({ id: Math.max(0, ...P.sites.map((x) => x.id)) + 1, name: params.name, url, sort: P.sites.length + 1 });
          res = { success: true, sites: P.sites };
        } else if (action === 'postSiteDelete') {
          P.sites = P.sites.filter((x) => x.id !== Number(params.id));
          res = { success: true, sites: P.sites };
        } else {
          Object.assign(P.cfg, params.config || {});
          res = { success: true, config: P.cfg };
        }
      } catch (e) {
        return { success: false, message: e.message };
      }
      saveDemoDB(db);
      return res;
    }

    case 'caseShareList':
    case 'caseShareSave':
    case 'caseShareDelete':
    case 'caseShareUpload':
    case 'caseShareToRag':
    case 'caseShareCfgSave': {
      const C = (db.caseShare = db.caseShare || {
        cfg: { auto: false, useAi: true, audience: ['staff'], lastRun: '' },
        items: [
          { id: 1, owner: '0000', ownerName: '示範帳號', caseId: '', title: '金屬沖壓件反光刮傷檢測', industry: '金屬加工', testObject: '沖壓件', problem: '表面反光，刮傷在一般環形光下看不出來。', solution: '改用同軸光＋偏光片，5MP 相機搭 0.5x 遠心鏡頭。', hardware: '5MP 黑白相機、0.5x 遠心、同軸光', result: '刮傷檢出率 98%', notes: '', status: 'rag', attachments: [], createdAt: '2026-12-10 10:00', updatedAt: '2026-12-10 10:00', ragAt: '2026-12-11 02:00' },
          { id: 2, owner: 'amy', ownerName: '王小明', caseId: '', title: 'FAU 端面髒污檢測', industry: '光通訊', testObject: 'FAU 光纖陣列', problem: '端面直徑小、髒污很淡。', solution: '同軸光＋高倍率遠心，先對焦再拍。', hardware: '12MP 相機、2x 遠心', result: '', notes: '', status: 'ready', attachments: [], createdAt: '2026-12-15 15:00', updatedAt: '2026-12-15 15:00', ragAt: '' },
        ],
      });
      const now = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
      let res;
      if (action === 'caseShareList') res = { success: true, items: C.items.map((x) => Object.assign({ canEdit: true }, x)).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))), config: C.cfg, canRag: true };
      else if (action === 'caseShareSave') {
        const it = params.item || {};
        if (!it.title && !it.problem && !it.solution) return { success: false, message: '標題、遇到的問題、解決方案至少要填一個' };
        const old = C.items.find((x) => x.id === Number(params.id));
        const rec = Object.assign(old || { id: Math.max(0, ...C.items.map((x) => x.id)) + 1, owner: '0000', ownerName: '示範帳號', attachments: [], createdAt: now, ragAt: '' }, it, { updatedAt: now });
        if (rec.status === 'rag') rec.status = 'ready';
        if (!old) C.items.push(rec);
        res = { success: true, id: rec.id };
      } else if (action === 'caseShareDelete') {
        C.items = C.items.filter((x) => x.id !== Number(params.id));
        res = { success: true };
      } else if (action === 'caseShareUpload') {
        const rec = C.items.find((x) => x.id === Number(params.id));
        rec.attachments.push({ name: params.filename, url: '#', fileId: 'demo' });
        res = { success: true, attachments: rec.attachments };
      } else if (action === 'caseShareToRag') {
        const ids = (params.ids || []).map(Number);
        const todo = C.items.filter((x) => (ids.length ? ids.includes(x.id) : x.status === 'ready') && x.status !== 'draft' && x.status !== 'skip');
        todo.forEach((x) => Object.assign(x, { status: 'rag', ragAt: now }));
        C.cfg.lastRun = now + '（示範帳號）';
        res = { success: true, done: todo.length, results: todo.map((x) => ({ id: x.id, ok: true })) };
      } else {
        Object.assign(C.cfg, { auto: params.auto === true, useAi: params.useAi !== false, audience: params.audience || ['staff'] });
        res = { success: true, config: C.cfg };
      }
      saveDemoDB(db);
      return res;
    }

    case 'kbExtract':
      return { success: true, text: '（示範：Word / PDF 由伺服器轉文字）遠心鏡頭的放大倍率固定，物距改變時影像大小不變。\n\n景深較淺，工件高低差大時要注意。' };
    case 'kbAiSplit': {
      const paras = String(params.text || '').split(/\n{2,}/).filter((x) => x.trim());
      return { success: true, chunks: paras.map((t, i) => ({ text: t, title: '示範小標 ' + (i + 1) })), model: '示範模式', units: paras.length };
    }
    case 'kbImageUpload':
      return { success: true, id: 'DEMOIMG' + Date.now(), name: params.filename || 'image' };

    default:
      return { success: false, message: '示範模式尚未支援此操作: ' + action };
  }
}

// ---- 示範：每個帳號的 API 權限（跟 Code.gs 的 apiAccessOf_ 同一套預設：系統管理員開放、讀寫刪、不含帳號與系統管理；其他不開放）----
const DEMO_API_LEVELS = { read: '只能讀取', write: '讀取＋新增修改', delete: '讀取＋新增修改＋刪除' };
const DEMO_API_BLOCKS = [
  { key: 'products', label: '產品與詢價（產品搜尋、選型計算、報價系統）' },
  { key: 'cases', label: '案件管理' },
  { key: 'customers', label: '客戶與行事曆（客戶、聯絡人、聯繫紀錄）' },
  { key: 'files', label: '檔案製作（評估報告、行銷宣傳）' },
  { key: 'copy', label: '文案製作' },
  { key: 'bot', label: 'BOT 設定（客服機器人、員工助理）' },
  { key: 'prospects', label: '開發名單（陌生開發、寄開發信）' },
  { key: 'casebank', label: '案例分享（解決方案收集 → 知識庫）' },
  { key: 'posts', label: '發文管理（各平台發文、SEO / GEO / AEO）' },
  { key: 'admin', label: '🔐 帳號與系統管理（帳號、權限、登入紀錄、資料庫、群組）' },
];
function demoApiClean(a) {
  const keys = DEMO_API_BLOCKS.map((b) => b.key);
  return { on: a.on === true, level: DEMO_API_LEVELS[a.level] ? a.level : 'read', blocks: [...new Set((a.blocks || []).filter((k) => keys.includes(k)))], bind: a.bind === true };
}
function demoApiAccessOf(u) {
  if (u.ApiAccess) return Object.assign(demoApiClean(JSON.parse(u.ApiAccess)), { isDefault: false });
  if (u.Role === 'admin') return { on: true, level: 'delete', blocks: DEMO_API_BLOCKS.filter((b) => b.key !== 'admin').map((b) => b.key), bind: false, isDefault: true };
  return { on: false, level: 'read', blocks: [], bind: false, isDefault: true };
}
