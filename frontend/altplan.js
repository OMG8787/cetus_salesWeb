/**
 * altplan.js - 客戶替代方案建議（檔案製作）
 * ------------------------------------------------------------
 * 流程：① 輸入客戶原本要的型號 → 在產品資料表找（內部型號、原廠型號、備註都比對），找到就帶出可替代的自家產品
 *       ② 依產品類別列出要問客戶的應用問題（可複製問題清單貼給客戶），答案填回來
 *       ③ 加建議產品：對外名稱、說明、規格、圖片（上傳 / 拖曳 / Ctrl+V），圖片用「■ 遮蓋型號」蓋掉原廠型號再改寫
 *       ④ 結論 → 右邊即時預覽 → 列印 / 另存 PDF、下載 HTML（輸出前自動檢查有沒有洩漏原廠型號、供應商）
 * 草稿存在這台電腦的瀏覽器（draftstore.js，IndexedDB）。報告 HTML 由 altplan-render.js 產生。
 * ------------------------------------------------------------
 */

const AP_PREFIX = 'altplan_';
const AP_INDEX_KEY = 'altplan__index';
const AP_CATEGORIES = ['鏡頭', '相機', '光源', '調光器', '工業主機', '線材', '軟體包', '其他'];

/** 各類別預設的規格比較項目 */
const AP_SPEC_PRESETS = {
  鏡頭: ['倍率', '工作距離 (WD)', '物方解析度 / 分辨率', '景深', '適用感光元件', '接口', '畸變'],
  相機: ['解析度', '像素尺寸', '感光元件尺寸', '幀率 (fps)', '快門類型', '黑白 / 彩色', '介面'],
  光源: ['光源類型', '顏色 / 波長', '發光面尺寸', '工作距離', '電壓 / 功率', '控制方式'],
  調光器: ['通道數', '輸出電壓 / 電流', '控制方式', '觸發方式'],
  工業主機: ['CPU', '記憶體', '儲存', '擴充介面', '作業系統'],
  線材: ['長度', '接頭', '耐彎折', '規格'],
  軟體包: ['功能', '授權方式', '支援相機', '作業系統'],
  其他: ['規格'],
};

/** 要問客戶的應用問題：共通 + 各類別 */
const AP_QUESTIONS_COMMON = [
  '應用 / 檢測項目是什麼？（量測、瑕疵、定位、讀碼、計數…）',
  '待測物是什麼？（材質、尺寸、顏色、表面反光程度）',
  '需要看到的視野範圍（FOV）多大？',
  '最小要辨識的特徵或精度要求？',
  '生產速度？（每分鐘幾個 / 線速，待測物靜止還是移動中拍）',
  '安裝空間與工作距離有沒有限制？',
  '目前使用的設備與遇到的問題？為什麼想換？',
  '預計數量、預算與希望交期？',
];
const AP_QUESTIONS_BY_CAT = {
  鏡頭: ['搭配的相機型號 / 感光元件尺寸與像素大小？', '是否需要遠心鏡頭或同軸光？'],
  相機: ['需要黑白還是彩色？', '介面需求？（GigE / USB3 / CoaXPress / Camera Link）', '是否需要外部觸發？'],
  光源: ['目前的打光方式？（同軸、環形、背光、條形、穹頂）', '需要的顏色 / 波長？', '是否需要頻閃？'],
  調光器: ['要接幾個光源、每個光源的電壓 / 功率？', '需要外部觸發或通訊控制（RS232 / 乙太網）嗎？'],
  工業主機: ['要接幾台相機、什麼介面？', '使用的軟體與作業系統？'],
};

let apPlan = null;
let apCatalog = [];
let apDirty = false;
let apSaveTimer = null;
let apPreviewTimer = null;

const $ap = (id) => document.getElementById(id);

function apUid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function apToday() {
  return typeof localTodayStr === 'function' ? localTodayStr() : new Date().toISOString().slice(0, 10);
}

