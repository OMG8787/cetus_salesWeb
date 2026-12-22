/**
 * prospects.js - 開發名單庫頁面
 * 依賴 prospects-lib.js（讀檔 / 欄位對應 / CSV）與 common.js（callApi、htmlEsc）。
 * 篩選、分頁、統計都在伺服器做（十萬筆不能全部載到瀏覽器）；這裡只負責畫面與操作。
 */

const IMPORT_CHUNK = 2000;
const state = { q: '', tags: new Set(), imps: new Set(), sources: new Set(), cities: new Set(), cats: new Set(), stages: new Set(), has: new Set(), ptypes: new Set(), assigned: '', site: '', follow: '', hidden: '', page: 1, size: 30 };
let data = null; // 最近一次查詢結果
let selected = new Set(); // 勾選的 Key
let selectAllMatching = false; // 是否已選「符合條件的全部」
let reqSeq = 0;
let searchTimer = null;
let industry = {};
let stages = ['未處理', '開發中', '已聯絡', '有興趣', '無意願', '已轉客戶', '其他業務已開發', '同業不開發', '無效'];
let editRow = null;
const e = (v) => htmlEsc(v);

function readOnly() {
  return typeof canWrite === 'function' && !canWrite('customers');
}

// ---------- 查詢 ----------
function filterBody() {
  return {
    q: state.q,
    tags: [...state.tags],
    imps: [...state.imps],
    sources: [...state.sources],
    cities: [...state.cities],
    cats: [...state.cats],
    stages: [...state.stages],
    has: [...state.has].join(''),
    ptypes: [...state.ptypes],
    assigned: state.assigned,
    site: state.site,
    follow: state.follow,
    hidden: state.hidden,
  };
}

async function load(page) {
  if (page) state.page = page;
  const seq = ++reqSeq;
  const status = document.getElementById('ps-stats');
  if (!data) status.textContent = '讀取中…（名單很多時第一次需要幾秒）';
  else status.classList.add('ps-loading');
  const r = await callApi('prospectQuery', Object.assign(filterBody(), { page: state.page, size: state.size }), { silent: true });
  if (seq !== reqSeq) return; // 已經有更新的查詢，丟掉這個舊結果
  status.classList.remove('ps-loading');
  if (!r || !r.success) {
    status.textContent = (r && r.message) || '讀取失敗，請稍後再試';
    return;
  }
  data = r;
  industry = r.industry || industry;
  stages = r.stages || stages;
  state.page = r.page;
  render();
}

function render() {
  const empty = !data.ready || data.all === 0;
  document.getElementById('ps-empty').style.display = empty ? '' : 'none';
  document.getElementById('ps-layout').style.display = empty ? 'none' : '';
  renderStats();
  document.getElementById('ps-export-btn').style.display = empty ? 'none' : '';
  if (empty) return;
  renderFilters();
  renderViews();
  renderChips();
  renderRows();
  renderPager();
  renderBulk();
}

function renderStats() {
  const st = window.__psStatus;
  const stageN = (s) => ((data.facets && data.facets.stage) || []).filter((x) => x.v === s).reduce((n, x) => n + x.n, 0);
  const hid = data.hidden || 0;
  const cards = [
    ['名單庫', (data.all - hid).toLocaleString(), hid ? `家公司（另有 ${hid.toLocaleString()} 家隱藏）` : '家公司'],
    ['符合目前條件', (data.total || 0).toLocaleString(), '家'],
    ['開發中 / 已聯絡', (stageN('開發中') + stageN('已聯絡') + stageN('有興趣')).toLocaleString(), '家（目前條件內）'],
  ];
  const last = st && st.last && st.last.time ? `<div class="ps-kpi ps-kpi-wide"><span>最後匯入</span><b class="ps-kpi-sm">${e(st.last.time)}</b><small title="${e(st.last.source || '')}">${e(shortSource(st.last.source || ''))}</small></div>` : '';
  document.getElementById('ps-stats').innerHTML = cards.map((c) => `<div class="ps-kpi"><span>${c[0]}</span><b>${c[1]}</b><small>${c[2]}</small></div>`).join('') + last;
}

/** 來源名稱太長（例如用檔名當來源）時，只顯示重點：拿掉「開發名單_」前綴與結尾的日期。 */
function shortSource(s) {
  return String(s || '').replace(/^開發名單[_＿]/, '').replace(/[_＿]?\d{8}(?:[_＿].*)?$/, '').replace(/\.csv$/i, '') || String(s || '');
}

async function loadStatus() {
  const r = await callApi('prospectStatus', {}, { silent: true });
  if (r && r.success) {
    window.__psStatus = r;
    const a = document.getElementById('ps-sheet-link');
    if (r.url) {
      a.href = r.url;
      a.style.display = '';
    }
    if (data) renderStats();
  }
}

// ---------- 篩選面板 ----------
function facetBlock(title, key, list, setRef, labelOf, opts) {
  opts = opts || {};
  const items = list.slice();
  // 已勾選、但現在統計是 0 的項目也要列出來，才能取消勾選
  setRef.forEach((v) => {
    if (!items.some((x) => x.v === v)) items.push({ v, n: 0 });
  });
  const shown = opts.limit && !opts.expanded ? items.slice(0, opts.limit) : items;
  const rows = shown
    .map(
      (x) =>
        `<label class="ps-opt${x.n === 0 ? ' ps-zero' : ''}"><input type="checkbox" data-facet="${key}" value="${e(x.v)}" ${setRef.has(x.v) ? 'checked' : ''}/> <span class="ps-opt-name" title="${e(labelOf(x.v))}">${e(labelOf(x.v))}</span>${opts.rename && !readOnly() && x.v !== '（未分類）' ? `<button type="button" class="ps-ren" data-ren="${key}" data-v="${e(x.v)}" title="改名${key === 'tag' ? '（改成空白 = 移除這個分類）' : ''}">✏️</button>` : ''}<span class="ps-n">${x.n.toLocaleString()}</span></label>`
    )
    .join('');
  const more = opts.limit && items.length > opts.limit ? `<button type="button" class="ps-more" data-more="${key}">${opts.expanded ? '收合' : `顯示全部 ${items.length} 項`}</button>` : '';
  return `<details class="ps-facet" open><summary>${title}${setRef.size ? ` <span class="ps-sel">${setRef.size}</span>` : ''}</summary>${opts.pre || ''}<div class="ps-opts">${rows || '<div class="calc-hint">沒有資料</div>'}</div>${more}</details>`;
}

const expandedFacets = new Set();

function renderFilters() {
  const f = data.facets;
  const catLabel = (c) => `${c}｜${industry[c] || c}`.replace(/^(.+)｜\1$/, '$1');
  const groups = PS_GROUPS.map((g, i) => `<button type="button" class="btn-mini ps-group" data-group="${i}">${e(g.label)}</button>`).join('');
  const hasList = [
    { v: 'P', n: (f.has.find((x) => x.v === 'P') || {}).n || 0 },
    { v: 'E', n: (f.has.find((x) => x.v === 'E') || {}).n || 0 },
    { v: 'W', n: (f.has.find((x) => x.v === 'W') || {}).n || 0 },
  ];
  const hasLabel = { P: '有電話', E: '有 Email', W: '有網站' };
  const ptypeLabel = { D: '🏭 設備商', U: '👤 一般使用者', N: '未設定類型' };
  const stageList = stages.map((v) => ({ v, n: ((f.stage || []).find((x) => x.v === v) || {}).n || 0 })).concat((f.stage || []).filter((x) => stages.indexOf(x.v) < 0));
  syncStageSelect();
  const ptypeList = ['D', 'U', 'N'].map((v) => ({ v, n: ((f.ptype || []).find((x) => x.v === v) || {}).n || 0 })).filter((x) => x.n || state.ptypes.has(x.v));
  document.getElementById('ps-filters').innerHTML =
    facetBlock('類型', 'ptype', ptypeList, state.ptypes, (v) => ptypeLabel[v]) +
    facetBlock('開發狀態', 'stage', stageList, state.stages, (v) => v) +
    facetBlock('產業分類', 'cat', f.cat, state.cats, catLabel, { pre: `<div class="ps-groups"><span class="calc-hint">快速選取：</span>${groups}</div>`, limit: 12, expanded: expandedFacets.has('cat') }) +
    facetBlock('自訂分類', 'tag', f.tag || [], state.tags, (v) => v, { rename: true, limit: 12, expanded: expandedFacets.has('tag') }) +
    facetBlock('匯入日期', 'imp', f.imp || [], state.imps, (v) => (v === '未知' ? '日期不明（較早匯入）' : v), { limit: 8, expanded: expandedFacets.has('imp') }) +
    facetBlock('來源', 'source', f.source, state.sources, (v) => v, { rename: true }) +
    facetBlock('縣市', 'city', f.city, state.cities, (v) => v, { limit: 10, expanded: expandedFacets.has('city') }) +
    facetBlock('聯絡方式', 'has', hasList, state.has, (v) => hasLabel[v]);
}

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || !t.dataset || !t.dataset.facet) return;
  const set = { cat: state.cats, source: state.sources, city: state.cities, stage: state.stages, has: state.has, ptype: state.ptypes, tag: state.tags, imp: state.imps }[t.dataset.facet];
  if (!set) return;
  if (t.checked) set.add(t.value);
  else set.delete(t.value);
  filtersChanged();
});

document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!t || !t.dataset) return;
  if (t.dataset.ren) {
    ev.preventDefault();
    renameFacet(t.dataset.ren, t.dataset.v);
    return;
  }
  if (t.dataset.more) {
    if (expandedFacets.has(t.dataset.more)) expandedFacets.delete(t.dataset.more);
    else expandedFacets.add(t.dataset.more);
    renderFilters();
  } else if (t.dataset.group !== undefined) {
    const codes = PS_GROUPS[Number(t.dataset.group)].codes;
    const allOn = codes.every((c) => state.cats.has(c));
    codes.forEach((c) => (allOn ? state.cats.delete(c) : state.cats.add(c)));
    filtersChanged();
  } else if (t.dataset.chip) {
    const [k, v] = JSON.parse(t.dataset.chip);
    if (k === 'q') {
      state.q = '';
      document.getElementById('ps-q').value = '';
    } else if (k === 'follow') {
      state.follow = '';
      document.getElementById('ps-follow').value = '';
    } else if (k === 'site') {
      state.site = '';
      document.getElementById('ps-site').value = '';
    } else if (k === 'assigned') {
      state.assigned = '';
      document.getElementById('ps-assigned').value = '';
    } else ({ cat: state.cats, source: state.sources, city: state.cities, stage: state.stages, has: state.has, ptype: state.ptypes, tag: state.tags, imp: state.imps }[k] || new Set()).delete(v);
    filtersChanged();
  }
});

/** 來源 / 自訂分類改名：所有名單一起改；改成已經有的名稱 = 合併。分類改成空白 = 移除。 */
async function renameFacet(kind, from) {
  const isTag = kind === 'tag';
  const to = prompt(isTag ? `把自訂分類「${from}」改成什麼？\n（改成已經有的分類會合併；清空 = 從所有名單移除這個分類）` : `把來源「${from}」改成什麼？\n（建議加上日期，例如「2026-12-09 自動化展」；改成已經有的來源會合併）`, from);
  if (to === null) return;
  const v = to.trim();
  if (v === from) return;
  if (!v && !isTag) return alert('來源名稱不能空白');
  if (!v && !confirm(`確定要把「${from}」這個分類從所有名單移除嗎？`)) return;
  const r = await callApi('prospectRename', { field: isTag ? 'Tags' : 'Source', from, to: v });
  if (!r || !r.success) return alert((r && r.message) || '改名失敗');
  const set = isTag ? state.tags : state.sources;
  if (set.has(from)) {
    set.delete(from);
    if (v) set.add(v);
  }
  loadStatus();
  load();
}

function filtersChanged() {
  state.page = 1;
  clearSelection();
  load();
}

function onSearchInput() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.q = document.getElementById('ps-q').value.trim();
    filtersChanged();
  }, 450);
}

/** 上方「開發狀態」下拉：跟左側的勾選同步（左側勾了兩個以上會顯示「多選」）。 */
function syncStageSelect() {
  const sel = document.getElementById('ps-stage');
  if (!sel) return;
  const multi = state.stages.size > 1;
  sel.innerHTML = '<option value="">開發狀態：全部</option>' + stages.map((s) => `<option value="${e(s)}">開發狀態：${e(s)}</option>`).join('') + (multi ? `<option value="__multi">開發狀態：多選（${state.stages.size} 個）</option>` : '');
  sel.value = multi ? '__multi' : state.stages.size ? [...state.stages][0] : '';
}

function onStageSelect() {
  const v = document.getElementById('ps-stage').value;
  if (v === '__multi') return;
  state.stages.clear();
  if (v) state.stages.add(v);
  filtersChanged();
}

function onAssignedChange() {
  state.assigned = document.getElementById('ps-assigned').value;
  filtersChanged();
}

function onFollowChange() {
  state.follow = document.getElementById('ps-follow').value;
  filtersChanged();
}

/** 一鍵：我負責、今天以前要聯繫的（依追蹤日排序，最早的在前）。 */
function showMyDue() {
  ['sources', 'cities', 'cats', 'stages', 'has', 'ptypes', 'tags', 'imps'].forEach((k) => state[k].clear());
  state.q = '';
  state.site = '';
  state.assigned = 'me';
  state.follow = 'due';
  document.getElementById('ps-q').value = '';
  document.getElementById('ps-site').value = '';
  document.getElementById('ps-assigned').value = 'me';
  document.getElementById('ps-follow').value = 'due';
  filtersChanged();
}

function onSiteChange() {
  state.site = document.getElementById('ps-site').value;
  filtersChanged();
}

function onSizeChange() {
  state.size = Number(document.getElementById('ps-size').value) || 30;
  filtersChanged();
}

function resetFilters() {
  ['sources', 'cities', 'cats', 'stages', 'has', 'ptypes', 'tags', 'imps'].forEach((k) => state[k].clear());
  state.q = '';
  state.assigned = '';
  state.site = '';
  state.follow = '';
  document.getElementById('ps-follow').value = '';
  document.getElementById('ps-q').value = '';
  document.getElementById('ps-assigned').value = '';
  document.getElementById('ps-site').value = '';
  filtersChanged();
}

