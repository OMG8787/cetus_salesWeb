/**
 * evalreport-annotate.js - 評估報告的「圖片標註」視窗
 * ------------------------------------------------------------
 * 在報告裡直接幫圖片加：自動遞增的編號標籤、文字、箭頭、直線、方框、圓框、螢光框、手繪。
 * 底層用 Fabric.js（MIT 授權，https://github.com/fabricjs/fabric.js），第一次開啟時才從 CDN 載入。
 *
 * 用法：openImageAnnotator({ src, annot, startTool, coverText, okLabel }) → Promise<{ src, annot } | null>
 *   src   ：目前報告裡的圖片（dataURL）
 *   startTool：一打開先選哪個工具（預設 badge 編號）；coverText：「遮蓋型號」蓋上後預設要寫的字；okLabel：確定按鈕的字
 *   annot ：上次標註的資料 { v, orig, scene }（orig＝沒標註的原圖、scene＝Fabric 標註物件）；有的話會用 orig 當底圖、把標註還原成可再編輯
 *   回傳 null ＝使用者按取消；否則 src 是「底圖＋標註」合成後的新圖片，annot 存起來下次可以再改
 * ------------------------------------------------------------
 */

const ANNOT_FABRIC_URL = 'https://cdn.jsdelivr.net/npm/fabric@7.4.0/dist/index.min.js';
const ANNOT_PROPS = ['annoKind', 'annoNo', 'annoColor', 'annoStyle'];
const ANNOT_COLORS = ['#e60012', '#1d4ed8', '#16a34a', '#f59e0b', '#ffffff', '#111827'];
const ANNOT_SIZES = { s: { name: '小', k: 0.35 }, m: { name: '中', k: 0.55 }, l: { name: '大', k: 0.85 }, xl: { name: '特大', k: 1.3 } };
const ANNOT_TOOLS = [
  ['select', '↖ 選取 / 移動', '點選標註後可拖曳、縮放、旋轉；按 Delete 刪除'],
  ['cover', '■ 遮蓋型號', '按住拖曳框住要蓋掉的字（例如原廠型號），會自動取周圍的底色蓋上，再輸入要改寫的文字（留空＝只遮蓋）'],
  ['badge', '① 編號', '點圖片放一個編號標籤，數字會自動 +1；雙擊標籤可改數字'],
  ['text', 'T 文字', '點圖片放文字，直接打字；之後雙擊文字可再修改'],
  ['arrow', '↗ 箭頭', '按住拖曳畫箭頭（從起點拉到要指的位置）'],
  ['line', '／ 直線', '按住拖曳畫直線'],
  ['rect', '▭ 方框', '按住拖曳畫方框'],
  ['ellipse', '◯ 圓框', '按住拖曳畫圓框 / 橢圓'],
  ['highlight', '▨ 螢光框', '按住拖曳畫半透明的色塊，用來標出區域'],
  ['pen', '✎ 手繪', '按住滑鼠自由畫線'],
];

let annotFabricPromise = null;

function loadAnnotFabric() {
  if (window.fabric && window.fabric.Canvas) return Promise.resolve(window.fabric);
  if (!annotFabricPromise) {
    annotFabricPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = ANNOT_FABRIC_URL;
      s.onload = () => (window.fabric && window.fabric.Canvas ? resolve(window.fabric) : reject(new Error('標註工具載入失敗')));
      s.onerror = () => {
        annotFabricPromise = null;
        reject(new Error('標註工具載入失敗，請確認網路連線後再試一次'));
      };
      document.head.appendChild(s);
    });
  }
  return annotFabricPromise;
}

function annotLoadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('圖片讀取失敗'));
    img.src = src;
  });
}

/** 淺色底（黃、白）配黑字，其餘配白字。 */
function annotContrastText(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 170 ? '#111827' : '#ffffff';
}

