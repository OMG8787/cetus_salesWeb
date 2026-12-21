// 2026-12-17：每個帳號的 API 權限（開放 / 等級 / 功能區）＋金鑰範圍。2026-12-21：預設不綁帳號權限（帳號、API 分開），勾「綁定帳號權限」才也要過網站權限
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')] });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
const mk = (u, role, extra) => ctx.appendObjectRow('Users', Object.assign({ Username: u, PasswordHash: 'x', Role: role, DisplayName: u + '名' }, extra || {}));
mk('boss', 'admin');
mk('ed', 'editor');
mk('lim', 'limited', { Perms: JSON.stringify({ customers: 'view' }) });
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'boss', displayName: (u || 'boss') + '名' } }, body));
const setAcc = (u, access) => call('handleApiAccessSave', { username: u, access });
const key = (u, scope) => call('handleApiKeyCreate', { scope }, u).apiKey;

// ---- 預設值 ----
let a = ctx.apiAccessOf_(ctx.findUserRow_('boss'));
ok(a.on && a.level === 'delete' && a.isDefault && a.blocks.indexOf('admin') < 0 && a.blocks.indexOf('customers') > -1, '管理員預設：開放、讀寫刪、不含帳號與系統管理');
a = ctx.apiAccessOf_(ctx.findUserRow_('ed'));
ok(!a.on && a.isDefault, '一般帳號預設不開放');
ok(!call('handleApiKeyCreate', {}, 'ed').success, '沒開放不能產生金鑰');

// ---- 管理員預設金鑰：可讀寫刪業務資料，帳號管理要另外勾 ----
const kb = key('boss');
ok(post({ action: 'getCustomers', apiKey: kb }).success, '管理員金鑰可以讀客戶');
let r = post({ action: 'getUsers', apiKey: kb });
ok(!r.success && /沒有開放「🔐 帳號與系統管理」/.test(r.message), '帳號管理預設不開放給 API');
setAcc('boss', { on: true, level: 'delete', blocks: ['customers', 'admin'] });
ok(post({ action: 'getUsers', apiKey: kb }).success, '勾了帳號與系統管理就能用');
ok(!post({ action: 'searchProducts', apiKey: kb }).success, '沒勾產品就不能查產品（管理員網站權限再大也一樣）');

// ---- 等級 ----
setAcc('ed', { on: true, level: 'read', blocks: ['customers'] });
const ke = key('ed');
ok(post({ action: 'getCustomers', apiKey: ke }).success, '只能讀取：讀可以');
r = post({ action: 'addCustomer', apiKey: ke, companyName: 'A公司' });
ok(!r.success && /只能讀取/.test(r.message), '只能讀取：新增被擋');
setAcc('ed', { on: true, level: 'write', blocks: ['customers'] });
ok(post({ action: 'addCustomer', apiKey: ke, companyName: 'A公司' }).success, '讀寫：新增可以（同一把金鑰，權限即時生效）');
ok(post({ action: 'getMemos', apiKey: ke }).success, '個人功能（備忘錄）不用勾功能區');