function renderChips() {
  const chips = [];
  const catName = (c) => industry[c] || c;
  if (state.q) chips.push(['q', state.q, `關鍵字：${state.q}`]);
  state.cats.forEach((v) => chips.push(['cat', v, `產業：${catName(v)}`]));
  state.sources.forEach((v) => chips.push(['source', v, `來源：${v}`]));
  state.tags.forEach((v) => chips.push(['tag', v, `分類：${v}`]));
  state.imps.forEach((v) => chips.push(['imp', v, `匯入：${v === '未知' ? '日期不明' : v}`]));
  state.cities.forEach((v) => chips.push(['city', v, v]));
  state.stages.forEach((v) => chips.push(['stage', v, `狀態：${v}`]));
  const hasLabel = { P: '有電話', E: '有 Email', W: '有網站' };
  state.has.forEach((v) => chips.push(['has', v, hasLabel[v]]));
  state.ptypes.forEach((v) => chips.push(['ptype', v, `類型：${{ D: '設備商', U: '一般使用者', N: '未設定' }[v]}`]));
  if (state.assigned) chips.push(['assigned', state.assigned, state.assigned === 'me' ? '我負責的' : '尚未指派']);
  if (state.site) chips.push(['site', state.site, state.site === 'checked' ? '官網已查過' : '官網還沒查']);
  if (state.follow) chips.push(['follow', state.follow, { due: '今天以前要聯繫', planned: '已排定追蹤', none: '還沒排追蹤日' }[state.follow]]);
  document.getElementById('ps-chips').innerHTML = chips.map((c) => `<span class="ps-chip">${e(c[2])} <button type="button" data-chip="${e(JSON.stringify([c[0], c[1]]))}" title="移除這個條件">×</button></span>`).join('');
}

// ---------- 表格 ----------
function psTypeBadge(t) {
  if (t === '設備商') return '<span class="lv-badge maker" title="設備商">🏭</span>';
  if (t === '一般使用者') return '<span class="lv-badge" title="一般使用者">👤</span>';
  return '';
}

function contactHtml(r) {
  const out = [];
  if (r.Contact) out.push(`<div>👤 ${e(r.Contact)}</div>`);
  if (r.Phone) out.push(`<div>📞 <a href="tel:${e(String(r.Phone).replace(/[^\d+]/g, ''))}">${e(r.Phone)}</a></div>`);
  if (r.Email) out.push(`<div>✉️ <a href="mailto:${e(r.Email)}">${e(r.Email)}</a></div>`);
  const others = parseContacts(r.Contacts);
  if (others.length) out.push(`<div class="calc-hint" title="${e(others.map((c) => [c.name, c.title, c.phone, c.email].filter(Boolean).join(' ')).join('\n'))}">👥 其他聯絡人 ${others.length} 位</div>`);
  const url = psSafeUrl(r.Website);
  if (url) out.push(`<div>🌐 <a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(String(r.Website).replace(/^https?:\/\//i, '').slice(0, 32))}</a></div>`);
  else if (r.Website) out.push(`<div>🌐 ${e(r.Website)}</div>`);
  if (r.ExtraContacts) out.push(`<div class="calc-hint" title="${e(r.ExtraContacts)}">＋ ${e(r.ExtraContacts.slice(0, 40))}</div>`);
  if (r.Enriched && r.Enriched !== 'ok') out.push(`<div class="calc-hint" title="${e(r.EnrichNote || '')}">🔎 ${e(ENRICH_LABEL[r.Enriched] || r.Enriched)}</div>`);
  return out.join('') || '<span class="calc-hint">—</span>';
}

/** 名單上的其他聯絡人（JSON 字串）→ 陣列；壞掉就當沒有。 */
function parseContacts(v) {
  try {
    const a = JSON.parse(v || '[]');
    return Array.isArray(a) ? a : [];
  } catch (err) {
    return [];
  }
}

// ---------- 編輯視窗：其他聯絡人 ----------
let editContacts = [];
const CONTACT_MAX = 10;
function renderContactRows() {
  const ro = readOnly();
  document.getElementById('pse-contacts').innerHTML = editContacts
    .map(
      (c, i) => `<div class="pse-crow">
      <input placeholder="姓名" maxlength="60" value="${e(c.name || '')}" data-ci="${i}" data-cf="name" ${ro ? 'disabled' : ''} />
      <input placeholder="職稱" maxlength="40" value="${e(c.title || '')}" data-ci="${i}" data-cf="title" ${ro ? 'disabled' : ''} />
      <input placeholder="電話" maxlength="60" value="${e(c.phone || '')}" data-ci="${i}" data-cf="phone" ${ro ? 'disabled' : ''} />
      <input placeholder="Email" maxlength="120" value="${e(c.email || '')}" data-ci="${i}" data-cf="email" ${ro ? 'disabled' : ''} />
      ${ro ? '' : `<button type="button" class="btn-mini" title="移除這位" onclick="removeContactRow(${i})">✕</button>`}
    </div>`
    )
    .join('') || '<span class="calc-hint">（沒有）</span>';
  const add = document.getElementById('pse-contact-add');
  add.style.display = ro ? 'none' : '';
  add.disabled = editContacts.length >= CONTACT_MAX;
}
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t && t.dataset && t.dataset.ci !== undefined && editContacts[t.dataset.ci]) editContacts[t.dataset.ci][t.dataset.cf] = t.value;
});
function addContactRow() {
  if (editContacts.length >= CONTACT_MAX) return;
  editContacts.push({ name: '', title: '', phone: '', email: '' });
  renderContactRows();
  const ins = document.querySelectorAll('#pse-contacts input[data-cf="name"]');
  if (ins.length) ins[ins.length - 1].focus();
}
function removeContactRow(i) {
  editContacts.splice(i, 1);
  renderContactRows();
}

const ENRICH_LABEL = { ok: '找到聯絡方式', nocontact: '有官網、沒找到聯絡方式', nosite: '找不到官網', blocked: '網站不允許自動讀取', error: '查詢失敗' };

/** 自訂分類（「、」分隔）→ 小標籤。 */
function tagsHtml(tags) {
  const list = String(tags || '').split('、').filter(Boolean);
  return list.length ? `<div class="ps-utags">${list.map((t) => `<span class="ps-utag">🏷 ${e(t)}</span>`).join('')}</div>` : '';
}

function catHtml(r) {
  const names = psCatNames(r.CatCodes, industry);
  if (!names.length) return '<span class="calc-hint">—</span>';
  const full = names.join('、');
  return `<div title="${e(full)}">${names.slice(0, 3).map((n) => `<span class="ps-tag">${e(n.replace(/製造業$/, ''))}</span>`).join('')}${names.length > 3 ? `<span class="ps-tag ps-tag-more">+${names.length - 3}</span>` : ''}</div>`;
}

function renderRows() {
  const ro = readOnly();
  const body = document.getElementById('ps-body');
  const none = document.getElementById('ps-none');
  none.style.display = data.rows.length ? 'none' : '';
  none.textContent = '沒有符合條件的名單。試著放寬篩選條件，或按「清除全部條件」。';
  body.innerHTML = data.rows
    .map((r, i) => {
      const stageOpts = stages.map((s) => `<option value="${e(s)}" ${s === r.Stage ? 'selected' : ''}>${e(s)}</option>`).join('');
      const warn = r.Status && r.Status !== '生產中' ? `<span class="nc-badge" title="工廠登記狀態">${e(r.Status)}</span>` : '';
      const src = (r.Source || '').split('、').join('、');
      return `<tr data-i="${i}" class="${r.Optout ? 'ps-optout' : ''}">
        <td><input type="checkbox" data-key="${e(r.Key)}" ${selected.has(r.Key) || selectAllMatching ? 'checked' : ''} ${selectAllMatching ? 'disabled' : ''} /></td>
        <td class="ps-name"><div>${psTypeBadge(r.Type)} <b>${e(r.Name)}</b> ${warn}${r.ConvertedTo ? ` <span class="ps-conv" title="已轉成客戶：${e(r.ConvertedTo)}（${e(String(r.ConvertedAt || '').slice(0, 10))}）">✅ 已轉客戶</span>` : r.IsCustomer ? ` <span class="ps-iscust" title="客戶管理裡已有：${e(r.IsCustomer)}">已是客戶</span>` : ''}${r.Peer ? ` <span class="ps-peer" title="可能是同業：${e(r.Peer)}">⚠️ 同業</span>` : ''}${r.Hidden ? ` <span class="ps-hid" title="${e(r.HiddenBy || '')} ${e(r.HiddenAt || '')} 隱藏">🙈 隱藏</span>` : ''}</div><div class="calc-hint">${r.TaxId ? '統編 ' + e(r.TaxId) : ''}${r.Org ? '　' + e(r.Org) : ''}</div><div class="ps-src" title="來源：${e(src)}${r.ImportedAt ? '\n匯入：' + e(r.ImportedAt) : ''}">📂 ${e(src.split('、').map(shortSource).join('、'))}${r.ImportedAt ? ` <span class="calc-hint">${e(String(r.ImportedAt).slice(0, 10))}</span>` : ''}</div>${tagsHtml(r.Tags)}${r.Notes ? `<div class="ps-note" title="${e(r.Notes)}">📝 ${e(String(r.Notes).slice(0, 40))}${String(r.Notes).length > 40 ? '…' : ''}</div>` : ''}</td>
        <td class="ps-cat">${catHtml(r)}<div class="ps-prod" title="${e(r.Products || '')}">${e((r.Products || '').slice(0, 70))}</div></td>
        <td class="ps-addr"><div><b>${e(r.City || '')}</b> <span class="calc-hint">${e(r.Address || '').replace(e(r.City || ''), '')}</span></div>${r.Owner ? `<div class="calc-hint">負責人 ${e(r.Owner)}</div>` : ''}</td>
        <td class="ps-contact">${contactHtml(r)}</td>
        <td class="ps-stage-cell"><select class="ps-stage" data-stage="${e(r.Stage)}" data-i="${i}" ${ro ? 'disabled' : ''}>${stageOpts}</select>${r.Optout ? '<div><span class="nc-badge">拒絕聯絡</span></div>' : ''}${followHtml(r)}${r.AssignedTo ? `<div class="ps-meta">👤 ${e(r.AssignedTo)}</div>` : ''}</td>
        <td class="nc-act"><button type="button" class="btn-mini" onclick="openEdit(${i})">${ro ? '查看紀錄' : '📞 聯繫 / 紀錄'}</button>${!ro && !r.Optout ? `<div><button type="button" class="btn-mini ps-mailbtn" title="${r.HasMail ? '已有依官網內容寫好的草稿' : '還沒有草稿，開啟後可按「一鍵生成文案」'}${psHasEmail(r) ? '' : '（沒有 Email：可以複製內文貼到官網聯絡表單）'}" onclick="openMail(${i})">${psHasEmail(r) ? '✉️ 預覽/寄信' : '✉️ 預覽/複製信件'}${r.HasMail ? ' ✓' : ''}</button>${r.MailSentAt ? `<div class="calc-hint">已寄 ${e(String(r.MailSentAt).slice(0, 10))}</div>` : ''}</div>` : ''}${r.Hidden && !ro ? `<div><button type="button" class="btn-mini ps-unhide" onclick="setHidden([data.rows[${i}].Key], false)">↩ 取消隱藏</button></div>` : ''}</td>
      </tr>`;
    })
    .join('');
  // 這一頁都沒有地址 / 負責人（例如展覽名單）就把那欄收起來
  document.querySelector('.ps-table').classList.toggle('ps-noaddr', !data.rows.some((r) => r.Address || r.Owner || r.City));
  const all = data.rows.length > 0 && data.rows.every((r) => selected.has(r.Key));
  const pageCheck = document.getElementById('ps-check-page');
  pageCheck.checked = selectAllMatching || all;
  pageCheck.disabled = selectAllMatching;
}

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t) return;
  if (t.dataset && t.dataset.key !== undefined) {
    if (t.checked) selected.add(t.dataset.key);
    else selected.delete(t.dataset.key);
    renderBulk();
    const pageCheck = document.getElementById('ps-check-page');
    pageCheck.checked = data.rows.length > 0 && data.rows.every((r) => selected.has(r.Key));
  } else if (t.classList && t.classList.contains('ps-stage')) {
    changeStage(Number(t.dataset.i), t.value, t);
  }
});

function togglePage(on) {
  data.rows.forEach((r) => (on ? selected.add(r.Key) : selected.delete(r.Key)));
  renderRows();
  renderBulk();
}

function clearSelection() {
  selected = new Set();
  selectAllMatching = false;
}

async function changeStage(i, value, selectEl) {
  const r = data.rows[i];
  if (value === '已轉客戶' && !r.ConvertedTo) {
    const v = await convertProspect(r, true);
    if (v !== 'label') {
      if (!v) selectEl.value = r.Stage;
      return;
    }
  }
  const res = await callApi('prospectUpdate', { key: r.Key, row: r.RowIndex, fields: { Stage: value } }, { silent: true });
  if (!res || !res.success) {
    alert((res && res.message) || '儲存失敗');
    selectEl.value = r.Stage;
    return;
  }
  data.rows[i] = res.row;
  load(); // 左邊的統計數字跟著更新
}

// ---------- 分頁 ----------
function renderPager() {
  const el = document.getElementById('ps-pager');
  if (data.pages <= 1) {
    el.innerHTML = data.total ? `<span class="calc-hint">共 ${data.total.toLocaleString()} 筆</span>` : '';
    return;
  }
  const p = data.page;
  const btn = (label, page, dis) => `<button type="button" class="btn-mini" ${dis ? 'disabled' : `onclick="load(${page})"`}>${label}</button>`;
  el.innerHTML = `${btn('« 第一頁', 1, p === 1)} ${btn('‹ 上一頁', p - 1, p === 1)} <span>第 <input id="ps-goto" type="number" min="1" max="${data.pages}" value="${p}" onchange="load(Number(this.value))" style="width:80px;display:inline-block;margin:0 4px;" /> / ${data.pages.toLocaleString()} 頁（共 ${data.total.toLocaleString()} 筆）</span> ${btn('下一頁 ›', p + 1, p === data.pages)} ${btn('最後一頁 »', data.pages, p === data.pages)}`;
}

