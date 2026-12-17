/**
 * 發文管理：每個帳號自己的發文網站按鈕、文章（預計主題 → 草稿 → 已排定 → 已發文）、SEO / GEO / AEO、共同設定、給 AI 的提示詞。
 * 資料都綁在登入帳號（伺服器用 Owner 過濾），別的帳號看不到。
 */
let psSites = [];
let psPosts = [];
let psCfg = {};
let psTab = 'idea';
let psEdit = null; // 正在編輯的文章（新增時是 {}）

const PS_TABS = [
  ['idea', '預計主題'],
  ['draft', '未發文草稿'],
  ['scheduled', '已排定'],
  ['posted', '已發文'],
  ['all', '全部'],
];
const PS_STATUS_TEXT = { idea: '預計主題', draft: '草稿', scheduled: '已排定', posted: '已發文' };

function psEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const $p = (id) => document.getElementById(id);

async function loadPosts() {
  const r = await callApi('postGetAll', {}, { silent: true });
  if (!r || !r.success) {
    $p('ps-list').innerHTML = `<span class="calc-hint">${psEsc((r && r.message) || '讀取失敗')}</span>`;
    return;
  }
  psSites = r.sites || [];
  psPosts = r.posts || [];
  psCfg = r.config || {};
  renderSites();
  renderTabs();
  renderPosts();
  fillCfg();
}

// ---- 發文網站按鈕 ----
function renderSites() {
  const box = $p('ps-site-btns');
  box.innerHTML = psSites.length
    ? psSites.map((s) => `<a href="${psEsc(s.url)}" target="_blank" rel="noopener noreferrer" title="${psEsc(s.url)}">${psEsc(s.name)} ↗</a>`).join('')
    : '<span class="calc-hint">還沒有網站按鈕，按「管理網站」新增（例如 Threads、Facebook 粉專、部落格後台）。</span>';
  $p('ps-site-list').innerHTML = psSites
    .map((s) => `<div class="pst-row" style="margin-bottom:4px;"><b>${psEsc(s.name)}</b> <span class="calc-hint">${psEsc(s.url)}</span> <button class="btn-mini" style="background:#c0392b;" onclick="deleteSite(${s.id})">刪除</button></div>`)
    .join('');
}

function toggleSiteEditor() {
  const el = $p('ps-site-editor');
  el.style.display = el.style.display === 'none' ? '' : 'none';
}

async function saveSite() {
  const name = $p('ps-site-name').value.trim();
  const url = $p('ps-site-url').value.trim();
  if (!name || !url) return alert('按鈕名稱和網址都要填');
  const r = await callApi('postSiteSave', { name, url });
  if (!r.success) return alert(r.message);
  $p('ps-site-name').value = '';
  $p('ps-site-url').value = '';
  psSites = r.sites || [];
  renderSites();
}

async function deleteSite(id) {
  const s = psSites.find((x) => x.id === id);
  if (!confirm(`刪除網站按鈕「${s ? s.name : id}」？`)) return;
  const r = await callApi('postSiteDelete', { id });
  if (!r.success) return alert(r.message);
  psSites = r.sites || [];
  renderSites();
}

// ---- 文章列表 ----
function renderTabs() {
  const count = (k) => (k === 'all' ? psPosts.length : psPosts.filter((p) => p.status === k).length);
  $p('ps-tabs').innerHTML = PS_TABS.map(([k, t]) => `<button class="${psTab === k ? 'on' : ''}" onclick="psSetTab('${k}')">${t}（${count(k)}）</button>`).join('');
}

function psSetTab(k) {
  psTab = k;
  renderTabs();
  renderPosts();
}

function siteNames(ids) {
  return (ids || []).map((id) => (psSites.find((s) => s.id === id) || {}).name).filter(Boolean);
}

