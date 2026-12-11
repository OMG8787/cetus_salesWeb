/**
 * evalreport-annotate.js - 評估報告的「圖片標註」視窗
 * ------------------------------------------------------------
 * 在報告裡直接幫圖片加：自動遞增的編號標籤、文字、箭頭、直線、方框、圓框、螢光框、手繪。
 * 底層用 Fabric.js（MIT 授權，https://github.com/fabricjs/fabric.js），第一次開啟時才從 CDN 載入。
 *
 * 用法：openImageAnnotator({ src, annot, startTool, coverText, okLabel }) → Promise<{ src, annot } | null>
 *   src   ：目前報告裡的圖片（dataURL）
 *   startTool：一打開先選哪個工具（預設 badge 編號）；coverText：「遮蓋型號」蓋上後預設要寫的字；okLabel：確定按鈕的字
 *   「遮蓋型號」預設是智慧消除（挖掉文字、用附近背景補回，見 annotInpaint），補好的背景存成 annoKind='erase' 的圖片物件，可再刪除還原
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
  ['cover', '■ 遮蓋型號', '按住拖曳框住要消掉的字或浮水印，會挖掉文字、用周圍背景補回去（右邊可選消除方式），再輸入要改寫的文字（留空＝只消除）'],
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

// ---------- 「遮蓋型號」的智慧消除：挖掉文字、用周圍背景補回去（純 JS，不用額外套件） ----------
// 做法：①找出框內的文字像素（智慧去字：框外一圈「常見」的顏色才算背景，所以跟旁邊細線同色的字也會挖掉），或整個框都重建（整塊補背景）
//       ②範例式補圖（Criminisi, Pérez, Toyama 2004「Region Filling and Object Removal by Exemplar-Based Image Inpainting」）：
//         先補「有線條穿進來」的邊緣（優先度＝可信度 × 線條強度），每次從附近找一小塊最像的背景貼上，
//         所以格線、虛線、實線會沿原方向接過去，不會糊成一團
//       ③附近完全找不到可用的背景（圖太小）才用周圍像素由外往內推進補色
const ANNOT_COVER_MODES = [
  ['smart', '智慧去字（挖掉文字，補回背景）'],
  ['block', '整塊補背景（淡浮水印 / 整片重建）'],
  ['solid', '純色覆蓋（舊做法）'],
];
const ANNOT_FILL_R = 3; // 推進補色時參考周圍幾 px
const ANNOT_PATCH_R = 4; // 範例式補圖每次貼的小塊半徑（9×9）
const ANNOT_GUIDE_W = 0.15; // 要貼進去的那一半跟平滑估計的差，算進比對分數的比重
const ANNOT_MAX_CANDS = 12000; // 每次最多比對幾個來源位置（太多就跳著比，再在最佳附近細找）

/** 框內「文字」像素：跟框外一圈「常見顏色」都差超過 tol、而且整串沒碰到框邊的算文字（延伸到框外的線保留），再往外擴 2px 吃掉字邊的反鋸齒；字太少或太多回傳 null（改整塊重建）。 */
function annotTextMask(d, w, h, r, tol) {
  const g = 3;
  const ring = [];
  for (let y = Math.max(0, r.y - g); y < Math.min(h, r.y + r.h + g); y++) {
    for (let x = Math.max(0, r.x - g); x < Math.min(w, r.x + r.w + g); x++) {
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) continue;
      ring.push((y * w + x) * 4);
    }
  }
  if (!ring.length) return null;
  const step = Math.max(1, Math.floor(ring.length / 600));
  const ref = [];
  for (let k = 0; k < ring.length; k += step) ref.push(d[ring[k]], d[ring[k] + 1], d[ring[k] + 2]);
  const minHits = Math.max(2, Math.ceil((ref.length / 3) * 0.04)); // 框外至少 4% 是這個顏色才算背景
  const t2 = tol * tol;
  const raw = new Uint8Array(w * h);
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = (y * w + x) * 4;
      let hits = 0;
      for (let j = 0; j < ref.length && hits < minHits; j += 3) {
        const a = d[i] - ref[j];
        const b = d[i + 1] - ref[j + 1];
        const c = d[i + 2] - ref[j + 2];
        if (a * a + b * b + c * c <= t2) hits++;
      }
      if (hits < minHits) { raw[y * w + x] = 1; n++; }
    }
  }
  // 碰到框邊的一整串（延伸到框外的格線、虛線、資料線）是圖的一部分，保留；只挖整個在框內的字
  const seen = new Uint8Array(w * h);
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const s0 = y * w + x;
      if (!raw[s0] || seen[s0]) continue;
      const comp = [s0];
      seen[s0] = 1;
      let edge = false;
      for (let k = 0; k < comp.length; k++) {
        const cx = comp[k] % w, cy = (comp[k] - cx) / w;
        if (cx === r.x || cy === r.y || cx === r.x + r.w - 1 || cy === r.y + r.h - 1) edge = true;
        for (let yy = Math.max(r.y, cy - 1); yy <= Math.min(r.y + r.h - 1, cy + 1); yy++) {
          for (let xx = Math.max(r.x, cx - 1); xx <= Math.min(r.x + r.w - 1, cx + 1); xx++) {
            const j = yy * w + xx;
            if (raw[j] && !seen[j]) { seen[j] = 1; comp.push(j); }
          }
        }
      }
      if (edge || annotLineLike_(d, w, h, r, comp, tol)) { for (const j of comp) raw[j] = 0; n -= comp.length; }
    }
  }
  const area = r.w * r.h;
  if (n < Math.max(4, area * 0.003) || n > area * 0.75) return null;
  const mask = new Uint8Array(w * h);
  const D = 2;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      if (!raw[y * w + x]) continue;
      for (let yy = Math.max(r.y, y - D); yy <= Math.min(r.y + r.h - 1, y + D); yy++) {
        for (let xx = Math.max(r.x, x - D); xx <= Math.min(r.x + r.w - 1, x + D); xx++) mask[yy * w + xx] = 1;
      }
    }
  }
  return mask;
}