// ---------- 批次操作 ----------
function renderBulk() {
  const el = document.getElementById('ps-bulk');
  const n = selectAllMatching ? data.total : selected.size;
  if (!n || readOnly()) {
    el.style.display = 'none';
    return;
  }
  // 勾選變動會重畫這一列：先記下已經選好的動作與選項，重畫後放回去
  const keep = ['ps-bulk-action', 'ps-bulk-stage', 'ps-bulk-type', 'ps-bulk-round', 'ps-bulk-attach', 'ps-bulk-tag', 'ps-bulk-rw-tpl', 'ps-bulk-rw-extra'].map((id) => [id, (document.getElementById(id) || {}).value]);
  const canAll = !selectAllMatching && data.total > data.rows.length && data.rows.length > 0 && data.rows.every((r) => selected.has(r.Key));
  el.style.display = '';
  el.innerHTML = `<span>已選 <b>${n.toLocaleString()}</b> 筆${selectAllMatching ? '（符合目前條件的全部）' : ''}</span>
    ${canAll ? `<button type="button" class="btn-mini" onclick="pickAllMatching()">改選符合條件的全部 ${data.total.toLocaleString()} 筆</button>` : ''}
    <select id="ps-bulk-action" onchange="onBulkAction()">
      <option value="">選擇要對勾選公司做的事…</option>
      <option value="rewrite">✨ 重寫開發信（AI 照新的寫法重寫草稿）</option>
      <option value="mail">✉️ 寄信（寄出各家存好的開發信）</option>
      ${state.hidden ? '<option value="unhide">↩ 取消隱藏</option>' : '<option value="hide">🙈 隱藏（不是客戶）</option>'}
      ${canDelete() ? '<option value="delete">🗑 刪除</option>' : ''}
      <option value="stage">設定開發狀態…</option>
      <option value="type">設定類型…</option>
      <option value="tagadd">🏷 加上自訂分類…</option>
      <option value="tagdel">🏷 移除自訂分類…</option>
      <option value="me">指派給我</option>
      <option value="unassign">取消指派</option>
      <option value="optout">標記拒絕聯絡</option>
    </select>
    <span id="ps-bulk-extra"></span>
    <button type="button" class="btn-mini ps-run" id="ps-bulk-run" onclick="runBulk()">執行</button>
    <span id="ps-bulk-msg" class="ps-bulk-msg"></span>
    <button type="button" class="btn-mini" onclick="clearSelection();renderRows();renderBulk();">取消勾選</button>`;
  const act = keep[0][1];
  if (act && document.querySelector(`#ps-bulk-action option[value="${act}"]`)) {
    document.getElementById('ps-bulk-action').value = act;
    onBulkAction();
    keep.slice(1).forEach(([id, v]) => {
      const el = document.getElementById(id);
      if (el && v !== undefined) el.value = v;
    });
  }
}

/** 選了需要補選項的動作（開發狀態 / 類型 / 寄信附件）就在旁邊多一個下拉。 */
function onBulkAction() {
  const act = document.getElementById('ps-bulk-action').value;
  const extra = document.getElementById('ps-bulk-extra');
  if (act === 'stage') extra.innerHTML = `<select id="ps-bulk-stage"><option value="">選開發狀態…</option>${stages.map((s) => `<option value="${e(s)}">${e(s)}</option>`).join('')}</select>`;
  else if (act === 'type') extra.innerHTML = '<select id="ps-bulk-type"><option value="-">選類型…</option><option value="設備商">設備商</option><option value="一般使用者">一般使用者</option><option value="">清除類型</option></select>';
  else if (act === 'tagadd' || act === 'tagdel') extra.innerHTML = `<input id="ps-bulk-tag" list="ps-tag-list" maxlength="60" placeholder="${act === 'tagadd' ? '分類名稱，多個用逗號分開' : '要移除的分類'}" style="width:200px;display:inline-block;margin:0;" /><datalist id="ps-tag-list">${((data.facets && data.facets.tag) || []).filter((x) => x.v !== '（未分類）').map((x) => `<option value="${e(x.v)}">`).join('')}</datalist>`;
  else if (act === 'mail')
    extra.innerHTML =
      '<select id="ps-bulk-round" title="寄第幾次"><option value="first">第一次寄（已寄過的略過）</option><option value="resend">第二階段重寄（寄過、狀態還是「開發中」的）</option></select> ' +
      '<select id="ps-bulk-attach" title="附件"><option value="auto">附件：依每家類型自動選</option><option value="equip">附件：設備商推 AOI</option><option value="user">附件：一般客戶 AOI</option><option value="supplier">附件：供應廠商</option><option value="motion">附件：運動控制客戶</option><option value="none">不附檔案</option></select>';
  else if (act === 'rewrite')
    extra.innerHTML =
      '<select id="ps-bulk-rw-tpl" title="用哪一款寫"><option value="">款式：依每家類型（同業 / 設備商 / 一般客戶）</option><option value="peer">全部當同業寫</option><option value="equip">全部當設備商寫</option><option value="user">全部當一般客戶寫</option><option value="other">全部用公版</option></select>' +
      '<input id="ps-bulk-rw-extra" maxlength="500" placeholder="這次額外要求（可空白），例如：主旨都寫「GIVI 光學尺合作」" style="width:320px;display:inline-block;margin:0;" />';
  else extra.innerHTML = '';
  document.getElementById('ps-bulk-run').classList.toggle('ps-danger', act === 'delete');
}

/** 按「執行」：依選的動作處理勾選的公司。 */
function runBulk() {
  const act = document.getElementById('ps-bulk-action').value;
  if (!act) return alert('請先選擇要執行的動作');
  if (act === 'mail') return bulkMail();
  if (act === 'rewrite') return bulkRewrite();
  if (act === 'delete') return bulkDelete();
  return applyBulk(act);
}

const PS_REWRITE_CHUNK = 3; // 每家要讀官網＋AI（約 10～30 秒），一次送 3 家
const PS_REWRITE_LIMIT = 200;
let rwLast = null; // 上一次「符合條件的全部」重寫：{ filter, at（伺服器時間）}，接續用
const PS_REWRITE_SKIP = { sent: '已經寄過（不重寫）', optout: '拒絕聯絡', hidden: '隱藏名單', nosource: '沒有官網、名單資料也不夠，無法寫', notfound: '找不到（可能已被刪除）' };

/**
 * 批次重寫開發信：勾選的公司用 AI 照新的寫法（直接說明目的＋可配合項目＋問候，不介紹對方公司）重寫草稿。
 * 原本的草稿會被取代（已寄出的不動）；分批送、顯示進度；寫好後到各家「✉️ 預覽/寄信」看，或直接用批次寄信。
 */
async function bulkRewrite() {
  let keys = [...selected];
  let planNote = '';
  let planStamp = null;
  if (selectAllMatching) {
    // 符合條件的全部：伺服器照目前篩選取前 200 家可以重寫的（已寄過、拒絕聯絡的不算）
    // 接續上一批：同一個篩選、今天做過的，可以跳過那一批開始後已經重寫的
    const fkey = JSON.stringify(filterBody());
    let since = '';
    if (rwLast && rwLast.filter === fkey && confirm(`這個篩選在 ${rwLast.at} 重寫過一批。\n按「確定」= 跳過那之後已經重寫過的，接著做還沒做的\n按「取消」= 從頭重寫`)) since = rwLast.at;
    const p = await callApi('prospectMailRewrite', { plan: true, filter: filterBody(), since });
    if (!p || !p.success) return;
    if (!p.keys.length) return alert(`符合條件的 ${p.matched.toLocaleString()} 家都不用重寫（已寄過 ${p.skipped.sent}、拒絕聯絡 ${p.skipped.optout}${p.skipped.done ? '、這批已重寫 ' + p.skipped.done : ''}）`);
    keys = p.keys;
    planStamp = { filter: fkey, at: since || p.now };
    const left = p.eligible - keys.length;
    planNote = `\n・符合條件 ${p.matched.toLocaleString()} 家，還要重寫 ${p.eligible.toLocaleString()} 家（已寄過 ${p.skipped.sent}、拒絕聯絡 ${p.skipped.optout}${p.skipped.done ? '、這批已重寫 ' + p.skipped.done : ''} 略過）${left > 0 ? `\n・這次先做前 ${keys.length} 家，剩 ${left.toLocaleString()} 家：做完再執行一次，選「接著做」就會續做` : ''}`;
  }
  if (!keys.length) return;
  if (keys.length > PS_REWRITE_LIMIT) return alert('重寫開發信一次最多 ' + PS_REWRITE_LIMIT + ' 家，請減少勾選');
  const tpl = document.getElementById('ps-bulk-rw-tpl').value;
  const extraText = document.getElementById('ps-bulk-rw-extra').value.trim();
  const mins = Math.max(1, Math.round((keys.length * 20) / 60));
  if (!confirm(`用 AI 重寫 ${keys.length} 家的開發信草稿？\n・每家會重讀官網，照新的寫法（直接說明來信目的＋可配合的項目＋一句問候，不介紹對方公司）重寫\n・原本存的草稿會被取代；已經寄出的不會動\n・大約要 ${mins} 分鐘，過程中請不要關閉這一頁${planNote}${extraText ? '\n\n這次額外要求：' + extraText : ''}`)) return;

  const msg = document.getElementById('ps-bulk-msg');
  const runBtn = document.getElementById('ps-bulk-run');
  runBtn.disabled = true;
  let queue = keys.slice();
  const done = { ok: 0, noSite: 0, skip: {}, fail: [] };
  let tries = 0;
  while (queue.length && tries < keys.length * 3) {
    tries++;
    const batch = queue.slice(0, PS_REWRITE_CHUNK);
    queue = queue.slice(PS_REWRITE_CHUNK);
    msg.textContent = `AI 重寫中… 已完成 ${done.ok} / ${keys.length}`;
    const r = await callApi('prospectMailRewrite', { keys: batch, tpl, extra: extraText }, { silent: true });
    if (!r || !r.success) {
      done.fail.push('（這一批 ' + batch.length + ' 家）' + ((r && r.message) || '連線失敗'));
      if (r && /AI 模型/.test(r.message || '')) break; // 沒設定 AI：後面也不會成功
      continue;
    }
    r.results.forEach((x) => {
      if (x.status === 'ok') {
        done.ok++;
        if (!x.fromSite) done.noSite++;
      } else if (x.status === 'later') queue.push(x.key);
      else if (x.status === 'error') done.fail.push(`${x.name}：${x.message || '失敗'}`);
      else done.skip[x.status] = (done.skip[x.status] || 0) + 1;
    });
  }
  runBtn.disabled = false;
  msg.textContent = '';
  if (planStamp) rwLast = planStamp;
  await load();
  const skips = Object.keys(done.skip).map((k) => `・${PS_REWRITE_SKIP[k] || k}：${done.skip[k]} 家（略過）`);
  alert(`已重寫 ${done.ok} 封開發信草稿${done.noSite ? `（其中 ${done.noSite} 家讀不到官網，依名單資料與原本的草稿寫）` : ''}。\n可以按各家的「✉️ 預覽/寄信」看內容，確認後再寄。${skips.length ? '\n\n' + skips.join('\n') : ''}${done.fail.length ? '\n\n失敗：\n' + done.fail.slice(0, 15).join('\n') + (done.fail.length > 15 ? `\n…還有 ${done.fail.length - 15} 家` : '') : ''}`);
}

const PS_MAIL_BULK_CHUNK = 20;
const PS_MAIL_BULK_LIMIT = 500;
const PS_MAIL_SKIP = { hidden: '隱藏名單', optout: '拒絕聯絡', noemail: '沒有 Email', nodraft: '還沒有開發信草稿', sent: '已經寄過', moved: '開發狀態已經往後（已聯絡、有興趣、無意願…）', notfound: '找不到（可能已被刪除）' };

/** 批次寄信：每家寄出名單上存好的開發信（主旨 / 內容）；先統計再確認，分批送、顯示進度。 */
async function bulkMail() {
  if (selectAllMatching) return alert('批次寄信請直接勾選公司（一次最多 ' + PS_MAIL_BULK_LIMIT + ' 家），不能用「符合條件的全部」');
  const keys = [...selected];
  if (!keys.length) return;
  if (keys.length > PS_MAIL_BULK_LIMIT) return alert('批次寄信一次最多 ' + PS_MAIL_BULK_LIMIT + ' 家，請減少勾選');
  const attachKey = document.getElementById('ps-bulk-attach').value;
  const resend = (document.getElementById('ps-bulk-round') || {}).value === 'resend';
  const msg = document.getElementById('ps-bulk-msg');
  const runBtn = document.getElementById('ps-bulk-run');
  runBtn.disabled = true;
  msg.textContent = '檢查中…';
  const count = { ok: 0 };
  let quota = -1;
  for (let i = 0; i < keys.length; i += 100) {
    const r = await callApi('prospectMailBulk', { keys: keys.slice(i, i + 100), dryRun: true, resend });
    if (!r || !r.success) {
      runBtn.disabled = false;
      msg.textContent = '';
      return alert((r && r.message) || '檢查失敗');
    }
    Object.keys(r.count).forEach((k) => (count[k] = (count[k] || 0) + r.count[k]));
    quota = r.quota;
  }
  msg.textContent = '';
  runBtn.disabled = false;
  const skips = Object.keys(PS_MAIL_SKIP).filter((k) => count[k]).map((k) => `・${PS_MAIL_SKIP[k]}：${count[k]} 家（略過）`);
  if (!count.ok) return alert('勾選的公司都不能寄：\n' + skips.join('\n'));
  const quotaLine = quota >= 0 ? `\n今天剩下的寄信額度：${quota} 封${quota < count.ok ? `（不夠，只會寄出前 ${quota} 家）` : ''}` : '';
  const attachText = document.getElementById('ps-bulk-attach').selectedOptions[0].textContent;
  if (!confirm(`${resend ? '【第二階段重寄】只寄給寄過、開發狀態還是「開發中」的（回過信的請先手動改狀態）。\n' : ''}確定寄出 ${count.ok} 封開發信？\n每家寄出名單上存好的主旨與內容，寄給這家所有聯絡人的信箱（一封）；${attachText}${skips.length ? '\n\n' + skips.join('\n') : ''}${quotaLine}\n\n寄出後無法收回。`)) return;

  let queue = keys.slice();
  const done = { ok: 0, fail: [], quota: false };
  runBtn.disabled = true;
  while (queue.length) {
    const batch = queue.slice(0, PS_MAIL_BULK_CHUNK);
    queue = queue.slice(PS_MAIL_BULK_CHUNK);
    msg.textContent = `寄信中… 已寄 ${done.ok} / ${count.ok}`;
    const r = await callApi('prospectMailBulk', { keys: batch, attachKey, resend }, { silent: true });
    if (!r || !r.success) {
      done.fail.push('（這一批 ' + batch.length + ' 家）' + ((r && r.message) || '連線失敗'));
      continue;
    }
    r.results.forEach((x) => {
      if (x.status === 'ok') done.ok++;
      else if (x.status === 'later') queue.push(x.key);
      else if (x.status === 'quota') done.quota = true;
      else if (x.status === 'error' || x.status === 'dup') done.fail.push(`${x.name}：${x.message || '剛剛寄過，略過'}`);
    });
    if (r.quota === 0 && queue.length) {
      done.quota = true;
      break;
    }
  }
  runBtn.disabled = false;
  msg.textContent = '';
  clearSelection();
  await load();
  alert(`已寄出 ${done.ok} 封開發信（每封都記進聯繫紀錄）。${done.quota ? '\n\n⚠️ 今天的 Gmail 寄信額度用完了，剩下的明天再寄。' : ''}${done.fail.length ? '\n\n沒寄出：\n' + done.fail.slice(0, 15).join('\n') + (done.fail.length > 15 ? `\n…還有 ${done.fail.length - 15} 家` : '') : ''}`);
}

