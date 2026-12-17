// 開發名單與客戶的自訂分類、來源 / 分類改名、依匯入日期篩選
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')] });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const me = { username: 'amy', displayName: 'Amy' };
const call = (fn, body) => ctx[fn](Object.assign({ _user: me }, body || {}));
const q = (b) => call('handleProspectQuery', Object.assign({ size: 100 }, b || {}));
const facet = (r, k, v) => ((r.facets[k] || []).find((x) => x.v === v) || {}).n || 0;

// ---- 整理自訂分類 ----
ok(ctx.psTags_('展覽 A, 展覽B、展覽 A；重點') === '展覽 A、展覽B、重點', '逗號 / 頓號 / 分號都能分開、去重');
ok(ctx.psTagList_(Array.from({ length: 15 }, (_, i) => 't' + i)).length === 10, '最多 10 個');
ok(ctx.psTags_('（未分類）') === '', '「（未分類）」是系統用字，不會存進去');

// ---- 匯入時加上分類 ----
let r = call('handleProspectImport', { source: '2026 自動化展', tags: '展覽, 12月', rows: [{ Name: '甲機械有限公司' }, { Name: '乙自動化股份有限公司' }] });
ok(r.success && r.added === 2, '匯入兩家');
r = call('handleProspectImport', { source: '工廠名錄', rows: [{ Name: '丙塑膠有限公司' }] });
r = q();
ok(r.rows.find((x) => x.Name === '甲機械有限公司').Tags === '展覽、12月', '匯入時填的分類寫進每一家');
ok(facet(r, 'tag', '展覽') === 2 && facet(r, 'tag', '（未分類）') === 1, '分類統計：有分類 2 家、未分類 1 家');
ok(r.facets.imp.length === 1 && /^\d{4}-\d{2}-\d{2}$/.test(r.facets.imp[0].v) && r.facets.imp[0].n === 3, '匯入日期統計：今天 3 家');
ok(q({ tags: ['展覽'] }).total === 2 && q({ tags: ['（未分類）'] }).total === 1, '依分類篩選，含「未分類」');
const today = r.facets.imp[0].v;
ok(q({ imps: [today] }).total === 3 && q({ imps: ['1999-01-01'] }).total === 0, '依匯入日期篩選');

// 已存在的公司再匯入：分類合併、不會覆蓋
r = call('handleProspectImport', { source: '2026 自動化展', tags: '回訪', rows: [{ Name: '甲機械有限公司' }] });
ok(r.merged === 1, '已存在的公司加上新分類算「合併」');
ok(q({ q: '甲機械' }).rows[0].Tags === '展覽、12月、回訪', '原本的分類保留、加上新的');

// ---- 單筆修改 ----
const jia = q({ q: '甲機械' }).rows[0];
r = call('handleProspectUpdate', { key: jia.Key, row: jia.RowIndex, fields: { Tags: '重點、重點, 回訪', Notes: '老闆很有興趣' } });
ok(r.success && r.row.Tags === '重點、回訪' && r.row.Notes === '老闆很有興趣', '編輯：分類與備註都能改');

// ---- 批次加 / 移除分類 ----
const keys = q().rows.map((x) => x.Key);
r = call('handleProspectBulk', { keys, set: { TagsAdd: '待寄信' } });
ok(r.success && r.count === 3 && q({ tags: ['待寄信'] }).total === 3, '批次加上分類');
r = call('handleProspectBulk', { keys, set: { TagsRemove: '待寄信' } });
ok(q({ tags: ['待寄信'] }).total === 0 && q({ q: '甲機械' }).rows[0].Tags === '重點、回訪', '批次移除分類，其他分類不動');

// ---- 改名 ----
r = call('handleProspectRename', { field: 'Source', from: '2026 自動化展', to: '2026-12 台北自動化展' });
ok(r.success && r.count === 2, '來源改名：兩家');
r = q();
ok(facet(r, 'source', '2026-12 台北自動化展') === 2 && facet(r, 'source', '2026 自動化展') === 0, '舊來源名稱消失、新名稱出現');
ok(!call('handleProspectRename', { field: 'Source', from: '工廠名錄', to: '' }).success, '來源不能改成空白');
r = call('handleProspectRename', { field: 'Source', from: '工廠名錄', to: '2026-12 台北自動化展' });
ok(r.count === 1 && facet(q(), 'source', '2026-12 台北自動化展') === 3, '改成已經有的名稱 = 合併');
r = call('handleProspectRename', { field: 'Tags', from: '12月', to: '' });
ok(r.count === 1 && facet(q(), 'tag', '12月') === 0, '分類改成空白 = 從所有名單移除');
ok(!call('handleProspectRename', { field: 'Name', from: 'a', to: 'b' }).success, '只能改來源或分類');
ok(ctx.prospectPerms_().prospectRename[0] === 'prospects' && ctx.prospectPerms_().prospectRename[1] === 'w' && ctx.getRoute_('prospectRename').auth === true, '權限：開發名單區塊編輯');

// ---- 客戶：自訂分類 ----
ok(call('handleAddCustomer', { companyName: '丁光電股份有限公司', tags: 'VIP, 北區' }).success, '新增客戶時可以帶分類');
const cust = (n) => call('handleGetCustomers').customers.find((c) => c.CompanyName === n);
ok(cust('丁光電股份有限公司').Tags === 'VIP、北區', '客戶分類存成「、」分隔');
r = call('handleUpdateCustomer', { companyName: '丁光電股份有限公司', fields: { Tags: '北區, 年底追蹤', Notes: '月底報價' } });
ok(r.success && cust('丁光電股份有限公司').Tags === '北區、年底追蹤' && r.changes.some((x) => x.indexOf('自訂分類') === 0), '修改客戶分類，修改紀錄寫「自訂分類」');

// 名單轉客戶：分類跟著帶過去
const bing = q({ q: '乙自動化' }).rows[0];
call('handleProspectUpdate', { key: bing.Key, row: bing.RowIndex, fields: { Tags: '展覽' } });
r = call('handleProspectToCustomer', { key: bing.Key, row: bing.RowIndex });
ok(r.success && cust('乙自動化股份有限公司').Tags === '展覽', '名單轉客戶時分類一起帶過去');

console.log('prospects-tags checks passed: ' + pass);
