/**
 * API 操作手冊頁：不用登入也能看（沒登入不顯示導覽列，見 common.js initPublicPage）。
 * 動作清單來自 api-actions.js（node tools/gen-api-doc.js 從 Code.gs 產生）；
 * 「全部動作一覽」要登入才顯示，而且只列伺服器 apiCatalog 說這個帳號能用的（權限判斷只在伺服器一處）。
 */
let apiAllowed = null; // null = 還沒拿到（沒登入或讀取失敗）→ 不列動作

function apiEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderApiList() {
  const box = document.getElementById('api-list');
  if (!apiAllowed) return;
  const q = (document.getElementById('api-q').value || '').trim().toLowerCase();
  const list = (window.API_ACTIONS || []).filter((a) => apiAllowed.has(a.action) && (!q || [a.action, a.desc, a.block, a.params.join(' '), a.example ? JSON.stringify(a.example) : ''].join(' ').toLowerCase().includes(q)));
  let html = '';
  let group = '';
  list.forEach((a) => {
    if (a.group !== group) {
      if (group) html += '</tbody></table>';
      group = a.group;
      html += `<div class="api-g">${apiEsc(group)}</div><table class="api-t"><thead><tr><th>動作</th><th>權限</th><th>參數</th><th>說明</th><th>完整範例（照抄改值）</th></tr></thead><tbody>`;
    }
    html += `<tr><td><code>${apiEsc(a.action)}</code></td><td>${apiEsc(a.block)}${a.level ? '・' + apiEsc(a.level) : ''}</td><td>${a.params.map((p) => '<code>' + apiEsc(p) + '</code>').join(' ') || '—'}</td><td>${apiEsc(a.desc)}</td><td>${a.example ? '<code class="api-ex">' + apiEsc(apiExample(a)) + '</code>' : '—'}</td></tr>`;
  });
  if (group) html += '</tbody></table>';
  box.innerHTML = html || '<span class="calc-hint">沒有符合的動作</span>';
}

/** 一個動作的完整請求範例：{"action":…,"apiKey":"ak_…", …參數範例} */
function apiExample(a) {
  return JSON.stringify(Object.assign({ action: a.action, apiKey: 'ak_你的金鑰' }, a.example || {}));
}

async function loadApiList() {
  const box = document.getElementById('api-list');
  // 動作說明檔登入後才載入（沒登入的訪客不會拿到整份清單）
  await new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'api-actions.js?v=20261222b';
    s.onload = s.onerror = resolve;
    document.body.appendChild(s);
  });
  const r = await callApi('apiCatalog', {}, { silent: true });
  if (!r || !r.success) {
    box.innerHTML = `<span class="calc-hint">讀不到你的可用動作（${apiEsc((r && r.message) || '未知錯誤')}），請重新整理或重新登入。</span>`;
    return;
  }
  apiAllowed = new Set((r.actions || []).filter((a) => a.allowed).map((a) => a.action));
  document.getElementById('api-list-hint').insertAdjacentHTML('beforeend', `（你的帳號可用 ${apiAllowed.size} 個）`);
  renderApiList();
  renderUiPicker();
  applyManualFilter();
  renderTaskPrompts();
}

// ---- 簡易操作畫面（產生器在 api-ui.js）----
/** 這個帳號能用、而且可以用 API 金鑰呼叫的動作 */
function uiCandidates() {
  return (window.API_ACTIONS || []).filter((a) => a.apiKey && apiAllowed && apiAllowed.has(a.action));
}