function pickAllMatching() {
  selectAllMatching = true;
  renderRows();
  renderBulk();
}

async function applyBulk(kind) {
  const set = {};
  let what = '';
  if (kind === 'stage') {
    const v = document.getElementById('ps-bulk-stage').value;
    if (!v) return alert('請先選要設定的開發狀態');
    set.Stage = v;
    what = `開發狀態設為「${v}」`;
  } else if (kind === 'type') {
    const tv = document.getElementById('ps-bulk-type').value;
    if (tv === '-') return alert('請先選要設定的類型');
    set.Type = tv;
    what = tv ? `類型設為「${tv}」` : '清除類型';
  } else if (kind === 'tagadd' || kind === 'tagdel') {
    const tv = document.getElementById('ps-bulk-tag').value.trim();
    if (!tv) return alert('請先填分類名稱');
    set[kind === 'tagadd' ? 'TagsAdd' : 'TagsRemove'] = tv;
    what = kind === 'tagadd' ? `加上分類「${tv}」` : `移除分類「${tv}」`;
  } else if (kind === 'me') {
    set.AssignedTo = '@me'; // 伺服器換成登入帳號
    what = '指派給你';
  } else if (kind === 'unassign') {
    set.AssignedTo = '';
    what = '取消指派';
  } else if (kind === 'hide') {
    set.Hidden = true;
    what = `隱藏（標記為不是客戶）。\n\n隱藏後：不會出現在名單和「今天要聯繫」；之後匯入同一家也不會再加進來（匯入時會提醒）。可以在「🙈 隱藏名單」取消隱藏`;
  } else if (kind === 'unhide') {
    set.Hidden = false;
    what = '取消隱藏（回到開發名單）';
  } else {
    set.Optout = true;
    what = '標記為「拒絕聯絡」';
  }
  const n = selectAllMatching ? data.total : selected.size;
  if (!selectAllMatching && selected.size > 3000) return alert('一次最多勾選 3,000 筆；要處理更多請用「改選符合條件的全部」');
  if (!confirm(`確定要把 ${n.toLocaleString()} 筆名單${what}嗎？`)) return;
  const body = selectAllMatching ? { filter: filterBody(), set } : { keys: [...selected], set };
  const r = await callApi('prospectBulk', body);
  if (!r || !r.success) return alert((r && r.message) || '批次修改失敗');
  clearSelection();
  await load();
  alert(`完成：已更新 ${r.count.toLocaleString()} 筆`);
}

/** 刪除勾選的（或符合目前條件的全部）名單，連同聯繫紀錄。 */
async function bulkDelete() {
  const n = selectAllMatching ? data.total : selected.size;
  if (!selectAllMatching && selected.size > 3000) return alert('一次最多勾選 3,000 筆；要處理更多請用「改選符合條件的全部」');
  if (!confirm(`確定要刪除 ${n.toLocaleString()} 筆名單嗎？\n\n聯繫紀錄會一起刪除，無法復原。\n刪除後之後再匯入同一家會當成新的；如果只是「不是客戶、不想再看到」，請改用「🙈 隱藏」。`)) return;
  const r = await callApi('prospectDelete', selectAllMatching ? { all: true, filter: filterBody() } : { keys: [...selected] });
  if (!r || !r.success) return alert((r && r.message) || '刪除失敗');
  clearSelection();
  await load();
  loadStatus();
  alert(`已刪除 ${r.count.toLocaleString()} 筆${r.logsRemoved ? `（聯繫紀錄 ${r.logsRemoved} 筆）` : ''}`);
}

/** 隱藏 / 取消隱藏指定的名單。 */
async function setHidden(keys, on) {
  if (on && !confirm('隱藏這家公司（標記為不是客戶）？\n\n隱藏後：不會出現在名單和「今天要聯繫」；之後匯入同一家也不會再加進來（匯入時會提醒）。\n可以在「🙈 隱藏名單」取消隱藏。')) return false;
  const r = await callApi('prospectBulk', { keys, set: { Hidden: on } });
  if (!r || !r.success) {
    alert((r && r.message) || '修改失敗');
    return false;
  }
  selected.clear();
  await load();
  return true;
}

// ---------- 隱藏名單 ----------
function renderViews() {
  const el = document.getElementById('ps-views');
  const h = data.hidden || 0;
  if (!h && !state.hidden) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `<button type="button" class="ps-view ${state.hidden ? '' : 'on'}" onclick="setHiddenView('')">📋 開發名單</button><button type="button" class="ps-view ${state.hidden ? 'on' : ''}" onclick="setHiddenView('only')">🙈 隱藏名單 <span class="ps-n">${h.toLocaleString()}</span></button>${state.hidden ? '<span class="calc-hint">標記為「不是客戶」的公司：不會出現在名單與今天要聯繫，匯入時也不會再加進來。</span>' : ''}`;
}

function setHiddenView(v) {
  state.hidden = v;
  state.page = 1;
  clearSelection();
  load();
}

// ---------- 轉成正式客戶 ----------
let convResolve = null;

function closeConv(v) {
  document.getElementById('ps-conv-modal').style.display = 'none';
  if (convResolve) convResolve(v);
  convResolve = null;
}

/** 問要不要轉成客戶。回傳 'convert' / 'label'（只改狀態）/ null（取消）。 */
function askConvert(r, allowLabel) {
  document.getElementById('pcv-name').textContent = r.Name;
  const items = [['統編', r.TaxId], ['公司電話', r.Phone], ['Email', r.Email], ['官網', r.Website], ['地址', r.Address], ['聯絡人', r.Contact], ['來源 / 備註', [r.Source, r.Notes].filter(Boolean).join('；')], ['下次追蹤日', r.NextFollowUp]].filter((x) => x[1]);
  document.getElementById('pcv-list').innerHTML = items.map(([k, v]) => `<li><span>${e(k)}</span>${e(String(v).slice(0, 120))}</li>`).join('') + '<li><span>聯繫紀錄</span>全部複製到客戶的聯繫紀錄</li>';
  document.getElementById('pcv-exist').textContent = r.IsCustomer ? `客戶管理裡已經有「${r.IsCustomer}」，不會重複新增；只會把名單標成已轉客戶、聯繫紀錄帶過去。` : '';
  document.getElementById('pcv-label').style.display = allowLabel ? '' : 'none';
  document.getElementById('pcv-type').value = r.Type || '';
  document.getElementById('pcv-level').value = '2';
  document.getElementById('ps-conv-modal').style.display = 'flex';
  return new Promise((res) => (convResolve = res));
}

/** 轉成正式客戶。回傳 API 結果（成功）/ 'label'（使用者選只改狀態）/ false（取消或失敗）。 */
async function convertProspect(r, allowLabel) {
  const v = await askConvert(r, allowLabel);
  if (v === 'label') return 'label';
  if (v !== 'convert') return false;
  const res = await callApi('prospectToCustomer', { key: r.Key, row: r.RowIndex, category: document.getElementById('pcv-cat').value, customerType: document.getElementById('pcv-type').value, level: document.getElementById('pcv-level').value });
  if (!res || !res.success) {
    alert((res && res.message) || '轉客戶失敗');
    return false;
  }
  clearCached('customers');
  clearCached('casesPageData');
  alert(`${res.created ? '已新增客戶' : '客戶管理裡原本就有'}「${res.customer}」，名單已標成「已轉客戶」${res.logsCopied ? `；聯繫紀錄 ${res.logsCopied} 筆已帶到客戶管理` : ''}。\n之後請到「客戶管理」追蹤這家。`);
  if (res.row) {
    const i = data.rows.findIndex((x) => x.Key === res.row.Key);
    if (i > -1) data.rows[i] = Object.assign({}, res.row, { IsCustomer: res.customer });
    if (editRow && editRow.Key === res.row.Key) editRow = data.rows[i] || res.row;
  }
  load();
  return res;
}

/** 聯繫視窗上方的按鈕：轉客戶 / 隱藏 / 刪除。 */
function renderEditTools(r) {
  const el = document.getElementById('pse-tools');
  const t = [];
  if (r.ConvertedTo) t.push(`<span class="ps-conv">✅ 已轉客戶：${e(r.ConvertedTo)}（${e(String(r.ConvertedAt || '').slice(0, 10))}）</span> <a class="ps-tool-link" href="customers.html" target="_blank" rel="noopener">到客戶管理 ↗</a>`);
  else t.push(`<button type="button" class="ps-btn ps-btn-primary" onclick="convertFromEdit()">⭐ 轉成客戶</button>`);
  t.push(r.Hidden ? `<button type="button" class="ps-btn" onclick="hideFromEdit(false)">↩ 取消隱藏</button>` : `<button type="button" class="ps-btn" onclick="hideFromEdit(true)">🙈 隱藏（不是客戶）</button>`);
  if (canDelete()) t.push(`<button type="button" class="ps-btn ps-btn-danger" onclick="deleteFromEdit()">🗑 刪除</button>`);
  el.innerHTML = t.join('');
}

async function convertFromEdit() {
  const res = await convertProspect(editRow, false);
  if (res && res.row) {
    editRow = Object.assign({}, res.row, { IsCustomer: res.customer });
    renderEditTools(editRow);
    document.getElementById('pse-stage').value = editRow.Stage;
    document.getElementById('pse-next').value = '';
    document.getElementById('psl-next').value = '';
    document.getElementById('pse-title').innerHTML = e(editRow.Name) + ` <span class="ps-iscust">已是客戶：${e(res.customer)}</span>`;
  }
}

async function hideFromEdit(on) {
  if (await setHidden([editRow.Key], on)) closeModal('ps-edit-modal');
}

async function deleteFromEdit() {
  if (!confirm(`確定刪除「${editRow.Name}」嗎？\n\n聯繫紀錄會一起刪除，無法復原；之後再匯入會當成新的公司。\n如果只是不是客戶、不想再看到，請改用「🙈 隱藏」。`)) return;
  const r = await callApi('prospectDelete', { keys: [editRow.Key] });
  if (!r || !r.success) return alert((r && r.message) || '刪除失敗');
  closeModal('ps-edit-modal');
  await load();
  loadStatus();
}

