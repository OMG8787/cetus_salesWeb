/**
 * filetext.js - 在瀏覽器裡把使用者選的檔案讀成文字（BOT 設定的知識庫、知識投稿頁共用）
 *   文字檔（txt / md / csv / json / html…）直接讀；PDF 用 pdf.js 取出文字（掃描的圖片 PDF 讀不到字）。
 *   Word 等其他格式瀏覽器讀不了：fileNeedsServer() 回 true，由呼叫端把檔案（base64）交給伺服器轉。
 */

const FILE_TEXT_EXT = /\.(txt|md|markdown|csv|json|html?|xml|log)$/i;
const FILE_SERVER_EXT = /\.(docx?|rtf|odt)$/i;

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('載入失敗：' + src));
    document.head.appendChild(s);
  });
}

async function readPdfText(file) {
  await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((it) => it.str).join(' ').replace(/[ \t]+/g, ' ').trim());
  }
  return pages.filter(Boolean).join('\n\n');
}

/** 瀏覽器讀不了、要交給伺服器轉文字的檔案（Word 等）。 */
function fileNeedsServer(file) {
  return FILE_SERVER_EXT.test(file.name);
}

/** 檔案 → 文字（整理過多的空白行）。不支援的格式丟出錯誤。 */
async function readFileText(file) {
  let text;
  if (/\.pdf$/i.test(file.name)) text = await readPdfText(file);
  else if (FILE_TEXT_EXT.test(file.name) || /^text\//.test(file.type || '')) {
    text = await file.text();
    if (/\.html?$/i.test(file.name)) {
      const d = new DOMParser().parseFromString(text, 'text/html');
      d.querySelectorAll('script,style,noscript').forEach((e) => e.remove());
      text = (d.body ? d.body.innerText || d.body.textContent : text).replace(/\n{3,}/g, '\n\n');
    } else if (/\.json$/i.test(file.name)) {
      try {
        text = JSON.stringify(JSON.parse(text), null, 2);
      } catch (e) {
        // 不是合法 JSON 就照原文
      }
    }
  } else throw new Error('瀏覽器讀不了這種檔案：' + file.name);
  return String(text).replace(/^﻿/, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** 檔案 → base64（不含 data: 開頭）。 */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).replace(/^data:[^,]*,/, ''));
    fr.onerror = () => reject(new Error('讀取檔案失敗'));
    fr.readAsDataURL(file);
  });
}

/** 圖片縮到長邊 1600 以內（JPEG 0.88）；小檔案（1.5MB 內的 JPG / PNG / WebP）直接上傳原檔 */
function prepareImage(file) {
  return new Promise((resolve, reject) => {
    const asIs = file.size <= 1.5 * 1024 * 1024 && /^image\/(jpeg|png|webp|gif)$/.test(file.type);
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀不到這個檔案'));
    reader.onload = () => {
      const url = reader.result;
      if (asIs) return resolve({ mimeType: file.type, base64: String(url).split(',')[1], preview: url });
      if (file.type === 'image/gif') return reject(new Error('GIF 超過 1.5MB，請先縮小'));
      const img = new Image();
      img.onerror = () => reject(new Error('這不是圖片檔'));
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k));
        c.height = Math.max(1, Math.round(img.height * k));
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/jpeg', 0.88);
        resolve({ mimeType: 'image/jpeg', base64: out.split(',')[1], preview: out });
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  });
}
