// API 手冊共用：從 Code.gs 原始碼找出一個處理函式「實際會讀的 body 欄位」。
// 會跟進把 body 傳下去的輔助函式（例如 psMatch_(sh, body)、wsCleanEvent_(body)），最多 3 層。
// tools/gen-api-doc.js（產生手冊）與 apps-script/tests/api-doc.test.js（檢查範例參數沒寫錯）共用。

const IGNORE = new Set(['_user', 'token', 'action', 'apiKey']);

function makeParamReader(src) {
  const bodies = {};
  /** 函式本體與參數名稱（從 function 名稱( 開始到下一個頂層 function 為止） */
  function fnInfo(name) {
    if (bodies[name] !== undefined) return bodies[name];
    const i = src.indexOf('\nfunction ' + name + '(');
    if (i < 0) return (bodies[name] = null);
    const next = src.indexOf('\nfunction ', i + 10);
    const text = src.slice(i, next < 0 ? undefined : next);
    const args = (text.match(/^\nfunction \w+\(([^)]*)\)/) || [, ''])[1].split(',').map((s) => s.trim()).filter(Boolean);
    return (bodies[name] = { text, args });
  }

  /** name 這個函式裡，叫做 argName 的那個參數被讀了哪些欄位 */
  function paramsOf(name, argName, depth, seen) {
    const info = fnInfo(name);
    if (!info || !argName) return [];
    const key = name + ':' + argName;
    if (seen.has(key)) return [];
    seen.add(key);
    const esc = argName.replace(/\$/g, '\\$');
    const out = [...info.text.matchAll(new RegExp('\\b' + esc + '\\.(\\w+)', 'g'))].map((m) => m[1]);
    if (depth < 3) {
      // 把 argName 整個傳給別的函式：helper(a, body, ...) → 跟進 helper 對應位置的參數
      const callRe = new RegExp('\\b(\\w+)\\(([^()]*\\b' + esc + '\\b[^()]*)\\)', 'g');
      for (const m of info.text.matchAll(callRe)) {
        const callee = m[1];
        if (callee === name || /^(if|for|while|switch|return|function)$/.test(callee)) continue;
        const parts = m[2].split(',').map((s) => s.trim());
        const idx = parts.indexOf(argName);
        if (idx < 0) continue;
        const sub = fnInfo(callee);
        if (sub && sub.args[idx]) out.push(...paramsOf(callee, sub.args[idx], depth + 1, seen));
      }
    }
    return out;
  }

  return function bodyParams(fnName) {
    const info = fnInfo(fnName);
    if (!info) return [];
    return [...new Set(paramsOf(fnName, info.args[0] || 'body', 0, new Set()))].filter((p) => !IGNORE.has(p));
  };
}

module.exports = { makeParamReader, IGNORE };