function annotRgba(hex, alpha) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  const n = m ? parseInt(m[1], 16) : 0xf59e0b;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** 箭頭的路徑：一條線 + 實心三角形箭頭。 */
/** 「遮蓋型號」用：取框框外圍一圈像素裡最常出現的顏色當底色（避開字的顏色）；讀不到像素就用白色 */
function annotSampleBg(imgEl, x, y, w, h) {
  try {
    const W = imgEl.naturalWidth;
    const H = imgEl.naturalHeight;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgEl, 0, 0);
    const pad = 3;
    const x0 = Math.max(0, Math.floor(x - pad));
    const y0 = Math.max(0, Math.floor(y - pad));
    const x1 = Math.min(W - 1, Math.ceil(x + w + pad));
    const y1 = Math.min(H - 1, Math.ceil(y + h + pad));
    const data = ctx.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data;
    const rw = x1 - x0 + 1;
    const counts = new Map();
    const add = (px, py) => {
      const i = ((py - y0) * rw + (px - x0)) * 4;
      const key = [data[i], data[i + 1], data[i + 2]].map((v) => Math.min(255, Math.round(v / 8) * 8)).join(',');
      counts.set(key, (counts.get(key) || 0) + 1);
    };
    for (let px = x0; px <= x1; px++) { add(px, y0); add(px, y1); }
    for (let py = y0; py <= y1; py++) { add(x0, py); add(x1, py); }
    let best = '255,255,255';
    let n = -1;
    counts.forEach((v, k) => { if (v > n) { n = v; best = k; } });
    return '#' + best.split(',').map((v) => (+v).toString(16).padStart(2, '0')).join('');
  } catch (e) {
    return '#ffffff';
  }
}

function annotArrowPath(x1, y1, x2, y2, sw) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.hypot(x2 - x1, y2 - y1);
  const head = Math.min(sw * 4.2, len * 0.6);
  const hx = x2 - head * Math.cos(ang);
  const hy = y2 - head * Math.sin(ang);
  const w = head * 0.6;
  const ax = hx + w * Math.sin(ang);
  const ay = hy - w * Math.cos(ang);
  const bx = hx - w * Math.sin(ang);
  const by = hy + w * Math.cos(ang);
  return `M ${x1} ${y1} L ${hx} ${hy} M ${x2} ${y2} L ${ax} ${ay} L ${bx} ${by} Z`;
}

