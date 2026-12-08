/**
 * evalreport-altplan.js - 評估報告編輯器的「客戶替代方案建議書」模式（evalreport.html?altplan=<id>）
 * ------------------------------------------------------------
 * 同一個編輯器（標題、浮水印、頁首頁尾、分頁線、區塊自由增刪改），左邊多一個「🔎 替代方案工具」：
 *   ① 找客戶原本使用 / 指定的型號（比對產品資料表的內部型號、原廠型號、備註、相容群組）
 *   ② 依類別帶入規格項目（需求規格表、規格比較表）與要問客戶的問題（應用問答表），可複製沒回答的問題
 *   ③ 加建議方案：新增方案表格＋圖片區，規格比較表多一欄；圖片標註預設用「■ 遮蓋型號」
 * 下載 / 列印前檢查：文字有沒有出現原廠型號 / 供應商、圖片有沒有遮蓋過型號。
 *
 * 草稿：evalreport_替代方案_<id>（DraftStore），清單：altplan__index。
 * 舊版 altplan.html 的草稿（altplan_<id>）第一次打開時用 apToReport()（altplan-render.js）轉過來。
 * 程式找區塊靠 block.apRole：apNeed（需求規格表）、apQA（應用問答）、apRec / apRecImg（方案表格 / 圖片）、apCompare（規格比較）。
 * ------------------------------------------------------------
 */

const ALTPLAN_KEY_PREFIX = '替代方案_';
const AP_INDEX_KEY = 'altplan__index';
const AP_OLD_PREFIX = 'altplan_';
const AP_CATEGORIES = ['鏡頭', '相機', '光源', '調光器', '工業主機', '線材', '軟體包', '其他'];

/** 各類別預設的規格項目 */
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

const AP_NEED_MODEL_KEY = '原使用 / 指定型號';

function apUid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

const apNorm = (v) => String(v || '').toLowerCase().replace(/[\s\-_./]/g, '');

