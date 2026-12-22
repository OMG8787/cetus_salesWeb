// 2026-12-22：API 說明（API_DOC）＋ apiCatalog 回傳說明與範例，AI 呼叫一次就會用（參考 FonegleWeb 的 apiSchema）
// 檢查：每個能用 API 金鑰呼叫的動作都有說明與範例；範例的參數名稱是程式真的會讀的；apiCatalog 回傳 guide、desc、example、why；
// apiCatalog 只讀一次帳號資料（以前每個動作各讀一次，要 30 秒左右）；API 手冊的動作一覽（frontend/api-actions.js）跟 Code.gs 同步。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { makeParamReader } = require('../../tools/api-doc-lib');
const codePath = path.join(__dirname, '..', 'Code.gs');
const src = fs.readFileSync(codePath, 'utf8');
const { ctx } = makeEnv({ files: [codePath] });
const bodyParams = makeParamReader(src);
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};

// ---- 每個動作的說明與範例 ----
const groups = [ctx.ROUTES, ctx.botRoutes_(), ctx.copyRoutes_(), ctx.prospectRoutes_(), ctx.caseNotesRoutes_(), ctx.cloudRoutes_(), ctx.trainRoutes_(), ctx.extRoutes_()];
const routes = {};
groups.forEach((g) => Object.keys(g).forEach((a) => (routes[a] = g[a])));
const blocked = new Set(ctx.API_BLOCKED);
const missing = [];
const noExample = [];
const badKeys = [];
let apiCount = 0;
Object.keys(routes).forEach((a) => {
  const d = ctx.API_DOC[a];
  if (!d || !d[0]) return missing.push(a);
  const api = routes[a].auth && !blocked.has(a);
  if (!api) return;
  apiCount++;
  if (!d[1] || typeof d[1] !== 'object') return noExample.push(a);
  const known = new Set(bodyParams(routes[a].fn.name));
  Object.keys(d[1]).forEach((k) => {
    if (!known.has(k)) badKeys.push(a + '.' + k);
  });
});
ok(!missing.length, '每個動作都要有說明：' + missing.join(', '));
ok(!noExample.length, '能用 API 的動作都要有參數範例：' + noExample.join(', '));
ok(!badKeys.length, '範例的參數名稱要是程式會讀的（打錯字 AI 會照抄）：' + badKeys.join(', '));
ok(apiCount > 150, '能用 API 的動作數量合理：' + apiCount);
const stale = Object.keys(ctx.API_DOC).filter((a) => !routes[a]);
ok(!stale.length, 'API_DOC 不要留已經不存在的動作：' + stale.join(', '));
// 不能用 API 的動作不要給範例（免得 AI 以為可以呼叫）
const exampleOnBlocked = Object.keys(routes).filter((a) => (!routes[a].auth || blocked.has(a)) && ctx.API_DOC[a] && ctx.API_DOC[a][1]);
ok(!exampleOnBlocked.length, '不能用 API 的動作不給範例：' + exampleOnBlocked.join(', '));

// ---- 參數擷取會跟進輔助函式 ----
const pq = bodyParams('handleProspectQuery');
ok(['q', 'stages', 'sources', 'has', 'page', 'size'].every((p) => pq.includes(p)), 'prospectQuery 的篩選參數（在 psFilter_ 裡讀）抓得到：' + pq.join(','));
const ce = bodyParams('handleCalSaveEvent');
ok(['title', 'startDate', 'endTime', 'location'].every((p) => ce.includes(p)), 'calSaveEvent 的欄位（在 wsCleanEvent_ 裡讀）抓得到');
ok(bodyParams('handleKbSubmit').includes('chunks'), 'kbSubmit 的 chunks（在 ktInput_ 裡讀）抓得到');

// ---- apiCatalog ----
const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
ctx.appendObjectRow('Users', { Username: 'boss', PasswordHash: 'x', Role: 'admin', DisplayName: '老闆' });
ctx.appendObjectRow('Users', { Username: 'lim', PasswordHash: 'x', Role: 'limited', DisplayName: '小林', Perms: JSON.stringify({}) });
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u, displayName: u } }, body));
call('handleApiAccessSave', { username: 'lim', access: { on: true, level: 'write', blocks: ['bot'] } }, 'boss');
const key = call('handleApiKeyCreate', {}, 'lim').apiKey;

