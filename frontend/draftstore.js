/**
 * draftstore.js - 報告草稿儲存（評估報告、客戶替代方案建議共用）
 * ------------------------------------------------------------
 * 存在這台電腦瀏覽器的 IndexedDB（資料庫 aoi_reports / drafts），圖片多也放得下；
 * IndexedDB 不能用（file:// 開啟、無痕視窗卡住）時退回 localStorage。
 * 各頁面用不同的 key 前綴區分（evalreport_、altplan_）。
 * ------------------------------------------------------------
 */
const DraftStore = (() => {
  let dbPromise = null;
  const open = () =>
    dbPromise ||
    (dbPromise = new Promise((resolve, reject) => {
      // 有些環境（例如直接用 file:// 開、無痕視窗）IndexedDB 會卡住不回應，3 秒沒開成就改用 localStorage
      const timer = setTimeout(() => reject(new Error('IndexedDB timeout')), 3000);
      const req = indexedDB.open('aoi_reports', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('drafts');
      req.onsuccess = () => { clearTimeout(timer); resolve(req.result); };
      req.onerror = () => { clearTimeout(timer); reject(req.error); };
    }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('drafts', mode);
      const req = fn(tx.objectStore('drafts'));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
    });
  };
  const readLocal = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null');
    } catch (e) {
      return null;
    }
  };
  return {
    async get(key) {
      try {
        return await run('readonly', (s) => s.get(key));
      } catch (e) {
        return readLocal(key);
      }
    },
    async set(key, value) {
      try {
        await run('readwrite', (s) => s.put(value, key));
      } catch (e) {
        localStorage.setItem(key, JSON.stringify(value)); // 失敗會丟例外，由呼叫端顯示
      }
    },
    async del(key) {
      try {
        await run('readwrite', (s) => s.delete(key));
      } catch (e) {
        // IndexedDB 不能用就只清 localStorage
      }
      try { localStorage.removeItem(key); } catch (e) {}
    },
  };
})();