// ---------- 匯出 ----------
async function exportResult() {
  if (!data || !data.total) return alert('目前沒有符合條件的名單可以匯出');
  const r = await callApi('prospectExport', filterBody());
  if (!r || !r.success) return alert((r && r.message) || '匯出失敗');
  const csv = '﻿' + psRowsToCsv(r.rows, industry);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const d = new Date();
  a.download = `開發名單_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
  if (r.truncated) alert(`符合的有 ${r.total.toLocaleString()} 筆，一次最多匯出 ${r.exported.toLocaleString()} 筆。請再加上篩選條件（例如縣市、產業）分批匯出。`);
}

// ---------- 編輯 ----------
function openEdit(i) {
  const r = data.rows[i];
  editRow = r;
  const ro = readOnly();
  document.getElementById('pse-title').innerHTML = psTypeBadge(r.Type) + ' ' + e(r.Name) + (r.IsCustomer ? ` <span class="ps-iscust">已是客戶：${e(r.IsCustomer)}</span>` : ' <span class="ps-cold">陌生開發</span>');
  document.getElementById('pse-sub').textContent = [r.TaxId ? '統編 ' + r.TaxId : '', r.City, r.Source].filter(Boolean).join('｜');
  document.getElementById('pse-stage').innerHTML = stages.map((s) => `<option value="${e(s)}" ${s === r.Stage ? 'selected' : ''}>${e(s)}</option>`).join('');
  document.getElementById('pse-type').value = r.Type || '';
  const set = (id, v) => (document.getElementById(id).value = v || '');
  set('pse-assigned', r.AssignedTo);
  set('pse-contact', r.Contact);
  set('pse-phone', r.Phone);
  set('pse-email', r.Email);
  editContacts = parseContacts(r.Contacts).map((c) => Object.assign({ name: '', title: '', phone: '', email: '' }, c));
  renderContactRows();
  set('pse-website', r.Website);
  set('pse-notes', r.Notes);
  set('pse-tags', String(r.Tags || '').split('、').join(', '));
  document.getElementById('pse-optout').checked = !!r.Optout;
  document.getElementById('pse-next').value = r.NextFollowUp || '';
  openLogPanel(r);
  loadCardPeople(r.Name, 'pse-cards');
  renderEditTools(r);
  document.getElementById('pse-enrich').innerHTML = (r.ExtraContacts ? `其他聯絡方式：${e(r.ExtraContacts)}<br>` : '') + (r.Enriched ? `官網查詢（${e(r.EnrichedAt || '')}）：${e(ENRICH_LABEL[r.Enriched] || r.Enriched)}　${e(r.EnrichNote || '')}` : '');
  document.getElementById('pse-msg').textContent = ro ? '你只有查看權限' : '';
  ['pse-type', 'pse-stage', 'pse-next', 'pse-assigned', 'pse-contact', 'pse-phone', 'pse-email', 'pse-website', 'pse-notes', 'pse-tags', 'pse-optout'].forEach((id) => (document.getElementById(id).disabled = ro));
  document.getElementById('ps-edit-modal').style.display = 'flex';
}

function assignMe() {
  document.getElementById('pse-assigned').value = '@me'; // 儲存時伺服器換成你的帳號
}

async function saveEdit() {
  const v = (id) => document.getElementById(id).value.trim();
  if (v('pse-stage') === '已轉客戶' && !editRow.ConvertedTo) {
    const c = await convertProspect(editRow, true);
    if (!c) return;
    if (c !== 'label') {
      editRow = Object.assign({}, c.row || editRow);
      document.getElementById('pse-next').value = '';
    }
  }
  const fields = { Type: v('pse-type'), Stage: v('pse-stage'), AssignedTo: v('pse-assigned'), Contact: v('pse-contact'), Phone: v('pse-phone'), Email: v('pse-email'), Website: v('pse-website'), Notes: document.getElementById('pse-notes').value, Tags: v('pse-tags'), Optout: document.getElementById('pse-optout').checked, NextFollowUp: v('pse-next'), Contacts: editContacts.map((c) => ({ name: (c.name || '').trim(), title: (c.title || '').trim(), phone: (c.phone || '').trim(), email: (c.email || '').trim() })).filter((c) => c.name || c.phone || c.email) };
  const r = await callApi('prospectUpdate', { key: editRow.Key, row: editRow.RowIndex, fields });
  if (!r || !r.success) {
    document.getElementById('pse-msg').textContent = (r && r.message) || '儲存失敗';
    return;
  }
  closeModal('ps-edit-modal');
  load();
}

function closeModal(id) {
  document.getElementById(id).style.display = 'none';
}

// ---------- 匯入 ----------
let importFile = null; // { headers, rows, fileName }
let importMap = {};
let importing = false;
let importCancelled = false;

function openImport() {
  if (readOnly()) return alert('你只有查看權限，不能匯入名單');
  importFile = null;
  importFinal = null;
  document.getElementById('ps-step-check').style.display = 'none';
  document.getElementById('ps-file').value = '';
  document.getElementById('ps-paste').value = '';
  document.getElementById('ps-file-msg').textContent = '';
  document.getElementById('ps-step-file').style.display = '';
  document.getElementById('ps-step-map').style.display = 'none';
  document.getElementById('ps-step-run').style.display = 'none';
  document.getElementById('ps-import-modal').style.display = 'flex';
}

function closeImport() {
  if (importing && !confirm('正在匯入中，確定要關閉嗎？（已經匯入的不會消失，之後可以從中斷的筆數接續）')) return;
  importCancelled = true;
  closeModal('ps-import-modal');
  if (data) load();
}

async function onFilePicked(file) {
  if (!file) return;
  const msg = document.getElementById('ps-file-msg');
  msg.textContent = '讀取並解析檔案中…';
  try {
    const buf = await file.arrayBuffer();
    importFile = await psReadFileBuffer(buf, file.name);
  } catch (err) {
    msg.textContent = '讀取失敗：' + err.message;
    return;
  }
  importMap = psAutoMap(importFile.headers);
  document.getElementById('ps-file-info').textContent = `${importFile.fileName || file.name}：共 ${importFile.rows.length.toLocaleString()} 筆資料、${importFile.headers.length} 個欄位`;
  document.getElementById('ps-source').value = localDate(0) + ' ' + (psDetectSource(importFile.headers) || file.name.replace(/\.[^.]+$/, ''));
  document.getElementById('ps-tags').value = '';
  document.getElementById('ps-start').value = 1;
  renderMapping();
  document.getElementById('ps-step-file').style.display = 'none';
  document.getElementById('ps-step-map').style.display = '';
  msg.textContent = '';
}

// 匯入：把檔案拖進虛線框
document.addEventListener('DOMContentLoaded', () => {
  const drop = document.getElementById('ps-drop');
  if (!drop) return;
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (x) => { x.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (x) => { x.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (x) => {
    const f = x.dataTransfer && x.dataTransfer.files && x.dataTransfer.files[0];
    if (f) onFilePicked(f);
  });
});

function usePastedNames() {
  const lines = document.getElementById('ps-paste').value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return alert('請先貼上公司名稱，一行一家');
  const rows = lines.map((l) => {
    const m = l.match(/^(.*?)[,，\t]\s*(\d{7,8})\s*$/);
    return m ? [m[1].trim(), m[2]] : [l, ''];
  });
  importFile = { headers: ['公司名稱', '統一編號'], rows, fileName: '貼上的名單' };
  importMap = { Name: 0, TaxId: 1 };
  document.getElementById('ps-file-info').textContent = `貼上的名單：共 ${rows.length.toLocaleString()} 家`;
  document.getElementById('ps-source').value = localDate(0) + ' 手動輸入';
  document.getElementById('ps-tags').value = '';
  document.getElementById('ps-start').value = 1;
  renderMapping();
  document.getElementById('ps-step-file').style.display = 'none';
  document.getElementById('ps-step-map').style.display = '';
}

function renderMapping() {
  const opts = (sel) => '<option value="">不匯入</option>' + importFile.headers.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${e(h || '（第 ' + (i + 1) + ' 欄）')}</option>`).join('');
  document.getElementById('ps-map').innerHTML = PS_FIELDS.map((f) => `<label class="ps-map-row"><span>${e(f.label)}${f.required ? ' <b style="color:#c0392b">*</b>' : ''}</span><select data-map="${f.key}">${opts(importMap[f.key])}</select></label>`).join('');
  renderPreview();
}

document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || !t.dataset || !t.dataset.map) return;
  if (t.value === '') delete importMap[t.dataset.map];
  else importMap[t.dataset.map] = Number(t.value);
  renderPreview();
});

