// 開發信學習：業務改過再寄出（或存成 Gmail 草稿）的信存成學習範例，AI 之後寫信照著學；沒改的不存；可關閉、可刪除
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');

const SITES = {
  'https://www.a.com.tw/': '<body>甲精密 專營精密沖壓模具 sales@a.com.tw</body>',
  'https://www.b.com.tw/': '<body>乙自動化 自動化組裝設備 info@b.com.tw</body>',
};
const AI = '{"angle":"aoi","subject":"AI 寫的主旨","body":"乙自動化團隊您好：\\n\\n這是 AI 寫的信，內容很長很長很長很長很長很長很長很長很長。"}';
const prompts = [];
const { ctx, props } = makeEnv({
  files: [path.join(__dirname, '..', 'Code.gs')],
  fetch: (url, o) => {
    if (/generativelanguage/.test(url)) {
      prompts.push(JSON.parse(o.payload).contents[0].parts[0].text);
      return { code: 200, body: { candidates: [{ content: { parts: [{ text: AI }] } }] } };
    }
    if (SITES[url] !== undefined) return { code: 200, body: SITES[url] };
    return { code: 404, body: '' };
  },
});
props.GEMINI_API_KEY = 'KEY';
const sent = [];
ctx.GmailApp = { sendEmail: (to, s, b) => sent.push({ to, s, b }), createDraft: () => ({ getMessage: () => ({ getId: () => 'M1' }) }) };
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const me = { username: 'amy', displayName: 'Amy' };
const call = (fn, body) => ctx[fn](Object.assign({ _user: me }, body || {}));
const row = (q) => call('handleProspectQuery', { q, size: 50 }).rows[0];

ok(ctx.permFor_('prospectMailSamples')[1] === 'r' && ctx.permFor_('prospectMailSampleDelete')[1] === 'w' && ctx.getRoute_('prospectMailSamples').auth, '權限與路由');
call('handleProspectImport', { source: 'T', rows: [{ Name: '甲精密有限公司', Website: 'https://www.a.com.tw', Email: 'sales@a.com.tw', Type: '一般使用者' }, { Name: '乙自動化股份有限公司', Website: 'https://www.b.com.tw', Email: 'info@b.com.tw', Type: '一般使用者' }] });
const sig = ctx.psMailCfg_().signature;

// 1. 沒改模板內容就寄 → 不學
let a = row('甲精密');
let pv = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex });
let r = call('handleProspectMailSend', { key: a.Key, row: a.RowIndex, to: 'sales@a.com.tw', subject: pv.subject, body: pv.body, attachKey: 'none' });
ok(r.success && r.learned === false && call('handleProspectMailSamples').total === 0, '照模板原封不動寄出：不算學習範例');

// 2. 業務改過再寄 → 學
const mine = '甲精密您好，\n\n我是鑫堡的 Austin，看到貴司做精密沖壓模具，想約 15 分鐘電話聊聊沖壓件的外觀檢測。\n\n方便的話回信告訴我時間。';
r = call('handleProspectMailSend', { key: a.Key, row: a.RowIndex, to: 'sales@a.com.tw', subject: '沖壓件外觀檢測', body: mine + '\n\n' + sig, attachKey: 'none', tpl: 'user', draftOnly: true });
ok(r.success && r.learned === true, '改過的信存成 Gmail 草稿：存成學習範例');
let list = call('handleProspectMailSamples');
ok(list.total === 1 && list.samples[0].kind === 'user' && list.samples[0].company === '甲精密有限公司' && list.samples[0].body === mine && list.samples[0].before.length > 20, '範例記下款式、公司、改後內容（不含署名）與原本內容');
r = call('handleProspectMailSend', { key: a.Key, row: a.RowIndex, to: 'sales@a.com.tw', subject: '沖壓件外觀檢測', body: mine + '\n\n' + sig, attachKey: 'none', draftOnly: true });
ok(r.learned === false && call('handleProspectMailSamples').total === 1, '同樣內容再存一次：已經是存著的草稿，沒有再改，不重複學');

// 3. AI 寫新信時參考範例
const b = row('乙自動化');
pv = call('handleProspectMailPreview', { key: b.Key, row: b.RowIndex, regen: true });
const p = prompts[prompts.length - 1];
ok(pv.generated && /業務親自改寫後寄出的信/.test(p) && p.indexOf('想約 15 分鐘電話聊聊') > -1, 'AI 寫信的提示詞帶入業務改過的信');
ok(p.indexOf('約 300 到 450 字') < 0 && /比照上面「業務親自改寫後寄出的信」/.test(p), '有範例時長度與開頭照業務的寫法，不再硬性 300～450 字');

// 4. 關掉學習
ctx.handleProspectMailCfgSave({ cfg: Object.assign({}, ctx.psMailCfg_(), { learn: 'off' }) });
call('handleProspectMailPreview', { key: b.Key, row: b.RowIndex, regen: true });
ok(prompts[prompts.length - 1].indexOf('業務親自改寫') < 0 && /乙自動化團隊您好：」開頭/.test(prompts[prompts.length - 1]) && /80～180 字/.test(prompts[prompts.length - 1]), '關閉「參考我改過的信」：提示詞不帶範例，改用固定開頭與寫法規定的長度');
ctx.handleProspectMailCfgSave({ cfg: Object.assign({}, ctx.psMailCfg_(), { learn: 'on' }) });
ok(ctx.psMailCfg_().learn === 'on', '重新開啟');

// 5. Claude 代查寫信也拿得到範例
const KEY = 'ck_test';
props.CLAUDE_KEY_HASH = ctx.sha256('claude:' + KEY);
const mc = ctx.handleClaudeApi({ secret: KEY, op: 'mailCfg' });
ok(mc.success && mc.cfg.learn === true && mc.cfg.samples.length === 1 && mc.cfg.samples[0].body === mine, 'Claude 代查的寄信設定也帶範例');

// 6. 刪除範例
const id = call('handleProspectMailSamples').samples[0].id;
ok(call('handleProspectMailSampleDelete', { id }).success && call('handleProspectMailSamples').total === 0, '刪除範例');
ok(!call('handleProspectMailSampleDelete', { id }).success, '刪過的再刪：找不到');

// 7. 真的寄出（不是存草稿）且改過 AI 草稿 → 也學
r = call('handleProspectMailSend', { key: b.Key, row: b.RowIndex, to: 'info@b.com.tw', subject: '我改的主旨', body: '乙自動化您好，我改寫了 AI 的信，加上自己的說法，內容超過四十個字沒有問題吧對吧對吧。', attachKey: 'none' });
ok(r.success && r.learned === true && sent.length === 2 && call('handleProspectMailSamples').total === 1, '改過 AI 草稿後寄出：存成學習範例');

console.log('prospects-mail-learn checks passed: ' + pass);
