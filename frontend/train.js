/**
 * train.js - 知識投稿（訓練機器人）頁
 *   一般同事：投稿（檔案或貼文字）、產生綁定碼（LINE／網站視窗／自己的 agent）、看自己的投稿與每段被引用的情形。
 *   有 BOT 設定權限：投稿設定、全部投稿的退回／停用、目前的綁定。
 *   核准、重新啟用、改對象、刪除只有系統管理員（2026-12-21：投稿一律要系統管理員同意才正式進知識庫）。
 * 讀檔共用 filetext.js；後端在 Code.gs 的「知識投稿（開放訓練）」。
 */

let ktInfo = null;
let ktAdmin = null;
let ktFile = null; // { name, text } 或 { name, base64, mime }（Word 等交給伺服器轉）
let ktCodeTimer = null;
let ktChunks = null; // 預覽過的段落 [{ title, content }]；null = 送出時由系統自動切
let ktImages = []; // [{ id, caption, preview }]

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
    $k('kt-review-hint').textContent = '投稿後要等系統管理員核准才會生效（系統管理員自己投的直接生效）。';
    if (!ktInfo.touched) {
      $k('kt-aud-staff').checked = r.defaultAudience.includes('staff');
      $k('kt-aud-cs').checked = r.defaultAudience.includes('cs');
      $k('kt-split').value = r.splitMode || 'normal';
      $k('kt-size').value = r.chunkSize || 500;
      $k('kt-big').placeholder = '不填 = ' + (r.bigCategory || '員工投稿');
      ktInfo.touched = true;
    }
    $k('kt-split').querySelector('option[value="ai"]').disabled = r.allowAi === false;
    if (r.allowAi === false && $k('kt-split').value === 'ai') $k('kt-split').value = 'normal';
    $k('kt-img-box').style.display = r.allowImages === false ? 'none' : '';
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
  clearKtChunks();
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
  const body = { title: $k('kt-title').value.trim(), audience, tags: $k('kt-tags').value.trim(), bigCategory: $k('kt-big').value.trim(), topic: $k('kt-topic').value.trim(), notes: $k('kt-notes').value.trim(), images: ktImages.map((x) => ({ id: x.id, caption: x.caption })) };
  if (ktChunks) {
    const chunks = readKtChunks();
    if (!chunks.length) return alert('預覽的段落都刪光了，請重新預覽');
    Object.assign(body, { chunks, fileName: ktFile ? ktFile.name : '' });
  } else if ($k('kt-split').value === 'ai') {
    return alert('選了「讓 AI 切段」：請先按「👀 預覽段落」讓 AI 切好、檢查過再送出');
  } else if (ktFile && ktFile.base64) Object.assign(body, { fileBase64: ktFile.base64, fileName: ktFile.name, mimeType: ktFile.mime });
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
  ktImages = [];
  clearKtChunks();
  renderKtImages();
  ['kt-file', 'kt-text', 'kt-title', 'kt-tags', 'kt-big', 'kt-topic', 'kt-notes'].forEach((id) => ($k(id).value = ''));
  $k('kt-file-info').textContent = '';
  await loadKt();
}

