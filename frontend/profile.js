/**
 * profile.js - 個人資料頁：修改密碼、修改自己的姓名/電話/信箱/生日（每個登入的人都能用，只能改自己的）
 */
async function loadProfile() {
  const r = await callApi('getProfile', {});
  if (!r.success) {
    document.getElementById('pf-message').textContent = r.message || '讀取失敗';
    return;
  }
  const p = r.profile;
  if (r.mustChange) sessionStorage.setItem('mustChange', '1');
  document.getElementById('pf-username').value = p.Username;
  document.getElementById('pf-role').value = p.Role || '';
  document.getElementById('pf-name').value = p.DisplayName || '';
  document.getElementById('pf-phone').value = p.Phone || '';
  document.getElementById('pf-email').value = p.Email || '';
  document.getElementById('pf-birthday').value = p.Birthday || '';
}

async function saveProfile() {
  const msg = document.getElementById('pf-message');
  const name = document.getElementById('pf-name').value.trim();
  if (!name) {
    msg.textContent = '姓名不能空白';
    return;
  }
  const r = await callApi('updateProfile', {
    displayName: name,
    phone: document.getElementById('pf-phone').value,
    email: document.getElementById('pf-email').value,
    birthday: document.getElementById('pf-birthday').value,
  });
  if (!r.success) {
    msg.textContent = r.message || '儲存失敗';
    return;
  }
  currentUsername = r.displayName;
  sessionStorage.setItem('username', currentUsername);
  renderHeaderUser();
  msg.textContent = '已儲存';
}

async function changePassword() {
  const msg = document.getElementById('pw-message');
  const oldPw = document.getElementById('pw-old').value;
  const n1 = document.getElementById('pw-new').value;
  const n2 = document.getElementById('pw-new2').value;
  if (!oldPw || !n1) {
    msg.textContent = '請輸入目前的密碼與新密碼';
    return;
  }
  if (n1 !== n2) {
    msg.textContent = '兩次輸入的新密碼不一樣';
    return;
  }
  const r = await callApi('changePassword', { oldPassword: oldPw, newPassword: n1 });
  if (!r.success) {
    msg.textContent = r.message || '修改失敗';
    return;
  }
  ['pw-old', 'pw-new', 'pw-new2'].forEach((id) => (document.getElementById(id).value = ''));
  if (sessionStorage.getItem('mustChange') === '1') {
    sessionStorage.removeItem('mustChange');
    msg.textContent = '密碼已更新，正在帶你進入系統...';
    setTimeout(() => (location.href = 'home.html'), 800);
    return;
  }
  msg.textContent = '密碼已更新，下次登入請使用新密碼';
}

function showForceMode() {
  document.getElementById('force-banner').style.display = '';
  document.getElementById('pw-old').placeholder = '臨時密碼（剛剛登入用的那組）';
  document.querySelectorAll('nav .tab-btn, nav .nav-group-btn').forEach((b) => (b.disabled = true));
}

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  await loadProfile();
  if (sessionStorage.getItem('mustChange') === '1') showForceMode();
  else loadApiKey();
});


// ---- 我的 API 金鑰 ----
async function loadApiKey() {
  if (!canNeed('api')) return; // 沒開放 API：區塊已隱藏，不用讀
  const r = await callApi('apiKeyInfo', {}, { silent: true });
  const box = document.getElementById('ak-state');
  if (!r || !r.success) {
    box.textContent = (r && r.message) || '讀取失敗';
    return;
  }
  const a = r.access || {};
  const accBox = document.getElementById('ak-access');
  if (!a.on) accBox.innerHTML = '<span style="color:#c0392b;">🔐 你的帳號還沒開放 API，請系統管理員到「帳號管理 → API 權限」開啟。</span>';
  else {
    const names = (r.blocks || []).filter((b) => (a.blocks || []).includes(b.key)).map((b) => b.label.replace(/（.*$/, ''));
    accBox.innerHTML = `你的 API 權限：<b>${htmlEsc((r.levels || {})[a.level] || a.level)}</b>；功能區：${htmlEsc(names.join('、') || '只有個人功能')}`;
  }
  document.querySelectorAll('#ak-scope, button[onclick="createApiKey()"]').forEach((el) => (el.disabled = !a.on));
  if (r.scope) document.getElementById('ak-scope').value = r.scope;
  const k = r.key || {};
  box.innerHTML = k.has
    ? `目前有一把金鑰（${htmlEsc(k.hint)}，${r.scope === 'read' ? '只能讀取' : '照帳號的 API 權限'}），${htmlEsc(k.createdAt)} 產生，最後使用：${htmlEsc(k.lastUsedAt || '還沒用過')}`
    : '目前沒有 API 金鑰。';
  if (r.apiUrl) box.innerHTML += `<br />API 網址：<code>${htmlEsc(r.apiUrl)}</code>`;
}

async function createApiKey() {
  if (!confirm('產生新的 API 金鑰？如果已經有一把，舊的會立刻失效（用舊金鑰的 AI／程式要換新的）。')) return;
  const r = await callApi('apiKeyCreate', { scope: document.getElementById('ak-scope').value });
  if (!r.success) return alert(r.message);
  document.getElementById('ak-key').textContent = r.apiKey;
  document.getElementById('ak-new').style.display = '';
  loadApiKey();
}

function copyApiKey() {
  const t = document.getElementById('ak-key').textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => alert('已複製'), () => prompt('請手動複製：', t));
  else prompt('請手動複製：', t);
}

async function revokeApiKey() {
  if (!confirm('停用 API 金鑰？用這把金鑰的 AI／程式會立刻無法呼叫。')) return;
  const r = await callApi('apiKeyRevoke', {});
  if (!r.success) return alert(r.message);
  document.getElementById('ak-new').style.display = 'none';
  loadApiKey();
}
