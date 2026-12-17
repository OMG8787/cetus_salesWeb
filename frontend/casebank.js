/**
 * 案例分享：業務、FAE 收集每個案子的解決方案；有「案例分享」權限的人都看得到，只有建立的人（或系統管理員）能改。
 * 有 BOT 設定編輯權限的人可以把「待整理」的案例整理進機器人知識庫（伺服器會先把客戶名稱換成「某客戶」）。
 */
let cbItems = [];
let cbCfg = {};
let cbCanRag = false;
let cbEdit = null;
const CB_STATUS = { draft: '草稿', ready: '待整理進知識庫', rag: '已整理進知識庫', skip: '不整理' };
const $c = (id) => document.getElementById(id);

function cbEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function loadCases() {
  const r = await callApi('caseShareList', {}, { silent: true });
  if (!r || !r.success) {
    $c('cb-list').innerHTML = `<span class="calc-hint">${cbEsc((r && r.message) || '讀取失敗')}</span>`;
    return;
  }
  cbItems = r.items || [];
  cbCfg = r.config || {};
  cbCanRag = !!r.canRag;
  $c('cb-add').style.display = canWrite('casebank') ? '' : 'none';
  renderCases();
  renderAdmin();
}

function renderCases() {
  const st = $c('cb-status').value;
  const mine = $c('cb-mine').checked;
  const q = ($c('cb-q').value || '').trim().toLowerCase();
  const me = typeof currentUsername !== 'undefined' ? currentUsername : '';
  const list = cbItems.filter(
    (c) => (!st || c.status === st) && (!mine || c.owner === me || c.ownerName === me) && (!q || [c.title, c.industry, c.testObject, c.problem, c.solution, c.hardware, c.result, c.notes].join(' ').toLowerCase().includes(q))
  );
  if (!list.length) {
    $c('cb-list').innerHTML = '<span class="calc-hint">還沒有符合的案例。</span>';
    return;
  }
  $c('cb-list').innerHTML = list
    .map(
      (c) => `<div class="cb-item">
      <div><b>${cbEsc(c.title || c.testObject || '（沒有標題）')}</b><span class="chip">${CB_STATUS[c.status] || c.status}</span>${c.industry ? `<span class="chip">${cbEsc(c.industry)}</span>` : ''}</div>
      <div class="meta">${cbEsc(c.ownerName)}｜${cbEsc(c.updatedAt)}${c.caseId ? '｜案件：' + cbEsc(c.caseId) : ''}${c.testObject ? '｜待測物件：' + cbEsc(c.testObject) : ''}${c.ragAt ? '｜整理於 ' + cbEsc(c.ragAt) : ''}</div>
      ${c.problem ? `<div style="font-size:13px;margin-top:4px;"><b>問題：</b>${cbEsc(c.problem.slice(0, 160))}${c.problem.length > 160 ? '…' : ''}</div>` : ''}
      ${c.solution ? `<div style="font-size:13px;"><b>解法：</b>${cbEsc(c.solution.slice(0, 200))}${c.solution.length > 200 ? '…' : ''}</div>` : ''}
      ${c.hardware ? `<div style="font-size:13px;"><b>設備：</b>${cbEsc(c.hardware)}</div>` : ''}
      ${(c.attachments || []).length ? `<div style="font-size:13px;">📎 ${c.attachments.map((a) => `<a href="${cbEsc(a.url)}" target="_blank" rel="noopener noreferrer">${cbEsc(a.name)}</a>`).join('、')}</div>` : ''}
      <div style="margin-top:4px;"><button class="btn-mini" onclick="openCase(${c.id})">${c.canEdit ? '編輯' : '查看'}</button>
      ${cbCanRag && c.status !== 'draft' && c.status !== 'skip' ? `<button class="btn-mini" onclick="runToRag([${c.id}])">${c.status === 'rag' ? '重新整理' : '整理進知識庫'}</button>` : ''}</div>
    </div>`
    )
    .join('');
}

function renderAdmin() {
  $c('cb-admin').style.display = cbCanRag ? '' : 'none';
  if (!cbCanRag) return;
  $c('cc-auto').checked = !!cbCfg.auto;
  $c('cc-ai').checked = cbCfg.useAi !== false;
  $c('cc-aud-staff').checked = (cbCfg.audience || []).includes('staff');
  $c('cc-aud-cs').checked = (cbCfg.audience || []).includes('cs');
  $c('cc-last').textContent = cbCfg.lastRun ? '上次整理：' + cbCfg.lastRun : '還沒有整理過';
}

async function loadCaseIds() {
  const r = await callApi('getCases', {}, { silent: true });
  if (r && r.success) $c('ce-case-list').innerHTML = (r.cases || []).map((c) => `<option value="${cbEsc(c.CaseID)}">`).join('');
}