function apNewPlan() {
  const id = apUid();
  return {
    id,
    title: '客戶替代方案建議書',
    customer: '',
    project: '',
    date: apToday(),
    no: 'ALT-' + apToday().replace(/-/g, '') + '-' + id.slice(-3).toUpperCase(),
    author: (typeof currentUsername !== 'undefined' && currentUsername) || '',
    need: { model: '', brand: '', category: '', specs: [], note: '' },
    questions: [],
    recs: [],
    conclusion: '',
    footer: '本文件僅供貴公司評估使用，規格以實際出貨為準。',
  };
}

// ------------------------------------------------------------
// 草稿：清單（標題、客戶、更新時間）另存一份，打開時才讀整份
// ------------------------------------------------------------
async function apLoadIndex() {
  const list = await DraftStore.get(AP_INDEX_KEY);
  return Array.isArray(list) ? list : [];
}

async function apSave(silent) {
  if (!apPlan) return;
  clearTimeout(apSaveTimer);
  try {
    await DraftStore.set(AP_PREFIX + apPlan.id, apPlan);
    const list = (await apLoadIndex()).filter((x) => x.id !== apPlan.id);
    list.unshift({ id: apPlan.id, title: apPlan.title, customer: apPlan.customer, model: apPlan.need.model, at: new Date().toISOString() });
    await DraftStore.set(AP_INDEX_KEY, list.slice(0, 100));
    apDirty = false;
    $ap('ap-saved').textContent = '已自動儲存 ' + new Date().toTimeString().slice(0, 5);
    apRenderDrafts(list);
  } catch (e) {
    if (!silent) alert('草稿存不下（瀏覽器儲存空間不足，常見原因是圖片太大）。請先「下載 HTML」留存。');
  }
}

function apChanged() {
  apDirty = true;
  $ap('ap-saved').textContent = '未儲存…';
  clearTimeout(apSaveTimer);
  apSaveTimer = setTimeout(() => apSave(true), 900);
  clearTimeout(apPreviewTimer);
  apPreviewTimer = setTimeout(apRenderPreview, 250);
}

async function apRenderDrafts(list) {
  const items = list || (await apLoadIndex());
  const box = $ap('ap-drafts');
  box.innerHTML = items.length ? '' : '<div class="calc-hint">還沒有草稿</div>';
  items.forEach((d) => {
    const row = document.createElement('div');
    row.className = 'ap-draft' + (apPlan && apPlan.id === d.id ? ' active' : '');
    row.innerHTML = `<div class="ap-draft-t">${htmlEsc(d.customer || '（未填客戶）')}${d.model ? ' · ' + htmlEsc(d.model) : ''}</div><small>${htmlEsc((d.at || '').slice(0, 16).replace('T', ' '))}</small>`;
    row.onclick = () => apOpen(d.id);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn-mini';
    del.textContent = '✕';
    del.title = '刪除這份草稿';
    del.onclick = async (e) => {
      e.stopPropagation();
      if (!confirm(`要刪除「${d.customer || d.title}」這份草稿嗎？刪了無法復原。`)) return;
      await DraftStore.del(AP_PREFIX + d.id);
      const rest = (await apLoadIndex()).filter((x) => x.id !== d.id);
      await DraftStore.set(AP_INDEX_KEY, rest);
      if (apPlan && apPlan.id === d.id) apStart(apNewPlan());
      apRenderDrafts(rest);
    };
    row.appendChild(del);
    box.appendChild(row);
  });
}

async function apOpen(id) {
  if (apDirty) await apSave(true);
  const plan = await DraftStore.get(AP_PREFIX + id);
  if (!plan) return alert('找不到這份草稿');
  apStart(plan);
}

function apStart(plan) {
  apPlan = plan;
  apDirty = false;
  apFillForm();
  apRenderDrafts();
  apRenderPreview();
}