/** 框內一小段又細又長、而且框外同一列（或同一行）有同色線條接著的＝虛線的一段，不是字。 */
function annotLineLike_(d, w, h, r, comp, tol) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, s0 = 0, s1 = 0, s2 = 0;
  for (const j of comp) {
    const x = j % w, y = (j - x) / w;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    s0 += d[j * 4]; s1 += d[j * 4 + 1]; s2 += d[j * 4 + 2];
  }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const horiz = bh <= 4 && bw >= 2 * bh;
  const vert = bw <= 4 && bh >= 2 * bw;
  if (!horiz && !vert) return false;
  const m0 = s0 / comp.length, m1 = s1 / comp.length, m2 = s2 / comp.length;
  const t2 = tol * tol;
  const near = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = (y * w + x) * 4;
    const a = d[i] - m0, b = d[i + 1] - m1, c = d[i + 2] - m2;
    return a * a + b * b + c * c <= t2;
  };
  const g = 12; // 往框外看多遠（虛線的間隔）
  if (horiz) {
    for (let y = y0; y <= y1; y++) for (let k = 1; k <= g; k++) if (near(r.x - k, y) || near(r.x + r.w - 1 + k, y)) return true;
  } else {
    for (let x = x0; x <= x1; x++) for (let k = 1; k <= g; k++) if (near(x, r.y - k) || near(x, r.y + r.h - 1 + k)) return true;
  }
  return false;
}