function renderPosts() {
  const q = ($p('ps-q').value || '').trim().toLowerCase();
  let list = psPosts.filter((p) => psTab === 'all' || p.status === psTab);
  if (q) list = list.filter((p) => [p.topic, p.title, p.content, p.keywords].join(' ').toLowerCase().includes(q));
  if (psTab === 'scheduled' || psTab === 'idea') list.sort((a, b) => String(a.planAt || '9999').localeCompare(String(b.planAt || '9999')));
  if (!list.length) {
    $p('ps-list').innerHTML = '<span class="calc-hint">沒有符合的文章。</span>';
    return;
  }
  $p('ps-list').innerHTML = list
    .map((p) => {
      const sites = siteNames(p.sites).map((n) => `<span class="chip">${psEsc(n)}</span>`).join('');
      const when = p.status === 'posted' ? `已發：${psEsc(p.postedAt)}` : p.planAt ? `預計：${psEsc(p.planAt)}` : '未排時間';
      const preview = p.content ? psEsc(p.content.slice(0, 120)) + (p.content.length > 120 ? '…' : '') : '<span class="calc-hint">（還沒有內容）</span>';
      return `<div class="pst-item">
        <div><b>${psEsc(p.title || p.topic || '（沒有標題）')}</b> <span class="chip">${PS_STATUS_TEXT[p.status] || p.status}</span>${p.source === 'api' ? '<span class="chip" title="由 AI 用 API 傳入">🤖 API</span>' : ''}</div>
        <div class="meta">${p.title && p.topic ? '主題：' + psEsc(p.topic) + '｜' : ''}${when}${sites ? '｜' + sites : ''}${p.keywords ? '｜關鍵字：' + psEsc(p.keywords) : ''}</div>
        <div style="font-size:13px;margin-top:4px;">${preview}</div>
        <div style="margin-top:4px;"><button class="btn-mini" onclick="openPost(${p.id})">編輯</button>
        ${p.postedUrl ? `<a class="btn-mini" href="${psEsc(p.postedUrl)}" target="_blank" rel="noopener noreferrer">看貼文 ↗</a>` : ''}
        ${(p.sites || []).map((id) => psSites.find((s) => s.id === id)).filter(Boolean).map((s) => `<a class="btn-mini" href="${psEsc(s.url)}" target="_blank" rel="noopener noreferrer">去 ${psEsc(s.name)} 發文 ↗</a>`).join(' ')}</div>
      </div>`;
    })
    .join('');
}

// ---- 編輯 ----
function toLocalInput(s) {
  const m = String(s || '').match(/^(\d{4}-\d{2}-\d{2})(?: (\d{2}:\d{2}))?/);
  return m ? m[1] + 'T' + (m[2] || '09:00') : '';
}

function openPost(id) {
  psEdit = id ? psPosts.find((p) => p.id === id) : { status: psTab === 'all' ? 'idea' : psTab, sites: [], faq: [] };
  if (!psEdit) return;
  $p('pe-title').textContent = id ? '編輯文章' : '新增';
  $p('pe-topic').value = psEdit.topic || '';
  $p('pe-ttl').value = psEdit.title || '';
  $p('pe-status').value = psEdit.status || 'idea';
  $p('pe-plan').value = toLocalInput(psEdit.planAt);
  $p('pe-content').value = psEdit.content || '';
  $p('pe-keywords').value = psEdit.keywords || '';
  $p('pe-slug').value = psEdit.slug || '';
  $p('pe-metatitle').value = psEdit.metaTitle || '';
  $p('pe-metadesc').value = psEdit.metaDesc || '';
  $p('pe-geo').value = psEdit.geoNotes || '';
  $p('pe-faq').value = (psEdit.faq || []).map((f) => f.q + '｜' + f.a).join('\n');
  $p('pe-posturl').value = psEdit.postedUrl || '';
  $p('pe-notes').value = psEdit.notes || '';
  $p('pe-sites').innerHTML = psSites.length
    ? psSites.map((s) => `<label class="inline-check"><input type="checkbox" value="${s.id}" ${(psEdit.sites || []).includes(s.id) ? 'checked' : ''} /> ${psEsc(s.name)}</label>`).join(' ')
    : '<span class="calc-hint">（先在上面「管理網站」新增發文網站）</span>';
  $p('pe-del').style.display = id ? '' : 'none';
  $p('pe-msg').textContent = '';
  updateCount();
  $p('ps-modal').style.display = 'flex';
}

