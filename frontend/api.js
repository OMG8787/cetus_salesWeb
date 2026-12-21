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
  const list = (window.API_ACTIONS || []).filter((a) => apiAllowed.has(a.action) && (!q || [a.action, a.desc, a.block, a.params.join(' ')].join(' ').toLowerCase().includes(q)));
  let html = '';
  let group = '';
  list.forEach((a) => {
    if (a.group !== group) {
      if (group) html += '</tbody></table>';
      group = a.group;
      html += `<div class="api-g">${apiEsc(group)}</div><table class="api-t"><thead><tr><th>動作</th><th>權限</th><th>參數</th><th>說明</th></tr></thead><tbody>`;
    }
    html += `<tr><td><code>${apiEsc(a.action)}</code></td><td>${apiEsc(a.block)}${a.level ? '・' + apiEsc(a.level) : ''}</td><td>${a.params.map((p) => '<code>' + apiEsc(p) + '</code>').join(' ') || '—'}</td><td>${apiEsc(a.desc)}</td></tr>`;
  });
  if (group) html += '</tbody></table>';
  box.innerHTML = html || '<span class="calc-hint">沒有符合的動作</span>';
}

async function loadApiList() {
  const box = document.getElementById('api-list');
  // 動作說明檔登入後才載入（沒登入的訪客不會拿到整份清單）
  await new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'api-actions.js?v=20261217b';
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

/** 給 AI 的提示詞：網址從 config.js 與這頁的位置帶入，金鑰由使用者自己換。 */
function aiPromptText() {
  const apiUrl = typeof API_URL !== 'undefined' ? API_URL : '（API 網址：請看 frontend/config.js 的 API_URL）';
  const docUrl = location.href.split('#')[0].split('?')[0];
  return `你是我的工作助理，可以透過 API 操作鑫堡股份有限公司（CETUS SYSTEM CORPORATION）的 AOI 業務系統。請先讀 API 手冊頁 ${docUrl} ，再呼叫 apiCatalog 確認我的帳號能用哪些動作（回傳 allowed=true 的才能用），之後照我的指示操作。

API 網址：${apiUrl}
我的 API 金鑰：ak_（換成你自己的金鑰）

呼叫格式：一律 POST，body 是 JSON，帶 action、apiKey，其他參數放同一層；Content-Type: text/plain;charset=utf-8；要跟隨 302 轉址。回應一定有 success，失敗看 message。權限跟我的帳號走，遇到「權限不足」或「不開放 API 金鑰」就回報我，不要想辦法繞過。速度限制每分鐘 120 次、每小時 3,000 次。

常用動作（參數細節看手冊第 4、5 節與 apiCatalog）：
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

/** 操作原則：跟某些動作有關的那幾條，只在有開放時才列；編號重排 */
function promptRules() {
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
    .filter(([acts]) => !acts || acts.some(apiShown))
    .map(([, text], i) => `${i + 1}. ${text}`)
    .join('\n');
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
  if (initPublicPage()) loadApiList();
  else {
    document.getElementById('api-q').style.display = 'none';
    document.getElementById('api-list').innerHTML =
      '<div class="doc-note">登入後才會列出，而且只列你的帳號能用的動作。<button onclick="location.href=\'index.html\'">登入</button><br />AI 不用看這份清單：拿到金鑰後呼叫 <code>apiCatalog</code> 就會得到它能用的全部動作與權限。</div>';
  }
});
