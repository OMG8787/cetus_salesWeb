// 雲端工作：送出時觸發 routine（網址與 token 只在後端）、同種工作不能重複送、觸發失敗要記錄原因；
// 雲端 Claude 用專用金鑰回報進度、讀信件處理狀態、把價格放「待確認」；網頁勾選確認後才寫入底價、可略過；權限
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
let fireReply = { code: 200, body: { type: 'routine_fire', claude_code_session_id: 's1', claude_code_session_url: 'https://claude.ai/code/session_01' } };
const { ctx, fetchLog } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')], fetch: () => fireReply });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
const key = ctx.claudeKeyGenerate();
const api = (op, body) => post(Object.assign({ action: 'claudeApi', secret: key, op }, body || {}));
const admin = { username: 'boss', displayName: '老闆' };
ctx.appendObjectRow('Users', { Username: 'boss', PasswordHash: 'x', Role: 'admin', DisplayName: '老闆' });
ctx.appendObjectRow('Users', { Username: 'vw', PasswordHash: 'x', Role: 'viewer', DisplayName: '看' });
ctx.appendObjectRow('Users', { Username: 'cu', PasswordHash: 'x', Role: 'limited', DisplayName: '業務', Perms: JSON.stringify({ customers: 'edit' }) });
const can = (u, action) => {
  try {
    ctx.requirePermission_(action, { username: u });
    return true;
  } catch (e) {
    return false;
  }
};
const URL = 'https://api.anthropic.com/v1/claude_code/routines/trig_01ABC/fire';
const TOKEN = 'sk-ant-oat01-' + 'x'.repeat(40);

// ---- 權限、路由、setup 會建分頁 ----
ok(ctx.getRoute_('cloudJobStart') && ctx.getRoute_('cloudPriceConfirm'), '路由有登記');
ok(can('boss', 'cloudCfgSave') && !can('cu', 'cloudCfgSave'), '雲端設定只有系統管理員');
ok(can('cu', 'cloudJobStart') && can('vw', 'cloudJobs') && !can('vw', 'cloudJobStart'), '有客戶編輯權限才能送工作；查看只能看');
ok(!can('cu', 'cloudPriceConfirm') && !can('vw', 'cloudPriceConfirm') && can('vw', 'cloudPrices'), '確認價格要產品編輯權限');
const all = ctx.allSchemas_();
ok(all.schema.CloudJobs && all.schema.CloudPrices && all.schema.CloudMails && all.text.CloudPrices.indexOf('MailKey') > -1, 'setup 會建 3 個分頁、編號欄位是純文字');

// ---- 沒設定 → 不能送 ----
let r = ctx.handleCloudJobs({ _user: admin });
ok(r.success && r.configured === false && r.jobs.length === 0, '一開始沒設定');
r = ctx.handleCloudJobStart({ _user: admin, kind: 'prospect', params: {} });
ok(!r.success && /還沒設定/.test(r.message) && fetchLog.length === 0, '沒設定 → 擋下、不呼叫外部');

// ---- 設定：網址格式、token 必填、留空沿用、讀不回 token ----
ok(!ctx.handleCloudCfgSave({ fireUrl: 'https://evil.com/fire', token: TOKEN }).success, '網址不是 Anthropic 的 routine → 拒絕');
ok(!ctx.handleCloudCfgSave({ fireUrl: URL }).success, '第一次沒給 token → 拒絕');
ok(ctx.handleCloudCfgSave({ fireUrl: URL, token: TOKEN }).success, '設定成功');
ok(ctx.handleCloudCfgSave({ fireUrl: URL, token: '' }).success, 'token 留空 = 沿用');
r = ctx.handleCloudJobs({ _user: admin });
ok(r.configured && r.fireUrl === URL && JSON.stringify(r).indexOf(TOKEN) < 0, '管理員看得到網址，token 不會回傳');
ok(ctx.handleCloudJobs({ _user: { username: 'vw' } }).fireUrl === undefined, '非管理員看不到網址');

// ---- 參數檢查 ----
ok(!ctx.handleCloudJobStart({ _user: admin, kind: 'xx' }).success, '不認得的種類 → 拒絕');
ok(!ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: { since: '2026/1/1' } }).success, '日期格式錯 → 拒絕');