/** 由外往內一圈圈補：每個未知像素＝周圍 R 範圍內已知像素的距離加權平均。v 是每像素 3 個值的 Float32Array，known 會被改掉。 */
function annotDiffuse(v, known, w, h, R) {
  const queued = new Uint8Array(w * h);
  let front = [];
  for (let i = 0; i < w * h; i++) {
    if (known[i]) continue;
    const x = i % w;
    const y = (i - x) / w;
    if ((x > 0 && known[i - 1]) || (x < w - 1 && known[i + 1]) || (y > 0 && known[i - w]) || (y < h - 1 && known[i + w])) {
      front.push(i);
      queued[i] = 1;
    }
  }
  while (front.length) {
    const vals = new Float32Array(front.length * 3);
    for (let k = 0; k < front.length; k++) {
      const i = front[k];
      const x = i % w;
      const y = (i - x) / w;
      let s0 = 0, s1 = 0, s2 = 0, ws = 0;
      for (let dy = -R; dy <= R; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w || (!dx && !dy)) continue;
          const j = yy * w + xx;
          if (!known[j]) continue;
          const wt = 1 / (dx * dx + dy * dy);
          s0 += v[j * 3] * wt; s1 += v[j * 3 + 1] * wt; s2 += v[j * 3 + 2] * wt; ws += wt;
        }
      }
      vals[k * 3] = s0 / ws; vals[k * 3 + 1] = s1 / ws; vals[k * 3 + 2] = s2 / ws;
    }
    const next = [];
    for (let k = 0; k < front.length; k++) {
      const i = front[k];
      v[i * 3] = vals[k * 3]; v[i * 3 + 1] = vals[k * 3 + 1]; v[i * 3 + 2] = vals[k * 3 + 2];
      known[i] = 1;
    }
    for (let k = 0; k < front.length; k++) {
      const i = front[k];
      const x = i % w;
      const nb = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
      for (const j of nb) {
        if (j < 0 || j >= w * h || known[j] || queued[j]) continue;
        queued[j] = 1;
        next.push(j);
      }
    }
    front = next;
  }
}

/**
 * 範例式補圖（Criminisi 2004）：mask=1 的像素用附近背景一小塊一小塊補回（直接改 d）。b 是 mask 的外框 {x0,y0,x1,y1}。
 * 補好的像素會把 mask 設回 0（請傳複本）。回傳 true＝全部補完；false＝還有沒補到的（交給推進補色）。
 */
