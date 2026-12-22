// 產生 API 動作清單：從 Code.gs 讀出全部動作（路由）、權限、說明與參數範例（API_DOC；沒寫的用函式上方的註解）、
// 用到的參數（body.xxx，會跟進把 body 傳下去的輔助函式，見 tools/api-doc-lib.js）。
// 輸出 frontend/api-actions.js（API 手冊網頁用）與 docs/API-actions.md。新增 / 修改後端動作後重跑：node tools/gen-api-doc.js
const fs = require('fs');
const path = require('path');
const { makeEnv } = require('../apps-script/tests/gasmock');
const { makeParamReader } = require('./api-doc-lib');

const codePath = path.join(__dirname, '..', 'apps-script', 'Code.gs');
const src = fs.readFileSync(codePath, 'utf8');
const { ctx } = makeEnv({ files: [codePath] });
const DOC = ctx.API_DOC || {};
const bodyParams = makeParamReader(src);

const GROUPS = [
  ['ROUTES', '核心：登入、產品、價格、案件、客戶、聯繫紀錄、帳號、個人工作區', () => ctx.ROUTES],
  ['botRoutes_', 'BOT 設定：客服機器人、員工助理、知識庫、名片', ctx.botRoutes_],
  ['copyRoutes_', '文案製作', ctx.copyRoutes_],
  ['prospectRoutes_', '開發名單（陌生開發、開發信）', ctx.prospectRoutes_],
  ['caseNotesRoutes_', '案件進度與草稿助手', ctx.caseNotesRoutes_],
  ['cloudRoutes_', '雲端工作', ctx.cloudRoutes_],
  ['trainRoutes_', '知識投稿（訓練機器人）', ctx.trainRoutes_],
  ['extRoutes_', 'API 金鑰、發文管理、案例分享', ctx.extRoutes_],
];
const BLOCK = { '*': '登入就能用（個人）', admin: '只有系統管理員', products: '產品與詢價', cases: '案件管理', customers: '客戶與行事曆', files: '檔案製作', copy: '文案製作', bot: 'BOT 設定', prospects: '開發名單', casebank: '案例分享', posts: '發文管理' };
const LEVEL = { r: '查看', w: '新增 / 修改', d: '刪除' };

/** 函式本體（從 function 名稱( 開始到下一個頂層 function 為止）。 */
function fnBody(name) {
  const i = src.indexOf('\nfunction ' + name + '(');
  if (i < 0) return { doc: '', body: '' };
  const next = src.indexOf('\nfunction ', i + 10);
  const body = src.slice(i, next < 0 ? undefined : next);
  // 上方的 /** */ 或 // 註解
  const before = src.slice(Math.max(0, i - 1500), i);
  let doc = '';
  const k = before.lastIndexOf('/**');
  const m = k > -1 ? before.slice(k).match(/^\/\*\*([\s\S]*?)\*\/\s*$/) : null;
  if (m) doc = m[1].replace(/^\s*\*\s?/gm, '').trim();
  else {
    const lines = before.split('\n').reverse();
    const got = [];
    for (const l of lines) {
      if (/^\s*\/\/ /.test(l)) got.unshift(l.replace(/^\s*\/\/\s?/, ''));
      else if (got.length || l.trim()) break;
    }
    doc = got.join(' ');
  }
  return { doc: doc.replace(/\s+/g, ' ').slice(0, 400), body };
}

const blocked = new Set(ctx.API_BLOCKED || []);
const out = [];
GROUPS.forEach(([key, label, f]) => {
  const routes = f ? f() : {};
  Object.keys(routes).forEach((action) => {
    const r = routes[action];
    const fname = r.fn && r.fn.name;
    const perm = ctx.permFor_(action);
    const { doc } = fnBody(fname || '');
    const params = bodyParams(fname || '');
    const d = DOC[action] || [];
    out.push({
      action,
      group: label,
      login: !!r.auth,
      block: r.auth ? (perm ? BLOCK[perm[0]] || perm[0] : '只有系統管理員') : '不用登入（另有金鑰）',
      level: r.auth && perm ? LEVEL[perm[1]] || perm[1] : '',
      apiKey: r.auth && !blocked.has(action),
      desc: d[0] || doc,
      params,
      example: d[1] || null,
    });
  });
});

const js = '// 自動產生：node tools/gen-api-doc.js（不要手動改）\nwindow.API_ACTIONS = ' + JSON.stringify(out, null, 0).replace(/},{/g, '},\n{') + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'frontend', 'api-actions.js'), js);

const md = ['# API 動作一覽（自動產生）', '', '由 `node tools/gen-api-doc.js` 從 `apps-script/Code.gs` 產生，共 ' + out.length + ' 個動作。用法、範例與安全規則見網站「系統 → 🔌 API 手冊」（frontend/api.html）。', ''];
let g = '';
out.forEach((a) => {
  if (a.group !== g) {
    g = a.group;
    md.push('', '## ' + g, '', '| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |', '|---|---|---|---|---|');
  }
  md.push(`| \`${a.action}\` | ${a.block}${a.level ? '・' + a.level : ''}${a.login && !a.apiKey ? '（不開放 API 金鑰）' : ''} | ${a.params.map((p) => '`' + p + '`').join(' ') || '—'} | ${a.desc.replace(/\|/g, '／') || ''} | ${a.example ? '`' + JSON.stringify(a.example).replace(/\|/g, '／') + '`' : '—'} |`);
});
fs.mkdirSync(path.join(__dirname, '..', 'docs'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'API-actions.md'), md.join('\n') + '\n');
console.log('actions: ' + out.length);