// ---- 第 1 關（2026-12-21 改）：預設不綁帳號權限，API 能做什麼只看 API 權限；管理員勾「綁定帳號權限」才不能超過網站權限 ----
ok(ctx.apiAccessOf_(ctx.findUserRow_('lim')).bind === false && ctx.apiAccessOf_(ctx.findUserRow_('boss')).bind === false, '預設不綁（管理員、一般帳號都是）');
setAcc('lim', { on: true, level: 'delete', blocks: ['customers', 'products'] });
const kl = key('lim');
ok(ctx.apiAccessOf_(ctx.findUserRow_('lim')).bind === false, '沒帶 bind 存起來就是不綁');
r = post({ action: 'addCustomer', apiKey: kl, companyName: 'B公司' });
ok(r.success, '不綁：網站只能查看客戶，API 給讀寫刪就能新增');
ok(post({ action: 'searchProducts', apiKey: kl }).success, '不綁：網站沒有產品權限，API 勾了產品就能查');
ok(!post({ action: 'getUsers', apiKey: kl }).success, '不綁也不能超過 API 權限（沒勾帳號與系統管理）');
// 綁定：回到原本「不能超過網站權限」
setAcc('lim', { on: true, level: 'delete', blocks: ['customers', 'products'], bind: true });
ok(ctx.apiAccessOf_(ctx.findUserRow_('lim')).bind === true, '綁定存起來');
r = post({ action: 'addCustomer', apiKey: kl, companyName: 'B2公司' });
ok(!r.success && /只有查看權限/.test(r.message), '綁定：網站只能查看客戶 → API 開讀寫刪也不能新增');
ok(!post({ action: 'searchProducts', apiKey: kl }).success, '綁定：網站沒有產品權限 → API 勾了產品也不能查');
// 沒有任何功能權限的帳號（像 AntonyMuse）：不綁時照 API 權限用 BOT 設定、案例分享
mk('none', 'limited', { Perms: JSON.stringify({}) });
setAcc('none', { on: true, level: 'write', blocks: ['bot', 'casebank'] });
const kn = key('none');
ok(post({ action: 'botGetSettings', apiKey: kn }).success, '帳號沒功能權限，API 給 BOT 設定 → 可以讀 BOT 設定');
r = post({ action: 'caseShareList', apiKey: kn });
ok(r.success && r.canRag === true, '功能內部的判斷也照 API 權限（案例分享可整理進知識庫 = BOT 設定可編輯）');
ok(post({ action: 'botAlerts', apiKey: kn }).canAck === true, '機器人警示能不能處理也照 API 權限');
ok(!post({ action: 'getCustomers', apiKey: kn }).success, '沒勾的功能區照樣擋');
r = post({ action: 'apiCatalog', apiKey: kn });
ok(r.actions.find((x) => x.action === 'botGetSettings').allowed && !r.actions.find((x) => x.action === 'getCustomers').allowed, 'apiCatalog 照不綁的規則算');
setAcc('none', { on: true, level: 'write', blocks: ['bot', 'casebank'], bind: true });
ok(!post({ action: 'botGetSettings', apiKey: kn }).success, '綁定後：帳號沒有 BOT 權限就不能用');
r = post({ action: 'apiCatalog', apiKey: kn });
ok(!r.actions.find((x) => x.action === 'botGetSettings').allowed, 'apiCatalog 照綁定的規則算');
// 不綁也還是要過：帳號還在、不是臨時密碼
setAcc('none', { on: true, level: 'write', blocks: ['bot'] });
ctx.updateRowFields('Users', ctx.findUserRowIndex_('none'), { MustChange: '是' });
r = post({ action: 'botGetSettings', apiKey: kn });
ok(!r.success && /請先更新密碼/.test(r.message), '不綁也擋臨時密碼帳號');
ctx.updateRowFields('Users', ctx.findUserRowIndex_('none'), { MustChange: '' });
// 網站登入照舊：不受 API 權限影響
let siteDenied = false;
try { ctx.requirePermission_('botGetSettings', { username: 'none' }); } catch (e) { siteDenied = true; }
ok(siteDenied, '網站登入照帳號權限（API 開了也不會讓網站多出權限）');

// ---- 第 3 關：金鑰範圍 ----
const kr = key('ed', 'read');
ok(ctx.findUserRow_('ed').ApiKeyScope === 'read', '金鑰範圍存起來');
ok(post({ action: 'getCustomers', apiKey: kr }).success, '唯讀金鑰可以讀');
r = post({ action: 'addCustomer', apiKey: kr, companyName: 'C公司' });
ok(!r.success && /這把 API 金鑰只能讀取/.test(r.message), '唯讀金鑰不能寫（帳號是讀寫也一樣）');
r = post({ action: 'apiCatalog', apiKey: kr });
ok(r.success && r.scope === 'read' && r.actions.find((x) => x.action === 'getCustomers').allowed && !r.actions.find((x) => x.action === 'addCustomer').allowed, 'apiCatalog 照三關算 allowed');

// ---- 關掉 = 已有的金鑰全部不能用；金鑰不能改 API 權限 ----
setAcc('ed', { on: false, level: 'write', blocks: ['customers'] });
r = post({ action: 'getCustomers', apiKey: kr });
ok(!r.success && /沒有開放 API/.test(r.message), '關掉之後舊金鑰立刻失效');
r = post({ action: 'apiAccessSave', apiKey: kb, username: 'boss', access: { on: true, level: 'delete', blocks: ['admin', 'products'] } });
ok(!r.success && /不開放用 API 金鑰/.test(r.message), '金鑰不能幫自己開權限');
ok(!ctx.handleGetUsers({ _user: { username: 'boss' } }).users.find((u) => u.Username === 'boss').ApiAccessObj.blocks.includes('products'), '權限沒被改到');

