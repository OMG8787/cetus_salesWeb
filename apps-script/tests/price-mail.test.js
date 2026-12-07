// 價格信件匯入（Claude 專用金鑰 productIndex / priceImport）：底價 = 牌價 ÷ 2、已有型號更新底價並沿用供應商、
// 新型號新增產品（供應商留空、規格只填查到的）、同一封信不重複、非台幣不改底價、不能拿來刪除或改其他欄位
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
const key = ctx.claudeKeyGenerate();
const api = (op, body) => post(Object.assign({ action: 'claudeApi', secret: key, op }, body || {}));
const prod = (m) => ctx.readProductsLite_().rows.find((r) => r.InternalModel === m);
const hist = (m) => ctx.handleGetPriceHistory({ internalModel: m }).history || [];

ctx.appendObjectRow('Products', { InternalModel: 'ICS-OC Module', SupplierModel: 'OC-01', Supplier: '甲供應商', Category: '軟體包', RefPrice: 800, Notes: '原本備註' });
ctx.appendObjectRow('Products', { InternalModel: 'CAM-500', SupplierModel: 'MV-CA050-10GM', Supplier: '乙供應商', Category: '相機', RefPrice: 5000 });

// ---- 權限 ----
ok(!post({ action: 'claudeApi', secret: 'wrong', op: 'priceImport', items: [{ model: 'X', listPrice: 1 }] }).success, '金鑰錯誤 → 拒絕');
ok(api('ping').ops.indexOf('priceImport') > -1 && api('ping').ops.indexOf('productIndex') > -1, 'ping 列出新操作');
ok(!api('deleteProduct').success && !api('updateProduct').success, '仍然不能刪除或任意改產品');

// ---- productIndex ----
let r = api('productIndex');
ok(r.success && r.rows.length === 2 && r.rows.some((x) => x[0] === 'CAM-500' && x[1] === 'MV-CA050-10GM' && x[2] === '乙供應商'), 'productIndex：型號、供應商型號、供應商');