function renderUiPicker() {
  const box = document.getElementById('ui-box');
  if (!window.ApiUi) return;
  const list = uiCandidates();
  if (!list.length) {
    box.innerHTML = '<div class="doc-note">你的帳號目前沒有可以用 API 呼叫的功能，請系統管理員到「帳號管理 → API 權限」開啟。</div>';
    return;
  }
  let html = '';
  let group = '';
  list.forEach((a) => {
    if (a.group !== group) {
      if (group) html += '</div>';
      group = a.group;
      html += `<div class="api-g">${apiEsc(group)}</div><div class="ui-pick">`;
    }
    const on = ApiUi.SIMPLE_ACTIONS.includes(a.action);
    html += `<label class="inline-check" style="display:block;"><input type="checkbox" class="ui-act" value="${apiEsc(a.action)}" ${on ? 'checked' : ''} /> ${apiEsc(a.desc.split(/[：:（(]/)[0] || a.action)} <code>${apiEsc(a.action)}</code>${ApiUi.isWrite(a) ? ' <span class="calc-hint">（會寫入）</span>' : ''}</label>`;
  });
  if (group) html += '</div>';
  box.innerHTML = `<div style="margin:8px 0;"><button type="button" onclick="uiPickSimple()">只勾常用</button> <button type="button" class="btn-secondary" onclick="uiPickNone()">全部取消</button> <span class="calc-hint" id="ui-count"></span></div>
    <details><summary>選擇功能（預設已勾一般同事常用、欄位簡單的）</summary>${html}</details>
    <div style="margin:10px 0;"><button type="button" onclick="uiCopyPrompt()">📋 複製畫面提示詞（給 Muse）</button> <button type="button" class="btn-secondary" onclick="uiPreview()">👁 預覽 Muse 拿到的畫面</button> <button type="button" class="btn-secondary" onclick="uiDownload()">⬇ 下載可直接用的 HTML（自己貼金鑰）</button> <span id="ui-msg" class="calc-hint"></span></div>`;
  box.addEventListener('change', uiCount);
  uiCount();
}

function uiPicked() {
  const want = new Set([...document.querySelectorAll('.ui-act:checked')].map((x) => x.value));
  return uiCandidates().filter((a) => want.has(a.action));
}

function uiCount() {
  const el = document.getElementById('ui-count');
  if (el) el.textContent = `已選 ${uiPicked().length} 個功能`;
}

function uiPickSimple() {
  document.querySelectorAll('.ui-act').forEach((x) => (x.checked = ApiUi.SIMPLE_ACTIONS.includes(x.value)));
  uiCount();
}

function uiPickNone() {
  document.querySelectorAll('.ui-act').forEach((x) => (x.checked = false));
  uiCount();
}

/** mode：'muse' = 給 AI 建畫面（畫面不放金鑰，送出交給 AI）；'direct' = 下載直接用（自己貼金鑰） */
function uiOpts(mode) {
  return { apiUrl: typeof API_URL !== 'undefined' ? API_URL : '', title: 'AOI 業務系統 簡易操作畫面', mode: mode || 'muse' };
}

function uiNeedPick() {
  const list = uiPicked();
  if (!list.length) {
    alert('請至少勾選一個功能');
    return null;
  }
  return list;
}

function uiPreview() {
  const list = uiNeedPick();
  if (!list) return;
  const url = URL.createObjectURL(new Blob([ApiUi.buildUiHtml(list, uiOpts('muse'))], { type: 'text/html' }));
  window.open(url, '_blank');
}

function uiDownload() {
  const list = uiNeedPick();
  if (!list) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ApiUi.buildUiHtml(list, uiOpts('direct'))], { type: 'text/html' }));
  a.download = 'AOI簡易操作畫面.html';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function uiCopyPrompt() {
  const list = uiNeedPick();
  if (!list) return;
  const text = ApiUi.buildUiPrompt(list, uiOpts('muse'));
  const msg = document.getElementById('ui-msg');
  const ok = () => (msg.textContent = `已複製（${list.length} 個功能），貼給 Muse 就可以請它建畫面`);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => (msg.textContent = '瀏覽器不允許複製，請改用「下載 HTML 檔」'));
  else msg.textContent = '瀏覽器不允許複製，請改用「下載 HTML 檔」';
}

