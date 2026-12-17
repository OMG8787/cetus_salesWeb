/**
 * API 操作手冊頁：不用登入也能看。動作清單來自 api-actions.js（node tools/gen-api-doc.js 從 Code.gs 產生）。
 */
function apiEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderApiList() {
  const q = (document.getElementById('api-q').value || '').trim().toLowerCase();
  const list = (window.API_ACTIONS || []).filter((a) => !q || [a.action, a.desc, a.block, a.params.join(' ')].join(' ').toLowerCase().includes(q));
  let html = '';
  let group = '';
  list.forEach((a) => {
    if (a.group !== group) {
      if (group) html += '</tbody></table>';
      group = a.group;
      html += `<div class="api-g">${apiEsc(group)}</div><table class="api-t"><thead><tr><th>動作</th><th>權限</th><th>參數</th><th>說明</th></tr></thead><tbody>`;
    }
    html += `<tr><td><code>${apiEsc(a.action)}</code></td><td>${apiEsc(a.block)}${a.level ? '・' + apiEsc(a.level) : ''}${a.login && !a.apiKey ? '<div class="api-no">不開放 API 金鑰</div>' : ''}</td><td>${a.params.map((p) => '<code>' + apiEsc(p) + '</code>').join(' ') || '—'}</td><td>${apiEsc(a.desc)}</td></tr>`;
  });
  if (group) html += '</tbody></table>';
  document.getElementById('api-list').innerHTML = html || '<span class="calc-hint">沒有符合的動作</span>';
}

window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('api-url').textContent = typeof API_URL !== 'undefined' ? API_URL : '（請看 frontend/config.js 的 API_URL）';
  renderApiList();
  if (sessionStorage.getItem('token') && typeof renderHeaderUser === 'function') {
    renderHeaderUser();
    applyAdminOnlyVisibility();
  }
});
