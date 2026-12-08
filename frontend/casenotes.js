// 案件進度與草稿助手（案件管理 → 點開案件）
// - 三格「這次更新」：設備（設備商那邊）、客戶、公司軟體；按「儲存進度」或案件的「儲存修改」都會存成一筆更新紀錄
// - 存完 AI 依全部紀錄整理「目前狀況」，打開案件直接看到
// - 輸入要做的事（例如「我要詢問設備開發狀態」）→ 選設備商／客戶、LINE／Email → AI 寫成可以直接傳的說詞
// 後端：Code.gs 的 caseNotesGet / caseProgressAdd / caseSummaryRefresh / caseDraft
(function () {
  'use strict';
  let caseId = '';
  let data = { progress: [], summary: null, drafts: [] };

  const $ = (id) => document.getElementById(id);
  const esc = (v) => (typeof htmlEsc === 'function' ? htmlEsc(v) : String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));

  function renderSummary() {
    const s = data.summary;
    $('cn-summary').textContent = s && s.text ? s.text : '還沒有整理。在下面「這次更新」填寫後按「儲存進度」，AI 會整理這個案件目前的狀況。';
    $('cn-summary').classList.toggle('cn-empty', !(s && s.text));
    const stale = s && s.progressCount < data.progress.length;
    $('cn-sum-meta').textContent = s && s.updatedAt ? `（${s.updatedAt} 整理，依 ${s.progressCount} 筆紀錄${stale ? `；之後又有 ${data.progress.length - s.progressCount} 筆新紀錄，可按重新整理` : ''}）` : '';
  }

  function renderProgress() {
    $('cn-progress-count').textContent = data.progress.length;
    $('cn-progress-list').innerHTML = data.progress.length
      ? data.progress
          .map((p) => {
            const rows = [['設備', p.equipment], ['客戶', p.customer], ['公司軟體', p.software]].filter((x) => x[1]);
            return `<div class="cn-item"><div class="cn-item-head">${esc(p.createdAt)}${p.user ? '・' + esc(p.user) : ''}</div>${rows.map((x) => `<div><b>${x[0]}：</b>${esc(x[1])}</div>`).join('')}</div>`;
          })
          .join('')
      : '<div class="calc-hint">還沒有更新紀錄</div>';
  }

  function renderDrafts() {
    $('cn-drafts-count').textContent = data.drafts.length;
    $('cn-drafts-list').innerHTML = data.drafts.length
      ? data.drafts
          .map(
            (d, i) => `<div class="cn-item"><div class="cn-item-head">${esc(d.createdAt)}・給${esc(d.target)}（${esc(d.format)}）${d.user ? '・' + esc(d.user) : ''}
              <button type="button" class="cn-mini" onclick="caseNotesCopyDraft(${i})">📋 複製</button></div>
              <div class="calc-hint">要做的事：${esc(d.request)}</div><div class="cn-pre">${esc(d.draft)}</div></div>`
          )
          .join('')
      : '<div class="calc-hint">還沒有草稿</div>';
  }

  function renderAll() {
    renderSummary();
    renderProgress();
    renderDrafts();
  }

  function clearInputs() {
    ['cn-equipment', 'cn-customer', 'cn-software'].forEach((id) => ($(id).value = ''));
  }

  /** 打開案件時呼叫（cases.js 的 viewCase）。 */
  async function open(id) {
    caseId = id;
    data = { progress: [], summary: null, drafts: [] };
    clearInputs();
    $('cn-request').value = '';
    $('cn-result-box').style.display = 'none';
    $('cn-summary').textContent = '讀取中…';
    $('cn-sum-meta').textContent = '';
    const r = await callApi('caseNotesGet', { caseId: id }, { silent: true });
    if (id !== caseId) return; // 讀取期間又點了別的案件
    if (!r.success) {
      $('cn-summary').textContent = '讀不到案件進度：' + (r.message || '');
      return;
    }
    data = { progress: r.progress || [], summary: r.summary || null, drafts: r.drafts || [] };
    renderAll();
  }

  function filled() {
    return ['cn-equipment', 'cn-customer', 'cn-software'].some((id) => $(id).value.trim());
  }

  /** 存三格；quiet = 從「儲存修改」順便存（不跳「請填寫」提示）。 */
  async function saveProgress(quiet) {
    if (!caseId) return;
    if (!filled()) {
      if (!quiet) alert('設備、客戶、公司軟體三格至少要填一格');
      return;
    }
    const r = await callApi('caseProgressAdd', { caseId, equipment: $('cn-equipment').value, customer: $('cn-customer').value, software: $('cn-software').value });
    if (!r.success) return alert(r.message);
    clearInputs();
    const g = await callApi('caseNotesGet', { caseId }, { silent: true });
    if (g.success) data = { progress: g.progress || [], summary: g.summary || null, drafts: g.drafts || [] };
    renderAll();
    if (r.aiError) alert('更新紀錄已儲存，但 AI 整理目前狀況失敗：' + r.aiError + '\n可以稍後按「🔄 重新整理」。');
    else if (!quiet) alert('已儲存，目前狀況已重新整理');
  }

  async function refresh() {
    if (!caseId) return;
    const r = await callApi('caseSummaryRefresh', { caseId });
    if (!r.success) return alert(r.message);
    data.summary = r.summary;
    renderSummary();
  }

  async function draft() {
    if (!caseId) return;
    const request = $('cn-request').value.trim();
    if (!request) return alert('請輸入這次要做的事，例如「我要詢問設備開發狀態」');
    const target = $('cn-target').value;
    const format = $('cn-format').value;
    const options = Array.from(document.querySelectorAll('.cn-opt:checked')).map((x) => x.value);
    const extra = $('cn-extra').value.trim();
    const r = await callApi('caseDraft', { caseId, target, format, request, options, extra });
    if (!r.success) return alert(r.message);
    data.drafts.unshift(r.draft);
    renderDrafts();
    $('cn-result').value = r.draft.draft;
    $('cn-result-meta').textContent = `給${r.draft.target}（${r.draft.format}）・${r.draft.model}`;
    $('cn-result-box').style.display = '';
  }

  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
      if (btn) {
        const t = btn.textContent;
        btn.textContent = '✅ 已複製';
        setTimeout(() => (btn.textContent = t), 1500);
      }
    } catch (e) {
      alert('無法自動複製，請手動選取文字複製');
    }
  }

  window.caseNotesOpen = open;
  window.caseNotesSaveProgress = () => saveProgress(false);
  window.caseNotesSaveIfFilled = () => (filled() ? saveProgress(true) : Promise.resolve());
  window.caseNotesRefresh = refresh;
  window.caseNotesDraft = draft;
  window.caseNotesCopyResult = (btn) => copyText($('cn-result').value, btn);
  window.caseNotesCopyDraft = (i) => data.drafts[i] && copyText(data.drafts[i].draft);
})();