// ---- 已有型號：底價 = 牌價 ÷ 2、供應商沿用、其他欄位不動 ----
const mail = { date: '2026-11-20', subject: '牌價 -- ICS-OC Module 牌價 NT 2,000 謝謝！', mailKey: 'ab12cd34' };
r = api('priceImport', { items: [Object.assign({ model: 'ics-oc module', listPrice: '2,000', currency: 'NT' }, mail)] });
ok(r.success && r.updated === 1 && r.results[0].status === 'updated' && r.results[0].refPrice === 1000 && r.results[0].oldRefPrice === 800, '已有型號（不分大小寫）→ updated，底價 1000、回報舊底價 800');
let p = prod('ICS-OC Module');
ok(Number(p.RefPrice) === 1000 && p.Supplier === '甲供應商' && p.Category === '軟體包' && p.Notes === '原本備註' && p.LastUpdated, '底價更新、供應商/類別/備註不動、上次修改有更新');
let h = hist('ICS-OC Module');
ok(h.length === 1 && Number(h[0].Price) === 1000 && h[0].Currency === 'TWD' && h[0].Supplier === '甲供應商' && h[0].Date === '2026-11-20', '價格紀錄：底價、台幣、沿用供應商、信件日期');
ok(/信件牌價 NT 2,000/.test(h[0].Notes) && /#mail:ab12cd34/.test(h[0].Notes), '價格紀錄備註寫牌價與信件編號');

// ---- 同一封信重跑 → dup，不重複記、不再改 ----
r = api('priceImport', { items: [Object.assign({ model: 'ICS-OC Module', listPrice: 2000 }, mail)] });
ok(r.success && r.dup === 1 && hist('ICS-OC Module').length === 1, '同一封信同型號重跑 → dup，不重複');

// ---- 用供應商型號也對得到 ----
r = api('priceImport', { items: [{ model: 'MV-CA050-10GM', listPrice: 12000, mailKey: 'ffee01' }] });
ok(r.results[0].status === 'updated' && r.results[0].model === 'CAM-500' && Number(prod('CAM-500').RefPrice) === 6000, '信裡寫供應商型號 → 對到內部型號 CAM-500');

// ---- 新型號：新增產品，供應商留空，規格只填查到的；查不到就空白 ----
r = api('priceImport', { items: [
  { model: 'LT-RING-90', listPrice: 3000, currency: 'TWD', category: '光源', specs: { Brand: 'Cetus', Interface: '' }, specsAll: { 色溫: '6500K' }, sourceUrl: 'https://example.com/lt', mailKey: 'cc01', subject: '牌價 光源' },
  { model: 'UNKNOWN-9', listPrice: 999, category: '亂填的類別', mailKey: 'cc01' },
  { model: 'LT-RING-90', listPrice: 3200, mailKey: 'cc02' },
] });
ok(r.added === 2 && r.updated === 1, '兩筆新增、同批再出現的新型號當已有更新');
p = prod('LT-RING-90');
ok(p && p.Supplier === '' && p.Category === '光源' && p.Brand === 'Cetus' && p.Interface === '' && p.SourceUrl === 'https://example.com/lt' && /讀價格信新增/.test(p.Notes), '新產品：供應商空、類別與查到的規格、來源網址、備註');
ok(Number(p.RefPrice) === 1600, '同批第二封信更新新產品的底價（3200 ÷ 2）');
ok(JSON.parse(ctx.sheetToObjects('Products').rows.find((x) => x.InternalModel === 'LT-RING-90').Specs)['色溫'] === '6500K', '完整規格寫進 Specs');
p = prod('UNKNOWN-9');
ok(p && p.Category === '' && !p.Brand && Number(p.RefPrice) === 499.5, '查不到 / 不合法的類別留空（產品頁顯示尚未分類）；底價 499.5');
ok(hist('LT-RING-90').length === 2, '新產品兩封信各一筆價格紀錄');

// ---- 非台幣：只記價格紀錄、不改底價 ----
r = api('priceImport', { items: [{ model: 'CAM-500', listPrice: 400, currency: 'USD', mailKey: 'dd01' }] });
ok(r.results[0].status === 'updated' && r.results[0].currency === 'USD' && /不改底價/.test(r.results[0].message) && Number(prod('CAM-500').RefPrice) === 6000, 'USD → 不改底價');
ok(hist('CAM-500').some((x) => x.Currency === 'USD' && Number(x.Price) === 200), 'USD 價格紀錄 200');

// ---- 同型號分次報價：以信件日期最新的為主（跟送的順序無關），較舊的只記價格紀錄 ----
ctx.appendObjectRow('Products', { InternalModel: 'LENS-25', Supplier: '丙', RefPrice: 100 });
r = api('priceImport', { items: [
  { model: 'LENS-25', listPrice: 3000, date: '2026-11-25', mailKey: 'ee03' },
  { model: 'LENS-25', listPrice: 1000, date: '2026-11-01', mailKey: 'ee01' },
  { model: 'LENS-25', listPrice: 2000, date: '2026-11-10', mailKey: 'ee02' },
] });
ok(r.updated === 1 && r.older === 2 && r.results[1].status === 'older' && /2026-11-25/.test(r.results[1].message), '同批新的在前：後面兩封舊的 → older');
ok(Number(prod('LENS-25').RefPrice) === 1500 && hist('LENS-25').length === 3, '底價維持最新 11-25 的 1500，三筆價格紀錄都有');
r = api('priceImport', { items: [{ model: 'LENS-25', listPrice: 4000, date: '2026-11-20', mailKey: 'ee04' }] });
ok(r.results[0].status === 'older' && Number(prod('LENS-25').RefPrice) === 1500, '之後補讀到較舊的信 → 不蓋掉最新底價');
r = api('priceImport', { items: [{ model: 'LENS-25', listPrice: 5000, date: '2026-11-25', mailKey: 'ee05' }, { model: 'lens-25', listPrice: 6000, date: '2026-12-02', mailKey: 'ee06' }] });
ok(r.updated === 2 && Number(prod('LENS-25').RefPrice) === 3000, '同一天後送的、更新的日期 → 照新的更新');
r = api('priceImport', { items: [{ model: 'NEW-OLD', listPrice: 800, date: '2026-11-30', mailKey: 'ef01' }, { model: 'NEW-OLD', listPrice: 600, date: '2026-11-02', mailKey: 'ef02' }] });
ok(r.added === 1 && r.older === 1 && Number(prod('NEW-OLD').RefPrice) === 400, '新型號：先新增新的，同批較舊的不改');
ok(api('productIndex').rows.some((x) => x[0] === 'LENS-25' && x[6] === '2026-12-02'), 'productIndex 帶最新信件牌價日期');

// ---- 不合法 ----
r = api('priceImport', { items: [{ model: '', listPrice: 100 }, { model: 'A', listPrice: 0 }, { model: 'B', listPrice: 'abc' }] });
ok(r.invalid === 3 && !prod('A') && !prod('B'), '缺型號 / 價格不是正數 → invalid，不寫');
ok(!api('priceImport', { items: [] }).success, '空清單 → 失敗');
ok(!api('priceImport', { items: Array.from({ length: 101 }, (_, i) => ({ model: 'M' + i, listPrice: 1 })) }).success, '超過 100 筆 → 失敗');

console.log('price-mail: ' + pass + ' 項通過');
