// 登入防猜密碼：同一帳號打錯 10 次就暫停登入（打對也不放行），成功登入會歸零，其他帳號不受影響。
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')], fetch: () => ({ code: 404, body: '' }) });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const cache = ctx.CacheService.getScriptCache();
const add = (u, pw) => ctx.appendObjectRow('Users', { Username: u, PasswordHash: ctx.sha256(pw), Role: 'editor', DisplayName: u });
add('amy', 'amypass1');
add('bob', 'bobpass1');
const login = (u, p) => ctx.handleLogin({ username: u, password: p, deviceId: 'D1', deviceLabel: 't' });

// ① 打錯幾次後打對：可以登入，而且計數歸零
for (let i = 0; i < 5; i++) ok(login('amy', 'wrong' + i).message === '帳號或密碼錯誤', '打錯回「帳號或密碼錯誤」');
ok(login('amy', 'amypass1').success, '還沒到上限，打對可以登入');
ok(cache.get('loginfail_amy') === null || cache.get('loginfail_amy') === undefined, '登入成功後失敗計數歸零');

// ② 連錯 10 次 → 暫停，打對也不放行
for (let i = 0; i < 10; i++) login('amy', 'bad' + i);
let r = login('amy', 'amypass1');
ok(!r.success && /暫停登入/.test(r.message), '錯 10 次後暫停，正確密碼也擋');
const logsBefore = ctx.sheetToObjects('LoginLogs').rows.length;
login('amy', 'bad-again');
ok(ctx.sheetToObjects('LoginLogs').rows.length === logsBefore, '暫停期間的嘗試不再寫登入紀錄（不會灌爆紀錄表）');

// ③ 其他帳號不受影響；不存在的帳號也會計數
ok(login('bob', 'bobpass1').success, '別的帳號照常登入');
for (let i = 0; i < 10; i++) login('ghost', 'x' + i);
ok(/暫停登入/.test(login('ghost', 'x').message), '不存在的帳號一樣計數（不透露帳號是否存在）');

// ④ 暫停時間到（快取過期）就恢復
cache.remove('loginfail_amy');
ok(login('amy', 'amypass1').success, '暫停時間過後可以登入');

console.log('login-throttle：' + pass + ' 項通過');