/**
 * 每段提示詞共用的開頭：網址、金鑰、怎麼呼叫、第一步呼叫 apiCatalog（照 desc 與 example 組參數，不用使用者再解釋）。
 * safeKey = true（有附前端 UI 的工作）：不叫使用者把金鑰貼進提示詞，改用 AI 的祕密儲存；失敗訊息、權限不足要原文回報。
 */
function promptHeader(safeKey) {
  const apiUrl = typeof API_URL !== 'undefined' ? API_URL : '（API 網址：請看 frontend/config.js 的 API_URL）';
  const docUrl = location.href.split('#')[0].split('?')[0];
  return `你可以透過 HTTP API 操作鑫堡股份有限公司（CETUS SYSTEM CORPORATION）的「AOI 業務系統」（Google Apps Script＋Google 試算表）。
- API 網址：${apiUrl}
- 我的 API 金鑰：${safeKey ? '不要寫在這份提示詞、UI 程式碼、檔案或回覆裡，也不要叫我把真金鑰貼在聊天裡。請用你的祕密／安全儲存讓我輸入 ak_ 開頭的金鑰。' : 'ak_（換成你自己的金鑰）'}
- API 手冊（給人看的，可略過）：${docUrl}

怎麼呼叫：
- POST 到 API 網址，Content-Type 用 text/plain;charset=utf-8，body 是 JSON：{"action":"動作名稱","apiKey":"金鑰", …參數}。參數直接放在同一層，不要包進 data 或 params。
- 一定要跟隨 302 轉址（curl 加 -L；fetch、Python requests 預設會跟）。金鑰不能放 HTTP 標頭；如果你的工具只能把金鑰放網址，就用 API 網址?apiKey=金鑰。
- 回應的 HTTP 狀態一律 200，看 success：成功是 {"success":true, …資料欄位直接在最外層}；失敗是 {"success":false,"message":"中文原因"}${safeKey ? '，失敗時把 message 原文顯示給我' : ''}。
- 日期 yyyy-MM-dd、時間 HH:mm，台灣時間。

第一步（每次開工都先做）：
呼叫 {"action":"apiCatalog","apiKey":"金鑰","onlyAllowed":true}，回傳：
- guide：呼叫規則、各種編號（rowIndex / Key / caseId / userId）從哪裡來、錯誤怎麼處理。
- actions：我能用的每個動作。desc = 做什麼、每個參數怎麼填；example = 參數範例（加上 action、apiKey 就能送）。
之後只用這份清單裡的動作，參數名稱照 desc 與 example，不要自己猜；清單裡沒有的就是我的帳號不能用${safeKey ? '，遇到權限不足原文回報我、請我找系統管理員，不要繞過' : ''}。
測試連線：{"action":"getProfile","apiKey":"金鑰"} 回 success:true 就是通了。`;
}

/** 通用提示詞：開頭＋常用工作＋操作原則 */
function aiPromptText() {
  return `你是我的工作助理。${promptHeader()}

常用工作與對應的動作（細節看 apiCatalog 的 desc 與 example）：
${promptActionLines()}

操作原則：
${promptRules()}`;
}

// ---- 手冊與提示詞只顯示這個帳號 API 有開放的功能（apiAllowed 由伺服器 apiCatalog 決定；沒登入 = 全部顯示）----
/** 這個動作要不要顯示：還沒拿到 apiCatalog（沒登入）就全部顯示 */
function apiShown(action) {
  return !apiAllowed || apiAllowed.has(action);
}