function renderPreview() {
  const keys = PS_FIELDS.filter((f) => importMap[f.key] !== undefined);
  const sample = importFile.rows.slice(0, 3).map((r) => psRowToRecord(r, importMap) || {});
  document.getElementById('ps-preview').innerHTML = `<thead><tr>${keys.map((f) => `<th>${e(f.label)}</th>`).join('')}</tr></thead><tbody>${sample.map((r) => `<tr>${keys.map((f) => `<td>${e(String(r[f.key] || '').slice(0, 60))}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

async function startImport() {
  if (importMap.Name === undefined) return alert('一定要對應「公司名稱」欄位');
  const source = document.getElementById('ps-source').value.trim();
  if (!source) return alert('請填來源名稱');
  const tags = document.getElementById('ps-tags').value.trim();
  const built = importFinal ? { records: importFinal, skipped: 0 } : psBuildRecords(importFile.rows, importMap);
  const { records, skipped } = built;
  applyDefaultType(records);
  if (!records.length) return alert('沒有可匯入的資料（公司名稱都是空白）');
  const update = document.getElementById('ps-update').checked;
  const startAt = Math.max(1, Math.floor(Number(document.getElementById('ps-start').value)) || 1);
  if (startAt > records.length) return alert('起始筆數超過資料總數');
  const todo = records.length - (startAt - 1);
  if (!importFinal && !confirm(`要匯入 ${todo.toLocaleString()} 筆（來源：${source}${tags ? `；分類：${tags}` : ''}）。${todo > 20000 ? '\n筆數很多，約需要 ' + Math.ceil(todo / IMPORT_CHUNK / 4) + ' 分鐘以上，過程中請不要關閉這個分頁。' : ''}\n確定開始嗎？`)) return;

  importing = true;
  importCancelled = false;
  document.getElementById('ps-step-map').style.display = 'none';
  document.getElementById('ps-step-check').style.display = 'none';
  document.getElementById('ps-step-run').style.display = '';
  document.getElementById('ps-cancel').style.display = '';
  const bar = document.getElementById('ps-progress-bar');
  const text = document.getElementById('ps-progress-text');
  const log = document.getElementById('ps-progress-log');
  const warn = (ev) => {
    ev.preventDefault();
    ev.returnValue = '';
  };
  window.addEventListener('beforeunload', warn);
  const totals = { added: 0, merged: 0, same: 0, invalid: skipped, dup: 0, hidden: 0 };
  let done = startAt - 1;
  const t0 = Date.now();
  let failed = '';
  while (done < records.length && !importCancelled) {
    const chunk = records.slice(done, done + IMPORT_CHUNK);
    let r = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      r = await callApi('prospectImport', { source, tags, update, rows: chunk }, { silent: true });
      if (r && r.success) break;
      const msg = (r && r.message) || '';
      if (!(r && r.networkError) && !/忙碌|逾時|timeout/i.test(msg)) break; // 非網路 / 忙碌問題，重試也沒用
      text.textContent = `連線不穩或系統忙碌，${attempt + 1}/3 次重試中…`;
      await sleep(3000 * (attempt + 1));
    }
    if (!r || !r.success) {
      failed = (r && r.message) || '匯入失敗';
      break;
    }
    totals.added += r.added;
    totals.merged += r.merged;
    totals.same += r.same;
    totals.invalid += r.invalid;
    totals.dup += r.duplicateInBatch;
    totals.hidden += r.hiddenSkipped || 0;
    done += chunk.length;
    const pct = Math.round((done / records.length) * 100);
    bar.style.width = pct + '%';
    const elapsed = (Date.now() - t0) / 1000;
    const rate = (done - (startAt - 1)) / elapsed;
    const eta = rate > 0 ? Math.ceil((records.length - done) / rate / 60) : 0;
    text.textContent = `已處理 ${done.toLocaleString()} / ${records.length.toLocaleString()} 筆（${pct}%）${done < records.length ? `，預估還要約 ${eta} 分鐘` : ''}`;
    log.textContent = `新增 ${totals.added.toLocaleString()}　合併 ${totals.merged.toLocaleString()}　已存在 ${totals.same.toLocaleString()}　略過 ${totals.invalid.toLocaleString()}　同批重複 ${totals.dup.toLocaleString()}`;
  }
  window.removeEventListener('beforeunload', warn);
  importing = false;
  document.getElementById('ps-cancel').style.display = 'none';
  const summary = `新增 ${totals.added.toLocaleString()}、合併 ${totals.merged.toLocaleString()}、已存在 ${totals.same.toLocaleString()}、略過 ${totals.invalid.toLocaleString()}${totals.hidden ? `、隱藏名單略過 ${totals.hidden.toLocaleString()}` : ''}`;
  if (failed) {
    text.textContent = `⚠️ 匯入中斷：${failed}`;
    log.textContent += `\n已處理到第 ${done.toLocaleString()} 筆。重新選同一個檔案、把「從第幾筆開始」填 ${(done + 1).toLocaleString()} 即可接續。\n${summary}`;
  } else if (importCancelled) {
    text.textContent = `已停止（處理到第 ${done.toLocaleString()} 筆）`;
    log.textContent += `\n要接續請重新選檔案，「從第幾筆開始」填 ${(done + 1).toLocaleString()}。`;
  } else {
    text.textContent = `✅ 匯入完成：${summary}`;
  }
  loadStatus();
  load();
}

function cancelImport() {
  importCancelled = true;
  document.getElementById('ps-cancel').style.display = 'none';
  document.getElementById('ps-progress-text').textContent = '正在停止（等這一批處理完）…';
}

// ---------- 匯入前檢查重複 ----------
let importFinal = null; // 檢查後確定要送出的資料（null = 沒經過檢查）
let checkRecords = [];
let checkResults = [];
let checkSkipped = 0;
const diffChoice = {}; // 列索引 → 'update' / 'keep'
const custChoice = {}; // 列索引 → true（仍加入名單）
const hiddenChoice = {}; // 列索引 → true（從隱藏名單恢復並匯入）
const CHECK_CHUNK = 2000;

/** 匯入時選的「這批名單的類型」：檔案裡沒寫類型的列套用。 */
function applyDefaultType(records) {
  const el = document.getElementById('ps-type-default');
  const t = el ? el.value : '';
  if (t) records.forEach((r) => {
    if (!r.Type) r.Type = t;
  });
}

function backToMap() {
  document.getElementById('ps-step-check').style.display = 'none';
  document.getElementById('ps-step-map').style.display = '';
}

async function checkImport() {
  if (importMap.Name === undefined) return alert('一定要對應「公司名稱」欄位');
  if (!document.getElementById('ps-source').value.trim()) return alert('請填來源名稱');
  const { records, skipped } = psBuildRecords(importFile.rows, importMap);
  applyDefaultType(records);
  if (!records.length) return alert('沒有可匯入的資料（公司名稱都是空白）');
  checkRecords = records;
  checkSkipped = skipped;
  checkResults = [];
  Object.keys(diffChoice).forEach((k) => delete diffChoice[k]);
  Object.keys(custChoice).forEach((k) => delete custChoice[k]);
  Object.keys(hiddenChoice).forEach((k) => delete hiddenChoice[k]);
  document.getElementById('ps-step-map').style.display = 'none';
  document.getElementById('ps-step-check').style.display = '';
  ['pc-summary', 'pc-hidden', 'pc-diff', 'pc-cust', 'pc-msg'].forEach((id) => (document.getElementById(id).innerHTML = ''));
  document.getElementById('pc-go').disabled = true;
  const prog = document.getElementById('pc-progress');
  for (let off = 0; off < records.length; off += CHECK_CHUNK) {
    prog.textContent = `比對系統中的資料… ${Math.min(off + CHECK_CHUNK, records.length).toLocaleString()} / ${records.length.toLocaleString()}`;
    const chunk = records.slice(off, off + CHECK_CHUNK);
    let r = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      r = await callApi('prospectImportCheck', { rows: chunk }, { silent: true });
      if (r && r.success) break;
      if (!(r && r.networkError) && !/忙碌/.test((r && r.message) || '')) break;
      await sleep(3000 * (attempt + 1));
    }
    if (!r || !r.success) {
      prog.textContent = '⚠️ 檢查失敗：' + ((r && r.message) || '連線失敗');
      return;
    }
    r.results.forEach((x) => {
      x.i += off;
      if (x.of !== undefined) x.of += off;
      checkResults.push(x);
    });
  }
  // 跨批次的同名重複（每批只能看到自己那批）：用公司名稱再擋一次
  const seen = {};
  checkResults.forEach((x) => {
    if (x.status !== 'new' && x.status !== 'customer') return;
    const k = String(checkRecords[x.i].Name).replace(/\s/g, '');
    if (seen[k] !== undefined) {
      x.status = 'dup';
      x.of = seen[k];
    } else seen[k] = x.i;
  });
  prog.textContent = '';
  document.getElementById('pc-go').disabled = false;
  renderCheck();
}

function renderCheck() {
  const by = (s) => checkResults.filter((x) => x.status === s);
  const nNew = by('new').length, same = by('same'), diff = by('diff'), cust = by('customer'), dup = by('dup').length, invalid = by('invalid').length + checkSkipped;
  const nUpd = diff.filter((x) => diffChoice[x.i] === 'update').length;
  const nCust = cust.filter((x) => custChoice[x.i]).length;
  const hid = by('hidden');
  const nHid = hid.filter((x) => hiddenChoice[x.i]).length;
  document.getElementById('pc-summary').innerHTML = [
    ['新的公司（會新增）', nNew, '#27ae60'],
    ['已存在、資料相同（不新增）', same.length, '#7f8c8d'],
    ['已存在、資料不同', diff.length, '#d35400'],
    ['已經是客戶', cust.length, '#2c5aa0'],
    ['在隱藏名單（不是客戶）', hid.length, '#8e44ad'],
    ['同一份檔案裡重複', dup, '#95a5a6'],
    ['沒有公司名稱（略過）', invalid, '#95a5a6'],
  ]
    .filter(([, n]) => n)
    .map(([l, n, c]) => `<span class="sch-chip" style="border-color:${c};color:${c};"><b>${n.toLocaleString()}</b> ${l}</span>`)
    .join('');
  const SHOW = 300;
  document.getElementById('pc-hidden').innerHTML = hid.length
    ? `<h4>🙈 在隱藏名單裡的公司（${hid.length.toLocaleString()} 家）：之前標記為「不是客戶」</h4>
      <div class="calc-hint">預設略過（不新增、不更新）。勾選的會從隱藏名單恢復，並用檔案裡的資料補上空白欄位。</div>
      <div style="margin:6px 0;"><button type="button" class="btn-mini" onclick="setAllHidden(false)">全部略過</button> <button type="button" class="btn-mini" onclick="setAllHidden(true)">全部恢復</button> <span class="calc-hint">目前勾選恢復 ${nHid} 家</span></div>
      <div class="nc-scroll" style="max-height:30vh;overflow:auto;"><table class="nc-table pc-table"><thead><tr><th>恢復</th><th>公司</th><th>隱藏時間 / 誰隱藏的</th></tr></thead><tbody>
      ${hid
        .slice(0, SHOW)
        .map((x) => `<tr><td><input type="checkbox" ${hiddenChoice[x.i] ? 'checked' : ''} onchange="hiddenChoice[${x.i}]=this.checked;renderCheck()" style="width:auto;" /></td><td><b>${e(x.name)}</b><div class="calc-hint">${e(x.stage)}</div></td><td>${e(String(x.hiddenAt || '').slice(0, 16))} ${e(x.hiddenBy || '')}</td></tr>`)
        .join('')}</tbody></table></div>`
    : '';
  document.getElementById('pc-diff').innerHTML = diff.length
    ? `<h4>已存在但資料不同（${diff.length.toLocaleString()} 家）：要更新成檔案裡的資料嗎？</h4>
      <div class="calc-hint">「更新」= 有差異的欄位改成新的；「保留原本」= 這家完全不動。開發狀態、聯繫紀錄、負責業務不會被改。</div>
      <div style="margin:6px 0;"><button type="button" class="btn-mini" onclick="setAllDiff('update')">全部更新</button> <button type="button" class="btn-mini" onclick="setAllDiff('keep')">全部保留原本</button> <span class="calc-hint">目前選「更新」${nUpd} 家</span></div>
      <div class="nc-scroll" style="max-height:40vh;overflow:auto;"><table class="nc-table pc-table"><thead><tr><th>公司</th><th>差異（原本 → 檔案）</th><th>要怎麼處理</th></tr></thead><tbody>
      ${diff
        .slice(0, SHOW)
        .map(
          (x) => `<tr><td><b>${e(x.name)}</b><div class="calc-hint">${e(x.stage)}${x.customer ? '｜已是客戶' : ''}</div></td>
          <td>${x.diffs.map((d) => `<div>${e(d.label)}：<span class="pc-old">${e(d.old || '（空白）')}</span> → <span class="pc-new">${e(d.now)}</span></div>`).join('')}</td>
          <td style="white-space:nowrap;"><label><input type="radio" name="pcd${x.i}" ${diffChoice[x.i] === 'update' ? 'checked' : ''} onchange="diffChoice[${x.i}]='update';renderCheck()" style="width:auto;" /> 更新</label>
          <label><input type="radio" name="pcd${x.i}" ${diffChoice[x.i] !== 'update' ? 'checked' : ''} onchange="diffChoice[${x.i}]='keep';renderCheck()" style="width:auto;" /> 保留原本</label></td></tr>`
        )
        .join('')}</tbody></table></div>${diff.length > SHOW ? `<div class="calc-hint">只列前 ${SHOW} 家；其餘依上面的「全部更新 / 全部保留原本」處理。</div>` : ''}`
    : '';
  document.getElementById('pc-cust').innerHTML = cust.length
    ? `<h4>客戶管理裡已經有的公司（${cust.length.toLocaleString()} 家）：要加入開發名單嗎？</h4>
      <div class="calc-hint">這些是既有客戶，不是陌生開發；預設不加入。勾選的會加入名單並標示「已是客戶」。</div>
      <div style="margin:6px 0;"><button type="button" class="btn-mini" onclick="setAllCust(true)">全部加入</button> <button type="button" class="btn-mini" onclick="setAllCust(false)">全部略過</button> <span class="calc-hint">目前勾選 ${nCust} 家</span></div>
      <div class="nc-scroll" style="max-height:30vh;overflow:auto;"><table class="nc-table pc-table"><thead><tr><th>加入</th><th>檔案裡的名稱</th><th>客戶管理裡的名稱</th></tr></thead><tbody>
      ${cust
        .slice(0, SHOW)
        .map((x) => `<tr><td><input type="checkbox" ${custChoice[x.i] ? 'checked' : ''} onchange="custChoice[${x.i}]=this.checked;renderCheck()" style="width:auto;" /></td><td>${e(checkRecords[x.i].Name)}</td><td>${e(x.customer)}</td></tr>`)
        .join('')}</tbody></table></div>`
    : '';
  const total = nNew + nUpd + nCust + nHid;
  const btn = document.getElementById('pc-go');
  btn.textContent = total ? `確認匯入（新增 ${(nNew + nCust).toLocaleString()} 家${nUpd ? '、更新 ' + nUpd.toLocaleString() + ' 家' : ''}${nHid ? '、恢復 ' + nHid.toLocaleString() + ' 家' : ''}）` : '沒有需要新增或更新的資料';
  btn.disabled = !total;
}

function setAllDiff(v) {
  checkResults.filter((x) => x.status === 'diff').forEach((x) => (diffChoice[x.i] = v));
  renderCheck();
}

function setAllHidden(v) {
  checkResults.filter((x) => x.status === 'hidden').forEach((x) => (hiddenChoice[x.i] = v));
  renderCheck();
}

function setAllCust(v) {
  checkResults.filter((x) => x.status === 'customer').forEach((x) => (custChoice[x.i] = v));
  renderCheck();
}

function confirmImport() {
  const final = [];
  checkResults.forEach((x) => {
    const rec = checkRecords[x.i];
    if (x.status === 'new') final.push(rec);
    else if (x.status === 'diff' && diffChoice[x.i] === 'update') final.push(Object.assign({ _update: true }, rec));
    else if (x.status === 'customer' && custChoice[x.i]) final.push(rec);
    else if (x.status === 'hidden' && hiddenChoice[x.i]) final.push(Object.assign({ _unhide: true }, rec));
  });
  if (!final.length) return;
  importFinal = final;
  startImport();
}

// ---------- 管理 ----------
async function clearAll() {
  if (!data || !data.all) return alert('名單庫已經是空的');
  const input = prompt(`這會刪除名單庫裡全部 ${data.all.toLocaleString()} 筆資料（含開發狀態與備註），無法復原。\n確定的話請輸入 CLEAR：`);
  if (input !== 'CLEAR') return;
  const r = await callApi('prospectClear', { confirm: 'CLEAR' });
  if (!r || !r.success) return alert((r && r.message) || '清空失敗');
  clearSelection();
  alert(`已清空 ${r.removed.toLocaleString()} 筆`);
  loadStatus();
  load();
}

// ---------- 找官網與聯絡方式 ----------
let enrichStop = false;
let enrichRunning = false;
const ENRICH_BATCH = 3;

function enrichScope() {
  if (selectAllMatching) return { filter: filterBody(), label: `符合目前條件的 ${data.total.toLocaleString()} 筆` };
  if (selected.size) return { keys: [...selected], label: `已勾選的 ${selected.size.toLocaleString()} 筆` };
  return { filter: filterBody(), label: `符合目前條件的 ${data ? data.total.toLocaleString() : 0} 筆（沒有勾選時就用目前的篩選結果）` };
}

// ---------- 開發信：預覽 / 寄信 ----------
function psHasEmail(r) {
  return !!r.Email || String(r.Has || '').indexOf('E') > -1;
}
let mailRow = null;

async function openMail(i) {
  const r = data.rows[i];
  if (!r) return;
  mailRow = r;
  document.getElementById('psm-name').textContent = r.Name;
  // 官網連結：寫信時對照對方網站，開新分頁，不用關掉這個視窗
  const site = psSafeUrl(r.Website);
  document.getElementById('psm-site').innerHTML = site
    ? `🌐 官網：<a href="${e(site)}" target="_blank" rel="noopener noreferrer">${e(String(r.Website).replace(/^https?:\/\//i, '').replace(/\/+$/, ''))}</a>`
    : '<span class="calc-hint">🌐 還沒有官網</span>';
  const peer = document.getElementById('psm-peer');
  peer.style.display = r.Peer ? '' : 'none';
  peer.textContent = r.Peer ? '⚠️ 可能是同業：' + r.Peer + '（信件以硬體採購 / 軟體客製 / 合作為主）' : '';
  document.getElementById('psm-state').textContent = '讀取中…';
  ['psm-to', 'psm-subject', 'psm-body', 'psm-extra'].forEach((id) => (document.getElementById(id).value = ''));
  renderMoreEmails([]);
  document.getElementById('psm-msg').textContent = '';
  document.getElementById('psm-attach-sel').innerHTML = '';
  document.getElementById('psm-attach').textContent = '';
  document.getElementById('psm-tpl').innerHTML = '';
  mailTplPicked = '';
  setMailBusy(true);
  document.getElementById('ps-mail-modal').style.display = 'flex';
  await loadMail(false);
}

function setMailBusy(b) {
  ['psm-send', 'psm-test', 'psm-draft', 'psm-regen', 'psm-tpl', 'psm-copy', 'psm-extra'].forEach((id) => (document.getElementById(id).disabled = b));
}

// 業務手動選的信件版本（空白 = 依名單自動選）；切換只換這封信，不改名單類型
let mailTplPicked = '';
let mailLoaded = { subject: '', body: '' };
async function switchMailTpl() {
  const sel = document.getElementById('psm-tpl');
  const changed = document.getElementById('psm-subject').value !== mailLoaded.subject || document.getElementById('psm-body').value !== mailLoaded.body;
  if (changed && !confirm('換版本會用新版本的模板取代目前的主旨與內容（你在這裡改的會不見），確定嗎？')) {
    sel.value = mailTplPicked || sel.dataset.cur || '';
    return;
  }
  mailTplPicked = sel.value;
  setMailBusy(true);
  document.getElementById('psm-state').textContent = '套用中…';
  await loadMail(false, true);
}

async function copyMail() {
  const text = document.getElementById('psm-subject').value.trim() + '\n\n' + document.getElementById('psm-body').value.trim();
  const msg = document.getElementById('psm-msg');
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    const ta = document.getElementById('psm-body');
    ta.focus();
    ta.select();
    document.execCommand('copy');
  }
  msg.textContent = '✓ 已複製主旨與內容，可以貼到對方官網的聯絡表單';
}

async function loadMail(regen, useTpl) {
  const row = mailRow;
  const q = { key: row.Key, row: row.RowIndex, regen: !!regen };
  if (mailTplPicked && (regen || useTpl)) q.tpl = mailTplPicked;
  if (regen) {
    q.extra = document.getElementById('psm-extra').value.trim();
    q.prevBody = document.getElementById('psm-body').value.trim(); // 視窗裡目前的內容（可能改過）給 AI 參考
  }
  const res = await callApi('prospectMailPreview', q, { silent: true });
  if (mailRow !== row) return; // 視窗已經換成別家
  if (!res || !res.success) {
    document.getElementById('psm-state').textContent = '⚠️ ' + ((res && res.message) || '讀取失敗');
    document.getElementById('psm-regen').disabled = false;
    return;
  }
  document.getElementById('psm-to').value = res.to || '';
  renderMoreEmails(res.moreEmails || []);
  document.getElementById('psm-subject').value = res.subject || '';
  document.getElementById('psm-body').value = res.body || '';
  mailLoaded = { subject: res.subject || '', body: res.body || '' };
  const tplSel = document.getElementById('psm-tpl');
  tplSel.innerHTML = (res.tpls || []).map((t) => `<option value="${e(t.key)}">${e(t.label)}</option>`).join('');
  tplSel.value = res.tplKind || '';
  tplSel.dataset.cur = res.tplKind || '';
  const st = [];
  mailHasDraft = !!res.hasDraft;
  if (res.generated && !res.fromSite) st.push('✨ 讀不到官網，已依名單資料與原本的內容產生草稿（' + (res.tpls || []).filter((t) => t.key === res.tplKind).map((t) => t.label)[0] + '），請確認後再寄出');
  else if (res.generated) st.push('✨ 已依官網內容產生草稿（' + (res.tpls || []).filter((t) => t.key === res.tplKind).map((t) => t.label)[0] + '），請確認後再寄出');
  else if (res.template) st.push('📄 已套用模板「' + res.template + '」，可直接改，或按「✨ 一鍵生成文案」讓 AI 照這個版本依官網改寫' + (res.hasDraft ? '（原本存的草稿還在，沒寄出前不會被蓋掉）' : ''));
  else if (res.draftAt) st.push('草稿產生於 ' + res.draftAt);
  else if (!res.hasDraft && !res.genError) st.push('還沒有文案：按「✨ 一鍵生成文案」讀官網用 AI 寫一封（約 10～30 秒），或直接在下面手寫');
  if (res.generated && res.reason) st.push('💡 推薦理由：' + res.reason);
  if (res.genError) st.push('⚠️ 沒有產生文案：' + res.genError + '（可以直接在下面手寫）');
  if (res.sentAt) st.push('📨 這家已在 ' + res.sentAt + ' 寄過信，再寄會再寄一封');
  if (!res.to && !(res.moreEmails || []).length) st.push('📭 這家沒有 Email：按「📋 複製內文」貼到對方官網的聯絡表單，或在收件人自己填信箱');
  document.getElementById('psm-state').textContent = st.join('　');
  mailAttaches = res.attaches || [];
  const sel = document.getElementById('psm-attach-sel');
  sel.innerHTML = mailAttaches.map((x) => `<option value="${e(x.key)}" ${x.configured ? '' : 'disabled'}>${e(x.label)}${x.configured ? (x.ok ? '：' + e(x.name) : '（⚠️ 讀不到）') : '（未設定）'}</option>`).join('') + '<option value="none">不附檔案</option>';
  sel.value = res.attachDefault || 'none';
  showPickedAttach();
  const tt = document.getElementById('psm-test-to');
  if (!tt.value) tt.value = res.myEmail || '';
  setMailBusy(false);
}

let mailHasDraft = false;
async function mailRegen() {
  if (mailHasDraft && !confirm('重新生成會覆蓋目前的文案（包含你在這裡修改的內容），確定嗎？')) return;
  setMailBusy(true);
  document.getElementById('psm-state').textContent = '產生中…（約 10～30 秒）';
  await loadMail(true);
}

/** 查官網找到、但還不是聯絡人的信箱：列成按鈕，點了加進收件人（不會自動寄給它們）。 */
function renderMoreEmails(list) {
  const el = document.getElementById('psm-more');
  el.innerHTML = list.length ? '<span class="calc-hint">官網上找到的其他信箱（點了加進收件人）：</span>' + list.map((m) => `<button type="button" class="btn-mini" data-addto="${e(m)}">＋ ${e(m)}</button>`).join('') : '';
}
document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!t || !t.dataset || !t.dataset.addto) return;
  const box = document.getElementById('psm-to');
  const cur = box.value.split(/[,;，；\s]+/).filter(Boolean);
  if (cur.indexOf(t.dataset.addto) < 0) cur.push(t.dataset.addto);
  box.value = cur.join(', ');
  t.remove();
});

/** 這封信現在用的是哪一款模板（存學習範例時分類用）。 */
function mailTplKindNow() {
  const sel = document.getElementById('psm-tpl');
  return mailTplPicked || (sel && (sel.value || sel.dataset.cur)) || '';
}

async function sendMail() {
  const to = document.getElementById('psm-to').value.trim();
  const subject = document.getElementById('psm-subject').value.trim();
  const body = document.getElementById('psm-body').value.trim();
  const msg = document.getElementById('psm-msg');
  if (!to || !subject || !body) {
    msg.textContent = '收件人、主旨、內容都要填';
    return;
  }
  const attachKey = document.getElementById('psm-attach-sel').value || 'none';
  // 使用者 2026-12-17 要求：單封寄信不要再跳「確定寄給…」的二次確認（預覽畫面本身就是確認）
  setMailBusy(true);
  msg.textContent = '寄送中…';
  const row = mailRow;
  const r = await callApi('prospectMailSend', { key: row.Key, row: row.RowIndex, to, subject, body, attachKey, tpl: mailTplKindNow() });
  if (!r || !r.success) {
    msg.textContent = '✗ ' + ((r && r.message) || '寄信失敗');
    setMailBusy(false);
    return;
  }
  if (r.row) {
    const i = data.rows.findIndex((x) => x.Key === r.row.Key);
    if (i > -1) data.rows[i] = r.row;
    renderRows();
  }
  msg.textContent = '✓ 已寄出' + (r.attach ? `（附件：${r.attach}）` : '') + (r.logError ? '；但聯繫紀錄沒有記到：' + r.logError : '，已記到聯繫紀錄') + (r.learned ? '；📚 已存成學習範例，之後 AI 寫信會照你的寫法' : '');
  document.getElementById('psm-state').textContent = '📨 已寄出於 ' + r.sentAt;
  document.getElementById('psm-regen').disabled = false;
  loadStatus();
}

let mailAttaches = [];
function pickedAttachText() {
  const k = document.getElementById('psm-attach-sel').value;
  const x = mailAttaches.find((a) => a.key === k);
  return !x ? '不附檔案' : x.label + (x.name ? '（' + x.name + '）' : '');
}

function showPickedAttach() {
  const k = document.getElementById('psm-attach-sel').value;
  const x = mailAttaches.find((a) => a.key === k);
  const el = document.getElementById('psm-attach');
  if (!mailAttaches.some((a) => a.configured)) el.textContent = '📎 還沒有設定任何附件（可在「⚙️ 寄信設定」設定四種附件）';
  else if (!x) el.textContent = '📎 這封不附檔案';
  else el.textContent = x.ok ? '📎 會附上：' + x.name : '⚠️ ' + (x.message || '附件讀取失敗') + '（修正設定，或改選其他附件）';
}

/** 測試寄出：同一封信（含選的附件）寄到自己填的信箱，不算已寄出、不記聯繫紀錄。 */
async function testMail() {
  const testTo = document.getElementById('psm-test-to').value.trim();
  const subject = document.getElementById('psm-subject').value.trim();
  const body = document.getElementById('psm-body').value.trim();
  const msg = document.getElementById('psm-msg');
  if (!testTo) {
    msg.textContent = '請填測試收件的信箱';
    return;
  }
  if (!subject || !body) {
    msg.textContent = '主旨、內容都要填';
    return;
  }
  setMailBusy(true);
  msg.textContent = '測試寄出中…';
  const row = mailRow;
  const r = await callApi('prospectMailSend', { key: row.Key, row: row.RowIndex, to: document.getElementById('psm-to').value.trim() || testTo, subject, body, attachKey: document.getElementById('psm-attach-sel').value || 'none', test: true, testTo });
  setMailBusy(false);
  msg.textContent = r && r.success ? `✓ 測試信已寄到 ${r.to}${r.attach ? '（附件：' + r.attach + '）' : '（沒有附件）'}，這家仍是未寄出` : '✗ ' + ((r && r.message) || '測試寄出失敗');
}

/** 存成 Gmail 草稿：不寄出、不記聯繫紀錄；修改過的主旨 / 內容一併存回名單。 */
async function saveMailDraft() {
  const to = document.getElementById('psm-to').value.trim();
  const subject = document.getElementById('psm-subject').value.trim();
  const body = document.getElementById('psm-body').value.trim();
  const msg = document.getElementById('psm-msg');
  if (!to || !subject || !body) {
    msg.textContent = '收件人、主旨、內容都要填';
    return;
  }
  const attachKey = document.getElementById('psm-attach-sel').value || 'none';
  setMailBusy(true);
  msg.textContent = '建立 Gmail 草稿中…';
  const row = mailRow;
  const r = await callApi('prospectMailSend', { key: row.Key, row: row.RowIndex, to, subject, body, attachKey, draftOnly: true, tpl: mailTplKindNow() });
  setMailBusy(false);
  if (!r || !r.success) {
    msg.textContent = '✗ ' + ((r && r.message) || '建立草稿失敗');
    return;
  }
  const i = data.rows.findIndex((x) => x.Key === row.Key);
  if (i > -1) data.rows[i].HasMail = 1;
  msg.innerHTML = '✓ 已存到 Gmail 草稿匣' + (r.attach ? `（附件：${e(r.attach)}）` : '') + `，還沒寄出。<a href="${e(r.draftUrl)}" target="_blank" rel="noopener noreferrer">開啟 Gmail 草稿</a>` + (r.learned ? '<br>📚 已存成學習範例，之後 AI 寫信會照你的寫法' : '');
}

async function openMailCfg() {
  document.getElementById('pmc-msg').textContent = '';
  document.getElementById('ps-mailcfg-modal').style.display = 'flex';
  const r = await callApi('prospectMailCfg', {}, { silent: true });
  if (!r || !r.success) {
    document.getElementById('pmc-msg').textContent = (r && r.message) || '讀取失敗';
    return;
  }
  const c = r.cfg;
  PMC_ATT.forEach(([id, f]) => (document.getElementById(id).value = c[f] || ''));
  document.getElementById('pmc-from').value = c.fromName;
  document.getElementById('pmc-sender').value = c.sender;
  document.getElementById('pmc-sig').value = c.signature;
  document.getElementById('pmc-intro').value = c.intro;
  document.getElementById('pmc-caps').value = c.capabilities || '';
  document.getElementById('pmc-strategy').value = c.strategy;
  renderMailTpls(r.tpls || [], c, r.defaults || {});
  showMailAttach(r.attaches);
  document.getElementById('pmc-learn').checked = c.learn !== 'off';
  loadMailSamples();
}

// ---------- 學習範例：業務改過再寄出（或存草稿）的信 ----------
async function loadMailSamples() {
  const box = document.getElementById('pmc-samples');
  box.innerHTML = '<span class="calc-hint">讀取中…</span>';
  const r = await callApi('prospectMailSamples', {}, { silent: true });
  if (!r || !r.success) {
    box.innerHTML = `<span class="calc-hint">${e((r && r.message) || '讀取失敗（Code.gs 可能還沒更新）')}</span>`;
    return;
  }
  const label = Object.fromEntries((r.tpls || []).map((t) => [t.key, t.label.replace(/（.*$/, '')]));
  document.getElementById('pmc-samples-n').textContent = r.total ? `（目前 ${r.total} 封，AI 寫信時參考最新 4 封，同款優先）` : '';
  box.innerHTML = r.samples.length
    ? r.samples
        .map(
          (x) => `<details class="pmc-sample"><summary><b>${e(x.company)}</b>　${e(label[x.kind] || x.kind)}　<span class="calc-hint">${e(x.time)}${x.user ? '　' + e(x.user) : ''}</span>　主旨：${e(x.subject)} <button type="button" class="btn-mini" onclick="event.preventDefault();deleteMailSample('${e(x.id)}')">🗑 不要學這封</button></summary><div class="pmc-sample-cols"><div><div class="calc-hint">你改後寄出的</div><pre>${e(x.body)}</pre></div><div><div class="calc-hint">原本系統給的</div><pre>${e(x.before)}</pre></div></div></details>`
        )
        .join('')
    : '<span class="calc-hint">還沒有範例。在「✉️ 預覽/寄信」改過內容再按「寄出」或「存成 Gmail 草稿」，就會自動存成範例。</span>';
}

async function deleteMailSample(id) {
  if (!confirm('刪掉這個範例？AI 之後寫信不會再參考這封。')) return;
  const r = await callApi('prospectMailSampleDelete', { id });
  if (!r || !r.success) return alert((r && r.message) || '刪除失敗');
  loadMailSamples();
}

/** 信件模板欄位名稱，和後端 psTplField_ 一致：tplPeerSubject / tplPeerBody。 */
function tplField(key, part) {
  return 'tpl' + key.charAt(0).toUpperCase() + key.slice(1) + (part === 'subject' ? 'Subject' : 'Body');
}
let pmcTplKeys = [];
function renderMailTpls(tpls, cfg, defaults) {
  const box = document.getElementById('pmc-tpls');
  if (!box) return;
  pmcTplKeys = tpls.map((t) => t.key);
  box.innerHTML = tpls
    .map(
      (t, i) => `<details class="pmc-tpl" ${i === 0 ? 'open' : ''}>
  <summary>${i + 1}. ${e(t.label)}</summary>
  <label class="ps-label">主旨</label>
  <input type="text" id="pmc-tpl-${e(t.key)}-subject" maxlength="120">
  <label class="ps-label">內文</label>
  <textarea id="pmc-tpl-${e(t.key)}-body" rows="10"></textarea>
  <button type="button" class="btn-small" data-tpl-reset="${e(t.key)}">恢復預設</button>
</details>`
    )
    .join('');
  tpls.forEach((t) => {
    document.getElementById(`pmc-tpl-${t.key}-subject`).value = cfg[tplField(t.key, 'subject')] || '';
    document.getElementById(`pmc-tpl-${t.key}-body`).value = cfg[tplField(t.key, 'body')] || '';
  });
  box.querySelectorAll('[data-tpl-reset]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.tplReset;
      document.getElementById(`pmc-tpl-${k}-subject`).value = defaults[tplField(k, 'subject')] || '';
      document.getElementById(`pmc-tpl-${k}-body`).value = defaults[tplField(k, 'body')] || '';
    })
  );
}
function readMailTpls() {
  const out = {};
  pmcTplKeys.forEach((k) => {
    out[tplField(k, 'subject')] = document.getElementById(`pmc-tpl-${k}-subject`).value.trim();
    out[tplField(k, 'body')] = document.getElementById(`pmc-tpl-${k}-body`).value.trim();
  });
  return out;
}