// ---- 送出撈客戶：帶正確標頭、內容有工作編號與整理過的參數 ----
r = ctx.handleCloudJobStart({ _user: admin, kind: 'prospect', params: { type: '設備商', keyword: 'PCB', count: 99, extra: 'x'.repeat(900), bogus: 1 } });
ok(r.success && r.job.status === 'running' && r.job.sessionUrl === 'https://claude.ai/code/session_01', '送出成功、記下雲端對話網址');
const call = fetchLog[fetchLog.length - 1];
ok(call.url === URL && call.o.headers.Authorization === 'Bearer ' + TOKEN && call.o.headers['anthropic-beta'] === 'experimental-cc-routine-2026-04-01' && call.o.headers['anthropic-version'] === '2023-06-01', '觸發標頭正確');
const text = JSON.parse(call.o.payload).text;
const job = JSON.parse(text.slice(text.indexOf('{')));
ok(/SKILL\.md/.test(text) && job.jobId === r.job.id && job.kind === 'prospect', '內容帶工作編號、指到 SKILL.md');
ok(job.params.count === 30 && job.params.extra.length === 500 && job.params.mail === true && job.params.bogus === undefined, '參數整理過：上限 30 家、長度裁切、不帶多餘欄位');
const jobId = r.job.id;

// ---- 同種工作還在跑 → 不能再送；不同種可以 ----
const n0 = fetchLog.length;
r = ctx.handleCloudJobStart({ _user: admin, kind: 'prospect', params: {} });
ok(!r.success && /還在跑/.test(r.message) && fetchLog.length === n0, '撈客戶還在跑 → 擋下、不再觸發');

// ---- 觸發失敗：記錄原因、可以再送 ----
fireReply = { code: 401, body: { error: { message: 'invalid token' } } };
r = ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: { since: '2026-11-01' } });
ok(!r.success && /401/.test(r.message) && /token/.test(r.message) && r.job.status === 'error', '401 → 失敗並提示 token');
fireReply = { throw: 'Address unavailable' };
r = ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: {} });
ok(!r.success && /Address unavailable/.test(r.message), '連線例外 → 記錄原因');
fireReply = { code: 200, body: { claude_code_session_url: 'https://claude.ai/code/session_02' } };
r = ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: { since: '2026-11-01' } });
ok(r.success && r.job.params.lookup === true, '失敗過的種類可以再送');
const priceJob = r.job.id;

// ---- 雲端回報進度 ----
ok(!api('jobUpdate', { jobId, status: 'queued' }).success, '不能回報成 queued');
ok(!api('jobUpdate', { jobId: 'nope', status: 'done' }).success, '不存在的工作 → 失敗');
ok(!api('jobUpdate', { jobId, status: 'done', result: { x: 'y'.repeat(20001) } }).success, 'result 太長 → 拒絕');
ok(api('jobUpdate', { jobId, status: 'done', message: '匯入 5 家', result: { added: 5 } }).success, '回報完成');
r = ctx.handleCloudJobs({ _user: admin });
const j = r.jobs.find((x) => x.id === jobId);
ok(j.status === 'done' && j.message === '匯入 5 家' && j.result.added === 5 && r.jobs[0].id === priceJob, '工作清單：新到舊、看得到結果');
ok(ctx.handleCloudJobStart({ _user: admin, kind: 'prospect', params: {} }).success, '撈客戶做完 → 可以再送');
ok(!post({ action: 'claudeApi', secret: 'wrong', op: 'jobUpdate', jobId, status: 'done' }).success, '金鑰錯 → 不能回報');

// ---- 逾時：執行中超過 90 分鐘沒回報 → 顯示 stale，可以再送 ----
const rows = ctx.sheetToObjects('CloudJobs').rows;
const idx = rows.findIndex((x) => x.ID === priceJob);
ctx.updateRowFields('CloudJobs', idx + 2, { UpdatedAt: '2020-01-01 00:00' });
ok(ctx.handleCloudJobs({ _user: admin }).jobs.find((x) => x.id === priceJob).status === 'stale', '太久沒回報 → stale');
ok(ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: {} }).success, 'stale 不擋新工作');