// ---- 回到預設、非管理員不能設定 ----
ok(setAcc('boss', null).access.isDefault, 'access = null 回到預設');
ok(!post({ action: 'apiAccessSave', token: 'x', username: 'ed', access: { on: true } }).success, '沒登入不能改');
let denied = false;
try {
  ctx.requirePermission_('apiAccessSave', { username: 'ed' });
} catch (e) {
  denied = true;
}
ok(denied, '一般帳號不能設定 API 權限');
const gu = ctx.handleGetUsers({ _user: { username: 'boss' } });
ok(gu.apiBlocks.some((b) => b.key === 'admin') && gu.apiLevels.delete, '帳號管理拿得到功能區與等級清單');

// ---- 金鑰放在網址參數（Apps Script 讀不到 HTTP 標頭，有些 AI 工具只能這樣帶）----
setAcc('ed', { on: true, level: 'write', blocks: ['customers'] });
const kq = key('ed');
const postQ = (body, q) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) }, parameter: q }).s);
ok(postQ({ action: 'getCustomers' }, { apiKey: kq }).success, '網址參數的金鑰可以用');
r = postQ({ action: 'addCustomer', companyName: 'Q公司' }, { apiKey: kq });
ok(r.success, '網址金鑰一樣照帳號 API 權限（讀寫可以新增）');
r = postQ({ action: 'getCustomers', apiKey: 'ak_' + 'b'.repeat(64) }, { apiKey: kq });
ok(!r.success && /錯誤或已停用/.test(r.message), '內容裡有金鑰時以內容為準，不會被網址蓋掉');
r = postQ({ action: 'changePassword' }, { apiKey: kq });
ok(!r.success && /不開放用 API 金鑰/.test(r.message), '網址金鑰一樣不能做封鎖的動作');
ok(!postQ({ action: 'getCustomers' }, {}).success && !postQ({ action: 'getCustomers' }).success, '沒帶任何金鑰照樣擋');

// ---- 已部署過舊版（EXT_SCHEMA 旗標 = 1、Users 還沒有 ApiAccess 欄位）也要能存 ----
{
  const env2 = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')] });
  const c2 = env2.ctx;
  const users = c2.getSheet('Users');
  const hdr = users.getRange(1, 1, 1, users.getLastColumn()).getValues()[0].filter((h) => h !== 'ApiAccess' && h !== 'ApiKeyScope');
  users.rows = [hdr.slice()]; // 模擬舊版部署的 Users 分頁：沒有 ApiAccess、ApiKeyScope 兩欄
  c2.appendObjectRow('Users', { Username: 'boss', PasswordHash: 'x', Role: 'admin' });
  c2.appendObjectRow('Users', { Username: 'muse', PasswordHash: 'x', Role: 'limited' });
  c2.PropertiesService.getScriptProperties().setProperty('EXT_SCHEMA', '1');
  const sv = c2.handleApiAccessSave({ _user: { username: 'boss' }, username: 'muse', access: { on: true, level: 'write', blocks: [] } });
  ok(sv.success && sv.access.on && sv.access.level === 'write', '舊版部署過（旗標 1）也會補欄位、存得進去');
}

// 不綁：一般帳號 API 給「讀寫刪」就能刪（網站上刪除只有系統管理員能做）；綁定時照網站規則
setAcc('lim', { on: true, level: 'delete', blocks: ['customers'] });
const kd = key('lim');
ok(post({ action: 'apiCatalog', apiKey: kd }).actions.find((x) => x.action === 'deleteCustomer').allowed, '不綁 + 讀寫刪：一般帳號可以用 API 刪客戶');
setAcc('lim', { on: true, level: 'delete', blocks: ['customers'], bind: true });
ok(!post({ action: 'apiCatalog', apiKey: kd }).actions.find((x) => x.action === 'deleteCustomer').allowed, '綁定：照網站規則不能刪');

// 畫面用的帳號權限多帶「可投稿」「有沒有開放 API」（只給該看的人看到知識投稿、API 手冊、API 紀錄）
mk('kbu', 'limited', { KbUpload: '是' });
let ac = ctx.accessOf_(ctx.findUserRow_('kbu'));
ok(ac.kbUpload === true && ac.api === false, '可投稿、沒開 API');
ac = ctx.accessOf_(ctx.findUserRow_('none'));
ok(ac.kbUpload === false && ac.api === true, '沒投稿權、有開 API');
ac = ctx.accessOf_(ctx.findUserRow_('boss'));
ok(ac.kbUpload === true && ac.api === true, '系統管理員：可投稿、API 預設開放');
ok(post({ action: 'getProfile', apiKey: kn }).access.api === true, 'getProfile 帶回新欄位（前端換頁時重抓用）');

console.log('api-access checks passed: ' + pass);