/** 「常用動作」每行由 [動作, 說明] 組成，只留開放的動作；整行都沒開放就不列 */
const PROMPT_ACTIONS = [
  [['getCustomers', '查客戶 getCustomers'], ['saveFollowUp', '記追蹤 saveFollowUp'], ['getCases', '查案件 getCases'], ['createCase', '建案件 createCase']],
  [['prospectQuery', '查開發名單 prospectQuery'], ['prospectImportCheck', '匯入前檢查 prospectImportCheck'], ['prospectImport', '匯入 prospectImport（source 必填）']],
  [['prospectMailBulk', '寄開發信 prospectMailBulk（keys 陣列、attachKey=auto 依類型自動帶附件；一定先 dryRun=true 統計再寄；已寄過／拒絕聯絡／沒信箱會自動略過）']],
  [['workAgenda', '今日工作 workAgenda（days=0 是今天與逾期）']],
  [['botAssist', '問公司知識庫（RAG）botAssist（text 放問題，請它附資料來源）']],
  [['kbSubmit', '投知識進 RAG kbSubmit（title、audience 只給 ["staff"]，對外客服要用的才加 "cs"；chunks=[{title,content}]；投完要等系統管理員核准才生效）']],
  [['postSaveMany', '寫文章：先 postBrief 拿寫作指示，寫好用 postSaveMany 傳回（status 用 draft 或 scheduled＋planAt，不要設 posted）']],
  [['caseShareSave', '記案例 caseShareSave'], ['searchProducts', '查產品 searchProducts']],
];

function promptActionLines() {
  const lines = PROMPT_ACTIONS.map((row) => row.filter(([act]) => apiShown(act)).map(([, text]) => text).join('；')).filter(Boolean);
  return lines.length ? lines.map((l) => '- ' + l).join('\n') : '- （用 apiCatalog 看我的帳號能用哪些動作）';
}

/** 第 1 條原則：括號裡的例子只舉這個帳號有開放的動作 */
function writeFirstRule() {
  const eg = [['prospectImportCheck', '匯入名單先 prospectImportCheck'], ['prospectMailBulk', '寄信先 dryRun']].filter(([a]) => apiShown(a)).map(([, t]) => t);
  return `寫入前先查現況${eg.length ? '（' + eg.join('、') + '）' : ''}，避免重複。`;
}

/** 操作原則：跟某些動作有關的那幾條，只在有開放時才列；編號重排。generalOnly = 只要通用的（依工作的提示詞已經各自寫了該工作的規則） */
function promptRules(generalOnly) {
  const rules = [
    [null, writeFirstRule()],
    [null, '寄信、刪除、大量修改這類不可逆動作，先把對象與數量列給我確認；我確認過的固定流程照做，不用逐次問。'],
    [null, '結果不確定時先查系統狀態再決定要不要重試，不要重複寄信或重複新增。'],
    [null, '回報時講清楚做了什麼、成功幾筆、略過幾筆與原因；客戶電話、Email 等個資不要整批抄出來。'],
    [['postSaveMany', 'caseShareSave'], '文章不寫實際產品型號，只寫規格範圍與選型方法；不編造客戶名稱、數據或價格；案例不是真實客戶時寫成應用情境。'],
    [['kbSubmit'], 'RAG 投稿前先完整讀過內容（檔案先轉成文字、確認沒有亂碼或缺頁），讀懂再決定標題、分類與切段，不要只看檔名就投。大分類（bigCategory）與主題（topic）先用 botKbList 看現有清單，優先沿用既有名稱、一字不差；沒有合適的才新增，並先問我。'],
    [['kbSubmit'], '投稿成功不等於查得到：要等系統管理員核准後，再用 botAssist 問一次，確認有引用到；查不到就回報我，不要為了測試把內部資料改成 cs（對外客服看得到）。價格、客戶資料等內部資訊一律只給 staff。'],
    [null, '我的 API 金鑰只用來呼叫上面的 API 網址，不要寫進檔案、程式碼、文章或任何回覆內容，也不要傳給其他服務。'],
  ];
  return rules
    .filter(([acts]) => !acts || (!generalOnly && acts.some(apiShown)))
    .map(([, text], i) => `${i + 1}. ${text}`)
    .join('\n');
}