async function openImageAnnotator(opts) {
  const o = opts || {};
  const prev = o.annot && o.annot.orig ? o.annot : null;
  const origSrc = prev ? prev.orig : o.src;
  if (!origSrc) return null;

  const overlay = document.createElement('div');
  overlay.className = 'an-overlay';
  overlay.innerHTML = '<div class="an-dialog"><div class="an-loading">標註工具載入中…</div></div>';
  document.body.appendChild(overlay);

  let fabric;
  let imgEl;
  try {
    [fabric, imgEl] = await Promise.all([loadAnnotFabric(), annotLoadImage(origSrc)]);
  } catch (e) {
    overlay.remove();
    alert(e.message || '標註工具載入失敗');
    return null;
  }

  return new Promise((resolve) => {
    const W = imgEl.naturalWidth;
    const H = imgEl.naturalHeight;
    const unit = Math.max(W, H) / 100;
    const state = { tool: 'badge', color: ANNOT_COLORS[0], size: 'm', badgeStyle: 'round', textBg: false, nextNo: 1 };
    const history = [];
    let loading = false;
    let dirty = false;

    // ---------- 畫面 ----------
    const dialog = overlay.querySelector('.an-dialog');
    dialog.innerHTML = `
      <div class="an-toolbar">
        <div class="an-tools"></div>
        <div class="an-opts">
          <span class="an-colors"></span>
          <label title="自訂顏色"><input type="color" class="an-color-custom" value="${state.color}"></label>
          <label>大小 <select class="an-size">${Object.entries(ANNOT_SIZES).map(([k, v]) => `<option value="${k}"${k === state.size ? ' selected' : ''}>${v.name}</option>`).join('')}</select></label>
          <label class="an-badge-opt">下一個編號 <input type="number" class="an-next" min="0" value="1"></label>
          <label class="an-badge-opt">樣式 <select class="an-badge-style"><option value="round">圓角方塊</option><option value="circle">圓形</option></select></label>
          <label class="an-text-opt"><input type="checkbox" class="an-text-bg"> 文字加白底</label>
        </div>
        <div class="an-actions">
          <button type="button" class="an-undo" title="復原（Ctrl+Z）">↶ 復原</button>
          <button type="button" class="an-del" title="刪除選取的標註（Delete）">🗑 刪除選取</button>
          <button type="button" class="an-clear" title="清掉所有標註，保留原圖">清除全部</button>
          <span class="an-spacer"></span>
          <button type="button" class="an-cancel">取消</button>
          <button type="button" class="an-ok">✔ ${o.okLabel || '套用到報告'}</button>
        </div>
      </div>
      <div class="an-hint"></div>
      <div class="an-stage"><canvas></canvas></div>`;
    const $q = (sel) => dialog.querySelector(sel);

    const toolBox = $q('.an-tools');
    ANNOT_TOOLS.forEach(([key, label, hint]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'an-tool';
      btn.dataset.tool = key;
      btn.textContent = label;
      btn.title = hint;
      btn.addEventListener('click', () => setTool(key));
      toolBox.appendChild(btn);
    });
    const colorBox = $q('.an-colors');
    ANNOT_COLORS.forEach((c) => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'an-swatch';
      sw.dataset.color = c;
      sw.style.background = c;
      sw.title = c;
      sw.addEventListener('click', () => setColor(c));
      colorBox.appendChild(sw);
    });

    // ---------- 畫布：內部尺寸＝原圖解析度，畫面上用 CSS 縮放顯示 ----------
    const canvas = new fabric.Canvas($q('canvas'), { width: W, height: H, preserveObjectStacking: true, uniformScaling: false });
    const bg = new fabric.FabricImage(imgEl, { originX: 'left', originY: 'top', left: 0, top: 0 });
    canvas.backgroundImage = bg;

    const fitView = () => {
      const stage = $q('.an-stage');
      const maxW = Math.max(200, stage.clientWidth - 16);
      const maxH = Math.max(200, stage.clientHeight - 16);
      const scale = Math.min(maxW / W, maxH / H, 2);
      canvas.setDimensions({ width: Math.round(W * scale) + 'px', height: Math.round(H * scale) + 'px' }, { cssOnly: true });
      canvas.calcOffset();
    };

    const sizePx = () => unit * ANNOT_SIZES[state.size].k;
    const strokeW = () => Math.max(2, sizePx());
    const fontPx = () => Math.max(12, sizePx() * 4.4);

    // ---------- 存檔格式 / 復原 ----------
    const serialize = () => {
      const obj = canvas.toObject(ANNOT_PROPS);
      return { version: obj.version, objects: obj.objects || [] };
    };
    const snapshot = () => {
      if (loading) return;
      history.push(JSON.stringify(serialize()));
      if (history.length > 60) history.shift();
      dirty = history.length > 1;
    };
    const restore = async (data) => {
      loading = true;
      try {
        await canvas.loadFromJSON(data);
      } finally {
        canvas.backgroundImage = bg;
        canvas.getObjects().forEach((ob) => applyInteractivity(ob));
        canvas.requestRenderAll();
        loading = false;
      }
    };
    const undo = async () => {
      if (history.length < 2) return;
      history.pop();
      await restore(JSON.parse(history[history.length - 1]));
      dirty = history.length > 1;
      syncNextNo();
    };
    const syncNextNo = () => {
      const nums = canvas.getObjects().filter((ob) => ob.annoKind === 'badge').map((ob) => +ob.annoNo || 0);
      state.nextNo = nums.length ? Math.max(...nums) + 1 : 1;
      $q('.an-next').value = state.nextNo;
    };

    // ---------- 建立各種標註 ----------
    const makeBadge = (n, x, y, color, style) => {
      const fs = fontPx();
      const txt = new fabric.FabricText(String(n), { fontSize: fs, fontWeight: 'bold', fontFamily: 'Arial, "Microsoft JhengHei", sans-serif', fill: annotContrastText(color), originX: 'center', originY: 'center', left: 0, top: 0 });
      const padX = fs * 0.42;
      const padY = fs * 0.18;
      const h = txt.height + padY * 2;
      const w = Math.max(txt.width + padX * 2, h);
      const common = { fill: color, stroke: '#ffffff', strokeWidth: Math.max(1, fs * 0.07), originX: 'center', originY: 'center', left: 0, top: 0 };
      const shape = style === 'circle'
        ? new fabric.Circle(Object.assign({ radius: Math.max(w, h) / 2 }, common))
        : new fabric.Rect(Object.assign({ width: w, height: h, rx: fs * 0.22, ry: fs * 0.22 }, common));
      const g = new fabric.Group([shape, txt], { originX: 'center', originY: 'center' });
      g.set({ left: x, top: y, annoKind: 'badge', annoNo: n, annoColor: color, annoStyle: style });
      g.setCoords();
      return g;
    };

    const colorize = (ob, color) => {
      switch (ob.annoKind) {
        case 'badge': {
          const fresh = makeBadge(ob.annoNo, ob.left, ob.top, color, ob.annoStyle);
          fresh.set({ scaleX: ob.scaleX, scaleY: ob.scaleY, angle: ob.angle });
          const idx = canvas.getObjects().indexOf(ob);
          canvas.remove(ob);
          canvas.insertAt(idx, fresh);
          return fresh;
        }
        case 'text':
          ob.set({ fill: color });
          return ob;
        case 'arrow':
          ob.set({ stroke: color, fill: color });
          return ob;
        case 'highlight':
          ob.set({ fill: annotRgba(color, 0.3) });
          return ob;
        case 'cover':
          ob.set({ fill: color });
          return ob;
        default:
          ob.set({ stroke: color });
          return ob;
      }
    };

    const applyInteractivity = (ob) => {
      ob.set({ cornerColor: '#2c5aa0', borderColor: '#2c5aa0', transparentCorners: false, cornerSize: 12 });
    };

    const addObject = (ob) => {
      applyInteractivity(ob);
      canvas.add(ob);
      snapshot();
    };

    // ---------- 工具切換 ----------
    function setTool(key) {
      state.tool = key;
      dialog.querySelectorAll('.an-tool').forEach((b) => b.classList.toggle('active', b.dataset.tool === key));
      const isSelect = key === 'select';
      canvas.isDrawingMode = key === 'pen';
      if (canvas.isDrawingMode) {
        canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
        canvas.freeDrawingBrush.color = state.color;
        canvas.freeDrawingBrush.width = strokeW();
      }
      canvas.selection = isSelect;
      canvas.skipTargetFind = !isSelect && key !== 'text';
      canvas.defaultCursor = isSelect ? 'default' : 'crosshair';
      if (!isSelect) canvas.discardActiveObject();
      canvas.requestRenderAll();
      dialog.querySelectorAll('.an-badge-opt').forEach((n) => (n.style.display = key === 'badge' ? '' : 'none'));
      dialog.querySelectorAll('.an-text-opt').forEach((n) => (n.style.display = key === 'text' ? '' : 'none'));
      const t = ANNOT_TOOLS.find((x) => x[0] === key);
      $q('.an-hint').textContent = `${t ? t[2] : ''}　｜　Ctrl+Z 復原、Delete 刪除選取、Esc 取消`;
    }

    function setColor(c) {
      state.color = c;
      $q('.an-color-custom').value = c;
      dialog.querySelectorAll('.an-swatch').forEach((s) => s.classList.toggle('active', s.dataset.color === c));
      if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.color = c;
      const sel = canvas.getActiveObjects();
      if (sel.length) {
        canvas.discardActiveObject();
        const recolored = sel.map((ob) => colorize(ob, c));
        if (recolored.length === 1) canvas.setActiveObject(recolored[0]);
        canvas.requestRenderAll();
        snapshot();
      }
    }

    // ---------- 滑鼠操作 ----------
    let drawing = null;
    canvas.on('mouse:down', (opt) => {
      if (state.tool === 'select' || state.tool === 'pen') return;
      const p = canvas.getScenePoint(opt.e);
      const color = state.color;
      if (state.tool === 'badge') {
        addObject(makeBadge(state.nextNo, p.x, p.y, color, state.badgeStyle));
        state.nextNo += 1;
        $q('.an-next').value = state.nextNo;
        return;
      }
      if (state.tool === 'text') {
        if (opt.target && opt.target.annoKind === 'text') return; // 點到既有文字＝編輯它
        const t = new fabric.IText('輸入文字', {
          left: p.x, top: p.y, originX: 'left', originY: 'top',
          fontSize: fontPx() * 0.8, fontWeight: 'bold', fontFamily: '"Microsoft JhengHei", "PingFang TC", sans-serif',
          fill: color, backgroundColor: state.textBg ? 'rgba(255,255,255,0.85)' : '', annoKind: 'text',
        });
        addObject(t);
        canvas.setActiveObject(t);
        t.enterEditing();
        t.selectAll();
        return;
      }
      const sw = strokeW();
      const base = { strokeWidth: sw, strokeUniform: true, objectCaching: false };
      let ob;
      if (state.tool === 'rect') ob = new fabric.Rect(Object.assign({ left: p.x, top: p.y, width: 1, height: 1, originX: 'left', originY: 'top', fill: 'transparent', stroke: color, annoKind: 'rect' }, base));
      else if (state.tool === 'cover') ob = new fabric.Rect({ left: p.x, top: p.y, width: 1, height: 1, originX: 'left', originY: 'top', fill: 'rgba(255,255,255,0.6)', stroke: '#e60012', strokeWidth: Math.max(1, unit * 0.15), strokeDashArray: [unit * 0.6, unit * 0.4], strokeUniform: true, objectCaching: false, annoKind: 'cover' });
      else if (state.tool === 'highlight') ob = new fabric.Rect({ left: p.x, top: p.y, width: 1, height: 1, originX: 'left', originY: 'top', fill: annotRgba(color, 0.3), strokeWidth: 0, annoKind: 'highlight' });
      else if (state.tool === 'ellipse') ob = new fabric.Ellipse(Object.assign({ left: p.x, top: p.y, rx: 1, ry: 1, originX: 'left', originY: 'top', fill: 'transparent', stroke: color, annoKind: 'ellipse' }, base));
      else if (state.tool === 'line') ob = new fabric.Line([p.x, p.y, p.x, p.y], Object.assign({ stroke: color, strokeLineCap: 'round', annoKind: 'line' }, base));
      else if (state.tool === 'arrow') ob = null; // 箭頭在拖曳時才畫
      drawing = { start: p, ob, color, sw };
      if (ob) canvas.add(ob);
    });

    canvas.on('mouse:move', (opt) => {
      if (!drawing) return;
      const p = canvas.getScenePoint(opt.e);
      const s = drawing.start;
      const { ob } = drawing;
      if (state.tool === 'arrow') {
        if (drawing.ob) canvas.remove(drawing.ob);
        if (Math.hypot(p.x - s.x, p.y - s.y) < 2) return;
        drawing.ob = new fabric.Path(annotArrowPath(s.x, s.y, p.x, p.y, drawing.sw), {
          stroke: drawing.color, fill: drawing.color, strokeWidth: drawing.sw, strokeLineCap: 'round', strokeLineJoin: 'round', objectCaching: false, annoKind: 'arrow',
        });
        canvas.add(drawing.ob);
      } else if (state.tool === 'line') {
        ob.set({ x2: p.x, y2: p.y });
      } else if (state.tool === 'ellipse') {
        ob.set({ left: Math.min(s.x, p.x), top: Math.min(s.y, p.y), rx: Math.abs(p.x - s.x) / 2, ry: Math.abs(p.y - s.y) / 2 });
      } else if (ob) {
        ob.set({ left: Math.min(s.x, p.x), top: Math.min(s.y, p.y), width: Math.abs(p.x - s.x), height: Math.abs(p.y - s.y) });
      }
      canvas.requestRenderAll();
    });

    canvas.on('mouse:up', () => {
      if (!drawing) return;
      const ob = drawing.ob;
      drawing = null;
      if (!ob) return;
      ob.setCoords();
      const r = ob.getBoundingRect();
      if (r.width < 4 && r.height < 4) {
        canvas.remove(ob); // 只是點一下沒拖曳，不留東西
        return;
      }
      ob.set({ objectCaching: true });
      applyInteractivity(ob);
      if (ob.annoKind === 'cover') {
        finishCover(ob);
        return;
      }
      snapshot();
    });

    /** 遮蓋框畫好：填上周圍底色，再問要改寫成什麼字（放在框正中間，字色自動跟底色對比） */
    function finishCover(rect) {
      const fill = annotSampleBg(imgEl, rect.left, rect.top, rect.width, rect.height);
      rect.set({ fill, stroke: null, strokeWidth: 0, strokeDashArray: null });
      canvas.requestRenderAll();
      const text = prompt('蓋掉後要寫上的文字（例如自家型號；留空＝只遮蓋）：', o.coverText || '');
      if (text && text.trim()) {
        const t = new fabric.IText(text.trim(), {
          fontFamily: 'Arial, "Microsoft JhengHei", sans-serif', fontWeight: 'bold', fill: annotContrastText(fill),
          fontSize: Math.max(10, rect.height * 0.7), originX: 'center', originY: 'center', annoKind: 'text',
        });
        const maxW = rect.width * 0.94;
        if (t.width > maxW) t.set({ fontSize: t.fontSize * (maxW / t.width) });
        t.set({ left: rect.left + rect.width / 2, top: rect.top + rect.height / 2 });
        applyInteractivity(t);
        canvas.add(t);
      }
      canvas.requestRenderAll();
      snapshot();
    }

    canvas.on('path:created', (opt) => {
      if (opt.path) opt.path.set({ annoKind: 'pen' });
      snapshot();
    });
    canvas.on('object:modified', snapshot);
    canvas.on('text:editing:exited', (opt) => {
      if (opt.target && !opt.target.text.trim()) canvas.remove(opt.target);
      snapshot();
    });

    canvas.on('mouse:dblclick', (opt) => {
      const t = opt.target;
      if (!t || t.annoKind !== 'badge') return;
      const v = prompt('編號改成：', t.annoNo);
      if (v == null || !String(v).trim()) return;
      const fresh = makeBadge(String(v).trim(), t.left, t.top, t.annoColor || state.color, t.annoStyle);
      fresh.set({ scaleX: t.scaleX, scaleY: t.scaleY, angle: t.angle });
      const idx = canvas.getObjects().indexOf(t);
      canvas.remove(t);
      canvas.insertAt(idx, fresh);
      applyInteractivity(fresh);
      canvas.setActiveObject(fresh);
      snapshot();
    });

    // ---------- 工具列其他控制 ----------
    $q('.an-color-custom').addEventListener('change', (e) => setColor(e.target.value));
    $q('.an-size').addEventListener('change', (e) => {
      state.size = e.target.value;
      if (canvas.freeDrawingBrush) canvas.freeDrawingBrush.width = strokeW();
    });
    $q('.an-next').addEventListener('input', (e) => { state.nextNo = parseInt(e.target.value, 10) || 0; });
    $q('.an-badge-style').addEventListener('change', (e) => { state.badgeStyle = e.target.value; });
    $q('.an-text-bg').addEventListener('change', (e) => { state.textBg = e.target.checked; });

    const deleteSelection = () => {
      const sel = canvas.getActiveObjects();
      if (!sel.length) return;
      canvas.discardActiveObject();
      sel.forEach((ob) => canvas.remove(ob));
      canvas.requestRenderAll();
      snapshot();
      syncNextNo();
    };
    $q('.an-del').addEventListener('click', deleteSelection);
    $q('.an-undo').addEventListener('click', undo);
    $q('.an-clear').addEventListener('click', () => {
      if (!canvas.getObjects().length) return;
      if (!confirm('要清掉這張圖上所有標註嗎？（原圖保留，可以按「復原」救回）')) return;
      canvas.discardActiveObject();
      canvas.remove(...canvas.getObjects());
      canvas.requestRenderAll();
      snapshot();
      syncNextNo();
    });

    const close = (result) => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', fitView);
      canvas.dispose();
      overlay.remove();
      resolve(result);
    };
    const cancel = () => {
      if (dirty && !confirm('標註還沒套用，確定要放棄這次的修改嗎？')) return;
      close(null);
    };
    $q('.an-cancel').addEventListener('click', cancel);
    $q('.an-ok').addEventListener('click', () => {
      const active = canvas.getActiveObject();
      if (active && active.isEditing) active.exitEditing();
      canvas.discardActiveObject();
      canvas.renderAll();
      const data = serialize();
      const isPng = /^data:image\/png/.test(origSrc);
      // 畫布內部尺寸就是原圖解析度，multiplier 1 ＝輸出原尺寸
      const src = canvas.toDataURL({ format: isPng ? 'png' : 'jpeg', quality: 0.9, multiplier: 1 });
      close(data.objects.length ? { src, annot: { v: 1, orig: origSrc, scene: data } } : { src: origSrc, annot: null });
    });

    function onKey(e) {
      const active = canvas.getActiveObject();
      const editingText = active && active.isEditing;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (editingText) active.exitEditing();
        else cancel();
        return;
      }
      if (editingText || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target && e.target.tagName) || '')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelection();
      }
    }
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', fitView);

    // ---------- 開始 ----------
    setColor(state.color);
    setTool(ANNOT_TOOLS.some((x) => x[0] === o.startTool) ? o.startTool : 'badge');
    fitView();
    (async () => {
      if (prev && prev.scene) await restore(prev.scene);
      syncNextNo();
      history.length = 0;
      snapshot();
      dirty = false;
    })();
  });
}
