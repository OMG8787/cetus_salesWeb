// 投稿收據碼：kbSubmit 回 receipt，kbSubStatus 用收據碼查審核結果（同事的 Muse 投稿後定期查，不用整份列表比對）
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')] });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const mk = (u, role, extra) => ctx.appendObjectRow('Users', Object.assign({ Username: u, PasswordHash: 'x', Role: role, DisplayName: u + '名' }, extra || {}));
mk('admin1', 'admin');
mk('amy', 'editor', { KbUpload: '是' });
mk('bob', 'limited', { KbUpload: '是', Perms: JSON.stringify({ customers: 'view' }) }); // 沒有 BOT 設定權限（查看角色有 BOT 設定查看權，看得到全部投稿）
mk('botview', 'limited', { Perms: JSON.stringify({ bot: 'view' }) });
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'admin1', displayName: (u || 'admin1') + '名' } }, body));
const can = (u, a) => {
  try {
    ctx.requirePermission_(a, { username: u });
    return true;
  } catch (e) {
    return false;
  }
};
const TEXT = '遠心鏡頭的放大倍率固定，物距改變時影像大小不變，適合做尺寸量測；景深較淺要注意工件高低差。';

// 舊投稿（還沒有收據碼的版本）：第一次用到時自動補上
ctx.appendObjectRow('KbSubmissions', { ID: 1, Time: '2026-12-20 10:00', Username: 'amy', DisplayName: 'amy名', Channel: 'API', Title: '舊稿', Audience: 'staff', Status: 'pending', Chunks: 1, DocKey: 'kbsub-1' });
ctx.ktEnsure_();
const legacy = ctx.ktSubRows_()[0];
ok(/^KS-[0-9A-F]{12}$/.test(legacy.receipt), '舊投稿補上收據碼');

// 權限與 API
ok(can('bob', 'kbSubStatus') && can('amy', 'kbSubStatus'), '任何登入帳號都能查自己的');
ok(ctx.API_BLOCKED.indexOf('kbSubStatus') < 0 && !!ctx.API_DOC.kbSubStatus, '開放 API 金鑰、手冊有說明');

// 投稿回收據碼
let r = call('handleKbSubmit', { text: TEXT, title: '遠心鏡頭', audience: ['staff'] }, 'amy');
ok(r.success && /^KS-[0-9A-F]{12}$/.test(r.receipt) && r.status === 'pending' && r.reviewed === false, '投稿回傳收據碼、待審核');
const rcp = r.receipt;
ok(rcp !== legacy.receipt, '每份投稿的收據碼不同');
ok(call('handleKbTrainInfo', {}, 'amy').submissions.some((s) => s.receipt === rcp), '我的投稿列表也看得到收據碼');

// 查詢：待審核
r = call('handleKbSubStatus', { receipt: rcp.toLowerCase() + ' ' }, 'amy');
ok(r.success && r.items.length === 1 && r.items[0].found && r.items[0].status === 'pending' && !r.items[0].reviewed && !r.items[0].approved && r.pending === 1, '待審核：reviewed=false（大小寫、空白不影響）');

// 系統管理員核准後
call('handleKbSubReview', { id: r.items[0].id, act: 'approve' });
r = call('handleKbSubStatus', { receipts: [rcp, legacy.receipt] }, 'amy');
ok(r.items[0].reviewed && r.items[0].approved && r.items[0].statusText === '生效中' && r.items[0].reviewedAt, '核准後：reviewed、approved、審核時間');
ok(r.items[1].found && r.items[1].status === 'pending' && r.pending === 1, '一次查多組');

// 退回：帶原因
r = call('handleKbSubmit', { text: TEXT + '要退回。', title: '退回稿' }, 'amy');
const rej = r.receipt;
call('handleKbSubReview', { id: r.id, act: 'reject', note: '內容重複' });
r = call('handleKbSubStatus', { receipt: rej }, 'amy');
ok(r.items[0].reviewed && !r.items[0].approved && r.items[0].status === 'rejected' && r.items[0].note === '內容重複', '退回：看得到原因');

// 別人的、不存在的：同一句話，不洩漏
r = call('handleKbSubStatus', { receipts: [rcp, 'KS-000000000000'] }, 'bob');
ok(r.success && !r.items[0].found && !r.items[1].found && r.items[0].message === r.items[1].message && !('title' in r.items[0]), '別人的收據碼查不到，跟不存在一樣');
r = call('handleKbSubStatus', { receipt: rcp }, 'botview');
ok(r.items[0].found, '有 BOT 設定權限的人查得到全部');

// 參數錯誤
ok(!call('handleKbSubStatus', {}, 'amy').success, '沒帶收據碼');
ok(!call('handleKbSubStatus', { receipts: new Array(51).fill(0).map((_, i) => 'KS-' + i) }, 'amy').success, '一次最多 50 組');

// 系統管理員自己投的直接生效
r = call('handleKbSubmit', { text: TEXT + '管理員稿。', title: '管理員稿' });
ok(r.status === 'active' && r.reviewed === true && call('handleKbSubStatus', { receipt: r.receipt }).items[0].approved, '管理員投稿直接生效');

console.log('投稿收據碼 ' + pass + ' 項通過');