function openCase(id) {
  cbEdit = id ? cbItems.find((c) => c.id === id) : { status: 'ready', canEdit: true, attachments: [] };
  if (!cbEdit) return;
  const ro = !cbEdit.canEdit;
  $c('ce-head').textContent = id ? (ro ? '查看案例' : '編輯案例') : '新增案例';
  [['ce-title', 'title'], ['ce-case', 'caseId'], ['ce-industry', 'industry'], ['ce-object', 'testObject'], ['ce-problem', 'problem'], ['ce-solution', 'solution'], ['ce-hardware', 'hardware'], ['ce-result', 'result'], ['ce-notes', 'notes']].forEach(([el, k]) => {
    $c(el).value = cbEdit[k] || '';
    $c(el).disabled = ro;
  });
  $c('ce-status').value = cbEdit.status === 'rag' ? 'ready' : cbEdit.status || 'ready';
  $c('ce-status').disabled = ro;
  $c('ce-del').style.display = id && !ro ? '' : 'none';
  document.querySelector('#cb-modal button[onclick="saveCase()"]').style.display = ro ? 'none' : '';
  renderFiles();
  $c('ce-msg').textContent = cbEdit.status === 'rag' ? '這筆已整理進知識庫；修改後會回到「待整理」，下次整理會更新知識庫。' : '';
  $c('cb-modal').style.display = 'flex';
  if (!ro && canRead('cases')) loadCaseIds();
}

function renderFiles() {
  const files = (cbEdit.attachments || []).map((a) => `<a href="${cbEsc(a.url)}" target="_blank" rel="noopener noreferrer">${cbEsc(a.name)}</a>`).join('、');
  const up = cbEdit.canEdit
    ? cbEdit.id
      ? '<label class="btn-mini" style="cursor:pointer;">📎 上傳附件（圖片、報告，15MB 以內）<input type="file" style="display:none;" onchange="uploadCaseFile(this)" /></label>'
      : '<span class="calc-hint">先儲存後就可以上傳附件</span>'
    : '';
  $c('ce-files').innerHTML = `<b>附件：</b>${files || '<span class="calc-hint">沒有</span>'} ${up}`;
}

function closeCase() {
  $c('cb-modal').style.display = 'none';
  cbEdit = null;
}

async function saveCase() {
  const item = {
    title: $c('ce-title').value,
    caseId: $c('ce-case').value.trim(),
    industry: $c('ce-industry').value,
    testObject: $c('ce-object').value,
    problem: $c('ce-problem').value,
    solution: $c('ce-solution').value,
    hardware: $c('ce-hardware').value,
    result: $c('ce-result').value,
    notes: $c('ce-notes').value,
    status: $c('ce-status').value,
  };
  const r = await callApi('caseShareSave', { id: cbEdit && cbEdit.id ? cbEdit.id : 0, item });
  if (!r.success) {
    $c('ce-msg').textContent = r.message;
    return;
  }
  const wasNew = !(cbEdit && cbEdit.id);
  await loadCases();
  if (wasNew) openCase(r.id); // 新增後留在視窗，可以接著上傳附件
  else closeCase();
}

async function deleteCase() {
  if (!cbEdit || !cbEdit.id) return;
  if (!confirm('刪除這筆案例？已經整理進知識庫的內容也會一起刪除，無法復原。')) return;
  const r = await callApi('caseShareDelete', { id: cbEdit.id });
  if (!r.success) return alert(r.message);
  closeCase();
  loadCases();
}

function uploadCaseFile(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  if (f.size > 15 * 1024 * 1024) return alert('檔案太大了（上限 15MB）');
  const reader = new FileReader();
  reader.onload = async () => {
    const base64 = String(reader.result).split(',')[1] || '';
    const r = await callApi('caseShareUpload', { id: cbEdit.id, base64, filename: f.name, mimeType: f.type });
    if (!r.success) return alert(r.message);
    cbEdit.attachments = r.attachments;
    renderFiles();
    loadCases().then(() => {
      if (cbEdit) cbEdit = cbItems.find((c) => c.id === cbEdit.id) || cbEdit;
    });
  };
  reader.readAsDataURL(f);
}

async function runToRag(ids) {
  const n = ids ? ids.length : cbItems.filter((c) => c.status === 'ready').length;
  if (!n) return alert('沒有「待整理」的案例');
  if (!confirm(`把 ${n} 筆案例整理進機器人知識庫？${cbCfg.useAi !== false ? '（會用 AI 整理，一筆大約 10 秒）' : ''}`)) return;
  const r = await callApi('caseShareToRag', { ids: ids || [] });
  if (!r.success) return alert(r.message);
  const fail = (r.results || []).filter((x) => !x.ok);
  alert(`完成：整理了 ${r.done} 筆${fail.length ? `，${fail.length} 筆失敗：` + fail.map((x) => '#' + x.id + ' ' + x.message).join('；') : ''}`);
  loadCases();
}

async function saveCaseCfg() {
  const audience = ['staff', 'cs'].filter((a) => $c('cc-aud-' + a).checked);
  if (!audience.length) return alert('給誰用至少要勾一個');
  const r = await callApi('caseShareCfgSave', { auto: $c('cc-auto').checked, useAi: $c('cc-ai').checked, audience });
  if (!r.success) return alert(r.message);
  cbCfg = r.config;
  renderAdmin();
  alert('已儲存');
}

window.refreshPageData = () => loadCases();

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  await loadCases();
});
