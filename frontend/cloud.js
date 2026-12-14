/**
 * cloud.js - 雲端工作（雲端撈客戶、更新價格信、雲端價格待確認、雲端設定）
 * 按鈕 → Code.gs cloudJobStart 觸發 Claude Code 雲端排程任務；雲端做完用 Claude 專用金鑰寫回。
 * 執行中的工作每 15 秒自動更新一次狀態。
 */

let cloudJobs = [];
let cloudPrices = [];
let cloudCats = [];
let pollTimer = null;

const $c = (id) => document.getElementById(id);
const STATUS_TEXT = { queued: '排隊中', running: '執行中', done: '完成', error: '失敗', stale: '逾時（90 分鐘沒回報）' };

/** 沒有編輯權限的按鈕停用（真正的檢查在伺服器） */
function applyWriteButtons() {
  document.querySelectorAll('[data-write]').forEach((b) => {
    if (typeof canWrite === 'function' && !canWrite(b.dataset.write)) {
      b.disabled = true;
      b.title = '你沒有這個功能的編輯權限';
    }
  });
}

async function loadJobs(silent) {
  const r = await callApi('cloudJobs', {}, { silent: true });
  if (!r || !r.success) {
    $c('cl-jobs').innerHTML = `<div class="calc-hint">${htmlEsc((r && r.message) || '讀取失敗')}</div>`;
    return;
  }
  cloudJobs = r.jobs || [];
  const off = $c('cl-off');
  off.style.display = r.configured ? 'none' : '';
  off.textContent = r.configured ? '' : '⚠ 還沒設定雲端觸發，按鈕送不出去。請系統管理員展開最下面的「雲端設定」。';
  if (r.fireUrl !== undefined && !$c('cfg-url').value) $c('cfg-url').value = r.fireUrl;
  renderJobs();
  if (!silent || r.pendingPrices !== cloudPrices.length) await loadPrices();
  schedulePoll();
}

function schedulePoll() {
  clearTimeout(pollTimer);
  if (cloudJobs.some((j) => j.status === 'running' || j.status === 'queued')) pollTimer = setTimeout(() => loadJobs(true), 15000);
}

function paramText(j) {
  const p = j.params || {};
  if (j.kind === 'prospect') return [p.type || '不限類型', p.keyword, p.region, `${p.count} 家`, p.mail ? '寫開發信' : '不寫信', p.extra].filter(Boolean).join('・');
  return [p.since ? `從 ${p.since}` : '接著上次', p.lookup ? '查新型號規格' : '不查規格'].join('・');
}

function resultText(j) {
  const r = j.result;
  if (!r) return '';
  const lines = [];
  if (r.dup && r.dup.length) lines.push('系統已有：' + r.dup.join('、'));
  if (r.peers && r.peers.length) lines.push('⚠ 可能是同業（寄信前先確認）：' + r.peers.join('、'));
  if (r.skipped && r.skipped.length) lines.push('略過：' + r.skipped.join('、'));
  if (r.note) lines.push('說明：' + r.note);
  return lines.map((l) => `<div class="calc-hint">${htmlEsc(l)}</div>`).join('');
}

function renderJobs() {
  $c('cl-jobs').innerHTML = cloudJobs.length
    ? cloudJobs
        .map(
          (j) => `<div class="cl-job">
      <span class="cl-st ${htmlEsc(j.status)}">${STATUS_TEXT[j.status] || htmlEsc(j.status)}</span>
      <b>${htmlEsc(j.label)}</b> <span class="calc-hint">${htmlEsc(j.createdAt)}・${htmlEsc(j.by || '')}${j.updatedAt && j.updatedAt !== j.createdAt ? `・更新 ${htmlEsc(j.updatedAt)}` : ''}</span>
      ${j.sessionUrl ? ` <a href="${htmlEsc(j.sessionUrl)}" target="_blank" rel="noopener">看雲端過程</a>` : ''}
      <div class="calc-hint">${htmlEsc(paramText(j))}</div>
      ${j.message ? `<div>${htmlEsc(j.message)}</div>` : ''}
      ${resultText(j)}
    </div>`
        )
        .join('')
    : '<div class="calc-hint">還沒有送過雲端工作</div>';
}

async function startJob(kind, params, what) {
  if (!confirm(`送出「${what}」到雲端執行？\n\n${kind === 'prospect' ? '找到的公司會直接匯入開發名單庫（不重複、不覆蓋）。' : '抽出的價格會先放在「雲端價格待確認」，確認後才改底價。'}`)) return;
  const r = await callApi('cloudJobStart', { kind, params });
  if (!r.success) {
    alert(r.message);
    return loadJobs(true);
  }
  alert(`已送出，雲端開始執行。\n通常要幾分鐘到二十幾分鐘，這頁會自動更新狀態；關掉也沒關係。`);
  await loadJobs(true);
}

function startProspect() {
  const params = {
    type: $c('cl-type').value,
    keyword: $c('cl-keyword').value.trim(),
    region: $c('cl-region').value.trim(),
    count: Math.min(30, Math.max(1, parseInt($c('cl-count').value, 10) || 10)),
    extra: $c('cl-extra').value.trim(),
    mail: $c('cl-mail').checked,
  };
  startJob('prospect', params, `雲端撈客戶 ${params.count} 家${params.keyword ? '（' + params.keyword + '）' : ''}`);
}

function startPrice() {
  startJob('price', { since: $c('cl-since').value, lookup: $c('cl-lookup').checked }, '更新價格信');
}