// ------------------------------------------------------------
// 表單 ↔ 資料
// ------------------------------------------------------------
const AP_FIELDS = [['ap-title', 'title'], ['ap-customer', 'customer'], ['ap-project', 'project'], ['ap-date', 'date'], ['ap-no', 'no'], ['ap-author', 'author'], ['ap-conclusion', 'conclusion'], ['ap-footer', 'footer']];
const AP_COLOR_FIELDS = [['ap-color-main', 'colorMain'], ['ap-color-th', 'colorTh'], ['ap-color-td', 'colorTd']];
const AP_NEED_FIELDS = [['ap-need-model', 'model'], ['ap-need-brand', 'brand'], ['ap-need-category', 'category'], ['ap-need-note', 'note']];

function apFillForm() {
  AP_FIELDS.forEach(([id, k]) => ($ap(id).value = apPlan[k] || ''));
  AP_NEED_FIELDS.forEach(([id, k]) => ($ap(id).value = apPlan.need[k] || ''));
  AP_COLOR_FIELDS.forEach(([id, k]) => ($ap(id).value = apPlan[k] || AP_COLOR_DEFAULTS[k]));
  $ap('ap-search-result').innerHTML = '';
  apRenderSpecs();
  apRenderQuestions();
  apRenderRecs();
}

function apBindForm() {
  AP_FIELDS.forEach(([id, k]) => $ap(id).addEventListener('input', (e) => { apPlan[k] = e.target.value; apChanged(); }));
  AP_NEED_FIELDS.forEach(([id, k]) => $ap(id).addEventListener('input', (e) => { apPlan.need[k] = e.target.value; apChanged(); }));
  AP_COLOR_FIELDS.forEach(([id, k]) => $ap(id).addEventListener('input', (e) => { apPlan[k] = e.target.value; apChanged(); }));
  $ap('ap-need-category').addEventListener('change', () => apApplyCategory(false));
  $ap('ap-need-model').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apSearchModel(); } });
  const cat = $ap('ap-need-category');
  cat.innerHTML = '<option value="">（選類別）</option>' + AP_CATEGORIES.map((c) => `<option>${c}</option>`).join('');
}

/** 報告顏色恢復預設 */
function apResetColors() {
  AP_COLOR_FIELDS.forEach(([id, k]) => { delete apPlan[k]; $ap(id).value = AP_COLOR_DEFAULTS[k]; });
  apChanged();
}

/** 選了類別：補上該類別的規格項目與問題（已經有的不重複加）；force = 使用者按按鈕重新套用 */
function apApplyCategory(force) {
  const cat = apPlan.need.category || '其他';
  const specs = apPlan.need.specs;
  (AP_SPEC_PRESETS[cat] || AP_SPEC_PRESETS['其他']).forEach((k) => {
    if (!specs.some((s) => s.k.trim() === k)) specs.push({ k, v: '' });
  });
  const qs = AP_QUESTIONS_COMMON.concat(AP_QUESTIONS_BY_CAT[cat] || []);
  qs.forEach((q) => {
    if (!apPlan.questions.some((x) => x.q === q)) apPlan.questions.push({ q, a: '', on: true });
  });
  if (force || specs.length || qs.length) {
    apRenderSpecs();
    apRenderQuestions();
    apRenderRecs();
    apChanged();
  }
}

// ------------------------------------------------------------
// ① 找客戶要的型號
// ------------------------------------------------------------
async function apLoadCatalog() {
  try {
    const cached = await getCachedAsync('products_all');
    if (cached) apCatalog = cached;
    const r = await callApi('searchProducts', { keyword: '' }, { silent: true });
    if (r && r.success) {
      apCatalog = r.products || [];
      setCached('products_all', apCatalog);
    }
  } catch (e) {
    // 沒有「產品與詢價」權限也能用：型號自己打
  }
  const dl = $ap('ap-model-list');
  dl.innerHTML = '';
  apCatalog.forEach((p) => {
    const o = document.createElement('option');
    o.value = p.InternalModel;
    o.label = [p.Category, p.Origin].filter(Boolean).join(' / ');
    dl.appendChild(o);
  });
  $ap('ap-catalog-info').textContent = apCatalog.length ? `產品資料表 ${apCatalog.length} 筆` : '（讀不到產品資料表，型號請自己輸入）';
}