function annotExemplarFill(d, w, h, mask, b) {
  const N = w * h;
  const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
  // 框越大，每次貼的小塊越大、比對的來源越少（大框也能在 1～2 秒內補完）
  const R = Math.max(ANNOT_PATCH_R, Math.min(8, Math.round(Math.sqrt(bw * bh) / 16)));
  const S2 = (2 * R + 1) * (2 * R + 1);
  const maxCands = Math.max(1500, Math.round(ANNOT_MAX_CANDS * Math.min(1, 6000 / (bw * bh))));
  const known = new Uint8Array(N);
  const conf = new Float32Array(N);
  const filled = new Uint8Array(N);
  let remaining = 0;
  for (let i = 0; i < N; i++) {
    if (mask[i]) remaining++; else { known[i] = 1; conf[i] = 1; }
  }

  // 拆成「平滑底色」＋「細節」：只在細節上找小塊貼（線條、紋理照樣延伸），底色用周圍推進補平（漸層接得起來）
  const W1 = w + 1;
  const LB = 20; // 底色的模糊半徑（要比格線、條紋的間距大，紋理才會留在細節層）
  const low = new Float32Array(N * 3);
  {
    // 只用 use=1 的像素做方框模糊（累計表），結果寫進 low；第二次把跟第一次差很多的像素（線條、字）排除，底色才不會被線染色
    const blur = (use) => {
      const sum = [new Float64Array(W1 * (h + 1)), new Float64Array(W1 * (h + 1)), new Float64Array(W1 * (h + 1))];
      const cnt = new Float64Array(W1 * (h + 1));
      for (let y = 0; y < h; y++) {
        const r = [0, 0, 0];
        let rc = 0;
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (use[i]) { r[0] += d[i * 4]; r[1] += d[i * 4 + 1]; r[2] += d[i * 4 + 2]; rc++; }
          const o = (y + 1) * W1 + x + 1, u = y * W1 + x + 1;
          for (let c = 0; c < 3; c++) sum[c][o] = sum[c][u] + r[c];
          cnt[o] = cnt[u] + rc;
        }
      }
      const got = new Uint8Array(N);
      for (let y = 0; y < h; y++) {
        const ya = Math.max(0, y - LB), yb = Math.min(h, y + LB + 1);
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!known[i]) continue;
          const xa = Math.max(0, x - LB), xb = Math.min(w, x + LB + 1);
          const n = cnt[yb * W1 + xb] - cnt[ya * W1 + xb] - cnt[yb * W1 + xa] + cnt[ya * W1 + xa];
          if (!n) continue;
          got[i] = 1;
          for (let c = 0; c < 3; c++) low[i * 3 + c] = (sum[c][yb * W1 + xb] - sum[c][ya * W1 + xb] - sum[c][yb * W1 + xa] + sum[c][ya * W1 + xa]) / n;
        }
      }
      return got;
    };
    blur(known);
    const inl = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (!known[i]) continue;
      const a0 = d[i * 4] - low[i * 3], a1 = d[i * 4 + 1] - low[i * 3 + 1], a2 = d[i * 4 + 2] - low[i * 3 + 2];
      inl[i] = a0 * a0 + a1 * a1 + a2 * a2 <= 30 * 30 * 3 ? 1 : 0;
    }
    const got = blur(inl);
    annotDiffuse(low, got, w, h, ANNOT_FILL_R);
  }
  const res = new Float32Array(N * 3); // 細節（洞裡先當 0）
  const lum = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    if (!known[i]) continue;
    for (let c = 0; c < 3; c++) res[i * 3 + c] = d[i * 4 + c] - low[i * 3 + c];
    lum[i] = 0.299 * res[i * 3] + 0.587 * res[i * 3 + 1] + 0.114 * res[i * 3 + 2];
  }

  // 原本 mask 的累計表：快速判斷某個位置的小塊是不是完整背景（可當來源）
  const integ = new Int32Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += mask[y * w + x]; integ[(y + 1) * W1 + x + 1] = integ[y * W1 + x + 1] + row; }
  }
  const isSource = (x, y) => x >= R && y >= R && x < w - R && y < h - R &&
    integ[(y + R + 1) * W1 + x + R + 1] - integ[(y - R) * W1 + x + R + 1] - integ[(y + R + 1) * W1 + x - R] + integ[(y - R) * W1 + x - R] === 0;
  const M = Math.max(24, Math.round(Math.max(bw, bh) * 0.75));
  const sx0 = Math.max(R, b.x0 - M), sy0 = Math.max(R, b.y0 - M);
  const sx1 = Math.min(w - 1 - R, b.x1 + M), sy1 = Math.min(h - 1 - R, b.y1 + M);
  let cands = [];
  for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++) if (isSource(x, y)) cands.push(y * w + x);
  if (!cands.length) return false;
  const sub = Math.ceil(Math.sqrt(cands.length / maxCands)); // 跳著比的間距（1＝每個都比）
  if (sub > 1) cands = cands.filter((i) => (i % w) % sub === 0 && Math.floor(i / w) % sub === 0);

  const prio = new Float32Array(N).fill(-1);
  const isFront = (i, x, y) => (x > 0 && known[i - 1]) || (x < w - 1 && known[i + 1]) || (y > 0 && known[i - w]) || (y < h - 1 && known[i + w]);
  const priority = (px, py) => {
    let c = 0;
    let gBest = 0, ix = 0, iy = 0;
    for (let y = py - R; y <= py + R; y++) {
      if (y < 0 || y >= h) continue;
      for (let x = px - R; x <= px + R; x++) {
        if (x < 0 || x >= w) continue;
        const i = y * w + x;
        c += conf[i];
        if (!known[i] || x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
        if (!known[i - 1] || !known[i + 1] || !known[i - w] || !known[i + w]) continue;
        const gx = (lum[i + 1] - lum[i - 1]) / 2;
        const gy = (lum[i + w] - lum[i - w]) / 2;
        const g2 = gx * gx + gy * gy;
        if (g2 > gBest) { gBest = g2; ix = -gy; iy = gx; } // 等照度線方向＝梯度轉 90°
      }
    }
    // 補圖邊界的法線（已知區的 Sobel 梯度）
    const k = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : known[y * w + x]);
    let nx = (k(px + 1, py - 1) + 2 * k(px + 1, py) + k(px + 1, py + 1)) - (k(px - 1, py - 1) + 2 * k(px - 1, py) + k(px - 1, py + 1));
    let ny = (k(px - 1, py + 1) + 2 * k(px, py + 1) + k(px + 1, py + 1)) - (k(px - 1, py - 1) + 2 * k(px, py - 1) + k(px + 1, py - 1));
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl; ny /= nl;
    const D = Math.abs(ix * nx + iy * ny) / 255;
    return (c / S2) * (D + 0.02);
  };

  const offs = new Int32Array(S2);
  const tv = new Float32Array(S2 * 3);
  const uoffs = new Int32Array(S2);
  while (remaining > 0) {
    let best = -1, bp = -1;
    for (let y = b.y0; y <= b.y1; y++) {
      for (let x = b.x0; x <= b.x1; x++) {
        const i = y * w + x;
        if (known[i] || !isFront(i, x, y)) continue;
        if (prio[i] < 0) prio[i] = priority(x, y);
        if (prio[i] > best) { best = prio[i]; bp = i; }
      }
    }
    if (bp < 0) break;
    const px = bp % w, py = (bp - px) / w;
    // 目標小塊：已知的像素拿來比對；要補的像素，來源那邊的細節要小（不平白貼進別處的線條或圖案）
    let no = 0, nu = 0;
    for (let dy = -R; dy <= R; dy++) {
      const y = py + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -R; dx <= R; dx++) {
        const x = px + dx;
        if (x < 0 || x >= w) continue;
        const i = y * w + x;
        if (!known[i]) { uoffs[nu++] = dy * w + dx; continue; }
        offs[no] = dy * w + dx;
        tv[no * 3] = res[i * 3]; tv[no * 3 + 1] = res[i * 3 + 1]; tv[no * 3 + 2] = res[i * 3 + 2];
        no++;
      }
    }
    let bestS = Infinity, src = -1;
    const tryAt = (q) => {
      const qx = q % w, qy = (q - qx) / w;
      let s = ((qx - px) * (qx - px) + (qy - py) * (qy - py)) * 0.5; // 一樣像時選近的（同一列 / 同一行的線比較對得上）
      for (let k = 0; k < no && s < bestS; k++) {
        const j = (q + offs[k]) * 3;
        const a = res[j] - tv[k * 3], bb = res[j + 1] - tv[k * 3 + 1], c = res[j + 2] - tv[k * 3 + 2];
        s += a * a + bb * bb + c * c;
      }
      for (let k = 0; k < nu && s < bestS; k++) {
        const j = (q + uoffs[k]) * 3;
        s += ANNOT_GUIDE_W * (res[j] * res[j] + res[j + 1] * res[j + 1] + res[j + 2] * res[j + 2]);
      }
      if (s < bestS) { bestS = s; src = q; }
    };
    for (const q of cands) tryAt(q);
    if (src < 0) break;
    if (sub > 1) { // 跳著比時，在最佳位置附近再細找
      const cx = src % w, cy = (src - cx) / w;
      for (let y = cy - sub + 1; y < cy + sub; y++) for (let x = cx - sub + 1; x < cx + sub; x++) if (isSource(x, y)) tryAt(y * w + x);
    }
    let cSum = 0;
    for (let dy = -R; dy <= R; dy++) {
      const y = py + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -R; dx <= R; dx++) {
        const x = px + dx;
        if (x >= 0 && x < w) cSum += conf[y * w + x];
      }
    }
    const cNew = cSum / S2;
    for (let dy = -R; dy <= R; dy++) {
      const y = py + dy;
      if (y < 0 || y >= h) continue;
      for (let dx = -R; dx <= R; dx++) {
        const x = px + dx;
        if (x < 0 || x >= w) continue;
        const i = y * w + x;
        if (known[i]) continue;
        const j = src + dy * w + dx;
        res[i * 3] = res[j * 3]; res[i * 3 + 1] = res[j * 3 + 1]; res[i * 3 + 2] = res[j * 3 + 2];
        lum[i] = lum[j];
        d[i * 4 + 3] = d[j * 4 + 3];
        known[i] = 1;
        mask[i] = 0; // 告訴呼叫端這格補好了
        filled[i] = 1;
        conf[i] = cNew;
        remaining--;
      }
    }
    for (let y = Math.max(0, py - 2 * R - 1); y <= Math.min(h - 1, py + 2 * R + 1); y++) {
      for (let x = Math.max(0, px - 2 * R - 1); x <= Math.min(w - 1, px + 2 * R + 1); x++) prio[y * w + x] = -1;
    }
  }
  // 補好的像素＝底色＋細節（沒補到的留給推進補色）
  for (let i = 0; i < N; i++) {
    if (filled[i]) for (let c = 0; c < 3; c++) d[i * 4 + c] = low[i * 3 + c] + res[i * 3 + c];
  }
  return remaining === 0;
}