// ---- 信件處理狀態 + 待確認價格 ----
ctx.appendObjectRow('Products', { InternalModel: 'CAM-500', SupplierModel: 'MV-1', Supplier: '乙供應商', Category: '相機', RefPrice: 5000 });
r = api('mailState');
ok(r.success && r.lastRead === '' && r.done.length === 0, '一開始沒有處理過的信');
const items = [
  { model: 'CAM-500', listPrice: 9000, currency: 'TWD', date: '2026-12-01', subject: '牌價 A', mailKey: 'k1', notes: '', view: { match: 'CAM-500', oldRefPrice: 5000 } },
  { model: 'NEW-1', listPrice: 100, currency: 'TWD', date: '2026-12-01', subject: '牌價 A', mailKey: 'k1', notes: '', category: '鏡頭', specs: { Brand: 'B' }, view: { lookupFound: true } },
  { model: '', listPrice: 5, mailKey: 'k1' },
  { model: 'X', listPrice: 0, mailKey: 'k1' },
];
ok(!api('pricePending', { items, lastRead: '2026/12/01' }).success, 'lastRead 格式錯 → 拒絕');
r = api('pricePending', { jobId: priceJob, items, mails: [{ key: 'k1', date: '2026-12-01', subject: '牌價 A', items: 2 }, { key: 'k2', date: '2026-12-02', subject: '報價 閒聊', items: 0 }], lastRead: '2026-12-14' });
ok(r.success && r.added === 2 && r.invalid === 2 && r.mailsDone === 2, '待確認 2 筆、不完整 2 筆略過、2 封信記成處理過');
r = api('pricePending', { jobId: priceJob, items: items.slice(0, 2), mails: [{ key: 'k1' }] });
ok(r.added === 0 && r.dup === 2 && r.mailsDone === 0, '同一封信同型號重送 → 不重複');
r = api('mailState');
ok(r.lastRead === '2026-12-14' && r.done.join() === 'k1,k2', '記下讀到哪天、處理過的信');
ok(Number(ctx.readProductsLite_().rows.find((x) => x.InternalModel === 'CAM-500').RefPrice) === 5000, '還沒確認 → 底價不動');

// ---- 網頁：看待確認、確認、略過 ----
r = ctx.handleCloudPrices();
ok(r.success && r.items.length === 2 && r.items[0].refPrice === 4500 && r.items[0].view.match === 'CAM-500' && r.categories.indexOf('鏡頭') > -1, '待確認清單：底價 = 牌價 ÷ 2、帶顯示資料');
const [a, b] = r.items;
ok(!ctx.handleCloudPriceConfirm({ _user: admin, ids: [] }).success, '沒勾 → 拒絕');
r = ctx.handleCloudPriceConfirm({ _user: admin, ids: [a.id], categories: {} });
ok(r.success && r.updated === 1, '確認已有型號 → 寫入');
ok(Number(ctx.readProductsLite_().rows.find((x) => x.InternalModel === 'CAM-500').RefPrice) === 4500, '底價更新成 4500');
ok(!ctx.handleCloudPriceConfirm({ _user: admin, ids: [a.id] }).success, '確認過的不能再確認');
r = ctx.handleCloudPriceSkip({ _user: admin, ids: [b.id] });
ok(r.success && r.skipped === 1 && ctx.handleCloudPrices().items.length === 0, '略過 → 不在待確認');
ok(!ctx.readProductsLite_().rows.some((x) => x.InternalModel === 'NEW-1'), '略過的新型號沒有新增');
r = api('pricePending', { jobId: priceJob, items: [items[1]], mails: [] });
ok(r.added === 1, '略過的價格之後重讀可以再進待確認');
const c = ctx.handleCloudPrices().items[0];
r = ctx.handleCloudPriceConfirm({ _user: admin, ids: [c.id], categories: { [c.id]: '光源' } });
const np = ctx.readProductsLite_().rows.find((x) => x.InternalModel === 'NEW-1');
ok(r.success && r.added === 1 && np && np.Category === '光源' && Number(np.RefPrice) === 50, '新型號確認 → 新增，手動選的類別優先');
ok(ctx.sheetToObjects('CloudPrices').rows.filter((x) => x.Status === 'done').every((x) => x.DoneBy === '老闆' && x.DoneAt), '記下誰確認的');

// ---- 金鑰仍然不能做別的 ----
ok(api('ping').ops.indexOf('pricePending') > -1 && !api('cloudPriceConfirm').success && !api('cloudCfgSave').success, '金鑰不能自己確認價格或改雲端設定');

// ---- 清除設定 ----
ok(ctx.handleCloudCfgSave({ clear: true }).success && ctx.handleCloudJobs({ _user: admin }).configured === false, '清除設定');

console.log(`雲端工作 ${pass} 項通過`);
