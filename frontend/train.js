/**
 * train.js - 知識投稿（訓練機器人）頁
 *   一般同事：投稿（檔案或貼文字）、產生綁定碼（LINE／網站視窗／自己的 agent）、看自己的投稿與每段被引用的情形。
 *   有 BOT 設定權限：審核設定、全部投稿的審核／停用／改對象／刪除（刪除只有系統管理員）、目前的綁定。
 * 讀檔共用 filetext.js；後端在 Code.gs 的「知識投稿（開放訓練）」。
 */

let ktInfo = null;
let ktAdmin = null;
let ktFile = null; // { name, text } 或 { name, base64, mime }（Word 等交給伺服器轉）
let ktCodeTimer = null;

const $k = (id) => document.getElementById(id);
const KT_AUD = { cs: '對外客服', staff: '員工助理' };
const KT_MAX_BYTES = 10 * 1024 * 1024;

const audText = (list) => (list || []).map((a) => KT_AUD[a] || a).join('、') || '—';
const stBadge = (s) => `<span class="kt-st ${htmlEsc(s.status)}">${htmlEsc(s.statusText || s.status)}</span>`;

async function loadKt() {
  const r = await callApi('kbTrainInfo', {}, { silent: true });
  if (!r || !r.success) {
    showKtOff((r && r.message) || '讀取失敗');
    return;
  }
  ktInfo = r;
  if (!r.canUpload) {
    showKtOff('⚠ 你的帳號還沒開放投稿。請系統管理員到「帳號管理」幫你勾選「可投稿」。');
    $k('kt-main').style.display = 'none';
  } else {
    $k('kt-off').style.display = 'none';
    $k('kt-main').style.display = '';
    $k('kt-review-hint').textContent = r.review ? '目前設定：投稿要經過管理員審核才會生效。' : '目前設定：投稿後直接生效（管理員之後可以停用或刪除）。';
    if (!ktInfo.touched) {
      $k('kt-aud-staff').checked = r.defaultAudience.includes('staff');
      $k('kt-aud-cs').checked = r.defaultAudience.includes('cs');
      ktInfo.touched = true;
    }
    renderBinds();
    renderMine();
    renderApiSample();
  }
  if (canRead('bot')) await loadAdmin();
}

function showKtOff(msg) {
  const el = $k('kt-off');
  el.style.display = '';
  el.textContent = msg;
}

// ------------------------------------------------------------
// 投稿
// ------------------------------------------------------------
async function onKtFile() {
  const f = $k('kt-file').files[0];
  ktFile = null;
  if (!f) {
    $k('kt-file-info').textContent = '';
    return;
  }
  if (f.size > KT_MAX_BYTES) {
    $k('kt-file-info').textContent = '⚠️ 檔案太大（上限 10MB）';
    return;
  }
  $k('kt-file-info').textContent = '讀取中…';
  try {
    if (fileNeedsServer(f)) {
      ktFile = { name: f.name, base64: await fileToBase64(f), mime: f.type };
      $k('kt-file-info').textContent = `✅ ${f.name}：送出後由系統轉成文字（${Math.ceil(f.size / 1024)} KB）`;
    } else {
      const text = await readFileText(f);
      if (!text) {
        $k('kt-file-info').textContent = '⚠️ 這個檔案讀不到文字（可能是掃描的圖片，需要先轉成文字）';
        return;
      }
      ktFile = { name: f.name, text };
      $k('kt-file-info').textContent = `✅ ${f.name}：${text.length.toLocaleString()} 字`;
    }
    if (!$k('kt-title').value.trim()) $k('kt-title').value = f.name.replace(/\.[^.]+$/, '');
  } catch (e) {
    $k('kt-file-info').textContent = '⚠️ 讀取失敗：' + (e.message || e);
  }
}