// ------------------------------------------------------------
// 模式切換與草稿清單
// ------------------------------------------------------------
function setAltplanMode(on) {
  document.body.classList.toggle('er-altplan-mode', !!on);
  $('er-page-title').textContent = on ? '客戶替代方案建議書' : '評估報告編輯器';
  document.title = (on ? '客戶替代方案建議' : '評估報告編輯器') + ' - AOI 業務系統';
  // 導覽列「檔案製作」裡亮起對應的項目
  document.querySelectorAll('.nav-dropdown .tab-btn').forEach((btn) => {
    const go = btn.getAttribute('onclick') || '';
    if (/evalreport\.html\?altplan/.test(go)) btn.classList.toggle('active', !!on);
    else if (/evalreport\.html'/.test(go)) btn.classList.toggle('active', !on);
  });
  if (!on && $('er-panel-aptools').style.display !== 'none') switchEditorTab('content');
}

/** 切換到案件 / 自由製作時，網址上的 altplan 參數要拿掉 */
function clearAltplanParam(url) {
  url.searchParams.delete('altplan');
  setAltplanMode(false);
}

async function apLoadIndex() {
  const list = await DraftStore.get(AP_INDEX_KEY);
  return Array.isArray(list) ? list : [];
}

/** 存草稿時更新清單（標題、客戶、客戶型號、時間） */
async function apUpdateIndex() {
  if (!report || !report.altplanId) return;
  const list = (await apLoadIndex()).filter((x) => x.id !== report.altplanId);
  list.unshift({ id: report.altplanId, title: report.theme.title, customer: apNeedValue('客戶名稱'), model: apNeedValue(AP_NEED_MODEL_KEY), at: new Date().toISOString() });
  await DraftStore.set(AP_INDEX_KEY, list.slice(0, 100));
  apRenderList(list);
}

async function apRenderList(list) {
  const items = list || (await apLoadIndex());
  const sel = $('er-ap-list');
  sel.innerHTML = '';
  items.forEach((d) => {
    const label = `${d.customer || '（未填客戶）'}${d.model ? '・' + d.model : ''}｜${String(d.at || '').slice(0, 10)}`;
    sel.append(el('option', { value: d.id, text: label }));
  });
  if (report && report.altplanId) sel.value = report.altplanId;
}

// ------------------------------------------------------------
// 新建議書範本
// ------------------------------------------------------------
function newAltplanReport(id) {
  const d = todayStr();
  const heading = (text) => ({ id: newId(), type: 'heading', text });
  return {
    caseId: '',
    altplanId: id,
    theme: Object.assign(defaultTheme(), {
      title: '客戶替代方案建議書',
      footerText: '本文件為 鑫堡股份有限公司 客戶替代方案建議書\n本文件僅供貴公司評估使用，規格以實際出貨為準。',
      coverNote: '本建議書內容僅供評估參考，規格以實際出貨為準',
    }),
    meta: { reportNo: `ALT-${d.replace(/-/g, '')}-${id.slice(-3).toUpperCase()}`, date: d, author: sessionStorage.getItem('displayName') || currentUsername || '', version: 'V1.0' },
    blocks: [
      heading('客戶需求'),
      { id: newId(), type: 'table', apRole: 'apNeed', title: '需求規格', badge: '', rows: [{ k: '客戶名稱', v: '' }, { k: '專案', v: '' }, { k: AP_NEED_MODEL_KEY, v: '' }, { k: '品牌', v: '' }, { k: '類別', v: '' }] },
      heading('應用需求確認'),
      { id: newId(), type: 'grid', apRole: 'apQA', title: '', badge: '', head: ['確認項目', '客戶回覆'], rows: AP_QUESTIONS_COMMON.map((q) => [q, '']) },
      heading('建議替代方案'),
      heading('規格比較'),
      { id: newId(), type: 'grid', apRole: 'apCompare', title: '', badge: '', head: ['項目', '客戶原型號'], rows: [] },
      heading('結論與建議'),
      { id: newId(), type: 'callout', variant: 'conclusion', title: '建議結論', html: '' },
    ],
  };
}

// ------------------------------------------------------------
// 載入 / 切換 / 新增 / 刪除
// ------------------------------------------------------------
/** id 空白或 'last'：打開最近一份，沒有就開新的 */
async function loadAltplan(idArg) {
  if (report && report.altplanId) {
    clearTimeout(saveTimer);
    await saveDraft();
  }
  let id = idArg && idArg !== 'last' ? idArg : '';
  if (!id) {
    const list = await apLoadIndex();
    id = list[0] ? list[0].id : apUid();
  }
  let draft = await DraftStore.get(DRAFT_PREFIX + ALTPLAN_KEY_PREFIX + id);
  if (!draft || !draft.blocks) {
    const old = await DraftStore.get(AP_OLD_PREFIX + id); // 舊版替代方案頁的草稿
    draft = old ? apToReport(old, productCatalog) : newAltplanReport(id);
  }
  caseData = null;
  report = draft;
  report.altplanId = id;
  report.theme = Object.assign(defaultTheme(), report.theme);
  activeBlockId = null;
  collapsed.clear();
  setAltplanMode(true);
  const url = new URL(location.href);
  url.searchParams.delete('caseId');
  url.searchParams.set('altplan', id);
  history.replaceState(null, '', url);
  $('er-case').value = '';
  $('ap-category').innerHTML = '<option value="">（選類別）</option>' + AP_CATEGORIES.map((c) => `<option>${c}</option>`).join('');
  $('ap-category').value = AP_CATEGORIES.indexOf(apNeedValue('類別')) > -1 ? apNeedValue('類別') : '';
  $('ap-need-model').value = apNeedValue(AP_NEED_MODEL_KEY);
  $('ap-search-result').innerHTML = '';
  fillBrandPanel();
  renderBlocks();
  renderPreview();
  await saveDraft();
  $('er-save-status').textContent = '客戶替代方案建議書（草稿自動存在這台電腦）';
}

async function apSwitchDraft(id) {
  if (id && (!report || id !== report.altplanId)) await loadAltplan(id);
}

async function apNewDraft() {
  await loadAltplan(apUid());
  switchEditorTab('aptools');
  $('ap-need-model').focus();
}

async function apDeleteDraft() {
  if (!report || !report.altplanId) return;
  const name = apNeedValue('客戶名稱') || report.theme.title;
  if (!confirm(`要刪除「${name}」這份建議書嗎？刪了無法復原。`)) return;
  clearTimeout(saveTimer);
  const id = report.altplanId;
  await DraftStore.del(DRAFT_PREFIX + ALTPLAN_KEY_PREFIX + id);
  await DraftStore.del(AP_OLD_PREFIX + id);
  const rest = (await apLoadIndex()).filter((x) => x.id !== id);
  await DraftStore.set(AP_INDEX_KEY, rest);
  report = null;
  await loadAltplan(rest[0] ? rest[0].id : apUid());
}

// ------------------------------------------------------------
// 找區塊、讀寫「需求規格」表
// ------------------------------------------------------------
function apBlock(role) {
  return report.blocks.find((b) => b.apRole === role);
}

function apBlocks(role) {
  return report.blocks.filter((b) => b.apRole === role);
}

function apNeedValue(k) {
  const t = report && apBlock('apNeed');
  const r = t && (t.rows || []).find((x) => String(x.k || '').trim() === k);
  return r ? String(r.v || '').trim() : k === '客戶名稱' ? report && report.altplanCustomer || '' : '';
}

/** 找標題文字含 text 的章節；找不到就回 -1 */
function apHeadingIndex(text) {
  return report.blocks.findIndex((b) => b.type === 'heading' && String(b.text || '').indexOf(text) > -1);
}

/** 需要的表不見了（使用者刪掉）就重建，放在對應章節後面（章節也沒了就放最後） */
function apEnsure(role) {
  let b = apBlock(role);
  if (b) return b;
  if (role === 'apNeed') b = { id: newId(), type: 'table', apRole: 'apNeed', title: '需求規格', badge: '', rows: [] };
  else if (role === 'apQA') b = { id: newId(), type: 'grid', apRole: 'apQA', title: '', badge: '', head: ['確認項目', '客戶回覆'], rows: [] };
  else b = { id: newId(), type: 'grid', apRole: 'apCompare', title: '', badge: '', head: ['項目', '客戶原型號'].concat(apBlocks('apRec').map((r) => [r.badge, r.title].filter(Boolean).join('\n'))), rows: [] };
  const h = apHeadingIndex({ apNeed: '客戶需求', apQA: '應用', apCompare: '規格比較' }[role]);
  report.blocks.splice(h >= 0 ? h + 1 : report.blocks.length, 0, b);
  return b;
}

function apSetNeed(k, v) {
  const t = apEnsure('apNeed');
  let r = t.rows.find((x) => String(x.k || '').trim() === k);
  if (!r) {
    r = { k, v: '' };
    t.rows.push(r);
  }
  r.v = v;
}

// ------------------------------------------------------------
// ① 找客戶型號
// ------------------------------------------------------------
function apFindProducts(keyword) {
  const k = apNorm(keyword);
  if (!k) return [];
  const scored = [];
  (productCatalog || []).forEach((p) => {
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
  const kw = $('ap-need-model').value.trim();
  const box = $('ap-search-result');
  box.innerHTML = '';
  if (!kw) return box.append(el('div', { class: 'calc-hint', text: '先輸入客戶原本使用或指定的型號' }));
  // 客戶的型號直接寫進「需求規格」
  apSetNeed(AP_NEED_MODEL_KEY, kw);
  renderBlocks();
  changed();
  const web = el('a', { href: `https://www.google.com/search?q=${encodeURIComponent(kw + ' 規格 datasheet')}`, target: '_blank', rel: 'noopener', text: `🌐 上網查「${kw}」規格` });
  const hits = apFindProducts(kw);
  if (!hits.length) {
    box.append(el('div', { class: 'calc-hint' }, ['已把型號填進「需求規格」。產品資料表裡沒有相符的型號，', web, '，查到的規格填到需求規格表；建議產品可在下面 ③ 手動輸入。']));
    return;
  }
  box.append(el('div', { class: 'calc-hint' }, [`已把型號填進「需求規格」。找到 ${hits.length} 筆（原廠型號只在這裡給你看，不會出現在建議書）。`, web]));
  hits.forEach(({ p, via }) => {
    const same = p.CompatibleGroup ? productCatalog.filter((x) => x.CompatibleGroup === p.CompatibleGroup && x.InternalModel !== p.InternalModel) : [];
    const info = el('div', {}, [
      el('b', { text: p.InternalModel }),
      ' ',
      el('span', { class: 'ap-tag', text: via }),
      el('small', { text: [p.Category, p.Origin, p.SupplierModel && '原廠：' + p.SupplierModel].filter(Boolean).join(' · ') }),
      p.Notes ? el('small', { class: 'ap-hit-note', text: p.Notes }) : null,
      same.length ? el('small', { text: '同相容群組：' + same.map((x) => x.InternalModel).join('、') }) : null,
    ]);
    const acts = el('div', { class: 'ap-hit-acts' }, [
      el('button', { type: 'button', class: 'btn-mini', text: '帶入類別', title: '把類別寫進需求規格，並帶入這類產品的規格項目與要問的問題', onclick: () => {
        const cat = AP_CATEGORIES.indexOf(p.Category) > -1 ? p.Category : '其他';
        $('ap-category').value = cat;
        apApplyCategory();
      } }),
      el('button', { type: 'button', class: 'btn-mini', text: '＋ 加為建議方案', onclick: () => apAddRec(p.InternalModel) }),
      ...same.map((x) => el('button', { type: 'button', class: 'btn-mini', text: '＋ ' + x.InternalModel, title: '同相容群組的產品，加為建議方案', onclick: () => apAddRec(x.InternalModel) })),
    ]);
    box.append(el('div', { class: 'ap-hit' }, [info, acts]));
  });
}

// ------------------------------------------------------------
// ② 規格項目與問題
// ------------------------------------------------------------
function apApplyCategory() {
  const cat = $('ap-category').value;
  if (!cat) return alert('請先選類別');
  apSetNeed('類別', cat);
  const need = apEnsure('apNeed');
  const cmp = apEnsure('apCompare');
  const qa = apEnsure('apQA');
  const cols = Math.max((cmp.head || []).length, 2);
  let added = 0;
  (AP_SPEC_PRESETS[cat] || AP_SPEC_PRESETS['其他']).forEach((k) => {
    if (!need.rows.some((r) => String(r.k || '').trim() === k)) { need.rows.push({ k, v: '' }); added++; }
    if (!cmp.rows.some((r) => String(r[0] || '').trim() === k)) cmp.rows.push([k].concat(Array(cols - 1).fill('')));
  });
  AP_QUESTIONS_COMMON.concat(AP_QUESTIONS_BY_CAT[cat] || []).forEach((q) => {
    if (!qa.rows.some((r) => r[0] === q)) { qa.rows.push([q, '']); added++; }
  });
  renderBlocks();
  changed();
  $('er-save-status').textContent = added ? `已帶入「${cat}」的規格項目與問題，到「報告內容」填寫即可` : '這個類別的項目都已經有了';
}

async function apCopyQuestions() {
  const qa = apBlock('apQA');
  const qs = qa ? qa.rows.filter((r) => String(r[0] || '').trim() && !String(r[1] || '').trim()).map((r) => r[0]) : [];
  if (!qs.length) return alert('「應用問答」表裡沒有還沒回覆的問題');
  const model = apNeedValue(AP_NEED_MODEL_KEY);
  const text = `您好，${model ? `關於您詢問的 ${model}，` : ''}為了幫您評估最合適的替代方案，想請教以下幾個問題：\n` + qs.map((q, i) => `${i + 1}. ${q}`).join('\n') + '\n\n麻煩您回覆，謝謝！';
  try {
    await navigator.clipboard.writeText(text);
    alert(`已複製 ${qs.length} 個問題，可以直接貼到 LINE 或 Email 給客戶。`);
  } catch (e) {
    prompt('請手動複製以下文字：', text);
  }
}

// ------------------------------------------------------------
// ③ 建議方案
// ------------------------------------------------------------
function apAddRecFromInput() {
  const model = $('ap-rec-model').value.trim();
  if (!model) return alert('請輸入建議的產品型號');
  apAddRec(model);
  $('ap-rec-model').value = '';
}

/** 新增方案：方案表格＋圖片區插在最後一個方案後面（沒有就放「建議替代方案」章節後面），規格比較表多一欄 */
function apAddRec(model) {
  const n = apBlocks('apRec').length + 1;
  const table = { id: newId(), type: 'table', apRole: 'apRec', badge: `方案 ${n}`, title: model, rows: [{ k: '建議型號', v: model, wide: true }, { k: '建議說明', v: '', wide: true }] };
  const imgs = { id: newId(), type: 'images', apRole: 'apRecImg', title: '', columns: 2, fit: 'natural', width: 80, align: 'center', items: [] };
  let at = -1;
  report.blocks.forEach((b, i) => { if (b.apRole === 'apRec' || b.apRole === 'apRecImg') at = i; });
  if (at < 0) {
    const h = apHeadingIndex('建議替代方案');
    const cmpH = apHeadingIndex('規格比較');
    at = h >= 0 ? h : cmpH >= 0 ? cmpH - 1 : report.blocks.length - 1;
  }
  report.blocks.splice(at + 1, 0, table, imgs);
  const cmp = apEnsure('apCompare');
  const col = Math.max(cmp.head.length, 2);
  cmp.head[col] = `方案 ${n}\n${model}`;
  cmp.rows.forEach((r) => { r[col] = r[col] || ''; });
  activeBlockId = imgs.id;
  collapsed.delete(table.id);
  collapsed.delete(imgs.id);
  switchEditorTab('content');
  renderBlocks();
  changed();
  scrollEditorTo(table.id);
  $('er-save-status').textContent = `已加入方案 ${n}：${model}，請在下面上傳圖片、填建議說明，規格比較表也多了一欄`;
}

// ------------------------------------------------------------
// 輸出前檢查原廠型號 / 供應商、圖片遮蓋
// ------------------------------------------------------------
function imageHasCover(annot) {
  const objs = (annot && annot.scene && annot.scene.objects) || [];
  return objs.some((o) => o.annoKind === 'cover');
}

/** 建議書文字裡出現的我方產品 → 它們的原廠型號 / 供應商就是不能出現的字（客戶自己給的型號除外） */
function apLeakWordsFor(text) {
  const words = (report.leakWords || []).slice();
  const needModel = apNorm(apNeedValue(AP_NEED_MODEL_KEY));
  (productCatalog || []).forEach((p) => {
    const im = String(p.InternalModel || '').trim();
    if (im.length < 3 || text.indexOf(im.toLowerCase()) < 0) return;
    [p.SupplierModel, p.Supplier].forEach((w) => {
      const t = String(w || '').trim();
      if (t.length >= 3 && t.toLowerCase() !== im.toLowerCase() && words.indexOf(t) < 0) words.push(t);
    });
  });
  return words.filter((w) => apNorm(w) !== needModel);
}

function altplanConfirmSafe() {
  if (!report || !report.altplanId) return true;
  const text = finalHtml().replace(/src="data:[^"]*"/g, '').replace(/<[^>]+>/g, ' ').toLowerCase();
  const leaks = apLeakWordsFor(text).filter((w) => text.indexOf(String(w).toLowerCase()) > -1);
  const uncovered = [];
  let no = 0;
  report.blocks.forEach((b) => {
    const list = b.type === 'images' ? (b.items || []) : b.type === 'imageText' ? [{ src: b.src, annot: b.annot, noModel: b.noModel }] : b.type === 'improve' ? (b.items || []).filter((it) => it.src) : b.type === 'cover' ? [{ src: b.image, annot: b.imageAnnot, noModel: b.noModel }] : [];
    list.forEach((im) => {
      if (!im.src) return;
      no++;
      if (!im.noModel && !imageHasCover(im.annot)) uncovered.push(`圖 ${no}`);
    });
  });
  if (!leaks.length && !uncovered.length) return true;
  const lines = ['輸出前請確認（避免客戶看到原廠資訊）：', ''];
  if (leaks.length) lines.push(`⚠ 建議書文字裡出現原廠型號 / 供應商：${leaks.join('、')}`, '　→ 請改成對外名稱或刪掉', '');
  if (uncovered.length) lines.push(`⚠ 這些圖片沒有用「■ 遮蓋型號」處理過：${uncovered.join('、')}`, '　→ 圖上若有原廠型號，請按圖片的「✏ 標註」蓋掉；本來就沒有型號的，勾「圖上沒有型號」', '');
  lines.push('仍要繼續輸出嗎？');
  return confirm(lines.join('\n'));
}