const apNorm = (v) => String(v || '').toLowerCase().replace(/[\s\-_./]/g, '');

/** 依型號找產品：完全相符排前面，其次是包含；比對內部型號、原廠型號、備註 */
function apFindProducts(keyword) {
  const k = apNorm(keyword);
  if (!k) return [];
  const scored = [];
  apCatalog.forEach((p) => {
    const im = apNorm(p.InternalModel);
    const sm = apNorm(p.SupplierModel);
    let score = 0;
    let via = '';
    if (im === k) { score = 100; via = '內部型號'; }
    else if (sm && sm === k) { score = 95; via = '原廠型號相同'; }
    else if (im.indexOf(k) > -1 || (k.length >= 4 && k.indexOf(im) > -1 && im.length >= 4)) { score = 60; via = '內部型號相近'; }
    else if (sm && (sm.indexOf(k) > -1 || (k.length >= 4 && sm.length >= 4 && k.indexOf(sm) > -1))) { score = 55; via = '原廠型號相近'; }
    else if (apNorm(p.Notes).indexOf(k) > -1) { score = 30; via = '備註有提到'; }
    if (score) scored.push({ p, score, via });
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, 12);
}

function apSearchModel() {
  const kw = $ap('ap-need-model').value.trim();
  const box = $ap('ap-search-result');
  if (!kw) { box.innerHTML = '<div class="calc-hint">先輸入客戶原本使用或指定的型號</div>'; return; }
  const hits = apFindProducts(kw);
  const web = `<a href="https://www.google.com/search?q=${encodeURIComponent(kw + ' 規格 datasheet')}" target="_blank" rel="noopener">🌐 上網查「${htmlEsc(kw)}」規格</a>`;
  if (!hits.length) {
    box.innerHTML = `<div class="calc-hint">產品資料表裡沒有相符的型號。${web}，查到的規格填到下面「規格」；建議產品可以手動輸入。</div>`;
    return;
  }
  box.innerHTML = `<div class="calc-hint">找到 ${hits.length} 筆（原廠型號只在這裡給你看，不會出現在報告）。${web}</div>`;
  hits.forEach(({ p, via }) => {
    const row = document.createElement('div');
    row.className = 'ap-hit';
    const same = p.CompatibleGroup ? apCatalog.filter((x) => x.CompatibleGroup === p.CompatibleGroup && x.InternalModel !== p.InternalModel) : [];
    row.innerHTML = `<div><b>${htmlEsc(p.InternalModel)}</b> <span class="ap-tag">${htmlEsc(via)}</span>
      <small>${htmlEsc([p.Category, p.Origin, p.SupplierModel && '原廠：' + p.SupplierModel].filter(Boolean).join(' · '))}</small>
      ${p.Notes ? `<small class="ap-hit-note">${htmlEsc(p.Notes)}</small>` : ''}
      ${same.length ? `<small>同相容群組：${same.map((x) => htmlEsc(x.InternalModel)).join('、')}</small>` : ''}</div>`;
    const acts = document.createElement('div');
    acts.className = 'ap-hit-acts';
    const b1 = document.createElement('button');
    b1.type = 'button';
    b1.className = 'btn-mini';
    b1.textContent = '帶入類別';
    b1.title = '把這個產品的類別帶進「客戶需求」，自動列出規格項目與要問的問題';
    b1.onclick = () => {
      if (p.Category) { apPlan.need.category = AP_CATEGORIES.indexOf(p.Category) > -1 ? p.Category : '其他'; $ap('ap-need-category').value = apPlan.need.category; }
      apApplyCategory(true);
    };
    const b2 = document.createElement('button');
    b2.type = 'button';
    b2.className = 'btn-mini';
    b2.textContent = '＋ 加為建議產品';
    b2.onclick = () => apAddRec(p);
    acts.append(b1, b2);
    same.forEach((x) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn-mini';
      b.textContent = '＋ ' + x.InternalModel;
      b.title = '同相容群組的產品，加為建議產品';
      b.onclick = () => apAddRec(x);
      acts.appendChild(b);
    });
    row.appendChild(acts);
    box.appendChild(row);
  });
}