async function submitKt() {
  const audience = ['staff', 'cs'].filter((a) => $k('kt-aud-' + a).checked);
  if (!audience.length) return alert('請至少勾一個「給誰用」');
  const pasted = $k('kt-text').value.trim();
  const body = { title: $k('kt-title').value.trim(), audience, tags: $k('kt-tags').value.trim() };
  if (ktFile && ktFile.base64) Object.assign(body, { fileBase64: ktFile.base64, fileName: ktFile.name, mimeType: ktFile.mime });
  else {
    const text = [ktFile ? ktFile.text : '', pasted].filter(Boolean).join('\n\n');
    if (!text) return alert('請選擇檔案或貼上文字');
    Object.assign(body, { text, fileName: ktFile ? ktFile.name : '' });
  }
  if (audience.includes('cs') && !confirm('勾了「對外客服」：客人問到相關問題時，機器人會用這份資料回答。確定內容可以給客人看嗎？')) return;
  const r = await callApi('kbSubmit', body);
  if (!r.success) return alert(r.message);
  alert(`✅ 已投稿「${r.title}」：切成 ${r.chunks} 段（${r.chars.toLocaleString()} 字）。${r.status === 'pending' ? '\n要等管理員審核通過才會生效。' : '\n已經生效，機器人現在就會參考。'}`);
  ktFile = null;
  ['kt-file', 'kt-text', 'kt-title', 'kt-tags'].forEach((id) => ($k(id).value = ''));
  $k('kt-file-info').textContent = '';
  await loadKt();
}

function renderMine() {
  const list = (ktInfo && ktInfo.submissions) || [];
  $k('kt-mine').innerHTML = list.length
    ? list
        .map(
          (s) => `<tr><td>${htmlEsc(s.time)}</td><td>${htmlEsc(s.title)}${s.fileName ? `<div class="calc-hint">${htmlEsc(s.fileName)}</div>` : ''}</td><td>${htmlEsc(s.channel)}</td><td>${htmlEsc(audText(s.audience))}</td><td>${s.chunks}</td><td>${stBadge(s)}${s.note ? `<div class="calc-hint">${htmlEsc(s.note)}</div>` : ''}</td><td><button type="button" class="btn-mini" onclick="viewChunks(${s.id})">看段落</button></td></tr>`
        )
        .join('')
    : '<tr><td colspan="7" class="calc-hint">還沒有投稿</td></tr>';
}

// ------------------------------------------------------------
// 綁定碼
// ------------------------------------------------------------
function showCode(el, r, who) {
  clearInterval(ktCodeTimer);
  el.style.display = '';
  const tick = () => {
    const left = Math.max(0, Math.round((r.expiresAt - Date.now()) / 1000));
    if (!left) {
      clearInterval(ktCodeTimer);
      el.innerHTML = '<span class="calc-hint">綁定碼已過期，請重新產生</span>';
      return;
    }
    el.innerHTML = `${who ? htmlEsc(who) + ' 的' : ''}綁定碼：<b>${htmlEsc(r.code)}</b><div class="calc-hint">剩 ${Math.floor(left / 60)} 分 ${left % 60} 秒，只能用一次</div>`;
  };
  tick();
  ktCodeTimer = setInterval(tick, 1000);
}

async function makeCode() {
  const r = await callApi('kbBindCode', {});
  if (!r.success) return alert(r.message);
  showCode($k('kt-code'), r);
}

async function makeCodeFor() {
  const u = $k('ka-user').value;
  if (!u) return;
  const r = await callApi('kbBindCode', { username: u });
  if (!r.success) return alert(r.message);
  $k('ka-code').innerHTML = `${htmlEsc(r.name)} 的綁定碼：<b style="font-family:monospace;font-size:18px;">${htmlEsc(r.code)}</b>（${r.minutes} 分鐘內有效，只能用一次）`;
}

function bindRow(b, admin) {
  return `<div>・${htmlEsc(b.channel)}${b.label ? `（${htmlEsc(b.label)}）` : ''}${admin ? ` — ${htmlEsc(b.name)}` : ''}，${htmlEsc(b.boundAt)} 綁定${b.lastUsedAt ? `，最後投稿 ${htmlEsc(b.lastUsedAt)}` : ''} <button type="button" class="btn-mini" onclick="unbindKt(${b.id})">解除</button></div>`;
}

function renderBinds() {
  const list = (ktInfo && ktInfo.binds) || [];
  $k('kt-binds').innerHTML = list.length ? list.map((b) => bindRow(b)).join('') : '（還沒有）';
}