// ---- 依工作複製的提示詞：每段都含共用開頭（promptHeader），只顯示帳號有開放的工作 ----
const TASK_PROMPTS = [
  {
    id: 'prospect-import', title: '📥 整理資料匯入開發名單', need: ['prospectImportCheck', 'prospectImport'],
    body: `你是我的開發名單整理助手。請把我給你的資料（Excel、文字、展覽名錄…）整理後匯入開發名單。
步驟：
1. 把資料整理成 rows：每家一筆 { Name（公司全名，必填）, TaxId, Address, Phone, Email, Website, Contact, Products, Category, Type（設備商 / 一般使用者，看不出來就不填）, Notes }。英文名公司不要自己翻成中文名，查不到中文名就用英文名。
2. 先呼叫 prospectImportCheck（rows 同上，不會寫入），看哪些是新的、哪些已在名單、已是客戶或這批重複。
3. 把「要新增幾家、哪些重複會略過」列給我確認；我說好再呼叫 prospectImport：source 必填（來源名稱，例如「2026 自動化展」）、tags 選填、rows 一次最多 3000 筆（太多就分批）。只會新增，已存在的只補空白欄位、不覆蓋。
4. 回報：新增幾家、補資料幾家、略過幾家與原因。`,
  },
  {
    id: 'prospect-mail', title: '✉️ 寄開發信', need: ['prospectQuery', 'prospectMailBulk'],
    body: `你是我的開發信寄送助手。
步驟：
1. 用 prospectQuery 找出要寄的公司（例如 stages: ["未處理"]、has: "E" 有 Email、q 關鍵字），記下每家的 Key。每頁最多 100 筆，用 page 翻頁。
2. 先呼叫 prospectMailBulk：keys = Key 陣列（一次最多 100 家）、attachKey: "auto"（依類型自動帶附件）、dryRun: true（只統計不寄）。
3. 把統計（可寄幾家、已寄過、拒絕聯絡、沒信箱、沒有信件內容各幾家）列給我確認；我說可以再拿掉 dryRun 送一次真的寄。已寄過的不會重寄（除非 resend: true，要我同意）；第二階段重寄（resend: true）只會寄給開發狀態還是「開發中」的，已聯絡、有興趣、無意願等一律略過（統計裡的 moved）。
4. 沒有信件內容的公司，用 prospectMailPreview（key、regen: true）讓系統的 AI 寫，或告訴我。
5. 回報：寄出幾家、略過幾家與原因、今天剩下的額度。不要把收件人 Email 整批貼出來。`,
  },
  {
    id: 'cs-bot', title: '🤖 客服機器人管理（看對話、接手、聯繫名單、補知識）', need: ['botConversations', 'botThread', 'botAlerts', 'botLeads'],
    body: `你是我的客服助手，幫我管理公司的對外客服機器人（LINE 官方帳號與官網客服視窗會自動回答客人）。你不能扮成客人跟機器人對話，只能用下面的動作幫我管理：
1. 看有哪些客人來問：botConversations（每位客人有 userId、來源、最後一句、是否小編接手中）；看某位客人的完整對話：botThread（userId）。
2. 待回覆提醒：botAlerts（客人要找真人、留了聯繫資料、機器人答不出來）；我處理完才用 botAlertAck（type、id 照 botAlerts 回傳的）標記。
3. 客人留下的聯繫資料：botLeads。整理時只講公司名稱、需求與筆數，不要把電話、Email 整批貼出來。
4. 機器人現在看得到哪些資料：botCsPreview。
5. 接手回覆網站訪客：botTakeover（機器人暫停回這位客人）→ botHumanReply（userId、text）→ 處理完 botResume 還給機器人。回覆內容一定先給我看過、我說可以才送；LINE 的客人不能用 botHumanReply，要提醒我去 LINE 官方帳號後台回。
6. 機器人答不好、知識庫缺資料：整理成知識用 kbSubmit 投稿（audience: ["cs","staff"] 才是給對外客服用；價格、客戶資料等內部資訊只能給 ["staff"]），投稿要系統管理員核准才會生效。
7. 不要用 botSaveSettings、botSaveAi、botSaveStaff、botPushNow、botKbSave、botKbDocSave、botKbSetAudience、botKbDelete 改機器人設定或直接改知識庫；需要改就告訴我要改什麼。
每次回報：新的對話幾位、待回覆幾件（列出客人與問題摘要）、建議怎麼回。`,
  },
  {
    id: 'kb', title: '📚 知識庫投稿＋AI 助理客服 RAG 投稿 UI', need: ['kbSubmit'],
    body: `你是我的知識庫整理助手，把我給你的資料投稿到公司機器人的知識庫。
步驟：
1. 先完整讀過資料（檔案先轉成文字，確認沒有亂碼或缺頁），讀懂再決定標題與切段，不要只看檔名就投。
2. 有 botKbList 的話先呼叫，看現有的大分類（BigCategory）與主題（Topic），優先沿用既有名稱、一字不差；沒有合適的才新增，並先問我。
3. 自己切好段：每段一個小標＋300～800 字內容，一段只講一件事。這就是預設的 AI 拆／解析，不要預設 500 字切、100 字重疊。
4. 呼叫 kbSubmit：title、bigCategory、topic、audience、chunks = [{ title, content }]。audience：內部資料（價格、客戶、內部流程）只給 ["staff"]；對外客服也能講的才給 ["cs","staff"]。
5. 投稿一律要系統管理員核准才生效。核准後用 botAssist 問一次相關問題，確認有引用到；查不到就告訴我，不要為了測試把內部資料改成 cs。
6. 回報：投了幾份、各切幾段、投稿編號。`,
  },
  {
    id: 'posts', title: '📝 寫文章（發文管理）', need: ['postBrief', 'postSaveMany'],
    body: `你是我的文章寫手。
步驟：
1. 呼叫 postBrief，拿到 prompt（完整寫作指示：共同內容、結尾詞、SEO / GEO / AEO 規則、還沒內容的預計主題清單、回傳格式）。
2. 照 prompt 的規則，為預計主題寫文章。不寫實際產品型號，只寫規格範圍與選型方法；不編造客戶名稱、數據或價格；案例不是真實客戶時寫成應用情境。
3. 寫好用 postSaveMany 一次傳回（posts 陣列，最多 50 篇）：帶 id = 更新那個預計主題；status 用 draft（草稿）或 scheduled（要 planAt "yyyy-MM-dd HH:mm"），不能設 posted。
4. 回報：寫了幾篇、每篇標題、哪些失敗與原因。`,
  },
  {
    id: 'agenda', title: '📅 今日工作與客戶追蹤', need: ['workAgenda'],
    body: `你是我的業務助理。
1. 呼叫 workAgenda（days: 0 = 今天與逾期；7 = 7 天內），整理成今天要做的事：要追蹤的開發名單、客戶、行程。
2. 我告訴你聯絡結果時，幫我記下來：開發名單用 prospectLogAdd（key、method、content、nextFollowUp、stage）；客戶用 saveFollowUp（rowIndex、companyName、log、fields.NextFollowUpDate）。rowIndex 從 getCustomers 拿，companyName 要一字不差。
3. 記錄前先把要寫的內容唸給我確認。回報：記了幾筆、下次追蹤日。`,
  },
  {
    id: 'readonly', title: '🔎 只讀資料、做分析', need: [],
    body: `請只用讀取類的動作（名稱是 get、search、query、list 開頭，或 desc 寫「查看」的）幫我查資料、做分析，不要新增、修改或刪除任何資料。
我想知道：（寫下你的問題，例如：這個月新增了哪些開發名單、各來源各幾家；某產品的歷史報價）`,
  },
];