/**
 * 把 d（RGBA，寬 w 高 h）裡框 r={x,y,w,h} 的文字 / 浮水印消掉、補成背景（直接改 d）。
 * mode：'smart' 只挖文字像素（找不到明顯的字會自動改整塊）、'block' 整個框重建。
 * 回傳 { mode: 實際用的方式, method: 'exemplar' 範例式補圖 | 'diffuse' 周圍推進補色 } 或 null（框外沒有可參考的背景）。
 */
function annotInpaint(d, w, h, r, mode) {
  const N = w * h;
  let mask = mode === 'smart' ? annotTextMask(d, w, h, r, 40) : null;
  const used = mask ? 'smart' : 'block';
  if (!mask) {
    mask = new Uint8Array(N);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) mask[y * w + x] = 1;
  }
  const b = { x0: w, y0: h, x1: -1, y1: -1 };
  let nKnown = 0;
  for (let i = 0; i < N; i++) {
    if (!mask[i]) { nKnown++; continue; }
    const x = i % w;
    const y = (i - x) / w;
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
  }
  if (!nKnown || b.x1 < 0) return null;
  const work = mask.slice();
  if (annotExemplarFill(d, w, h, work, b)) return { mode: used, method: 'exemplar' };

  // 附近沒有完整背景可搬（圖太小）：剩下的用周圍像素推進補色
  const known = new Uint8Array(N);
  const v = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    v[i * 3] = d[i * 4]; v[i * 3 + 1] = d[i * 4 + 1]; v[i * 3 + 2] = d[i * 4 + 2];
    known[i] = work[i] ? 0 : 1;
  }
  annotDiffuse(v, known, w, h, ANNOT_FILL_R);
  for (let i = 0; i < N; i++) {
    if (!work[i]) continue;
    d[i * 4] = v[i * 3]; d[i * 4 + 1] = v[i * 3 + 1]; d[i * 4 + 2] = v[i * 3 + 2]; d[i * 4 + 3] = 255;
  }
  return { mode: used, method: 'diffuse' };
}