// ---- 預覽段落（一般切段在瀏覽器算，跟伺服器 botChunkText_ 同一個規則；AI 切段交給伺服器）----
function ktChunkLocal(text, size) {
  const paras = String(text || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out = [];
  let cur = '';
  paras.forEach((p0) => {
    let p = p0;
    while (p.length > size) {
      if (cur) {
        out.push(cur);
        cur = '';
      }
      out.push(p.slice(0, size));
      p = p.slice(size);
    }
    if ((cur + '\n' + p).length > size && cur) {
      out.push(cur);
      cur = p;
    } else {
      cur = cur ? cur + '\n' + p : p;
    }
  });
  if (cur) out.push(cur);
  return out;
}

/** 目前要投的全文：檔案（PDF / Word 先請伺服器轉文字）＋貼上的文字。 */
async function ktFullText() {
  let fileText = '';
  if (ktFile && ktFile.base64) {
    const r = await callApi('kbExtract', { fileBase64: ktFile.base64, fileName: ktFile.name, mimeType: ktFile.mime });
    if (!r.success) throw new Error(r.message);
    fileText = r.text;
    ktFile = { name: ktFile.name, text: fileText }; // 轉過一次就記住文字，送出時不用再轉
  } else if (ktFile) fileText = ktFile.text;
  return [fileText, $k('kt-text').value.trim()].filter(Boolean).join('\n\n').replace(/\r\n?/g, '\n').trim();
}

async function previewKt() {
  const box = $k('kt-chunks');
  box.innerHTML = '<span class="calc-hint">處理中…</span>';
  let text;
  try {
    text = await ktFullText();
  } catch (e) {
    box.innerHTML = `<span class="calc-hint" style="color:#c0392b;">${htmlEsc(e.message)}</span>`;
    return;
  }
  if (!text) {
    box.innerHTML = '<span class="calc-hint">請先選擇檔案或貼上文字</span>';
    return;
  }
  const mode = $k('kt-split').value;
  const size = Number($k('kt-size').value) || 500;
  if (mode === 'ai') {
    box.innerHTML = '<span class="calc-hint">AI 切段中，長文件大約要 10～40 秒…</span>';
    const r = await callApi('kbAiSplit', { text, target: size });
    if (!r.success) {
      box.innerHTML = `<span class="calc-hint" style="color:#c0392b;">${htmlEsc(r.message)}（可以改用一般切段）</span>`;
      return;
    }
    ktChunks = r.chunks.map((c) => ({ title: c.title || '', content: c.text }));
  } else if (mode === 'whole') {
    if (text.length > 3000) {
      box.innerHTML = '<span class="calc-hint" style="color:#c0392b;">超過 3000 字不適合整份一段，請改用一般切段或 AI 切段</span>';
      return;
    }
    ktChunks = [{ title: '', content: text }];
  } else {
    ktChunks = ktChunkLocal(text, size).map((c) => ({ title: '', content: c }));
  }
  renderKtChunks();
}

function renderKtChunks() {
  const box = $k('kt-chunks');
  if (!ktChunks) {
    box.innerHTML = '';
    return;
  }
  box.innerHTML =
    `<div class="calc-hint">共 ${ktChunks.length} 段，可以直接修改；送出時就用下面這些段落。 <button type="button" class="btn-mini" onclick="clearKtChunks()">取消預覽</button></div>` +
    ktChunks
      .map(
        (c, i) => `<div class="kt-pchunk"><div class="kt-ch">第 ${i + 1} 段（<span id="ktc-n-${i}">${c.content.length}</span> 字）
        <button type="button" class="btn-mini" onclick="ktChunkOp(${i}, 'del')">刪除</button>
        ${i < ktChunks.length - 1 ? `<button type="button" class="btn-mini" onclick="ktChunkOp(${i}, 'merge')">和下一段合併</button>` : ''}</div>
        <input id="ktc-t-${i}" maxlength="40" placeholder="小標（選填）" value="${htmlEsc(c.title)}" />
        <textarea id="ktc-c-${i}" rows="4" oninput="document.getElementById('ktc-n-${i}').textContent = this.value.length">${htmlEsc(c.content)}</textarea></div>`
      )
      .join('');
}

/** 畫面上目前的段落（含手動修改）；raw = 連空白段也保留（刪除 / 合併時要對得上編號）。 */
function readKtChunks(raw) {
  const all = (ktChunks || []).map((c, i) => ({ title: ($k('ktc-t-' + i) || {}).value || '', content: (($k('ktc-c-' + i) || {}).value || '').trim() }));
  return raw ? all : all.filter((c) => c.content);
}

function ktChunkOp(i, op) {
  ktChunks = readKtChunks(true);
  if (op === 'del') ktChunks.splice(i, 1);
  if (op === 'merge' && ktChunks[i + 1]) {
    ktChunks[i] = { title: ktChunks[i].title || ktChunks[i + 1].title, content: ktChunks[i].content + '\n' + ktChunks[i + 1].content };
    ktChunks.splice(i + 1, 1);
  }
  if (!ktChunks.length) ktChunks = null;
  renderKtChunks();
}

function clearKtChunks() {
  ktChunks = null;
  renderKtChunks();
}

// ---- 附圖 ----
async function onKtImages() {
  const files = [...$k('kt-img').files];
  $k('kt-img').value = '';
  for (const f of files) {
    if (ktImages.length >= 6) {
      alert('一份投稿最多 6 張圖');
      break;
    }
    try {
      const img = await prepareImage(f);
      const r = await callApi('kbImageUpload', { mimeType: img.mimeType, base64: img.base64, filename: f.name });
      if (!r.success) throw new Error(r.message);
      ktImages.push({ id: r.id, caption: f.name.replace(/\.[^.]+$/, '').slice(0, 60), preview: img.preview });
    } catch (e) {
      alert(`「${f.name}」上傳失敗：${e.message || e}`);
    }
  }
  renderKtImages();
}

function renderKtImages() {
  $k('kt-imgs').innerHTML = ktImages
    .map((x, i) => `<div class="kt-imgrow"><img src="${htmlEsc(x.preview)}" alt="" /><input maxlength="60" value="${htmlEsc(x.caption)}" oninput="ktImages[${i}].caption = this.value" placeholder="圖片說明" /><button type="button" class="btn-mini" onclick="ktImages.splice(${i}, 1); renderKtImages();">移除</button></div>`)
    .join('');
}

function renderMine() {
  const list = (ktInfo && ktInfo.submissions) || [];
  $k('kt-mine').innerHTML = list.length
    ? list
        .map(
          (s) => `<tr><td>${htmlEsc(s.time)}</td><td>${htmlEsc(s.title)}${s.fileName ? `<div class="calc-hint">${htmlEsc(s.fileName)}</div>` : ''}${s.receipt ? `<div class="calc-hint">收據碼 ${htmlEsc(s.receipt)}</div>` : ''}</td><td>${htmlEsc(s.channel)}</td><td>${htmlEsc(audText(s.audience))}</td><td>${s.chunks}</td><td>${stBadge(s)}${s.note ? `<div class="calc-hint">${htmlEsc(s.note)}</div>` : ''}</td><td><button type="button" class="btn-mini" onclick="viewChunks(${s.id})">看段落</button></td></tr>`
        )
        .join('')
    : '<tr><td colspan="7" class="calc-hint">還沒有投稿</td></tr>';
}

// ------------------------------------------------------------
// 綁定碼
// ------------------------------------------------------------
/** 到期時間（日期 + 時間） */
function ktUntil(r) {
  return new Date(r.expiresAt).toLocaleString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/** 剩多久：超過一天顯示天數，一天內顯示時分秒 */
function ktLeft(sec) {
  if (sec >= 86400) return Math.floor(sec / 86400) + ' 天';
  return `${Math.floor(sec / 3600)} 時 ${Math.floor((sec % 3600) / 60)} 分 ${sec % 60} 秒`;
}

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
    el.innerHTML = `${who ? htmlEsc(who) + ' 的' : ''}綁定碼：<b>${htmlEsc(r.code)}</b><div class="calc-hint">${ktUntil(r)} 前有效（剩 ${ktLeft(left)}），只能用一次</div>`;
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
  $k('ka-code').innerHTML = `${htmlEsc(r.name)} 的綁定碼：<b style="font-family:monospace;font-size:18px;">${htmlEsc(r.code)}</b>（${ktUntil(r)} 前有效，只能用一次）`;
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
    `   檔案：把 text 換成 "fileBase64":"…","fileName":"規格.pdf"\n\n` +
    `⚠️ 這個介面只能新增投稿，不能讀取、查詢或修改；投過的內容請到本頁「我的投稿」查看或修改。\n` +
    `   每個回應都會附「notice」（警告與使用守則），請讓你的 agent 記下來照做。`;
}

// ------------------------------------------------------------
// 給 AI 的提示詞：選帳號 → 產生綁定碼 → 組好提示詞 → 一鍵複製
// ------------------------------------------------------------
function fillPromptUsers() {
  const sel = $k('kp-user');
  if (!sel) return;
  const keep = sel.value;
  const list = ktAdmin && ktAdmin.isAdmin ? ktAdmin.uploaders || [] : [];
  sel.innerHTML = '<option value="">我自己</option>' + list.map((u) => `<option value="${htmlEsc(u.username)}">${htmlEsc(u.name)}（${htmlEsc(u.username)}）</option>`).join('');
  sel.value = list.some((u) => u.username === keep) ? keep : '';
}

/** 提示詞全文（純文字，給 AI 看）。r = kbBindCode 的回應。 */
function buildKtPrompt(r, label, aud) {
  const url = typeof API_URL !== 'undefined' ? API_URL : '（系統網址）';
  const until = ktUntil(r);
  const n = r.notice || {};
  const audJson = JSON.stringify(aud);
  return [
    `你現在要幫「${r.name}」把公司知識投稿到鑫堡 AOI 系統的機器人知識庫。請依照下面步驟設定，並把「使用守則」記在你的長期記憶裡，之後每次都遵守。`,
    '',
    '【系統網址】',
    url,
    '所有請求都用 HTTP POST 送到這個網址，Header 用 Content-Type: text/plain，body 是 JSON。這個網址會先轉址一次，請跟著轉址（curl 要加 -L）才拿得到回應。',
    '',
    `【步驟 1：用綁定碼換投稿金鑰（請現在就做，綁定碼 ${until} 前有效、只能用一次）】`,
    JSON.stringify({ action: 'kbApi', op: 'bind', code: r.code, label: label }),
    '回應裡的 token（kt_ 開頭）就是投稿金鑰，只會出現這一次：請安全地存起來，不要顯示在對話裡、不要寫進公開的程式碼或檔案。',
    '',
    '【步驟 2：之後要投稿時】',
    JSON.stringify({ action: 'kbApi', op: 'submit', token: '<上一步存起來的 token>', title: '標題', text: '要投稿的內容', audience: aud }),
    '・要投檔案（PDF、Word、txt…）：把 text 換成 "fileBase64":"<檔案的 base64>","fileName":"檔名.pdf"（單檔 10MB 以內）。',
    `・audience 是給誰用：["staff"] = 員工助理（公司內部）、["cs"] = 對外客服；這次預設 ${audJson}，除非我另外交代，不要自己改。`,
    '・回應的 success 是 false 時，照 message 的說明處理，不要一直重試。',
    '',
    '【使用守則】',
    n.warning || '⚠️ 這個介面只能新增投稿，不能讀取、查詢、修改或刪除任何資料。',
    ...(n.rules || []),
    '每次呼叫的回應也會附上 notice（同一份警告與守則），請以回應裡最新的為準。',
    '',
    '請先完成步驟 1，回報「綁定成功」（不要顯示金鑰內容）。',
  ].join('\n');
}

async function makePrompt() {
  const username = $k('kp-user').value;
  const label = ($k('kp-label').value || '').trim() || 'AI';
  const aud = ['staff', 'cs'].filter((a) => $k('kp-aud-' + a).checked);
  if (!aud.length) return alert('「給誰用」至少要勾一個');
  const r = await callApi('kbBindCode', username ? { username } : {});
  if (!r.success) return alert(r.message);
  const box = $k('kp-text');
  box.value = buildKtPrompt(r, label, aud);
  box.style.display = '';
  $k('kp-copy').disabled = false;
  $k('kp-hint').textContent = `已替 ${r.name} 產生綁定碼（${r.days} 天內有效，${ktUntil(r)} 前、只能用一次）。複製後貼給他的 AI；過期就重新產生一次。`;
}

async function copyPrompt() {
  const box = $k('kp-text');
  if (!box.value) return;
  try {
    await navigator.clipboard.writeText(box.value);
  } catch (e) {
    box.select();
    document.execCommand('copy');
  }
  $k('kp-hint').textContent = '✅ 已複製，貼給那個人的 AI 就可以了。';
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
  $k('kc-review').checked = true; // 一律要系統管理員核准，不能關
  $k('kc-review').disabled = true;
  $k('kc-days').value = c.codeDays;
  $k('kc-chunk').value = c.chunkSize;
  $k('kc-split').value = c.splitMode || 'normal';
  $k('kc-big').value = c.bigCategory || '';
  $k('kc-allowai').checked = c.allowAi !== false;
  $k('kc-allowimg').checked = c.allowImages !== false;
  $k('kc-aud-staff').checked = c.defaultAudience.includes('staff');
  $k('kc-aud-cs').checked = c.defaultAudience.includes('cs');
  $k('ka-user').innerHTML = r.uploaders.map((u) => `<option value="${htmlEsc(u.username)}">${htmlEsc(u.name)}（${htmlEsc(u.username)}）</option>`).join('');
  fillPromptUsers();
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
            // 核准／重新啟用／改對象：只有系統管理員（後端也擋）；退回、停用 BOT 編輯者可以做
            if (s.status === 'pending' && del) btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'approve')">✔ 核准</button>`);
            if (s.status === 'pending') btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'reject')">✖ 退回</button>`);
            if (s.status === 'active') btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'off')">停用</button>`);
            if (s.status === 'off' && del) btns.push(`<button type="button" class="btn-mini" onclick="reviewKt(${s.id},'on')">啟用</button>`);
            if (del) btns.push(`<button type="button" class="btn-mini" onclick="changeAud(${s.id})">改對象</button>`);
          }
          if (del && s.status !== 'deleted') btns.push(`<button type="button" class="btn-mini" style="color:#c0392b;" onclick="removeKt(${s.id})">🗑 刪除</button>`);
          return `<tr><td>${htmlEsc(s.time)}</td><td>${htmlEsc(s.displayName)}</td><td>${htmlEsc(s.title)}${s.fileName ? `<div class="calc-hint">${htmlEsc(s.fileName)}</div>` : ''}${s.receipt ? `<div class="calc-hint">收據碼 ${htmlEsc(s.receipt)}</div>` : ''}</td><td>${htmlEsc(s.channel)}</td><td>${htmlEsc(audText(s.audience))}</td><td>${s.chunks}</td><td>${stBadge(s)}${s.reviewedBy ? `<div class="calc-hint">${htmlEsc(s.reviewedBy)} ${htmlEsc(s.reviewedAt)}</div>` : ''}${s.note ? `<div class="calc-hint">${htmlEsc(s.note)}</div>` : ''}</td><td class="ka-actions">${btns.join('')}</td></tr>`;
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
  const r = await callApi('kbTrainCfgSave', { review: $k('kc-review').checked, codeDays: Number($k('kc-days').value), chunkSize: Number($k('kc-chunk').value), defaultAudience: aud, splitMode: $k('kc-split').value, bigCategory: $k('kc-big').value.trim(), allowAi: $k('kc-allowai').checked, allowImages: $k('kc-allowimg').checked });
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
