// 2026-12-19：API 紀錄（ApiLogs）——每次用 API 金鑰呼叫都記：誰、什麼時間、做了什麼、帶了哪些資料、結果
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')] });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const post = (body, query) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) }, parameter: query || {} }).s);
const mk = (u, role) => ctx.appendObjectRow('Users', { Username: u, PasswordHash: 'x', Role: role, DisplayName: u + '名' });
mk('boss', 'admin');
mk('ed', 'editor');
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'boss', displayName: (u || 'boss') + '名' } }, body));
call('handleApiAccessSave', { username: 'ed', access: { on: true, level: 'write', blocks: ['customers'] } });
const kb = call('handleApiKeyCreate', {}, 'boss').apiKey;
const ke = call('handleApiKeyCreate', {}, 'ed').apiKey;
const logs = () => ctx.sheetToObjects('ApiLogs').rows;

// ---- 成功的呼叫：誰、做什麼、帶了什麼、結果 ----
ok(post({ action: 'addCustomer', apiKey: ke, companyName: '甲公司', phone: '02-1234' }).success, '新增客戶成功');
let L = logs();
ok(L.length === 1, '記了一筆');
let l = L[0];
ok(l.Username === 'ed' && l.DisplayName === 'ed名', '記下是誰');
ok(l.Action === 'addCustomer' && l.Block === 'customers' && l.Level === '新增修改', '記下做了什麼（動作、功能區、等級）');
ok(l.Result === '成功' && l.Via === '內容', '結果成功、金鑰放在內容');
ok(/companyName=甲公司/.test(l.Params) && /phone=02-1234/.test(l.Params), '記下帶了哪些資料');
ok(!/ak_/.test(l.Params) && !/apiKey/.test(l.Params), '金鑰不會被記下來');
ok(/^\d{4}-\d{2}-\d{2}/.test(String(l.Time)) && typeof l.Ms === 'number', '有時間與耗時');

// ---- 被權限擋下 ----
let r = post({ action: 'searchProducts', apiKey: ke });
ok(!r.success, '沒開產品被擋');
l = logs().slice(-1)[0];
ok(l.Result === '被擋下' && l.Username === 'ed' && /沒有開放/.test(l.Message), '被擋下也記，含原因');

// ---- 金鑰錯：認不出是誰也記 ----
post({ action: 'getCustomers', apiKey: 'ak_' + '0'.repeat(64) });
l = logs().slice(-1)[0];
ok(l.Result === '金鑰錯誤' && l.Username === '' && l.Action === 'getCustomers', '金鑰錯誤也記（帳號空白）');

// ---- 金鑰放網址 ----
ok(post({ action: 'getCustomers' }, { apiKey: ke }).success, '網址帶金鑰可以呼叫');
l = logs().slice(-1)[0];
ok(l.Via === '網址' && l.Username === 'ed' && /回傳 \d+ 筆|筆數|總數/.test(l.Count), '記下金鑰放網址、回傳筆數');

// ---- 清單參數：記幾筆、第一筆名稱；密碼不記 ----
ok(ctx.apiLogParams_({ action: 'x', rows: [{ Name: 'A廠' }, { Name: 'B廠' }], password: 'secret123', token: 't' }) === 'rows：2 筆（A廠 等）', '清單記筆數與第一筆；密碼、token 不記');
ok(/…（200 字）/.test(ctx.apiLogParams_({ note: 'x'.repeat(200) })), '長文字只記前段與字數');

// ---- 網站本身（帶登入 token）不記 ----
const before = logs().length;
ctx.CacheService.getScriptCache().put('token_T1', JSON.stringify({ username: 'boss', displayName: 'boss名' }), 600);
ok(post({ action: 'getCustomers', token: 'T1' }).success, '網站登入可以呼叫');
ok(logs().length === before, '網站本身的操作不記 API 紀錄');

// ---- 查看：管理員看全部，其他人只看自己 ----
post({ action: 'getCustomers', apiKey: kb });
let g = call('handleGetApiLogs', {}, 'boss');
ok(g.success && g.isAdmin && g.logs.length === logs().length, '管理員看得到全部');
ok(String(g.logs[0].Time) >= String(g.logs[g.logs.length - 1].Time) && g.logs[0].Username === 'boss', '最新的在最前面');
ok(g.summary.find((s) => s.Username === 'ed').Calls === 3 && g.summary.find((s) => s.Username === 'ed').Writes === 1, '各帳號統計：呼叫次數、寫入次數');
g = call('handleGetApiLogs', {}, 'ed');
ok(!g.isAdmin && g.logs.length === 3 && g.logs.every((x) => x.Username === 'ed'), '一般帳號只看得到自己的');
g = call('handleGetApiLogs', { result: '被擋下' }, 'boss');
ok(g.logs.length === 1 && g.logs[0].Action === 'searchProducts', '可依結果篩選');
g = call('handleGetApiLogs', { keyword: '甲公司' }, 'boss');
ok(g.logs.length === 1, '可用關鍵字找（含帶的資料）');
r = post({ action: 'getApiLogs', apiKey: ke });
ok(r.success && r.logs.every((x) => x.Username === 'ed'), 'API 也能查自己的紀錄');

// ---- 清除與保留：只有管理員、而且不能用 API ----
r = post({ action: 'clearApiLogs', apiKey: kb });
ok(!r.success && /不開放用 API/.test(r.message), '清除紀錄不能用 API 呼叫（免得清掉自己的痕跡）');
ok(!post({ action: 'setApiLogKeep', apiKey: kb, keep: 100 }).success, '保留筆數不能用 API 改');
let thrown = '';
try {
  ctx.requirePermission_('clearApiLogs', { username: 'ed' });
} catch (e) {
  thrown = e.message;
}
ok(/權限不足/.test(thrown), '一般帳號不能清除');

// 保留筆數：超過保留＋200 自動刪最舊的
ok(call('handleSetApiLogKeep', { keep: 100 }).keep === 100, '保留筆數最少 100');
const sh = ctx.getSheet('ApiLogs');
for (let i = 0; i < 300; i++) sh.appendRow(['2026-01-01 00:00:00', 'old', '', 'x']);
post({ action: 'getCustomers', apiKey: ke });
ok(logs().length === 100 && logs().slice(-1)[0].Username === 'ed', '超過保留筆數自動清到剩 100 筆，留最新的');
r = call('handleClearApiLogs', { before: '2026-06-01' });
ok(r.deleted >= 1 && logs().every((x) => String(x.Time) >= '2026-06-01'), '可只清某天以前的');
r = call('handleClearApiLogs', {});
ok(logs().length === 0, '一鍵全部清除');

console.log('api-log ok', pass);