// ---------- 待確認價格 ----------
async function loadPrices() {
  const r = await callApi('cloudPrices', {}, { silent: true });
  if (!r || !r.success) {
    $c('cp-body').innerHTML = '';
    $c('cp-empty').style.display = '';
    $c('cp-empty').textContent = (r && r.message) || '讀取失敗';
    return;
  }
  cloudPrices = r.items || [];
  cloudCats = r.categories || [];
  renderPrices();
}

function money(n, cur) {
  return `${cur && cur !== 'TWD' ? cur + ' ' : ''}${Number(n).toLocaleString('en-US')}`;
}

function renderPrices() {
  $c('cp-count').textContent = cloudPrices.length ? `（${cloudPrices.length} 筆）` : '';
  $c('cp-empty').style.display = cloudPrices.length ? 'none' : '';
  $c('cp-empty').textContent = '目前沒有待確認的價格';
  $c('cp-all').checked = false;
  $c('cp-body').innerHTML = cloudPrices
    .map((p) => {
      const v = p.view || {};
      const twd = !p.currency || p.currency === 'TWD';
      const sys = v.match
        ? `已有：${htmlEsc(v.match)}${v.supplier ? `（${htmlEsc(v.supplier)}）` : ''}<br><span class="calc-hint">原底價 ${htmlEsc(String(v.oldRefPrice === '' || v.oldRefPrice == null ? '—' : v.oldRefPrice))}</span>`
        : '<b>新型號</b>';
      const warn = !twd ? '<div class="calc-hint">非台幣：只記紀錄、不改底價</div>' : v.olderThan ? `<div class="calc-hint">比 ${htmlEsc(v.olderThan)} 的報價舊：只記紀錄</div>` : '';
      const cat = v.match
        ? '<span class="calc-hint">沿用</span>'
        : `<select data-cat="${htmlEsc(p.id)}"><option value="">（不填）</option>${cloudCats.map((c) => `<option${c === p.category ? ' selected' : ''}>${htmlEsc(c)}</option>`).join('')}</select>`;
      const specs = Object.entries(v.specs || {}).map(([k, x]) => `${k} ${x}`).join('、');
      const info = [specs && htmlEsc(specs), v.sourceUrl && `<a href="${htmlEsc(v.sourceUrl)}" target="_blank" rel="noopener">來源</a>`, !v.match && v.lookupFound === false && '<span class="calc-hint">查不到規格</span>', p.notes && htmlEsc(p.notes), v.note && htmlEsc(v.note)].filter(Boolean).join('<br>');
      return `<tr>
        <td><input type="checkbox" data-pid="${htmlEsc(p.id)}" /></td>
        <td><span class="calc-hint">${htmlEsc(p.date)}</span><br>${htmlEsc(p.subject)}</td>
        <td><b>${htmlEsc(p.model)}</b></td>
        <td>${money(p.listPrice, p.currency)}</td>
        <td>${twd ? money(p.refPrice) : '—'}${warn}</td>
        <td>${sys}</td>
        <td>${cat}</td>
        <td>${info}</td>
      </tr>`;
    })
    .join('');
}

function toggleAllPrices(on) {
  document.querySelectorAll('#cp-body input[data-pid]').forEach((c) => (c.checked = on));
}

const pickedPrices = () => [...document.querySelectorAll('#cp-body input[data-pid]:checked')].map((c) => c.dataset.pid);

async function confirmPrices() {
  const ids = pickedPrices();
  if (!ids.length) return alert('請先勾選要寫入的價格');
  if (!confirm(`寫入勾選的 ${ids.length} 筆價格？已有型號會更新底價，新型號會新增產品。`)) return;
  const categories = {};
  ids.forEach((id) => {
    const s = document.querySelector(`select[data-cat="${CSS.escape(id)}"]`);
    if (s && s.value) categories[id] = s.value;
  });
  const r = await callApi('cloudPriceConfirm', { ids, categories });
  if (!r.success) return alert(r.message);
  const bad = (r.results || []).filter((x) => x.status === 'invalid');
  alert(`已寫入：新增 ${r.added || 0}、更新底價 ${r.updated || 0}、只記紀錄 ${r.older || 0}、之前記過 ${r.dup || 0}${bad.length ? `\n有 ${bad.length} 筆寫不進去，留在待確認：${bad.map((x) => x.model + (x.message ? '（' + x.message + '）' : '')).join('、')}` : ''}`);
  await loadPrices();
}

async function skipPrices() {
  const ids = pickedPrices();
  if (!ids.length) return alert('請先勾選要略過的價格');
  if (!confirm(`略過勾選的 ${ids.length} 筆？略過的不會寫入系統。`)) return;
  const r = await callApi('cloudPriceSkip', { ids });
  if (!r.success) return alert(r.message);
  await loadPrices();
}

// ---------- 雲端設定（系統管理員）----------
async function saveCfg() {
  const r = await callApi('cloudCfgSave', { fireUrl: $c('cfg-url').value.trim(), token: $c('cfg-token').value.trim() });
  if (!r.success) return alert(r.message);
  $c('cfg-token').value = '';
  alert('已儲存');
  await loadJobs(true);
}

async function clearCfg() {
  if (!confirm('清除雲端觸發設定？清除後網頁就不能送雲端工作，要重新貼網址和 token。')) return;
  const r = await callApi('cloudCfgSave', { clear: true });
  if (!r.success) return alert(r.message);
  $c('cfg-url').value = '';
  await loadJobs(true);
}

window.refreshPageData = () => loadJobs();

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  applyWriteButtons();
  await loadJobs();
});
