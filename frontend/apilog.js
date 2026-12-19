/**
 * apilog.js - API 紀錄頁：誰、什麼時間、用 API 做了什麼（系統管理員看全部帳號，其他人只看自己的金鑰）
 */
function esc(str) {
  return String(str == null ? '' : str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function ymd(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function setRange(kind) {
  const now = new Date();
  let from = now;
  if (kind === 'week') from = new Date(now.getTime() - 6 * 86400000);
  if (kind === 'month') from = new Date(now.getFullYear(), now.getMonth(), 1);
  document.getElementById('al-from').value = ymd(from);
  document.getElementById('al-to').value = ymd(now);
  loadLogs();
}

const AL_RESULT_CLS = { 成功: '', 被擋下: 'badge-warn', 失敗: 'badge-warn', 金鑰錯誤: 'badge-warn' };
let alUsersFilled = false;

async function loadLogs() {
  const userSel = document.getElementById('al-user');
  const r = await callApi('getApiLogs', {
    from: document.getElementById('al-from').value,
    to: document.getElementById('al-to').value,
    username: userSel.value,
    level: document.getElementById('al-level').value,
    result: document.getElementById('al-result').value,
    keyword: document.getElementById('al-keyword').value.trim(),
  });
  if (!r.success) {
    document.getElementById('al-count').textContent = r.message || '讀取失敗';
    return;
  }
  document.getElementById('al-who').textContent = r.isAdmin ? '（你是系統管理員：看得到所有帳號的紀錄）' : '（你看得到的是自己金鑰的紀錄）';
  document.getElementById('al-keep').value = r.keep;
  document.getElementById('al-keep-info').textContent = `目前共 ${r.total} 筆紀錄`;

  // 帳號下拉：管理員才顯示，第一次載入時用統計裡出現過的帳號填
  if (r.isAdmin && !alUsersFilled) {
    r.summary.forEach((s) => {
      if (!s.Username) return;
      const o = document.createElement('option');
      o.value = s.Username;
      o.textContent = `${s.DisplayName || s.Username}（${s.Username}）`;
      userSel.appendChild(o);
    });
    userSel.style.display = r.summary.length ? '' : 'none';
    alUsersFilled = true;
  }

  const sb = document.querySelector('#al-summary-table tbody');
  sb.innerHTML = r.summary.length ? '' : '<tr><td colspan="6" class="calc-hint">這段時間沒有 API 呼叫</td></tr>';
  r.summary.forEach((s) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(s.DisplayName || (s.Username ? '' : '（認不出是誰：金鑰錯誤）'))}</td><td>${esc(s.Username)}</td><td>${s.Calls}</td><td>${s.Writes}</td><td>${s.Fails ? `<span class="badge-warn">${s.Fails}</span>` : 0}</td><td>${esc(s.Last)}</td>`;
    sb.appendChild(tr);
  });

  document.getElementById('al-count').textContent = `共 ${r.logs.length} 筆${r.truncated ? '（只顯示最新的這些，請縮小日期範圍）' : ''}`;
  const lb = document.querySelector('#al-logs-table tbody');
  lb.innerHTML = r.logs.length ? '' : '<tr><td colspan="7" class="calc-hint">查無紀錄</td></tr>';
  r.logs.forEach((l) => {
    const tr = document.createElement('tr');
    const who = l.Username ? `${esc(l.DisplayName || l.Username)}<div class="calc-hint">${esc(l.Username)}</div>` : '<span class="calc-hint">（金鑰錯誤）</span>';
    const what = `<b>${esc(l.Action)}</b><div class="calc-hint">${esc([l.Level, l.Via === '網址' ? '金鑰放網址' : ''].filter(Boolean).join('・'))}</div>`;
    const cls = AL_RESULT_CLS[l.Result] || '';
    const res = `${cls ? `<span class="${cls}">${esc(l.Result)}</span>` : esc(l.Result)}${l.Message ? `<div class="calc-hint">${esc(l.Message)}</div>` : ''}`;
    tr.innerHTML = `<td style="white-space:nowrap;">${esc(l.Time)}</td><td>${who}</td><td>${what}</td><td style="max-width:360px;word-break:break-all;">${esc(l.Params)}</td><td>${res}</td><td>${esc(l.Count)}</td><td>${l.Ms !== '' && l.Ms != null ? esc(l.Ms) + ' ms' : ''}</td>`;
    lb.appendChild(tr);
  });
}

async function saveKeep() {
  const keep = Number(document.getElementById('al-keep').value);
  if (!keep || keep < 100) return alert('最少保留 100 筆');
  const r = await callApi('setApiLogKeep', { keep });
  if (!r.success) return alert(r.message);
  loadLogs();
}

async function clearLogs(onlyBefore) {
  const before = document.getElementById('al-before').value;
  if (onlyBefore && !before) return alert('請先選日期');
  if (!confirm(onlyBefore ? `確定要清除 ${before} 以前的 API 紀錄嗎？無法復原。` : '確定要清除全部 API 紀錄嗎？無法復原。')) return;
  const r = await callApi('clearApiLogs', onlyBefore ? { before } : {});
  if (!r.success) return alert(r.message);
  alert(`已清除 ${r.deleted} 筆`);
  loadLogs();
}

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  setRange('week');
});