async function unbindKt(id) {
  if (!confirm('解除這個綁定？解除後那邊就不能再投稿（API 金鑰立刻失效），要重新產生綁定碼。')) return;
  const r = await callApi('kbUnbind', { id });
  if (!r.success) return alert(r.message);
  await loadKt();
}

function renderApiSample() {
  const url = typeof API_URL !== 'undefined' ? API_URL : '（系統網址）';
  $k('kt-api-sample').textContent =
    `① 換金鑰：POST ${url}\n{"action":"kbApi","op":"bind","code":"綁定碼","label":"我的 agent"}\n→ 回傳 token（kt_ 開頭）\n\n` +
    `② 投稿：{"action":"kbApi","op":"submit","token":"kt_…","title":"標題","text":"內容","audience":["staff"]}\n` +
    `   檔案：把 text 換成 "fileBase64":"…","fileName":"規格.pdf"\n\n③ 查自己的投稿：{"action":"kbApi","op":"list","token":"kt_…"}`;
}

// ------------------------------------------------------------
// 看段落與引用紀錄
// ------------------------------------------------------------
async function viewChunks(id) {
  const r = await callApi('kbSubChunks', { id });
  if (!r.success) return alert(r.message);
  const s = r.submission;
  $k('ktm-title').textContent = `${s.title}（${s.displayName}，${s.time}）`;
  const uses = r.uses.length
    ? r.uses.map((u) => `<div class="kt-use"><div class="calc-hint">${htmlEsc(u.time)}｜${htmlEsc(u.channel)}｜引用第 ${u.chunks.map((c) => r.chunks.findIndex((x) => x.id === c) + 1).join('、')} 段</div><div>問：${htmlEsc(u.question || '（找不到問題）')}</div><div>答：${htmlEsc(u.answer)}</div></div>`).join('')
    : '<div class="calc-hint">對外客服還沒有引用過這份資料（員工助理的回答不在這裡統計）。</div>';
  $k('ktm-body').innerHTML =
    `<div class="calc-hint">狀態：${stBadge(s)}　給誰用：${htmlEsc(audText(s.audience))}　共 ${r.chunks.length} 段</div>` +
    `<h4>機器人實際回答時引用的紀錄（最近 30 筆）</h4>${uses}` +
    `<h4>切出來的段落</h4>` +
    (r.chunks.map((c, i) => `<div class="kt-chunk ${c.active ? '' : 'off'}"><div class="calc-hint">第 ${i + 1} 段${c.active ? '' : '（停用中）'}｜被引用 ${c.hits} 次</div>${htmlEsc(c.content)}</div>`).join('') || '<div class="calc-hint">（段落已刪除）</div>');
  $k('kt-modal').style.display = 'flex';
}

function closeKtModal() {
  $k('kt-modal').style.display = 'none';
}

// ------------------------------------------------------------
// 管理
// ------------------------------------------------------------
async function loadAdmin() {
  const r = await callApi('kbSubAdmin', {}, { silent: true });
  if (!r || !r.success) return;
  ktAdmin = r;
  $k('kt-admin').style.display = '';
  const c = r.config;
  $k('kc-review').checked = c.review;
  $k('kc-minutes').value = c.codeMinutes;
  $k('kc-chunk').value = c.chunkSize;
  $k('kc-aud-staff').checked = c.defaultAudience.includes('staff');
  $k('kc-aud-cs').checked = c.defaultAudience.includes('cs');
  $k('ka-user').innerHTML = r.uploaders.map((u) => `<option value="${htmlEsc(u.username)}">${htmlEsc(u.name)}（${htmlEsc(u.username)}）</option>`).join('');
  $k('ka-binds').innerHTML = r.binds.length ? r.binds.map((b) => bindRow(b, true)).join('') : '（目前沒有人綁定）';
  if (!canWrite('bot')) document.querySelectorAll('#kt-admin [data-write]').forEach((b) => (b.disabled = true));
  renderAdmin();
}