const PMC_ATT = [['pmc-att-equip', 'attach', 'equip'], ['pmc-att-user', 'attachUser', 'user'], ['pmc-att-supplier', 'attachSupplier', 'supplier'], ['pmc-att-motion', 'attachMotion', 'motion']];
function showMailAttach(list) {
  PMC_ATT.forEach(([id, , key]) => {
    const a = (list || []).find((x) => x.key === key);
    document.getElementById(id + '-state').textContent = !a || !a.configured ? '未設定' : a.ok ? '✓ 讀到附件：' + a.name : '⚠️ ' + a.message;
  });
}

async function saveMailCfg() {
  const msg = document.getElementById('pmc-msg');
  if (!isAdminUser()) {
    msg.textContent = '只有管理員可以儲存設定';
    return;
  }
  const cfg = {
    ...Object.fromEntries(PMC_ATT.map(([id, f]) => [f, document.getElementById(id).value.trim()])),
    fromName: document.getElementById('pmc-from').value.trim(),
    sender: document.getElementById('pmc-sender').value.trim(),
    signature: document.getElementById('pmc-sig').value.trim(),
    intro: document.getElementById('pmc-intro').value.trim(),
    capabilities: document.getElementById('pmc-caps').value.trim(),
    strategy: document.getElementById('pmc-strategy').value.trim(),
    learn: document.getElementById('pmc-learn').checked ? 'on' : 'off',
    ...readMailTpls(),
  };
  const r = await callApi('prospectMailCfgSave', { cfg });
  if (!r || !r.success) {
    msg.textContent = '✗ ' + ((r && r.message) || '儲存失敗');
    return;
  }
  showMailAttach(r.attaches);
  msg.textContent = '✓ 已儲存';
}