/** 從原圖（＋之前已經消除過的補丁）裁出框附近，做智慧消除，回傳補丁圖 { url, x, y, w, h, avgHex, mode, method }；讀不到像素就回傳 null。 */
function annotErasePatch(imgEl, patches, rect, mode) {
  try {
    const W = imgEl.naturalWidth;
    const H = imgEl.naturalHeight;
    const x = Math.max(0, Math.floor(rect.left));
    const y = Math.max(0, Math.floor(rect.top));
    const x2 = Math.min(W, Math.ceil(rect.left + rect.width));
    const y2 = Math.min(H, Math.ceil(rect.top + rect.height));
    const rw = x2 - x;
    const rh = y2 - y;
    if (rw < 2 || rh < 2) return null;
    // 往外多取 1.5 個框的大小，才有地方找可以搬的背景（只取一個框大小時，框加上下參考邊後剛好放不下）
    const gx = Math.round(rw * 1.5) + 16;
    const gy = Math.round(rh * 1.5) + 16;
    const X0 = Math.max(0, x - gx), Y0 = Math.max(0, y - gy);
    const X1 = Math.min(W, x2 + gx), Y1 = Math.min(H, y2 + gy);
    const cw = X1 - X0, ch = Y1 - Y0;
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgEl, -X0, -Y0);
    (patches || []).forEach((p) => {
      const el = p.getElement && p.getElement();
      if (el) ctx.drawImage(el, p.left - X0, p.top - Y0, p.width * (p.scaleX || 1), p.height * (p.scaleY || 1));
    });
    const id = ctx.getImageData(0, 0, cw, ch);
    const res = annotInpaint(id.data, cw, ch, { x: x - X0, y: y - Y0, w: rw, h: rh }, mode);
    if (!res) return null;
    let s0 = 0, s1 = 0, s2 = 0;
    for (let yy = y - Y0; yy < y2 - Y0; yy++) {
      for (let xx = x - X0; xx < x2 - X0; xx++) {
        const i = (yy * cw + xx) * 4;
        s0 += id.data[i]; s1 += id.data[i + 1]; s2 += id.data[i + 2];
      }
    }
    const n = rw * rh;
    const avgHex = '#' + [s0, s1, s2].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
    const out = document.createElement('canvas');
    out.width = rw;
    out.height = rh;
    out.getContext('2d').putImageData(id, -(x - X0), -(y - Y0));
    return Object.assign({ url: out.toDataURL('image/png'), x, y, w: rw, h: rh, avgHex }, res);
  } catch (e) {
    return null;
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
    let savedCoverMode = '';
    try { savedCoverMode = localStorage.getItem('annot_cover_mode') || ''; } catch (e) { /* 不能存就用預設 */ }
    const state = {
      tool: 'badge', color: ANNOT_COLORS[0], size: 'm', badgeStyle: 'round', textBg: false, nextNo: 1,
      coverMode: ANNOT_COVER_MODES.some((m) => m[0] === savedCoverMode) ? savedCoverMode : 'smart',
    };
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
          <label class="an-cover-opt" title="智慧去字：只挖掉跟背景不同色的字；整塊補背景：框內全部重建（淡浮水印、字跟背景顏色太接近時用）">消除方式 <select class="an-cover-mode">${ANNOT_COVER_MODES.map(([k, v]) => `<option value="${k}"${k === state.coverMode ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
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
        case 'erase':
          return ob; // 補回去的背景不跟著換顏色
        default:
          ob.set({ stroke: color });
          return ob;
      }
    };

    const applyInteractivity = (ob) => {
      ob.set({ cornerColor: '#2c5aa0', borderColor: '#2c5aa0', transparentCorners: false, cornerSize: 12 });
      // 消除後補回的背景固定在原位（拖走會露出原本的字），只能選取後刪除
      if (ob.annoKind === 'erase') ob.set({ lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true, hasControls: false });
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
      dialog.querySelectorAll('.an-cover-opt').forEach((n) => (n.style.display = key === 'cover' ? '' : 'none'));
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

    /** 遮蓋框畫好：挖掉文字補回背景（或純色蓋上），再問要改寫成什麼字（放在框正中間，字色自動跟底色對比） */
    async function finishCover(rect) {
      let fill = null;
      if (state.coverMode !== 'solid') {
        const done = canvas.getObjects().filter((ob) => ob.annoKind === 'erase');
        const patch = annotErasePatch(imgEl, done, rect, state.coverMode);
        if (patch) {
          try {
            const el = await annotLoadImage(patch.url);
            const im = new fabric.FabricImage(el, { left: patch.x, top: patch.y, originX: 'left', originY: 'top', annoKind: 'erase' });
            const idx = canvas.getObjects().indexOf(rect);
            canvas.remove(rect);
            canvas.insertAt(Math.max(0, idx), im);
            applyInteractivity(im);
            fill = patch.avgHex;
          } catch (e) {
            fill = null;
          }
        }
      }
      if (!fill) {
        // 純色覆蓋，或讀不到圖片像素（例如跨網域圖片）時的備案
        fill = annotSampleBg(imgEl, rect.left, rect.top, rect.width, rect.height);
        rect.set({ fill, stroke: null, strokeWidth: 0, strokeDashArray: null });
      }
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
    $q('.an-cover-mode').addEventListener('change', (e) => {
      state.coverMode = e.target.value;
      try { localStorage.setItem('annot_cover_mode', state.coverMode); } catch (err) { /* 不能存就算了 */ }
    });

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