// ------------------------------------------------------------
// 規格項目（客戶原型號的值；建議產品的值在各自卡片裡填）
// ------------------------------------------------------------
function apRenderSpecs() {
  const box = $ap('ap-specs');
  box.innerHTML = '';
  apPlan.need.specs.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'ap-spec-row';
    const k = document.createElement('input');
    k.value = s.k;
    k.placeholder = '項目';
    k.className = 'ap-spec-k';
    k.oninput = () => { s.k = k.value; apChanged(); };
    k.onchange = () => apRenderRecs();
    const v = document.createElement('input');
    v.value = s.v;
    v.placeholder = '客戶原型號的規格';
    v.oninput = () => { s.v = v.value; apChanged(); };
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn-mini';
    del.textContent = '✕';
    del.onclick = () => { apPlan.need.specs.splice(i, 1); apRenderSpecs(); apRenderRecs(); apChanged(); };
    row.append(k, v, del);
    box.appendChild(row);
  });
}

function apAddSpec() {
  apPlan.need.specs.push({ k: '', v: '' });
  apRenderSpecs();
  apChanged();
  const ks = document.querySelectorAll('#ap-specs .ap-spec-k');
  if (ks.length) ks[ks.length - 1].focus();
}

// ------------------------------------------------------------
// ② 應用問題
// ------------------------------------------------------------
function apRenderQuestions() {
  const box = $ap('ap-questions');
  box.innerHTML = apPlan.questions.length ? '' : '<div class="calc-hint">選了客戶需求的「類別」會自動列出要問的問題，也可以自己加。</div>';
  apPlan.questions.forEach((q, i) => {
    const row = document.createElement('div');
    row.className = 'ap-q' + (q.on === false ? ' off' : '');
    const on = document.createElement('input');
    on.type = 'checkbox';
    on.checked = q.on !== false;
    on.title = '勾選＝放進報告（有填答案才會出現）';
    on.onchange = () => { q.on = on.checked; row.classList.toggle('off', !on.checked); apChanged(); };
    const qt = document.createElement('input');
    qt.className = 'ap-q-q';
    qt.value = q.q;
    qt.oninput = () => { q.q = qt.value; apChanged(); };
    const a = document.createElement('textarea');
    a.className = 'ap-q-a';
    a.rows = 1;
    a.placeholder = '客戶的回答';
    a.value = q.a || '';
    a.oninput = () => { q.a = a.value; apChanged(); };
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn-mini';
    del.textContent = '✕';
    del.onclick = () => { apPlan.questions.splice(i, 1); apRenderQuestions(); apChanged(); };
    row.append(on, qt, del, a);
    box.appendChild(row);
  });
}

function apAddQuestion() {
  apPlan.questions.push({ q: '', a: '', on: true });
  apRenderQuestions();
  const qs = document.querySelectorAll('#ap-questions .ap-q-q');
  if (qs.length) qs[qs.length - 1].focus();
}

/** 複製還沒有答案的問題，貼給客戶（LINE / Email） */
async function apCopyQuestions() {
  const qs = apPlan.questions.filter((q) => q.on !== false && q.q.trim() && !String(q.a || '').trim());
  if (!qs.length) return alert('目前沒有還沒回答的問題');
  const model = apPlan.need.model ? `關於您詢問的 ${apPlan.need.model}，` : '';
  const text = `您好，${model}為了幫您評估最合適的替代方案，想請教以下幾個問題：\n` + qs.map((q, i) => `${i + 1}. ${q.q}`).join('\n') + '\n\n麻煩您回覆，謝謝！';
  try {
    await navigator.clipboard.writeText(text);
    alert(`已複製 ${qs.length} 個問題，可以直接貼到 LINE 或 Email 給客戶。`);
  } catch (e) {
    prompt('請手動複製以下文字：', text);
  }
}