function openEnrich() {
  if (readOnly()) return alert('你只有查看權限');
  if (!data || !data.total) return alert('目前沒有名單可以查。先匯入名單，或放寬篩選條件。');
  const st = (window.__psStatus && window.__psStatus.enrich) || { source: 'none' };
  const srcText = {
    places: '搜尋方式：<b>Google Places</b>（比對公司名稱與地址，同時提供電話；依 Google 計費）',
    gemini: '搜尋方式：<b>Gemini + Google 搜尋</b>（用「BOT 設定 → AI 模型」裡的 Gemini 金鑰；搜到的網址會再打開確認是不是這家公司）',
    none: '⚠️ <b>還沒有搜尋方式</b>：請到「BOT 設定 → AI 模型」設定 Gemini，或請管理員在 Apps Script 指令碼屬性加上 GOOGLE_PLACES_API_KEY。已經有官網的公司仍可以直接抓聯絡方式。',
  }[st.source] || '';
  const quota = st.limit ? `今天已查 ${Number(st.used || 0).toLocaleString()} / 上限 ${Number(st.limit).toLocaleString()} 家（管理員可在指令碼屬性 PS_ENRICH_DAILY 調整）` : '每日上限：不限';
  document.getElementById('pen-source').innerHTML = `${srcText}<div class="calc-hint">${e(quota)}</div>`;
  document.getElementById('pen-scope').textContent = '範圍：' + enrichScope().label;
  document.getElementById('pen-msg').textContent = '';
  document.getElementById('pen-setup').style.display = '';
  document.getElementById('pen-run').style.display = 'none';
  document.getElementById('pen-go').disabled = false;
  document.getElementById('ps-enrich-modal').style.display = 'flex';
}

function closeEnrich() {
  if (enrichRunning && !confirm('正在查詢中，確定要關閉嗎？（已經查完的會保留）')) return;
  enrichStop = true;
  closeModal('ps-enrich-modal');
  load();
  loadStatus();
}

function stopEnrich() {
  enrichStop = true;
  document.getElementById('pen-stop').style.display = 'none';
  document.getElementById('pen-text').textContent = '正在停止（等這一批查完）…';
}

function enrichRowHtml(x) {
  const url = psSafeUrl(x.website);
  const cls = x.status === 'ok' ? 'nc-badge ok' : 'nc-badge';
  return `<tr><td>${e(x.name || '')}</td><td><span class="${cls}">${e(ENRICH_LABEL[x.status] || x.status)}</span></td><td>${url ? `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(String(x.website).replace(/^https?:\/\//i, ''))}</a>` : ''}</td><td>${e(x.email || '')}</td><td>${e(x.phone || '')}</td><td class="calc-hint" style="white-space:normal;max-width:260px;">${e(x.note || '')}${x.extra ? '<br>＋ ' + e(x.extra) : ''}${x.mail === 'ok' ? '<br>✉️ 已寫好寄信內容' : x.mail === 'fail' ? '<br>✉️ 寄信內容沒寫成：' + e(x.mailNote || '') : ''}</td></tr>`;
}

async function startEnrich() {
  const limit = Math.min(500, Math.max(1, Math.floor(Number(document.getElementById('pen-limit').value)) || 50));
  const scope = enrichScope();
  document.getElementById('pen-go').disabled = true;
  document.getElementById('pen-msg').textContent = '整理要查的名單…';
  const plan = await callApi('prospectEnrichPlan', Object.assign({ onlyNew: document.getElementById('pen-onlynew').checked, limit }, scope.keys ? { keys: scope.keys } : { filter: scope.filter }));
  if (!plan || !plan.success) {
    document.getElementById('pen-go').disabled = false;
    document.getElementById('pen-msg').textContent = (plan && plan.message) || '規劃失敗';
    return;
  }
  if (!plan.items.length) {
    document.getElementById('pen-go').disabled = false;
    document.getElementById('pen-msg').textContent = '沒有需要查的公司（可能都查過了，取消「只查還沒查過的」可以重查）。';
    return;
  }
  document.getElementById('pen-setup').style.display = 'none';
  document.getElementById('pen-run').style.display = '';
  document.getElementById('pen-stop').style.display = '';
  document.getElementById('pen-body').innerHTML = '';
  enrichStop = false;
  enrichRunning = true;
  const warn = (ev) => {
    ev.preventDefault();
    ev.returnValue = '';
  };
  window.addEventListener('beforeunload', warn);
  const total = plan.items.length;
  let queue = plan.items.slice();
  let done = 0;
  const tally = { ok: 0, nocontact: 0, nosite: 0, blocked: 0, error: 0 };
  let stopMsg = '';
  const text = document.getElementById('pen-text');
  const t0 = Date.now();
  while (queue.length && !enrichStop) {
    const batch = queue.slice(0, ENRICH_BATCH);
    let r = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      r = await callApi('prospectEnrich', { items: batch, mail: document.getElementById('pen-mail').checked }, { silent: true });
      if (r && r.success) break;
      if (!(r && r.networkError) && !/忙碌/.test((r && r.message) || '')) break;
      await new Promise((res) => setTimeout(res, 3000 * (attempt + 1)));
    }
    if (!r || !r.success) {
      stopMsg = '⚠️ 中斷：' + ((r && r.message) || '查詢失敗');
      break;
    }
    r.results.forEach((x) => {
      tally[x.status] = (tally[x.status] || 0) + 1;
      document.getElementById('pen-body').insertAdjacentHTML('beforeend', enrichRowHtml(x));
    });
    done += r.results.length;
    const handled = new Set(r.results.map((x) => x.key));
    const rest = r.remaining && r.remaining.length ? r.remaining : batch.filter((b) => !handled.has(b.key));
    queue = rest.concat(queue.slice(batch.length)).filter((b) => !handled.has(b.key));
    if (r.quotaReached) {
      stopMsg = `已達今天的查詢上限（${Number(r.quota.limit).toLocaleString()} 家），明天會自動恢復。`;
      break;
    }
    if (!r.results.length && r.remaining && r.remaining.length) {
      stopMsg = '⚠️ 伺服器沒有處理任何一筆，先停止。';
      break;
    }
    const pct = Math.round((done / total) * 100);
    document.getElementById('pen-bar').style.width = pct + '%';
    const rate = done / ((Date.now() - t0) / 1000);
    text.textContent = `已查 ${done} / ${total} 家（${pct}%）${queue.length && rate > 0 ? `，預估還要約 ${Math.ceil(queue.length / rate / 60)} 分鐘` : ''}`;
    document.getElementById('pen-tally').textContent = `找到聯絡方式 ${tally.ok}　有官網沒聯絡方式 ${tally.nocontact}　找不到官網 ${tally.nosite}　不允許讀取 ${tally.blocked}　失敗 ${tally.error}`;
  }
  window.removeEventListener('beforeunload', warn);
  enrichRunning = false;
  document.getElementById('pen-stop').style.display = 'none';
  document.getElementById('pen-bar').style.width = Math.round((done / total) * 100) + '%';
  text.textContent = stopMsg || (enrichStop ? `已停止：查了 ${done} 家` : `✅ 完成：查了 ${done} 家，找到聯絡方式 ${tally.ok} 家`);
  document.getElementById('pen-tally').textContent = `找到聯絡方式 ${tally.ok}　有官網沒聯絡方式 ${tally.nocontact}　找不到官網 ${tally.nosite}　不允許讀取 ${tally.blocked}　失敗 ${tally.error}`;
  loadStatus();
  load();
}

// ---------- 聯繫紀錄 ----------
function localDate(offset) {
  const d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 表格「開發狀態」欄下面的追蹤資訊：下次追蹤日（今天以前標紅）、最後聯繫。 */
function followHtml(r) {
  const out = [];
  if (r.NextFollowUp) {
    const due = r.NextFollowUp <= localDate(0);
    out.push(`<div class="${due ? 'ps-due' : 'calc-hint'}">⏰ 下次 ${e(r.NextFollowUp.slice(5))}${due ? (r.NextFollowUp < localDate(0) ? '（逾期）' : '（今天）') : ''}</div>`);
  }
  if (r.LastContactAt) out.push(`<div class="calc-hint">最後聯繫 ${e(String(r.LastContactAt).slice(5, 10))}</div>`);
  return out.join('');
}

function telHref(p) {
  return 'tel:' + String(p || '').replace(/[^\d+]/g, '');
}

function openLogPanel(r) {
  const ro = readOnly();
  document.querySelectorAll('#ps-edit-modal .ps-write-block').forEach((el) => (el.style.display = ro ? 'none' : ''));
  // 快速聯繫：直接撥號 / 寄信 / 開官網
  const q = [];
  if (r.Phone) q.push(`<a class="btn-mini ps-qbtn" href="${e(telHref(r.Phone))}">📞 ${e(r.Phone)}</a>`);
  if (r.Email) q.push(`<a class="btn-mini ps-qbtn" href="mailto:${e(r.Email)}">✉️ ${e(r.Email)}</a>`);
  const url = psSafeUrl(r.Website);
  if (url) q.push(`<a class="btn-mini ps-qbtn" href="${e(url)}" target="_blank" rel="noopener noreferrer">🌐 官網</a>`);
  if (r.ExtraContacts) q.push(`<span class="calc-hint">其他：${e(r.ExtraContacts)}</span>`);
  if (r.Notes) q.push(`<div class="ps-note-box">📝 ${e(r.Notes)}</div>`);
  document.getElementById('pse-quick').innerHTML = q.join(' ');
  document.getElementById('psl-method').innerHTML = ['電話', 'Email', '拜訪', 'LINE', '展覽', '其他'].map((m) => `<option>${m}</option>`).join('');
  document.getElementById('psl-stage').innerHTML = '<option value="">開發狀態：不變</option>' + stages.map((s) => `<option value="${e(s)}">${e(s)}</option>`).join('');
  document.getElementById('psl-content').value = '';
  document.getElementById('psl-next').value = r.NextFollowUp || ''; // 帶入目前排定的追蹤日，要取消請按「不排」
  document.getElementById('psl-msg').textContent = '';
  document.getElementById('psl-quick').innerHTML = [['明天', 1], ['3 天後', 3], ['1 週後', 7], ['2 週後', 14], ['1 個月後', 30]]
    .map(([t, n]) => `<button type="button" class="ps-pill" onclick="document.getElementById('psl-next').value='${localDate(n)}'">${t}</button>`)
    .join(' ') + ' <button type="button" class="ps-pill" onclick="document.getElementById(\'psl-next\').value=\'\'">不排</button>';
  loadLogs(r.Key);
}

async function loadLogs(key) {
  const box = document.getElementById('pse-logs');
  box.innerHTML = '<span class="calc-hint">讀取中…</span>';
  const r = await callApi('prospectLogs', { key }, { silent: true });
  if (!editRow || editRow.Key !== key) return; // 視窗已經換成別家
  if (!r || !r.success) {
    box.innerHTML = `<span class="calc-hint">${e((r && r.message) || '讀取失敗')}</span>`;
    return;
  }
  box.innerHTML = r.logs.length
    ? r.logs
        .map((l) => `<div class="ps-log"><div class="ps-log-head"><b>${e(l.Method)}</b>　${e(l.Time)}　${e(l.User)}${l.Stage ? `　→ ${e(l.Stage)}` : ''}${l.NextFollowUp ? `　⏰ 下次 ${e(l.NextFollowUp)}` : ''}</div><div class="ps-log-body">${e(l.Content)}</div></div>`)
        .join('')
    : '<span class="calc-hint">還沒有聯繫紀錄。</span>';
}

async function addLog() {
  const content = document.getElementById('psl-content').value.trim();
  const msg = document.getElementById('psl-msg');
  if (!content) {
    msg.textContent = '請先填寫這次聯繫的內容';
    return;
  }
  const r = await callApi('prospectLogAdd', {
    key: editRow.Key,
    row: editRow.RowIndex,
    method: document.getElementById('psl-method').value,
    content,
    stage: document.getElementById('psl-stage').value,
    nextFollowUp: document.getElementById('psl-next').value,
  });
  if (!r || !r.success) {
    msg.textContent = (r && r.message) || '新增失敗';
    return;
  }
  editRow = r.row;
  const i = data.rows.findIndex((x) => x.Key === r.row.Key);
  if (i > -1) data.rows[i] = r.row;
  document.getElementById('pse-stage').value = r.row.Stage;
  document.getElementById('pse-next').value = r.row.NextFollowUp || '';
  document.getElementById('pse-assigned').value = r.row.AssignedTo || '';
  document.getElementById('psl-content').value = '';
  document.getElementById('psl-next').value = r.row.NextFollowUp || '';
  document.getElementById('psl-stage').value = '';
  msg.textContent = '✓ 已記錄' + (r.row.NextFollowUp ? `，下次追蹤 ${r.row.NextFollowUp}` : '');
  loadLogs(r.row.Key);
  renderRows();
  if (r.row.Stage === '已轉客戶' && !r.row.ConvertedTo) await convertFromEdit();
}

window.refreshPageData = () => load();

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  if (readOnly()) document.querySelectorAll('.ps-write').forEach((b) => (b.style.display = 'none'));
  loadStatus();
  // 從業務行事曆點「📞 記錄」：?q=公司名稱&open=1 → 搜尋並直接打開那家的聯繫視窗
  const params = new URLSearchParams(location.search);
  if (/^[DUN]$/.test(params.get('ptype') || '')) state.ptypes.add(params.get('ptype'));
  if (params.get('q')) {
    state.q = params.get('q');
    document.getElementById('ps-q').value = state.q;
  }
  await load();
  if (params.get('open') === '1' && data && data.rows && data.rows.length) {
    const i = Math.max(0, data.rows.findIndex((r) => r.Name === state.q));
    openEdit(i);
  }
});