function renderAdmin() {
  if (!ktAdmin) return;
  const st = $k('ka-status').value;
  const q = $k('ka-q').value.trim().toLowerCase();
  const list = ktAdmin.submissions.filter((s) => (!st || s.status === st) && (!q || (s.title + ' ' + s.displayName + ' ' + s.fileName).toLowerCase().includes(q)));
  const cnt = ktAdmin.count || {};
  $k('ka-count').textContent = `共 ${list.length} 份｜待審核 ${cnt.pending || 0}、生效中 ${cnt.active || 0}、停用 ${cnt.off || 0}`;
  const edit = canWrite('bot');
  const del = isAdminUser();
  $k('ka-body').innerHTML = list.length
    ? list
        .map((s) => {
          const done = ['deleted', 'rejected', 'error'].includes(s.status);
          const btns = [`<button type="button" class="btn-mini" onclick="viewChunks(${s.id})">看段落</button>`];
          if (edit && !done) {
            if (s.status === 'pending') btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'approve')">✔ 通過</button>`, `<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'reject')">✖ 退回</button>`);
            if (s.status === 'active') btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'off')">停用</button>`);
            if (s.status === 'off') btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'on')">啟用</button>`);
            btns.push(`<button type="button" class="btn-mini" onclick="changeAud(${s.id})">改對象</button>`);
          }
          if (del && s.status !== 'deleted') btns.push(`<button type="button" class="btn-mini" style="color:#c0392b;" onclick="removeKt(${s.id})">🗑 刪除</button>`);
          return `<tr><td>${htmlEsc(s.time)}</td><td>${htmlEsc(s.displayName)}</td><td>${htmlEsc(s.title)}${s.fileName ? `<div class="calc-hint">${htmlEsc(s.fileName)}</div>` : ''}</td><td>${htmlEsc(s.channel)}</td><td>${htmlEsc(audText(s.audience))}</td><td>${s.chunks}</td><td>${stBadge(s)}${s.reviewedBy ? `<div class="calc-hint">${htmlEsc(s.reviewedBy)} ${htmlEsc(s.reviewedAt)}</div>` : ''}${s.note ? `<div class="calc-hint">${htmlEsc(s.note)}</div>` : ''}</td><td class="ka-actions">${btns.join('')}</td></tr>`;
        })
        .join('')
    : '<tr><td colspan="8" class="calc-hint">沒有符合的投稿</td></tr>';
}

async function reviewKt(id, act) {
  const body = { id, act };
  if (act === 'reject') {
    const note = prompt('退回原因（會讓投稿人看到）：', '');
    if (note === null) return;
    body.note = note;
  }
  const r = await callApi('kbSubReview', body);
  if (!r.success) return alert(r.message);
  await loadKt();
}

async function changeAud(id) {
  const s = ktAdmin.submissions.find((x) => x.id === id);
  const pick = await chooseOption('改給誰用', `「${s.title}」目前給：${audText(s.audience)}`, [
    { value: 'staff', label: '只給員工助理' },
    { value: 'cs', label: '只給對外客服' },
    { value: 'both', label: '兩邊都給' },
  ]);
  if (!pick) return;
  const r = await callApi('kbSubReview', { id, act: 'audience', audience: pick === 'both' ? ['cs', 'staff'] : [pick] });
  if (!r.success) return alert(r.message);
  await loadKt();
}

async function removeKt(id) {
  const s = ktAdmin.submissions.find((x) => x.id === id);
  if (!confirm(`整份刪除「${s.title}」（${s.displayName} 投稿）？\n段落與向量都會刪掉、無法復原；投稿紀錄會留著標「已刪除」。`)) return;
  const r = await callApi('kbSubDelete', { id });
  if (!r.success) return alert(r.message);
  await loadKt();
}

async function saveKtCfg() {
  const aud = ['staff', 'cs'].filter((a) => $k('kc-aud-' + a).checked);
  if (!aud.length) return alert('預設對象至少要勾一個');
  const r = await callApi('kbTrainCfgSave', { review: $k('kc-review').checked, codeMinutes: Number($k('kc-minutes').value), chunkSize: Number($k('kc-chunk').value), defaultAudience: aud });
  if (!r.success) return alert(r.message);
  alert('已儲存');
  await loadKt();
}

window.refreshPageData = () => loadKt();

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  await loadKt();
});