function closePost() {
  $p('ps-modal').style.display = 'none';
  psEdit = null;
}

function updateCount() {
  $p('pe-count').textContent = `內文 ${($p('pe-content').value || '').length} 字`;
}

function readPost() {
  const faq = $p('pe-faq')
    .value.split('\n')
    .map((l) => l.split(/[｜|]/))
    .filter((x) => x.length >= 2 && x[0].trim() && x.slice(1).join('｜').trim())
    .map((x) => ({ q: x[0].trim(), a: x.slice(1).join('｜').trim() }));
  return {
    id: psEdit && psEdit.id ? psEdit.id : 0,
    topic: $p('pe-topic').value.trim(),
    title: $p('pe-ttl').value.trim(),
    status: $p('pe-status').value,
    planAt: $p('pe-plan').value.replace('T', ' '),
    content: $p('pe-content').value,
    sites: [...$p('pe-sites').querySelectorAll('input:checked')].map((c) => Number(c.value)),
    keywords: $p('pe-keywords').value.trim(),
    slug: $p('pe-slug').value.trim(),
    metaTitle: $p('pe-metatitle').value.trim(),
    metaDesc: $p('pe-metadesc').value.trim(),
    geoNotes: $p('pe-geo').value.trim(),
    faq,
    postedUrl: $p('pe-posturl').value.trim(),
    notes: $p('pe-notes').value.trim(),
  };
}

async function savePost(extra) {
  const post = Object.assign(readPost(), extra || {});
  if (post.status === 'idea' && post.content.trim()) post.status = post.planAt ? 'scheduled' : 'draft'; // 有內容就不是「只有主題」了
  const r = await callApi('postSave', { post });
  if (!r.success) {
    $p('pe-msg').textContent = r.message;
    return false;
  }
  closePost();
  await loadPosts();
  return true;
}

function markPosted() {
  savePost({ status: 'posted' });
}

async function deletePost() {
  if (!psEdit || !psEdit.id) return;
  if (!confirm('刪除這篇？刪除後無法復原。')) return;
  const r = await callApi('postDelete', { id: psEdit.id });
  if (!r.success) return alert(r.message);
  closePost();
  loadPosts();
}

function applyCommon() {
  const el = $p('pe-content');
  const add = [psCfg.common, psCfg.ending, psCfg.hashtags].filter((x) => x && !el.value.includes(x));
  if (!add.length) return alert('共同內容、結尾詞都已經在內文裡了（或還沒設定）');
  el.value = (el.value.trim() ? el.value.trim() + '\n\n' : '') + add.join('\n\n');
  updateCount();
}

// ---- 共同設定 ----
const PS_CFG_KEYS = ['common', 'ending', 'hashtags', 'seo', 'geo', 'aeo', 'ai'];

function fillCfg() {
  PS_CFG_KEYS.forEach((k) => ($p('pc-' + k).value = psCfg[k] || ''));
}

async function saveCfg() {
  const config = {};
  PS_CFG_KEYS.forEach((k) => (config[k] = $p('pc-' + k).value));
  const r = await callApi('postCfgSave', { config });
  if (!r.success) return alert(r.message);
  psCfg = r.config;
  alert('已儲存共同設定');
}

// ---- 給 AI 的提示詞 ----
async function loadBrief() {
  const r = await callApi('postBrief', {});
  if (!r.success) return alert(r.message);
  $p('ps-brief').value = r.prompt;
}

function copyText(id) {
  const t = $p(id).value;
  if (!t) return alert('沒有內容可以複製');
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => alert('已複製'), () => prompt('請手動複製：', t));
  else prompt('請手動複製：', t);
}

window.refreshPageData = () => loadPosts();

window.addEventListener('DOMContentLoaded', async () => {
  if (!(await ensureAuth())) return;
  renderHeaderUser();
  applyAdminOnlyVisibility();
  $p('pe-content').addEventListener('input', updateCount);
  await loadPosts();
});