/** 有前端 UI 的工作（api-task-ui.js 的 TASK_UI）：full = 完整交接全文原樣輸出；guide＋html = 提示詞最後接「前端 UI」說明＋完整 HTML */
function taskUi(t) {
  return typeof TASK_UI !== 'undefined' ? TASK_UI[t.id] : null;
}

function taskPromptText(t) {
  const ui = taskUi(t);
  if (ui && ui.full) return ui.full.split('{{API_URL}}').join(typeof API_URL !== 'undefined' ? API_URL : '（API 網址見 API 手冊）');
  let text = t.body + '\n\n' + promptHeader(!!ui) + '\n\n共同原則：\n' + promptRules(true);
  if (ui) text += '\n\n' + ui.guide + '\n\n完整 UI 程式碼（單一 HTML 檔）\n' + ui.html;
  return text;
}

/** 完整全文第一行的版號「（1.0.1 版）」→ "1.0.1"；沒有回空字串 */
function taskVersion(t) {
  const ui = taskUi(t);
  const m = ui && ui.full ? ui.full.split('\n')[0].match(/（(\d+(?:\.\d+)+) 版）/) : null;
  return m ? m[1] : '';
}

function renderTaskPrompts() {
  const box = document.getElementById('task-prompts');
  if (!box) return;
  const list = TASK_PROMPTS.filter((t) => t.need.every(apiShown));
  box.innerHTML = list.length
    ? list.map((t) => `<details class="task-p"><summary>${apiEsc(t.title)}${taskVersion(t) ? ` <span class="calc-hint">（${apiEsc(taskVersion(t))} 版）</span>` : ''}</summary><button type="button" onclick="copyTaskPrompt('${t.id}', this)">📋 複製這段</button> <span class="calc-hint"></span><pre class="doc-pre">${apiEsc(taskPromptText(t))}</pre></details>`).join('')
    : '<div class="doc-note">你的 API 沒有開放這些工作用到的功能。</div>';
}