// ------------------------------------------------------------
// ③ 建議產品（卡片）
// ------------------------------------------------------------
function apAddRec(product) {
  const rec = { id: apUid(), model: product ? product.InternalModel : '', display: '', reason: '', specs: {}, images: [] };
  apPlan.recs.push(rec);
  apRenderRecs();
  apChanged();
  const cards = document.querySelectorAll('#ap-recs .ap-rec-card');
  if (cards.length) cards[cards.length - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function apSpecKeysForEdit() {
  const keys = [];
  apPlan.need.specs.forEach((s) => { const k = s.k.trim(); if (k && keys.indexOf(k) < 0) keys.push(k); });
  return keys;
}

function apRenderRecs() {
  const box = $ap('ap-recs');
  box.innerHTML = apPlan.recs.length ? '' : '<div class="calc-hint">從上面的搜尋結果按「＋ 加為建議產品」，或按下面的「＋ 新增建議產品」自己填。</div>';
  apPlan.recs.forEach((rec, i) => box.appendChild(apRecCard(rec, i)));
}

function apField(label, input) {
  const l = document.createElement('label');
  l.className = 'ap-field';
  l.append(label, input);
  return l;
}

function apRecCard(rec, i) {
  const card = document.createElement('div');
  card.className = 'ap-rec-card';
  const head = document.createElement('div');
  head.className = 'ap-rec-head';
  head.innerHTML = `<b>方案 ${i + 1}</b>`;
  const mv = (d) => {
    const j = i + d;
    if (j < 0 || j >= apPlan.recs.length) return;
    [apPlan.recs[i], apPlan.recs[j]] = [apPlan.recs[j], apPlan.recs[i]];
    apRenderRecs();
    apChanged();
  };
  [['↑', () => mv(-1)], ['↓', () => mv(1)], ['🗑 刪除', () => { if (confirm(`刪除方案 ${i + 1}（含圖片）？`)) { apPlan.recs.splice(i, 1); apRenderRecs(); apChanged(); } }]].forEach(([t, fn]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-mini';
    b.textContent = t;
    b.onclick = fn;
    head.appendChild(b);
  });
  card.appendChild(head);

  const model = document.createElement('input');
  model.setAttribute('list', 'ap-model-list');
  model.value = rec.model;
  model.placeholder = '內部型號（從清單選或自己打）';
  model.oninput = () => { rec.model = model.value; apChanged(); };
  const display = document.createElement('input');
  display.value = rec.display;
  display.placeholder = '留空＝顯示內部型號';
  display.oninput = () => { rec.display = display.value; apChanged(); };
  const grid = document.createElement('div');
  grid.className = 'ap-grid2';
  grid.append(apField('型號', model), apField('報告上顯示的名稱', display));
  card.appendChild(grid);

  const reason = document.createElement('textarea');
  reason.rows = 3;
  reason.value = rec.reason;
  reason.placeholder = '為什麼建議這個：相容性、優點、價格 / 交期優勢、需要注意的差異…';
  reason.oninput = () => { rec.reason = reason.value; apChanged(); };
  card.appendChild(apField('建議說明', reason));

  const keys = apSpecKeysForEdit();
  if (keys.length) {
    const sp = document.createElement('div');
    sp.className = 'ap-rec-specs';
    keys.forEach((k) => {
      const inp = document.createElement('input');
      inp.value = (rec.specs || {})[k] || '';
      inp.placeholder = ((apPlan.need.specs.find((s) => s.k.trim() === k) || {}).v || '') ? '客戶原型號：' + apPlan.need.specs.find((s) => s.k.trim() === k).v : '';
      inp.oninput = () => { rec.specs = rec.specs || {}; rec.specs[k] = inp.value; apChanged(); };
      sp.appendChild(apField(k, inp));
    });
    const t = document.createElement('div');
    t.className = 'ap-sub-title';
    t.textContent = '規格（跟客戶原型號比較）';
    card.append(t, sp);
  }

  card.appendChild(apImageBox(rec));
  return card;
}

// ---------- 圖片：上傳 / 拖曳 / 貼上，塗改型號 ----------
function apResizeImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(fr.error);
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('圖片讀不出來'));
      img.onload = () => {
        const max = 1800;
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        if (k === 1 && fr.result.length < 1.5e6) return resolve(fr.result);
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(/png/i.test(file.type) ? 'image/png' : 'image/jpeg', 0.9));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

async function apAddImages(rec, files) {
  const list = Array.from(files || []).filter((f) => /^image\//.test(f.type));
  if (!list.length) return;
  for (const f of list) {
    try {
      rec.images.push({ src: await apResizeImage(f), annot: null, cap: '', noModel: false });
    } catch (e) {
      alert(`「${f.name || '圖片'}」讀取失敗：${e.message}`);
    }
  }
  apRenderRecs();
  apChanged();
  // 加完第一張就直接打開塗改，提醒先蓋掉原廠型號
  const last = rec.images[rec.images.length - list.length];
  if (last && confirm('圖片已加入。要現在打開「塗改 / 標註」把原廠型號蓋掉嗎？')) apAnnotate(rec, last);
}

async function apAnnotate(rec, img) {
  if (typeof openImageAnnotator !== 'function') return alert('標註工具載入失敗，請重新整理頁面');
  const r = await openImageAnnotator({ src: img.src, annot: img.annot, startTool: 'cover', coverText: rec.display || rec.model || '', okLabel: '套用' });
  if (!r) return;
  img.src = r.src;
  img.annot = r.annot;
  apRenderRecs();
  apChanged();
}

function apImageBox(rec) {
  const wrap = document.createElement('div');
  wrap.className = 'ap-imgbox';
  wrap.tabIndex = 0;
  wrap.title = '點這裡後可以 Ctrl+V 貼上截圖，也可以把圖片拖進來';
  const t = document.createElement('div');
  t.className = 'ap-sub-title';
  t.textContent = '產品圖片 / 規格圖（上傳、拖曳或點這區後 Ctrl+V 貼上）';
  wrap.appendChild(t);

  const list = document.createElement('div');
  list.className = 'ap-imgs';
  rec.images.forEach((img, j) => {
    const it = document.createElement('div');
    it.className = 'ap-img';
    const covered = apImageCovered(img);
    const pic = document.createElement('img');
    pic.src = img.src;
    pic.title = '雙擊開啟塗改 / 標註';
    pic.ondblclick = () => apAnnotate(rec, img);
    const badge = document.createElement('div');
    badge.className = 'ap-img-state ' + (covered ? 'ok' : img.noModel ? 'ok' : 'warn');
    badge.textContent = covered ? '✔ 已遮蓋型號' : img.noModel ? '✔ 圖上沒有型號' : '⚠ 還沒遮蓋型號';
    const cap = document.createElement('input');
    cap.placeholder = '圖說（選填）';
    cap.value = img.cap || '';
    cap.oninput = () => { img.cap = cap.value; apChanged(); };
    const acts = document.createElement('div');
    acts.className = 'ap-img-acts';
    const ed = document.createElement('button');
    ed.type = 'button';
    ed.className = 'btn-mini';
    ed.textContent = '✏ 塗改 / 標註';
    ed.onclick = () => apAnnotate(rec, img);
    const nm = document.createElement('label');
    nm.className = 'ap-nomodel';
    nm.innerHTML = '<input type="checkbox"> 圖上沒有型號';
    nm.firstChild.checked = !!img.noModel;
    nm.firstChild.onchange = (e) => { img.noModel = e.target.checked; apRenderRecs(); apChanged(); };
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn-mini';
    del.textContent = '🗑';
    del.title = '刪除這張圖';
    del.onclick = () => { rec.images.splice(j, 1); apRenderRecs(); apChanged(); };
    acts.append(ed, del);
    it.append(pic, badge, cap, acts);
    if (!covered) it.appendChild(nm);
    list.appendChild(it);
  });
  wrap.appendChild(list);

  const file = document.createElement('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.multiple = true;
  file.style.display = 'none';
  file.onchange = () => { apAddImages(rec, file.files); file.value = ''; };
  const up = document.createElement('button');
  up.type = 'button';
  up.className = 'btn-secondary';
  up.textContent = '🖼 上傳圖片';
  up.onclick = () => file.click();
  wrap.append(file, up);

  wrap.addEventListener('paste', (e) => {
    const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
    if (files.length) { e.preventDefault(); apAddImages(rec, files); }
  });
  wrap.addEventListener('dragover', (e) => { e.preventDefault(); wrap.classList.add('drag'); });
  wrap.addEventListener('dragleave', () => wrap.classList.remove('drag'));
  wrap.addEventListener('drop', (e) => {
    e.preventDefault();
    wrap.classList.remove('drag');
    apAddImages(rec, e.dataTransfer && e.dataTransfer.files);
  });
  return wrap;
}

// ------------------------------------------------------------
// 預覽與輸出
// ------------------------------------------------------------
function apRenderPreview() {
  if (!apPlan) return;
  $ap('ap-preview').innerHTML = apBuildBody(apPlan);
  const { leaks, uncovered } = apLeakCheck(apPlan, apCatalog);
  const warn = [];
  if (leaks.length) warn.push(`報告文字出現原廠型號 / 供應商：${leaks.map(htmlEsc).join('、')}`);
  if (uncovered.length) warn.push(`${uncovered.length} 張圖還沒遮蓋型號`);
  const w = $ap('ap-warn');
  w.style.display = warn.length ? '' : 'none';
  w.innerHTML = warn.length ? '⚠ ' + warn.join('；') : '';
}

function apDoPrint() {
  if (!apConfirmSafe(apPlan, apCatalog)) return;
  apPrint(apPlan);
}

function apDoDownload() {
  if (!apConfirmSafe(apPlan, apCatalog)) return;
  apDownload(apPlan);
}

/**
 * 編排正式建議書：轉成評估報告編輯器的區塊（標題、浮水印、頁首頁尾、分頁線、區塊自由增刪改）。
 * 已經編排過的，問要「打開上次編排的」還是「用目前資料重新產生」。
 */
async function apOpenFormal() {
  if (!apPlan) return;
  await apSave(true);
  const key = 'evalreport_替代方案_' + apPlan.id;
  const old = await DraftStore.get(key);
  if (old && old.blocks && !confirm('這份已經編排過正式建議書。\n\n按「確定」＝打開上次編排的（保留在編輯器裡改過的版面與文字）\n按「取消」＝用目前的資料重新產生（編輯器裡改過的會被蓋掉）')) {
    if (!confirm('確定要用目前的資料重新產生正式建議書嗎？編輯器裡改過的版面與文字會被蓋掉。')) return;
  } else if (old && old.blocks) {
    location.href = 'evalreport.html?altplan=' + encodeURIComponent(apPlan.id);
    return;
  }
  try {
    await DraftStore.set(key, apToReport(apPlan, apCatalog));
  } catch (e) {
    return alert('存不下正式建議書（瀏覽器儲存空間不足，常見原因是圖片太大）');
  }
  location.href = 'evalreport.html?altplan=' + encodeURIComponent(apPlan.id);
}

async function apNew() {
  if (apDirty) await apSave(true);
  apStart(apNewPlan());
  $ap('ap-customer').focus();
}

function apInitStyle() {
  const s = document.createElement('style');
  s.textContent = AP_DOC_CSS;
  document.head.appendChild(s);
}

window.addEventListener('beforeunload', (e) => {
  if (apDirty) {
    apSave(true);
    e.preventDefault();
    e.returnValue = '';
  }
});

(async function apInit() {
  apInitStyle();
  apBindForm();
  const list = await apLoadIndex();
  // 從正式建議書按「← 回替代方案資料」回來時，網址帶 ?id= 指定要打開哪一份
  const wantId = new URL(location.href).searchParams.get('id');
  const want = wantId && (await DraftStore.get(AP_PREFIX + wantId));
  const last = want || (list[0] && (await DraftStore.get(AP_PREFIX + list[0].id)));
  apStart(last || apNewPlan());
  apLoadCatalog();
})();
