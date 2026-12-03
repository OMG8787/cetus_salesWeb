/**
 * altplan-render.js - 舊版「客戶替代方案建議」草稿（altplan_<id>）轉成評估報告編輯器的建議書
 * ------------------------------------------------------------
 * 客戶替代方案建議已合併進評估報告編輯器（evalreport.html?altplan=<id>，程式在 evalreport-altplan.js）。
 * 這支只負責：第一次打開舊草稿時，apToReport(plan, catalog) 把舊資料轉成編輯器區塊。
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
  const needRows = [['客戶名稱', plan.customer], ['專案', plan.project], ['原使用 / 指定型號', need.model || ''], ['品牌', need.brand], ['類別', need.category]]
    .filter((r) => has(r[1]))
    .map((r) => ({ k: r[0], v: String(r[1]) }));
  (need.specs || []).filter((s) => has(s.k)).forEach((s) => needRows.push({ k: s.k.trim(), v: String(s.v || '') }));
  if (has(need.note)) needRows.push({ k: '補充說明', v: need.note, wide: true });
  blocks.push({ id: id(), type: 'table', apRole: 'apNeed', title: '需求規格', badge: '', rows: needRows.length ? needRows : [{ k: '項目', v: '' }] });

  // 二、應用需求確認（只放有回答的）
  const qa = (plan.questions || []).filter((q) => q.on !== false && has(q.a));
  if (qa.length) {
    blocks.push(heading('應用需求確認'));
    blocks.push({ id: id(), type: 'grid', apRole: 'apQA', title: '', badge: '', head: ['確認項目', '客戶回覆'], rows: qa.map((q) => [q.q, q.a]) });
  }

  // 三、建議替代方案：每個方案一張表＋圖片
  const recs = plan.recs || [];
  if (recs.length) {
    blocks.push(heading('建議替代方案'));
    recs.forEach((r, i) => {
      const rows = [{ k: '建議型號', v: apRecName(r, i), wide: true }];
      if (has(r.reason)) rows.push({ k: '建議說明', v: r.reason, wide: true });
      blocks.push({ id: id(), type: 'table', apRole: 'apRec', badge: `方案 ${i + 1}`, title: apRecName(r, i), rows });
      const imgs = (r.images || []).filter((im) => im.src);
      if (imgs.length) {
        blocks.push({
          id: id(), type: 'images', apRole: 'apRecImg', fit: 'natural', title: '', columns: imgs.length > 1 ? 2 : 1, width: 80, align: 'center',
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
      blocks.push({ id: id(), type: 'grid', apRole: 'apCompare', title: '', badge: '', head, rows });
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
