/**
 * home.js - 首頁：常用網站（一鍵開啟）、行事曆行程、常用型號、備忘錄
 */
let sites = [];
let siteDraft = [];
let memos = [];

function esc(str) {
  return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ------------------------------------------------------------
// 常用網站
// ------------------------------------------------------------
async function loadSites() {
  const result = await callApi('getShortcuts', {});
  if (!result.success) return;
  sites = result.shortcuts;
  renderSites();
}

function renderSites() {
  const box = document.getElementById('site-list');
  box.innerHTML = '';
  if (!sites.length) {
    box.innerHTML = '<span class="calc-hint">還沒有常用網站，按右上角「編輯」加入。</span>';
    return;
  }
  sites.forEach((s) => {
    const a = document.createElement('a');
    a.className = 'site-chip';
    a.href = s.Url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.innerHTML = `${esc(s.Title)}${s.OpenOnStart ? ' <span class="auto" title="預設開啟">★</span>' : ''}`;
    box.appendChild(a);
  });
}

/**
 * 一次開啟所有「預設開啟」的網站。瀏覽器規定「一次點擊只能開一個分頁」，多開的會被當成廣告彈窗擋掉，
 * 網頁本身無法繞過。解法有兩種：① 在網址列允許本網站的彈出式視窗（設一次就永久有效）；
 * ② 按「下載啟動檔」，下載一個 .bat，之後雙擊它就能一次開好全部（Windows）。
 */
function openAllSites() {
  const targets = sites.filter((s) => s.OpenOnStart);
  const hint = document.getElementById('site-hint');
  if (!targets.length) {
    hint.textContent = '沒有標「預設開啟」的網站，按「編輯」勾選。';
    return;
  }
  const blocked = [];
  targets.forEach((s) => {
    const w = window.open(s.Url, '_blank');
    if (w) w.opener = null;
    else blocked.push(s);
  });
  if (!blocked.length) {
    hint.textContent = `已開啟 ${targets.length} 個網站。`;
    return;
  }
  hint.innerHTML = `瀏覽器一次點擊只讓開一個分頁，另外 ${blocked.length} 個被擋住了。<br>
    <strong>方法一（設一次永久有效）</strong>：點網址列右側的「已封鎖彈出式視窗」圖示 → 選「一律允許 ${esc(location.host)} 顯示彈出式視窗」→ 再按一次「一鍵開啟」。<br>
    <strong>方法二</strong>：<a href="#" onclick="downloadLauncher(); return false;">下載啟動檔（.bat）</a>，之後雙擊它就會一次開好全部預設網站。<br>
    或直接點下面被擋的網站：`;
  blocked.forEach((s) => {
    const a = document.createElement('a');
    a.href = s.Url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = ' ' + s.Title + ' ';
    hint.appendChild(a);
  });
}

/** 產生 Windows 批次檔：雙擊就用預設瀏覽器開啟所有預設網站，不受瀏覽器彈窗限制。 */
function downloadLauncher() {
  const targets = sites.filter((s) => s.OpenOnStart);
  if (!targets.length) return alert('沒有標「預設開啟」的網站');
  const lines = ['@echo off', 'chcp 65001 >nul'].concat(targets.map((s) => `start "" "${s.Url.replace(/"/g, '').replace(/%/g, '%%')}"`));
  const crlf = String.fromCharCode(13, 10);
  const blob = new Blob([String.fromCharCode(0xfeff) + lines.join(crlf) + crlf], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '上班一鍵開啟網站.bat';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function toggleSiteEdit() {
  const box = document.getElementById('site-edit');
  const show = box.style.display === 'none';
  box.style.display = show ? '' : 'none';
  if (show) {
    siteDraft = sites.map((s) => Object.assign({}, s));
    if (!siteDraft.length) siteDraft.push({ Title: '', Url: '', OpenOnStart: true });
    renderSiteRows();
  }
}

function renderSiteRows() {
  const box = document.getElementById('site-edit-rows');
  box.innerHTML = '';
  siteDraft.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'site-edit-row';
    row.innerHTML = `
      <input placeholder="名稱" value="${esc(s.Title)}" oninput="siteDraft[${i}].Title = this.value" />
      <input placeholder="網址，例如 mail.google.com" value="${esc(s.Url)}" oninput="siteDraft[${i}].Url = this.value" />
      <label class="inline-check"><input type="checkbox" ${s.OpenOnStart ? 'checked' : ''} onchange="siteDraft[${i}].OpenOnStart = this.checked" /> 預設開啟</label>
      <button class="btn-secondary" onclick="removeSiteRow(${i})">刪除</button>`;
    box.appendChild(row);
  });
}

function addSiteRow() {
  siteDraft.push({ Title: '', Url: '', OpenOnStart: true });
  renderSiteRows();
}

function removeSiteRow(i) {
  siteDraft.splice(i, 1);
  renderSiteRows();
}

async function saveSites() {
  const result = await callApi('saveShortcuts', { shortcuts: siteDraft });
  if (!result.success) return alert(result.message);
  document.getElementById('site-edit').style.display = 'none';
  await loadSites();
}

// ------------------------------------------------------------
// 行事曆
// ------------------------------------------------------------
async function loadEvents() {
  const days = Number(document.getElementById('cal-days').value);
  const box = document.getElementById('event-list');
  box.innerHTML = '<span class="calc-hint">讀取中...</span>';
  const from = localTodayStr();
  const d = new Date(from + 'T12:00:00');
  d.setDate(d.getDate() + days - 1);
  const to = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const result = await callApi('calGetEvents', { from, to, scope: 'all' });
  if (!result.success) {
    box.innerHTML = `<span class="calc-hint">${esc(result.message)}</span>`;
    return;
  }
  if (!result.events.length) {
    box.innerHTML = '<span class="calc-hint">這段期間沒有行程。</span>';
    return;
  }
  box.innerHTML = '';
  result.events.forEach((ev) => {
    const time = `${ev.startDate.slice(5)} ${ev.allDay ? '全天' : ev.startTime}`;
    const row = document.createElement('div');
    row.className = 'event-row';
    const badge = ev.source === 'followup' ? '<span class="ws-badge follow">客戶追蹤</span>' : !ev.isMine ? `<span class="ws-badge shared">${esc(ev.ownerName)} 分享</span>` : '';
    row.innerHTML = `<span class="event-time">${esc(time)}</span><span style="flex:1">${esc(ev.title)}${ev.location ? ' <span class="calc-hint">@' + esc(ev.location) + '</span>' : ''}${badge}</span>`;
    const btn = document.createElement('button');
    btn.className = 'btn-secondary';
    btn.textContent = '存成備忘';
    btn.onclick = () => saveEventAsMemo(ev, time);
    row.appendChild(btn);
    box.appendChild(row);
  });
}

async function saveEventAsMemo(ev, time) {
  const result = await callApi('addMemo', { title: ev.title, content: `行程時間：${time}${ev.location ? '\n地點：' + ev.location : ''}`, shareMode: 'self' });
  if (!result.success) return alert(result.message);
  loadMemos();
}

// ------------------------------------------------------------
// 工作清單（首頁小卡：未完成的前 8 項，可勾選完成；完整功能在「工作清單」頁）
// ------------------------------------------------------------
async function loadTodos() {
  const box = document.getElementById('todo-list');
  const r = await callApi('todoGet', { scope: 'all', status: 'open' }, { silent: true });
  if (!r.success) {
    box.innerHTML = `<span class="calc-hint">${esc(r.message || '')}</span>`;
    return;
  }
  const today = r.today || localTodayStr();
  if (!r.todos.length) {
    box.innerHTML = '<span class="calc-hint">沒有未完成的工作 🎉</span>';
    return;
  }
  box.innerHTML = r.todos
    .slice(0, 8)
    .map((t) => {
      const late = t.dueDate && t.dueDate < today;
      return `<div class="todo-row"><input type="checkbox" ${t.canEdit ? '' : 'disabled'} onchange="homeTodoDone(${t.id}, this.checked)" />
        <div class="todo-main"><div class="todo-title">${esc(t.title)} <span class="todo-pri p-${esc(t.priority)}">${esc(t.priority)}</span>${t.isMine ? '' : `<span class="ws-badge shared">${esc(t.ownerName)} 分享</span>`}</div>
        ${t.dueDate ? `<div class="todo-meta"><span class="${late ? 'late' : ''}">${late ? '已逾期 ' : '期限 '}${esc(t.dueDate.slice(5))}</span></div>` : ''}</div></div>`;
    })
    .join('') + (r.todos.length > 8 ? `<div class="calc-hint">還有 ${r.todos.length - 8} 項，到「工作清單」查看。</div>` : '');
}

async function homeTodoDone(id, done) {
  const r = await callApi('todoSetStatus', { id, status: done ? 'done' : 'todo' }, { silent: true });
  if (!r.success) alert(r.message);
  loadTodos();
}

async function quickAddTodo() {
  const input = document.getElementById('todo-quick');
  const title = input.value.trim();
  if (!title) return;
  const r = await callApi('todoSave', { title });
  if (!r.success) return alert(r.message);
  input.value = '';
  loadTodos();
}

// ------------------------------------------------------------
// 常用型號
// ------------------------------------------------------------
async function loadFavorites() {
  if (!canRead('products')) return; // 沒有產品權限：卡片已隱藏，不用讀
  const result = await callApi('getFavorites', {});
  const box = document.getElementById('fav-list');
  box.innerHTML = '';
  if (!result.success || !result.favorites.length) {
    box.innerHTML = '<span class="calc-hint">還沒有常用型號。</span>';
    return;
  }
  result.favorites.forEach((m) => {
    const a = document.createElement('a');
    a.className = 'site-chip';
    a.href = 'products.html?fav=1';
    a.textContent = m;
    box.appendChild(a);
  });
}

// ------------------------------------------------------------
// 備忘錄（預設只有自己看，可分享給指定的人 / 群組 / 全部；被分享的人只能看，只有建立者能改/刪）
// ------------------------------------------------------------
async function loadMemos() {
  const result = await callApi('getMemos', {});
  if (!result.success) return;
  memos = result.memos;
  renderMemos();
}

/** 展開中的備忘錄（記在這台瀏覽器，重新整理後維持；預設全部收合，只看標題與第一行） */
const MEMO_OPEN_KEY = 'home_memo_open';
let memoOpen = new Set();
try { memoOpen = new Set(JSON.parse(localStorage.getItem(MEMO_OPEN_KEY) || '[]')); } catch (e) {}
const memoKey = (m) => String(m.RowIndex) + '|' + (m.LastUpdated || '');
function saveMemoOpen() {
  try { localStorage.setItem(MEMO_OPEN_KEY, JSON.stringify(Array.from(memoOpen).slice(-200))); } catch (e) {}
}

/** 目前篩選＋搜尋後的備忘錄 */
function filteredMemos() {
  const filter = document.getElementById('memo-filter').value;
  const words = (document.getElementById('memo-search').value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return memos.filter((m) => {
    if (filter === 'mine' ? !m.IsMine : filter === 'shared' ? m.IsMine : false) return false;
    if (!words.length) return true;
    const hay = [m.Title, m.Content, m.OwnerName, m.ShareLabel, m.LastUpdated].join(' ').toLowerCase();
    return words.every((w) => hay.indexOf(w) > -1);
  });
}

/** 搜尋字加底色 */
function memoMark(text, words) {
  let html = esc(text);
  words.forEach((w) => {
    const ew = esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp('(' + ew + ')(?![^<]*>)', 'gi'), '<mark>$1</mark>');
  });
  return html;
}

function renderMemos() {
  const box = document.getElementById('memo-list');
  box.innerHTML = '';
  const list = filteredMemos();
  const words = (document.getElementById('memo-search').value || '').trim().split(/\s+/).filter(Boolean);
  const total = memos.length;
  document.getElementById('memo-count').textContent = total ? (list.length === total ? `共 ${total} 則（點一則可展開 / 收合）` : `找到 ${list.length} 則／共 ${total} 則`) : '';
  const allOpen = list.length && list.every((m) => memoOpen.has(memoKey(m)));
  document.getElementById('memo-toggle-all').textContent = allOpen ? '全部收合' : '全部展開';
  if (!list.length) {
    box.innerHTML = `<span class="calc-hint">${total ? '沒有符合的備忘錄。' : '沒有備忘錄。'}</span>`;
    return;
  }
  list.forEach((m) => {
    // 有搜尋字時，內容裡有符合的那則自動展開，方便看到在哪裡
    const hitBody = words.length && words.some((w) => String(m.Content || '').toLowerCase().indexOf(w.toLowerCase()) > -1);
    const open = memoOpen.has(memoKey(m)) || hitBody;
    const div = document.createElement('div');
    div.className = 'memo-item' + (m.ShareMode && m.ShareMode !== 'self' ? ' shared' : '') + (open ? ' open' : '');
    const tag = m.IsMine ? (m.ShareMode && m.ShareMode !== 'self' ? '我的・已分享：' + esc(m.ShareLabel) : '我的・僅自己') : `${esc(m.OwnerName)} 分享（只能看）`;
    const firstLine = String(m.Content || '').split('\n').map((t) => t.trim()).filter(Boolean)[0] || '';
    div.innerHTML = `
      <div class="memo-head" title="點一下展開 / 收合"><span><span class="memo-caret">${open ? '▾' : '▸'}</span> <strong>${memoMark(m.Title || '（無標題）', words)}</strong> <span class="memo-tag">${tag}</span></span><span>${esc(m.LastUpdated || '')}</span></div>
      ${open ? `<div class="memo-body">${memoMark(m.Content, words)}</div>` : firstLine ? `<div class="memo-preview">${memoMark(firstLine, words)}</div>` : ''}`;
    div.querySelector('.memo-head').addEventListener('click', () => {
      const k = memoKey(m);
      if (open) memoOpen.delete(k);
      else memoOpen.add(k);
      saveMemoOpen();
      renderMemos();
    });
    if (m.IsMine && open) {
      const actions = document.createElement('div');
      actions.className = 'toolbar';
      actions.innerHTML = `
        <button class="btn-secondary" onclick="editMemo(${m.RowIndex})">編輯</button>
        <button class="btn-secondary" onclick="editMemoShare(${m.RowIndex})">分享對象</button>
        <button class="btn-secondary" onclick="deleteMemo(${m.RowIndex})">刪除</button>`;
      div.appendChild(actions);
    }
    box.appendChild(div);
  });
}

/** 目前列出的（篩選＋搜尋後）全部展開或全部收合 */
function toggleAllMemos() {
  const list = filteredMemos();
  const allOpen = list.length && list.every((m) => memoOpen.has(memoKey(m)));
  list.forEach((m) => (allOpen ? memoOpen.delete(memoKey(m)) : memoOpen.add(memoKey(m))));
  saveMemoOpen();
  renderMemos();
}

async function addMemo() {
  const title = document.getElementById('memo-title').value.trim();
  const content = document.getElementById('memo-content').value.trim();
  if (!title && !content) return alert('標題或內容至少要填一個');
  const share = ShareUI.get('memo-share');
  const result = await callApi('addMemo', { title, content, shareMode: share.shareMode, shareWith: share.shareWith });
  if (!result.success) return alert(result.message);
  ['memo-title', 'memo-content'].forEach((id) => (document.getElementById(id).value = ''));
  ShareUI.set('memo-share', 'self', []);
  loadMemos();
}

async function editMemo(rowIndex) {
  const m = memos.find((x) => x.RowIndex === rowIndex);
  if (!m) return;
  const title = prompt('標題：', m.Title);
  if (title === null) return;
  const content = prompt('內容：', m.Content);
  if (content === null) return;
  const result = await callApi('updateMemo', { rowIndex, fields: { Title: title, Content: content } });
  if (!result.success) return alert(result.message);
  loadMemos();
}

/** 改備忘錄的分享對象（跳出小視窗）。 */
async function editMemoShare(rowIndex) {
  const m = memos.find((x) => x.RowIndex === rowIndex);
  if (!m) return;
  await ShareUI.mount('memo-share-edit');
  ShareUI.set('memo-share-edit', m.ShareMode, m.ShareWith);
  document.getElementById('memo-share-row').value = rowIndex;
  document.getElementById('memo-share-modal').style.display = 'flex';
}

async function saveMemoShare() {
  const rowIndex = Number(document.getElementById('memo-share-row').value);
  const share = ShareUI.get('memo-share-edit');
  const result = await callApi('updateMemo', { rowIndex, fields: { ShareMode: share.shareMode, ShareWith: share.shareWith } });
  if (!result.success) return alert(result.message);
  document.getElementById('memo-share-modal').style.display = 'none';
  loadMemos();
}

async function deleteMemo(rowIndex) {
  if (!confirm('確定要刪除這則備忘錄嗎？')) return;
  const result = await callApi('deleteMemo', { rowIndex });
  if (!result.success) return alert(result.message);
  loadMemos();
}

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  const h = new Date().getHours();
  document.getElementById('home-greeting').textContent = `${h < 12 ? '早安' : h < 18 ? '午安' : '晚安'}，${currentUsername || ''}`;
  loadSites();
  ShareUI.mount('memo-share');
  loadEvents();
  loadTodos();
  document.getElementById('todo-quick').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') quickAddTodo();
  });
  loadFavorites();
  loadMemos();
});
