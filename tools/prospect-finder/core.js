/**
 * tools/prospect-finder/core.js - 撈客戶的共用邏輯（本機 撈客戶.bat 的 server.js 與雲端 tools/cloud/run.js 共用）
 * 提示詞、結構化格式、比對重複、套信件模板、轉成系統開發名單欄位。只放純函式，不碰網路與檔案。
 */
// 本身做 AOI 的同業：不要找
const PEERS = ['由田', '牧德', '德律', '晶彩', '致茂', '久元'];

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
          email: { type: 'string', description: '官網或公開資料上的業務 / 聯絡信箱（最主要的一個）' },
          emails: { type: 'array', items: { type: 'string' }, description: '這家公司查到的所有信箱（官網首頁、聯絡我們、各部門 / 各據點窗口都算），最多 10 個；人資、投資人關係、noreply 不要放' },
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
    '2. 以選到的模板為骨架，保留它的重點與語氣；官網查到的產品、製程只用來挑要條列哪幾項配合項目，不要在信裡介紹對方公司。',
    `3. {公司} 換成對方公司簡稱（照官網寫法，不可自己翻譯）、{寄件人} 換成「${mc.sender || '鑫堡業務'}」、{產品} 換成對方的產品。`,
    '4. 不要寫署名（系統會自動接在最後）；不可捏造合作案例、客戶名稱、數字或對方沒寫的需求。繁體中文（台灣用語）。',
    '',
    '### 模板',
    tpls,
  ].concat(mailCapsPrompt(mc), mailSamplesPrompt(mc), mailRulesPrompt(mc)).join('\n');
}

/** 鑫堡技術與能力清單（寄信設定可改）：條列的配合項目只能從這裡挑。舊版 Code.gs 沒有就不加。 */
function mailCapsPrompt(mc) {
  const caps = String(mc.capabilities || '').trim();
  if (!caps) return [];
  return ['', '### 鑫堡技術與能力清單（推薦項目只能從這裡挑；「→」後面是適合的對象 / 用途，用來比對對方官網）', caps];
}

/** 系統的開發信寫法規定（Code.gs 的 PS_MAIL_RULES / PS_MAIL_PUSH，各款一份）：跟模板、範例衝突時以這裡為準。舊版 Code.gs 沒有就不加。 */
function mailRulesPrompt(mc) {
  const rules = mc.rules && typeof mc.rules === 'object' ? mc.rules : null;
  if (!rules) return [];
  return ['', '### 寫法規定（最優先，依選到的模板款式套用）', ...Object.keys(rules).map((k) => `#### ${k}\n${rules[k]}`)];
}

/** 業務親自改過再寄出的信（系統「學習範例」）：寫信時照這些信的寫法，比模板優先。 */
function mailSamplesPrompt(mc) {
  const list = Array.isArray(mc.samples) ? mc.samples : [];
  if (!list.length) return [];
  return [
    '',
    '### 業務親自改寫後寄出的信（最重要：照這些信的語氣、長度、段落結構、開頭結尾與用詞寫，模板只當骨架；不要照抄裡面的公司名稱與細節）',
    ...list.map((x, i) => `— 範例 ${i + 1}（${x.kind}，寄給 ${x.company}）—\n主旨：${x.subject}\n${x.body}`),
  ];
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
    '3a. 信箱要抓齊：首頁、「聯絡我們」頁、各部門或各據點的窗口都要看，查到幾個就全部放進 emails（業務寄信會一次寄給全部）。首頁沒有信箱就再開聯絡頁、關於我們頁找一次；真的都沒有才留空。人資、投資人關係、noreply 這類不是業務窗口的不要放。',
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

/** 只把關鍵字相關的既有公司名稱放進提示，避免提示太長浪費額度 */
function excludeFor(q, index) {
  const kw = String(q.keyword || '').split(/[\s,，、]+/).filter((w) => w.length >= 2);
  return kw.length ? index.map((r) => String(r[0] || '')).filter((n) => n && kw.some((w) => n.indexOf(w) > -1)).slice(0, 150) : [];
}

/** Claude 的結果 → 標重複、套模板款式與名稱（q.mail = 系統寄信設定，沒有就不套） */
function finishList(companies, q, index) {
  const list = markDuplicates(companies || [], index);
  list.forEach((c) => {
    if (!q.mail || !c.mailBody) return;
    c.mailTemplate = mailKindFor(c, q.type);
    const t = q.mail.templates.find((x) => x.key === c.mailTemplate);
    c.mailLabel = t ? t.label : '';
  });
  return list;
}

function toRow(c, type, signature) {
  // 主要信箱 + 其他所有信箱（去重、最多 10 個）：第一個存 Email，其餘存其他聯絡人，寄信時一起寄
  const mails = [...new Set([c.email].concat(c.emails || []).map((m) => String(m || '').trim().toLowerCase()).filter((m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)))].slice(0, 10);
  const notes = [c.reason && '適合原因：' + c.reason, c.peerRisk && '⚠ 可能是同業（也賣 AOI / 機器視覺 / 檢測設備），聯繫前先確認', c.sourceUrl && '來源：' + c.sourceUrl, c.nameEn && c.nameEn !== c.name && '英文名：' + c.nameEn]
    .filter(Boolean)
    .join('\n');
  return {
    Name: c.name, TaxId: c.taxId || '', Website: c.website || '', Phone: c.phone || '', Email: mails[0] || '', Address: c.address || '',
    Contacts: mails.slice(1).map((m) => ({ email: m })),
    Category: c.category || '', Products: c.products || '', Contact: c.contact || '', Notes: notes, Type: type === '一般使用者' || type === '設備商' ? type : '',
    MailSubject: c.mailBody ? String(c.mailSubject || '').slice(0, 120) : '',
    MailBody: c.mailBody ? String(c.mailBody).trim() + (signature ? '\n\n' + signature : '') : '',
    Peer: c.peerRisk ? ('可能同業（本機撈客戶）：' + (c.products || c.category || '')).slice(0, 120) : '',
  };
}

module.exports = { PEERS, SCHEMA, MAIL_KINDS, normName, domainOf, markDuplicates, schemaFor, mailKindFor, buildPrompt, excludeFor, finishList, toRow };
