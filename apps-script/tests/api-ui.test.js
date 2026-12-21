// 2026-12-21：API 手冊「簡易操作畫面」產生器（frontend/api-ui.js）
// 1) 產生的 HTML 腳本語法正確、不含金鑰；2) 常用動作都有中文欄位；3) 畫面送出的資料格式，真的 Code.gs 收得了
const assert = require('assert');
const path = require('path');
const vm = require('vm');
const { makeEnv } = require('./gasmock');
const U = require('../../frontend/api-ui.js');
global.window = {};
require('../../frontend/api-actions.js');
const ACTIONS = global.window.API_ACTIONS;

let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};

// ---- 產生器 ----
const apiOnly = ACTIONS.filter((a) => a.apiKey);
const html = U.buildUiHtml(apiOnly, { apiUrl: 'https://example/exec' });
const script = html.match(/<script>\n([\s\S]*)\n<\/script>/)[1];
new vm.Script(script); // 語法錯會丟例外
ok(true, '全部可用動作產生的畫面，腳本語法正確');
ok(!/ak_[0-9a-z]{4}/.test(html), '畫面程式碼裡沒有金鑰');
ok(!/<\/script>[\s\S]*<\/script>[\s\S]*<\/script>/.test(html.replace(/<script>\n[\s\S]*\n<\/script>/, '')), '資料裡的 </script> 有跳脫，不會把頁面截斷');
const simple = apiOnly.filter((a) => U.SIMPLE_ACTIONS.includes(a.action));
ok(simple.length === U.SIMPLE_ACTIONS.length, '常用動作都存在而且能用 API 金鑰呼叫：' + U.SIMPLE_ACTIONS.filter((n) => !simple.some((a) => a.action === n)).join(','));
simple.forEach((a) => ok(U.fieldsOf(a).every((f) => !f.advanced && /[\u4e00-\u9fff]/.test(f.label)), a.action + ' 的欄位都有中文標籤、不在進階'));
ok(U.fieldsOf(ACTIONS.find((a) => a.action === 'saveFollowUp')).find((f) => f.name === 'fields').type === 'json', '一包資料的參數用 JSON 填');
ok(U.fieldsOf(ACTIONS.find((a) => a.action === 'botAssist')).map((f) => f.name).join() === 'text', '網站內部參數（confirm、reset）不出現在畫面');
ok(U.isWrite(ACTIONS.find((a) => a.action === 'addMemo')) && !U.isWrite(ACTIONS.find((a) => a.action === 'getCustomers')), '會寫入的動作標出來（送出前確認）');
// 2026-12-21 使用者：「讓 muse 根據我 API 做一個 UI，讓使用者填，然後 muse 還是依照 API 傳送」
const prompt = U.buildUiPrompt(simple, { apiUrl: 'https://example/exec' });
ok(/由你用我的 API 金鑰照 API 送出/.test(prompt) && /window\.sendToMuse/.test(prompt) && /不要寫進畫面程式碼/.test(prompt) && prompt.includes('```html') && prompt.includes('https://example/exec'), '提示詞：畫面填、Muse 送，附接口說明、API 網址與參考畫面');
const museHtml = prompt.slice(prompt.indexOf('```html'));
ok(!museHtml.includes('id="k"') && !museHtml.includes('https://example/exec'), '參考畫面（muse 模式）沒有金鑰欄位、沒有 API 網址');
ok(/"mode":"muse"/.test(museHtml), '參考畫面是 muse 模式');
const direct = U.buildUiHtml(simple, { apiUrl: 'https://example/exec', mode: 'direct' });
ok(direct.includes('id="k"') && /"mode":"direct"/.test(direct) && direct.includes('https://example/exec'), '下載用（direct 模式）有金鑰欄位與 API 網址');
ok(/"mode":"muse"/.test(U.buildUiHtml(simple, { apiUrl: 'x' })), '沒指定模式時預設 muse（不讓畫面自己拿金鑰）');

// ---- 畫面送出的格式（無頭 Chrome 實際操作抓到的 body），真的後端收得了 ----
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')] });
const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
ctx.appendObjectRow('Users', { Username: 'boss', PasswordHash: 'x', Role: 'admin', DisplayName: '老闆' });
ctx.appendObjectRow('Customers', { CompanyName: '甲公司', Phone: '02-1' });
const key = ctx.handleApiKeyCreate({ _user: { username: 'boss' } }).apiKey;
const bodies = [
  { action: 'getCustomers' },
  { action: 'searchProducts', keyword: '遠心' },
  { action: 'getCases', keyword: '甲' },
  { action: 'workAgenda', days: 0 },
  { action: 'prospectQuery', q: '自動化', size: 20, page: 1 },
  { action: 'calGetEvents', from: '2026-12-21', to: '2026-12-31', scope: 'all' },
  { action: 'todoGet', scope: 'mine', status: 'open' },
  { action: 'getMemos' },
  { action: 'addMemo', title: '買便當', content: '中午', shareMode: 'self' },
];
bodies.forEach((b) => {
  const r = post(Object.assign({ apiKey: key }, b));
  ok(r.success, b.action + ' 照畫面的格式送出成功：' + (r.message || ''));
});
const cust = post({ action: 'getCustomers', apiKey: key });
ok(Array.isArray(cust.customers) && cust.customers.some((c) => c.CompanyName === '甲公司'), '回應有一列一列的資料（畫面會畫成表格）');

console.log('api-ui checks passed: ' + pass);
