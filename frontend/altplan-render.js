/**
 * altplan-render.js - 客戶替代方案建議：產生報告 HTML、檢查會不會洩漏原廠型號、列印 / 下載
 * ------------------------------------------------------------
 * apBuildHtml(plan)   → 完整 HTML 文件（預覽、列印、下載共用同一份）
 * apLeakCheck(plan, catalog) → 報告裡出現的原廠型號 / 供應商名稱、還沒遮蓋型號的圖片
 * 原則：報告只放「對外名稱」（沒填就用內部型號），產品資料表的原廠型號（SupplierModel）、供應商永遠不放。
 * ------------------------------------------------------------
 */

function apEsc(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function apMultiline(v) {
  return apEsc(v).replace(/\n/g, '<br>');
}

/** 建議產品在報告上顯示的名稱 */
function apRecName(rec, i) {
  return String(rec.display || rec.model || '').trim() || `建議方案 ${i + 1}`;
}

/** 這張圖有沒有用過「遮蓋型號」 */
function apImageCovered(img) {
  const objs = (img.annot && img.annot.scene && img.annot.scene.objects) || [];
  return objs.some((o) => o.annoKind === 'cover');
}

/** 規格比較表的列：客戶需求的規格項目 + 建議產品自己多填的項目（依出現順序、不重複） */
function apSpecKeys(plan) {
  const keys = [];
  const push = (k) => {
    const t = String(k || '').trim();
    if (t && keys.indexOf(t) < 0) keys.push(t);
  };
  (plan.need.specs || []).forEach((s) => push(s.k));
  (plan.recs || []).forEach((r) => Object.keys(r.specs || {}).forEach(push));
  return keys.filter((k) => {
    const needV = ((plan.need.specs || []).find((s) => s.k.trim() === k) || {}).v;
    return String(needV || '').trim() || (plan.recs || []).some((r) => String((r.specs || {})[k] || '').trim());
  });
}

/** 報告顏色預設值（使用者可在頁面上自己選） */
const AP_COLOR_DEFAULTS = { colorMain: '#005cb9', colorTh: '#eef4fb', colorTd: '#ffffff' };

/** 依底色決定字要黑還是白（避免選了深色底字看不到） */
function apTextOn(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return '#1f2937';
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#1f2937' : '#ffffff';
}

/** 報告的顏色變數（套在 .ap-doc 的 style 上） */
function apColorVars(plan) {
  const c = (k) => (/^#[0-9a-f]{6}$/i.test(plan[k] || '') ? plan[k] : AP_COLOR_DEFAULTS[k]);
  const main = c('colorMain'), th = c('colorTh'), td = c('colorTd');
  return `--ap-main:${main};--ap-main-text:${apTextOn(main)};--ap-th:${th};--ap-th-text:${apTextOn(th)};--ap-td:${td};--ap-td-text:${apTextOn(td)}`;
}

/** 報告本體的樣式（只作用在 .ap-doc 裡面，頁面預覽也直接用這份）。
 *  表格選擇器重複寫 .ap-doc 加權重，避免網站深色模式（dark.css 的 table/th）蓋過報告顏色 */
const AP_DOC_CSS = `
  .ap-doc { font-family: "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", Arial, sans-serif; color: #1f2937; background: #fff; max-width: 190mm; margin: 0 auto; padding: 10mm 0; font-size: 14px; line-height: 1.65; }
  .ap-doc h1 { font-size: 24px; margin: 0 0 4px; color: var(--ap-main, #005cb9); }
  .ap-doc .ap-sub { color: #6b7280; font-size: 13px; margin-bottom: 14px; }
  .ap-doc h2 { font-size: 17px; color: var(--ap-main-text, #fff); background: var(--ap-main, #005cb9); padding: 5px 10px; border-radius: 4px; margin: 20px 0 10px; }
  .ap-doc h3 { font-size: 15px; margin: 14px 0 6px; color: var(--ap-main, #005cb9); }
  .ap-doc.ap-doc table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; page-break-inside: avoid; background: var(--ap-td, #fff); }
  .ap-doc.ap-doc th, .ap-doc.ap-doc td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; background: var(--ap-td, #fff); color: var(--ap-td-text, #1f2937); }
  .ap-doc.ap-doc th { background: var(--ap-th, #eef4fb); color: var(--ap-th-text, #1f2937); width: 26%; font-weight: 600; }
  .ap-doc.ap-doc .ap-cmp th { width: auto; text-align: center; }
  .ap-doc.ap-doc .ap-cmp td:first-child { background: var(--ap-th, #f8fafc); color: var(--ap-th-text, #1f2937); font-weight: 600; }
  .ap-doc .ap-rec { border: 1px solid #dbe4f0; border-radius: 6px; padding: 10px 12px; margin: 10px 0; page-break-inside: avoid; }
  .ap-doc .ap-imgs { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .ap-doc figure { margin: 0; flex: 1 1 45%; max-width: 100%; text-align: center; page-break-inside: avoid; }
  .ap-doc figure img { max-width: 100%; max-height: 110mm; border: 1px solid #e5e7eb; }
  .ap-doc figcaption { font-size: 12px; color: #6b7280; }
  .ap-doc .ap-note { font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; margin-top: 24px; padding-top: 8px; }
  @media print { .ap-doc h2, .ap-doc.ap-doc th, .ap-doc.ap-doc td { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
`;
/** 輸出成獨立 HTML / 列印時才加的外框樣式 */
const AP_REPORT_CSS = AP_DOC_CSS + `
  body { margin: 0; background: #fff; }
  @page { size: A4; margin: 12mm; }
  @media print { .ap-doc { padding: 0; } }
`;

/** 報告本體（不含 <html> 外殼），預覽直接塞進畫面用 */
function apBuildBody(plan) {
  const need = plan.need || {};
  const out = [];
  out.push(`<h1>${apEsc(plan.title || '客戶替代方案建議書')}</h1>`);
  const sub = [plan.customer && `客戶：${plan.customer}`, plan.project && `專案：${plan.project}`, plan.date && `日期：${plan.date}`, plan.no && `編號：${plan.no}`, plan.author && `承辦：${plan.author}`].filter(Boolean);
  out.push(`<div class="ap-sub">${sub.map(apEsc).join('　｜　')}</div>`);

  let sec = 0;
  const cn = ['一', '二', '三', '四', '五', '六'];
  const h2 = (t) => `<h2>${cn[sec++]}、${apEsc(t)}</h2>`;

  // 客戶需求
  const needRows = [['原使用 / 指定型號', need.model], ['品牌', need.brand], ['類別', need.category]].filter((r) => String(r[1] || '').trim());
  const needSpecs = (need.specs || []).filter((s) => s.k.trim() && String(s.v || '').trim());
  if (needRows.length || needSpecs.length || String(need.note || '').trim()) {
    out.push(h2('客戶需求'));
    if (needRows.length || needSpecs.length) {
      out.push('<table>' + needRows.concat(needSpecs.map((s) => [s.k, s.v])).map((r) => `<tr><th>${apEsc(r[0])}</th><td>${apMultiline(r[1])}</td></tr>`).join('') + '</table>');
    }
    if (String(need.note || '').trim()) out.push(`<p>${apMultiline(need.note)}</p>`);
  }

  // 應用需求（問答）
  const qa = (plan.questions || []).filter((q) => q.on !== false && String(q.a || '').trim());
  if (qa.length) {
    out.push(h2('應用需求確認'));
    out.push('<table>' + qa.map((q) => `<tr><th>${apEsc(q.q)}</th><td>${apMultiline(q.a)}</td></tr>`).join('') + '</table>');
  }

  // 建議方案
  const recs = plan.recs || [];
  if (recs.length) {
    out.push(h2('建議替代方案'));
    recs.forEach((r, i) => {
      const imgs = (r.images || []).filter((im) => im.src);
      out.push(`<div class="ap-rec"><h3>方案 ${i + 1}：${apEsc(apRecName(r, i))}</h3>`);
      if (String(r.reason || '').trim()) out.push(`<p>${apMultiline(r.reason)}</p>`);
      if (imgs.length) {
        out.push('<div class="ap-imgs">' + imgs.map((im) => `<figure><img src="${apEsc(im.src)}" alt="">${String(im.cap || '').trim() ? `<figcaption>${apEsc(im.cap)}</figcaption>` : ''}</figure>`).join('') + '</div>');
      }
      out.push('</div>');
    });

    const keys = apSpecKeys(plan);
    if (keys.length) {
      out.push(h2('規格比較'));
      const head = `<tr><th>項目</th><th>客戶原型號${need.model ? '<br>' + apEsc(need.model) : ''}</th>${recs.map((r, i) => `<th>方案 ${i + 1}<br>${apEsc(apRecName(r, i))}</th>`).join('')}</tr>`;
      const rows = keys.map((k) => {
        const nv = ((need.specs || []).find((s) => s.k.trim() === k) || {}).v;
        return `<tr><td>${apEsc(k)}</td><td>${apMultiline(nv || '—')}</td>${recs.map((r) => `<td>${apMultiline((r.specs || {})[k] || '—')}</td>`).join('')}</tr>`;
      });
      out.push(`<table class="ap-cmp">${head}${rows.join('')}</table>`);
    }
  }

  if (String(plan.conclusion || '').trim()) {
    out.push(h2('結論與建議'));
    out.push(`<p>${apMultiline(plan.conclusion)}</p>`);
  }
  if (String(plan.footer || '').trim()) out.push(`<div class="ap-note">${apMultiline(plan.footer)}</div>`);
  return `<div class="ap-doc" style="${apColorVars(plan)}">${out.join('\n')}</div>`;
}

function apBuildHtml(plan) {
  return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>${apEsc(plan.title || '客戶替代方案建議書')}</title><style>${AP_REPORT_CSS}</style></head><body>${apBuildBody(plan)}</body></html>`;
}

/**
 * 輸出前檢查：報告文字裡有沒有出現建議產品的原廠型號 / 供應商名稱，以及哪些圖片還沒遮蓋型號。
 * catalog：產品資料表（含 InternalModel、SupplierModel、Supplier）
 */
function apLeakCheck(plan, catalog) {
  const text = apBuildBody(Object.assign({}, plan, { recs: (plan.recs || []).map((r) => Object.assign({}, r, { images: (r.images || []).map((im) => ({ cap: im.cap })) })) }))
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase();
  const leaks = apLeakWords(plan, catalog).filter((w) => text.indexOf(w.toLowerCase()) > -1);
  const uncovered = [];
  (plan.recs || []).forEach((r, i) => (r.images || []).forEach((im, j) => {
    if (im.src && !apImageCovered(im) && !im.noModel) uncovered.push(`方案 ${i + 1} 第 ${j + 1} 張圖`);
  }));
  return { leaks, uncovered };
}

/** 建議產品在產品資料表的原廠型號 / 供應商（不可出現在報告上的字）；正式建議書也用這份清單檢查 */
function apLeakWords(plan, catalog) {
  const words = [];
  // 客戶自己給的型號本來就會寫在報告裡（客戶已經知道），不算洩漏
  const norm = (v) => String(v || '').toLowerCase().replace(/[\s\-_./]/g, '');
  const needModel = norm((plan.need || {}).model);
  (plan.recs || []).forEach((r) => {
    const p = (catalog || []).find((x) => String(x.InternalModel || '').trim().toLowerCase() === String(r.model || '').trim().toLowerCase());
    if (!p) return;
    [p.SupplierModel, p.Supplier].forEach((w) => {
      const t = String(w || '').trim();
      // 跟內部型號一樣的不算（自家型號本來就要顯示）；太短的字容易誤判
      if (t.length >= 3 && t.toLowerCase() !== String(p.InternalModel || '').trim().toLowerCase() && norm(t) !== needModel && words.indexOf(t) < 0) words.push(t);
    });
  });
  return words;
}

/**
 * 轉成「正式建議書」：產生評估報告編輯器（evalreport.html）用的區塊，之後標題、浮水印、頁首頁尾、
 * 區塊名稱與內容都在那邊自由增刪改。catalog 用來算不能出現的原廠型號 / 供應商（leakWords）。
 */
function apToReport(plan, catalog) {
  let seq = 0;
  const id = () => 'ap' + Date.now().toString(36) + (seq++).toString(36);
  const need = plan.need || {};
  const has = (v) => String(v || '').trim() !== '';
  const heading = (text) => ({ id: id(), type: 'heading', text });
  const blocks = [];

  // 一、客戶需求
  blocks.push(heading('客戶需求'));
  const needRows = [['客戶名稱', plan.customer], ['專案', plan.project], ['原使用 / 指定型號', need.model], ['品牌', need.brand], ['類別', need.category]]
    .filter((r) => has(r[1]))
    .map((r) => ({ k: r[0], v: String(r[1]) }));
  (need.specs || []).filter((s) => has(s.k)).forEach((s) => needRows.push({ k: s.k.trim(), v: String(s.v || '') }));
  if (has(need.note)) needRows.push({ k: '補充說明', v: need.note, wide: true });
  blocks.push({ id: id(), type: 'table', title: '需求規格', badge: '', rows: needRows.length ? needRows : [{ k: '項目', v: '' }] });

  // 二、應用需求確認（只放有回答的）
  const qa = (plan.questions || []).filter((q) => q.on !== false && has(q.a));
  if (qa.length) {
    blocks.push(heading('應用需求確認'));
    blocks.push({ id: id(), type: 'grid', title: '', badge: '', head: ['確認項目', '客戶回覆'], rows: qa.map((q) => [q.q, q.a]) });
  }

  // 三、建議替代方案：每個方案一張表＋圖片
  const recs = plan.recs || [];
  if (recs.length) {
    blocks.push(heading('建議替代方案'));
    recs.forEach((r, i) => {
      const rows = [{ k: '建議型號', v: apRecName(r, i), wide: true }];
      if (has(r.reason)) rows.push({ k: '建議說明', v: r.reason, wide: true });
      blocks.push({ id: id(), type: 'table', badge: `方案 ${i + 1}`, title: apRecName(r, i), rows });
      const imgs = (r.images || []).filter((im) => im.src);
      if (imgs.length) {
        blocks.push({
          id: id(), type: 'images', title: '', columns: imgs.length > 1 ? 2 : 1, width: 80, align: 'center',
          items: imgs.map((im) => Object.assign({ src: im.src, caption: im.cap || '' }, im.annot ? { annot: im.annot } : {}, im.noModel ? { noModel: true } : {})),
        });
      }
    });

    // 四、規格比較（多欄表格）
    const keys = apSpecKeys(plan);
    if (keys.length) {
      blocks.push(heading('規格比較'));
      const head = ['項目', '客戶原型號' + (has(need.model) ? '\n' + need.model : '')].concat(recs.map((r, i) => `方案 ${i + 1}\n${apRecName(r, i)}`));
      const rows = keys.map((k) => {
        const nv = ((need.specs || []).find((s) => s.k.trim() === k) || {}).v;
        return [k, String(nv || '')].concat(recs.map((r) => String((r.specs || {})[k] || '')));
      });
      blocks.push({ id: id(), type: 'grid', title: '', badge: '', head, rows });
    }
  }

  // 五、結論
  blocks.push(heading('結論與建議'));
  blocks.push({ id: id(), type: 'callout', variant: 'conclusion', title: '建議結論', html: apMultiline(plan.conclusion || '') });

  const theme = {
    title: plan.title || '客戶替代方案建議書',
    footerText: ['本文件為 鑫堡股份有限公司 客戶替代方案建議書', String(plan.footer || '').trim()].filter(Boolean).join('\n'),
    coverNote: '本建議書內容僅供評估參考，規格以實際出貨為準',
  };
  if (/^#[0-9a-f]{6}$/i.test(plan.colorMain || '')) theme.primary = plan.colorMain;
  return {
    caseId: '',
    altplanId: plan.id,
    altplanCustomer: plan.customer || '',
    leakWords: apLeakWords(plan, catalog),
    theme,
    meta: { reportNo: plan.no || '', date: plan.date || '', author: plan.author || '', version: 'V1.0' },
    blocks,
  };
}

/** 輸出前問一次：有洩漏就列出來讓使用者決定要不要繼續 */
function apConfirmSafe(plan, catalog) {
  const { leaks, uncovered } = apLeakCheck(plan, catalog);
  if (!leaks.length && !uncovered.length) return true;
  const lines = ['輸出前請確認（避免客戶看到原廠資訊）：', ''];
  if (leaks.length) lines.push(`⚠ 報告文字裡出現原廠型號 / 供應商：${leaks.join('、')}`, '　→ 請改用「對外名稱」或刪掉這些字', '');
  if (uncovered.length) lines.push(`⚠ 這些圖片還沒用「■ 遮蓋型號」處理：${uncovered.join('、')}`, '　→ 圖上若有原廠型號，請按圖片的「✏ 塗改 / 標註」蓋掉；確定沒有就勾「圖上沒有型號」', '');
  lines.push('仍要繼續輸出嗎？');
  return confirm(lines.join('\n'));
}

function apPrint(plan) {
  const w = window.open('', '_blank');
  if (!w) return alert('瀏覽器擋住了新視窗，請允許這個網站開啟彈出視窗後再試一次');
  w.document.open();
  w.document.write(apBuildHtml(plan));
  w.document.close();
  // 等圖片載入完再開列印視窗
  const imgs = Array.from(w.document.images);
  Promise.all(imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; })))).then(() => {
    w.focus();
    w.print();
  });
}

function apDownload(plan) {
  const blob = new Blob([apBuildHtml(plan)], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(plan.title || '客戶替代方案建議書').replace(/[\\/:*?"<>|]/g, '_')}${plan.customer ? '_' + plan.customer.replace(/[\\/:*?"<>|]/g, '_') : ''}.html`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