const origFind = ctx.findUserRow_;
let reads = 0;
ctx.findUserRow_ = function (u) {
  reads++;
  return origFind(u);
};
let r = post({ action: 'apiCatalog', apiKey: key });
ctx.findUserRow_ = origFind;
ok(r.success, 'apiCatalog 成功');
ok(reads < 10, 'apiCatalog 只讀幾次帳號資料，不是每個動作各讀一次：' + reads);
ok(r.guide && /POST/.test(r.guide.call) && /success/.test(r.guide.response) && r.guide.errors && r.guide.formats, '回傳呼叫說明 guide（格式、回應、錯誤、日期）');
const by = {};
r.actions.forEach((x) => (by[x.action] = x));
ok(by.botConversations.allowed && /userId/.test(by.botConversations.desc) && by.botConversations.example, '有開放的動作：allowed、說明、範例');
ok(by.botKbSave.allowed && by.botKbSave.example.type === 'faq', '範例是物件，照著改值就能用');
ok(!by.getCustomers.allowed && /沒有開放「/.test(by.getCustomers.why), '沒開放的功能區：allowed=false 並寫出原因');
ok(!by.botKbDelete.allowed && /不能刪除/.test(by.botKbDelete.why), '等級不夠：寫出原因');
ok(!by.changePassword.allowed && /不開放用 API/.test(by.changePassword.why) && !by.changePassword.example, '不開放 API 的動作：原因、沒有範例');
ok(!by.login.allowed && by.login.why, '不用金鑰的動作（login）不算這把金鑰能用的');
ok(by.getProfile.allowed && by.apiCatalog.allowed, '個人功能不用勾功能區');
ok(r.total === r.actions.length && r.allowedCount > 0 && r.allowedCount < r.total, '回傳總數與能用的數量');

r = post({ action: 'apiCatalog', apiKey: key, onlyAllowed: true });
ok(r.actions.length === r.allowedCount && r.actions.every((x) => x.allowed) && r.total > r.actions.length, 'onlyAllowed = true 只回能用的');
ok(r.actions.some((x) => x.action === 'botThread') && !r.actions.some((x) => x.action === 'getCustomers'), 'onlyAllowed 的內容正確');

// 綁定帳號權限：網站沒有 BOT 權限 → 原因是「權限不足」
call('handleApiAccessSave', { username: 'lim', access: { on: true, level: 'write', blocks: ['bot'], bind: true } }, 'boss');
r = post({ action: 'apiCatalog', apiKey: key });
const t = r.actions.filter((x) => x.action === 'botThread')[0];
ok(!t.allowed && /權限不足/.test(t.why), '綁定時網站權限不夠：寫出「權限不足」');
// 跟實際呼叫的結果一致
const real = post({ action: 'botThread', apiKey: key, userId: 'x' });
ok(!real.success && /權限不足/.test(real.message), 'apiCatalog 的判斷跟實際呼叫一致（綁定）');
call('handleApiAccessSave', { username: 'lim', access: { on: true, level: 'write', blocks: ['bot'] } }, 'boss');
r = post({ action: 'apiCatalog', apiKey: key });
const mismatch = [];
['botThread', 'botKbList', 'getCustomers', 'botKbDelete', 'getMemos', 'searchProducts'].forEach((a) => {
  const c = r.actions.filter((x) => x.action === a)[0];
  const res = post(Object.assign({ action: a, apiKey: key }, ctx.API_DOC[a][1] || {}));
  const denied = !res.success && /🔐|權限不足|不開放/.test(res.message || '');
  if (c.allowed === denied) mismatch.push(a + '（目錄 ' + c.allowed + '，實際 ' + (res.message || 'ok') + '）');
});
ok(!mismatch.length, 'apiCatalog 的 allowed 跟實際呼叫一致：' + mismatch.join('；'));

// 網站登入（不是金鑰）呼叫 apiCatalog 也能用（API 手冊網頁靠這個決定顯示哪些）
r = call('handleApiCatalog', {}, 'boss');
ok(r.success && r.actions.length === r.total, '網站登入也拿得到完整清單');

// ---- API 手冊的動作一覽跟 Code.gs 同步（改了 API_DOC 要重跑 node tools/gen-api-doc.js）----
const win = {};
new Function('window', fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'api-actions.js'), 'utf8'))(win);
const notSynced = win.API_ACTIONS.filter((a) => {
  const d = ctx.API_DOC[a.action] || [];
  return a.desc !== (d[0] || a.desc) || JSON.stringify(a.example || null) !== JSON.stringify(d[1] || null);
}).map((a) => a.action);
ok(win.API_ACTIONS.length === Object.keys(routes).length && !notSynced.length, 'frontend/api-actions.js 跟 API_DOC 同步（沒同步請跑 node tools/gen-api-doc.js）：' + notSynced.slice(0, 5).join(', '));

console.log('api doc checks passed: ' + pass);