function copyTaskPrompt(id, btn) {
  const t = TASK_PROMPTS.filter((x) => x.id === id)[0];
  const msg = btn.nextElementSibling;
  const text = taskPromptText(t);
  const done = () => (msg.textContent = taskUi(t) ? '已複製，貼給 Muse；金鑰請用 Muse 的祕密儲存輸入，不要貼在聊天裡' : '已複製，貼給 AI 後記得把金鑰換成你自己的');
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => (msg.textContent = '瀏覽器不允許複製，請直接選取下面的文字複製'));
  else msg.textContent = '瀏覽器不允許複製，請直接選取下面的文字複製';
}

/** 手冊裡標了 data-actions 的範例／章節：一個動作都沒開放就藏起來 */
function applyManualFilter() {
  document.querySelectorAll('[data-actions]').forEach((el) => {
    el.style.display = el.dataset.actions.split(/\s+/).some(apiShown) ? '' : 'none';
  });
  const flows = [...document.querySelectorAll('#flows ~ div[data-actions]')].filter((el) => !el.querySelector('#posts'));
  const none = document.getElementById('flows-none');
  if (none) none.style.display = flows.length && flows.every((el) => el.style.display === 'none') ? '' : 'none';
  document.getElementById('ai-prompt').textContent = aiPromptText();
}

function copyAiPrompt() {
  const text = aiPromptText();
  const msg = document.getElementById('prompt-msg');
  const done = () => (msg.textContent = '已複製，貼給 AI 後記得把金鑰換成你自己的');
  // 舊瀏覽器或不允許剪貼簿時：選取下面的文字再用 execCommand 複製
  const fallback = () => {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('ai-prompt'));
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (e) {}
    msg.textContent = copied ? '已複製，貼給 AI 後記得把金鑰換成你自己的' : '已幫你選取下面的文字，按 Ctrl+C 複製';
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('api-url').textContent = typeof API_URL !== 'undefined' ? API_URL : '（請看 frontend/config.js 的 API_URL）';
  document.getElementById('ai-prompt').textContent = aiPromptText();
  renderTaskPrompts();
  if (initPublicPage()) loadApiList();
  else {
    document.getElementById('api-q').style.display = 'none';
    document.getElementById('api-list').innerHTML =
      '<div class="doc-note">登入後才會列出，而且只列你的帳號能用的動作。<button onclick="location.href=\'index.html\'">登入</button><br />AI 不用看這份清單：拿到金鑰後呼叫 <code>apiCatalog</code>（加 <code>onlyAllowed: true</code>）就會得到它能用的全部動作、說明與參數範例。</div>';
  }
});
