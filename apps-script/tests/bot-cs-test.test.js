// botCsTest：用 API 測試對外客服（同事自己的 Muse 投稿畫面「測試」分頁）。系統在伺服器端轉給機器人 /api/test，呼叫端拿不到權杖。
const assert = require('assert');
const crypto = require('crypto');
const path = require('path');
const { makeEnv } = require('./gasmock');
const sent = [];
let reply = { code: 200, body: { reply: '工作距離 110mm', choices: ['看型號'], handoff: null, silent: false } };
const { ctx } = makeEnv({
  files: [path.join(__dirname, '..', 'Code.gs')],
  fetch: (url, o) => {
    if (/\/api\/test$/.test(url)) {
      sent.push({ url, b: JSON.parse(o.payload) });
      return reply;
    }
    return { code: 404, body: '' };
  },
});
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const mk = (u, role, perms) => ctx.appendObjectRow('Users', { Username: u, PasswordHash: 'x', Role: role, DisplayName: u + '名', Perms: perms ? JSON.stringify(perms) : '' });
mk('admin1', 'admin');
mk('vw', 'viewer');
mk('sal', 'sales');
mk('botview', 'limited', { bot: 'view' });
const can = (u, a) => {
  try {
    ctx.requirePermission_(a, { username: u });
    return true;
  } catch (e) {
    return false;
  }
};
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'admin1' } }, body));

// 權限：任何登入帳號都能測（官網客人本來就能跟客服聊），可以用 API 金鑰
ok(can('vw', 'botCsTest') && can('sal', 'botCsTest') && can('botview', 'botCsTest'), '任何登入帳號都能測試對外客服');
ok(ctx.API_BLOCKED.indexOf('botCsTest') < 0, '開放 API 金鑰呼叫');
ok(!!ctx.API_DOC.botCsTest, 'API 手冊有說明');

// 還沒連線
let r = call('handleBotCsTest', { text: '你好' }, 'sal');
ok(!r.success && r.message.indexOf('對外客服還沒連線') === 0 && sent.length === 0, '沒有客服金鑰時不轉送');
ok(!call('handleBotCsTest', {}, 'sal').success && sent.length === 0, '沒有問題也沒有 reset 時直接擋');

const KEY = call('handleBotGenKey', { role: 'cs' }).key;
r = call('handleBotCsTest', { text: '你好' }, 'sal');
ok(!r.success && r.message.indexOf('機器人網址') > -1, '沒有機器人網址時提示');
call('handleBotSaveSettings', { general: { botUrl: 'https://aoi-bot.vercel.app/' } });

// 正常轉送：簽章跟後台測試聊天同一套（linebot 用客服金鑰驗）
r = call('handleBotCsTest', { text: '  遠心鏡頭工作距離？ ' }, 'sal');
ok(r.success && r.reply === '工作距離 110mm' && r.choices[0] === '看型號' && r.handoff === null, '回傳客服回答');
const s = sent[sent.length - 1];
ok(s.url === 'https://aoi-bot.vercel.app/api/test' && s.b.text === '遠心鏡頭工作距離？' && !('reset' in s.b), '轉給機器人的測試聊天');
ok(s.b.sig === crypto.createHmac('sha256', KEY).update(s.b.ts).digest('hex'), '用客服金鑰簽章');
const tk = call('handleBotTestToken', {}, 'sal');
ok(s.b.testId === tk.testId && /^T[0-9a-f]{32}$/.test(s.b.testId), '測試編號跟後台測試聊天同一個（依帳號固定）');
ok(call('handleBotTestToken', {}, 'vw').testId !== s.b.testId, '不同帳號的測試對話分開');
ok(!('sig' in r) && !('ts' in r) && !('url' in r) && JSON.stringify(r).indexOf(KEY) < 0, '回傳不含權杖、網址、金鑰');

// 會轉專人
reply = { code: 200, body: { reply: '我請業務聯絡您', choices: [], handoff: '報價' } };
r = call('handleBotCsTest', { text: '我要報價' }, 'sal');
ok(r.success && r.handoff === '報價', '轉專人的提示');

// 重來
reply = { code: 200, body: { ok: true } };
r = call('handleBotCsTest', { reset: true }, 'sal');
ok(r.success && r.reset === true && sent[sent.length - 1].b.reset === true && !('text' in sent[sent.length - 1].b), '清掉測試對話');

// 錯誤
reply = { code: 403, body: { error: '測試權杖無效或已過期' } };
r = call('handleBotCsTest', { text: 'x' }, 'sal');
ok(!r.success && r.message === '測試權杖無效或已過期', '機器人回錯誤時照實回報');
reply = { throw: 'timeout' };
r = call('handleBotCsTest', { text: 'x' }, 'sal');
ok(!r.success && r.message.indexOf('連不上') > -1, '連不上伺服器');
reply = { code: 200, body: '<html>' };
r = call('handleBotCsTest', { text: 'x' }, 'sal');
ok(!r.success && r.message.indexOf('格式錯誤') > -1, '回應不是 JSON');

console.log('bot-cs-test checks passed:', pass);
