// 開發信新寫法＋批次重寫：寫法規定（不介紹對方、目的＋配合項目＋問候）一定帶進提示詞；同業推運動控制 / GIVI、設備商全推；
// 批次重寫會參考原本的草稿與這次額外要求，已寄出 / 拒絕聯絡略過，讀不到官網時改用名單資料
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');

const SITES = {
  'https://www.a.com.tw/': '<body>甲視覺 AOI 檢測設備 sales@a.com.tw</body>',
  'https://www.b.com.tw/': '<body>乙自動化 自動化組裝設備 info@b.com.tw</body>',
  'https://www.e.com.tw/': '<body>戊已寄 e@e.com.tw</body>',
};
let aiBody = '乙自動化團隊您好：\\n\\n我是鑫堡股份有限公司的 Austin，來信是希望合作。\\n\\n・運動控制\\n\\n期待合作，謝謝！';
const prompts = [];
const { ctx, props } = makeEnv({
  files: [path.join(__dirname, '..', 'Code.gs')],
  fetch: (url, o) => {
    if (/generativelanguage/.test(url)) {
      prompts.push(JSON.parse(o.payload).contents[0].parts[0].text);
      return { code: 200, body: { candidates: [{ content: { parts: [{ text: '{"angle":"collab","reason":"對方做自動化組裝設備，所以推定位對位與運動控制","subject":"新主旨","body":"' + aiBody + '"}' }] } }] } };
    }
    if (SITES[url] !== undefined) return { code: 200, body: SITES[url] };
    return { code: 404, body: '' };
  },
});
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const me = { username: 'amy', displayName: 'Amy' };
const call = (fn, body) => ctx[fn](Object.assign({ _user: me }, body || {}));
const row = (q) => call('handleProspectQuery', { q, size: 50 }).rows[0];

ok(ctx.permFor_('prospectMailRewrite')[1] === 'w' && ctx.getRoute_('prospectMailRewrite').auth, '權限與路由');
call('handleProspectImport', { source: 'T', rows: [
  { Name: '甲視覺有限公司', Website: 'https://www.a.com.tw', Email: 'sales@a.com.tw', Type: '設備商', Peer: '也做 AOI' },
  { Name: '乙自動化股份有限公司', Website: 'https://www.b.com.tw', Email: 'info@b.com.tw', Type: '設備商' },
  { Name: '丙工業有限公司', Email: 'c@c.com.tw', Type: '一般使用者', Products: '鋁擠型' },
  { Name: '丁公司', Email: 'd@d.com.tw' },
  { Name: '戊已寄有限公司', Email: 'e@e.com.tw', Website: 'https://www.e.com.tw' },
] });
const a = row('甲視覺');
const b = row('乙自動化');
const c = row('丙工業');
const d = row('丁公司');
const e = row('戊已寄');

// 沒有 AI 金鑰：直接擋
let r = call('handleProspectMailRewrite', { keys: [b.Key] });
ok(!r.success && /AI 模型/.test(r.message), '沒有設定 AI：不能批次重寫');
props.GEMINI_API_KEY = 'KEY';


// 單封生成也套寫法規定
let pv = call('handleProspectMailPreview', { key: b.Key, row: b.RowIndex, regen: true });
let p = prompts[prompts.length - 1];
ok(pv.generated && /寫法規定/.test(p) && /不要介紹對方公司/.test(p) && /80～180 字/.test(p), '單封生成：提示詞帶寫法規定');
ok(p.indexOf('說明從官網了解到對方的哪些能力') < 0 && p.indexOf('300 到 450') < 0, '舊的「說明從官網了解到對方能力」「300～450 字」要求拿掉了');
ok(/鑫堡的產品都可以推/.test(p) && /GIVI/.test(p), '設備商：全部產品都推（含 GIVI）');

// 批次重寫：同業、設備商、讀不到官網但有產品、什麼都沒有、已寄出
ctx.GmailApp = { sendEmail: () => {}, createDraft: () => ({ getMessage: () => ({ getId: () => 'M1' }) }) };
ok(call('handleProspectMailSend', { key: e.Key, row: e.RowIndex, to: 'e@e.com.tw', subject: '已寄', body: '這是一封已經寄出的開發信，內容超過二十個字。', attachKey: 'none' }).success, '先寄出戊');
const before = prompts.length;
r = call('handleProspectMailRewrite', { keys: [a.Key, b.Key, c.Key, d.Key, e.Key, 'nokey'], extra: '主旨都寫 GIVI 光學尺合作' });
const st = {};
r.results.forEach((x) => (st[x.name || x.key] = x));
ok(r.success && st['甲視覺有限公司'].status === 'ok' && st['乙自動化股份有限公司'].status === 'ok', '有官網的兩家重寫成功');
ok(st['丙工業有限公司'].status === 'ok' && st['丙工業有限公司'].fromSite === false, '沒有官網但有產品資料：照樣寫，標示不是依官網');
ok(st['丁公司'].status === 'nosource', '沒官網、沒產品、沒草稿：略過');
ok(st['戊已寄有限公司'].status === 'sent', '已寄出：不重寫');
ok(st.nokey.status === 'notfound', '找不到的編號');
ok(prompts.length - before === 3, '只呼叫 AI 3 次');
const pa = prompts[before];
ok(/不要推 AOI 檢測本身/.test(pa) && /GIVI 光學尺、磁力尺/.test(pa) && /機台應用/.test(pa), '同業：推機台應用、GIVI 光學尺、磁力尺，不推 AOI 本身');
const pb = prompts[before + 1];
ok(/原本的草稿（業務不滿意/.test(pb) && pb.indexOf('我是鑫堡股份有限公司的 Austin，來信是希望合作') > -1, '有舊草稿：提示詞帶入原本的草稿');
ok(/這次業務額外交代/.test(pb) && pb.indexOf('主旨都寫 GIVI 光學尺合作') > -1, '這次額外要求帶進提示詞');
ok(/讀不到官網/.test(prompts[before + 2]), '讀不到官網時提示詞說明只依名單資料');
const b2 = call('handleProspectMailPreview', { key: b.Key, row: b.RowIndex });
ok(b2.hasDraft && b2.subject === '新主旨' && b2.body.indexOf(ctx.psMailCfg_().signature) > 0, '重寫結果存成草稿（含署名）');

// 指定款式、一次上限、拒絕聯絡
r = call('handleProspectMailRewrite', { keys: [c.Key], tpl: 'peer' });
ok(r.results[0].status === 'ok' && /不要推 AOI 檢測本身/.test(prompts[prompts.length - 1]), '指定「全部當同業寫」');
ok(!call('handleProspectMailRewrite', { keys: Array.from({ length: 11 }, (_, i) => 'k' + i) }).success, '一次超過 10 家：擋下');
call('handleProspectUpdate', { key: c.Key, row: c.RowIndex, fields: { Optout: true } });
ok(call('handleProspectMailRewrite', { keys: [c.Key] }).results[0].status === 'optout', '拒絕聯絡：略過');

// 單封「一鍵生成文案」：帶額外要求、參考視窗裡目前的內容；沒官網也能寫
pv = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex, regen: true, extra: '多提運動控制', prevBody: '業務改過的內容：想談光學尺代理' });
p = prompts[prompts.length - 1];
ok(pv.generated && pv.fromSite === true, '單封生成：有官網，標示依官網');
ok(p.indexOf('多提運動控制') > -1 && /這次業務額外交代/.test(p), '單封生成：額外要求帶進提示詞');
ok(p.indexOf('業務改過的內容：想談光學尺代理') > -1, '單封生成：參考視窗裡目前（改過）的內容');
call('handleProspectUpdate', { key: c.Key, row: c.RowIndex, fields: { Optout: false } });
pv = call('handleProspectMailPreview', { key: c.Key, row: c.RowIndex, regen: true });
ok(pv.generated && pv.fromSite === false && /讀不到官網/.test(prompts[prompts.length - 1]), '單封生成：沒官網但有產品資料，照樣寫');
pv = call('handleProspectMailPreview', { key: d.Key, row: d.RowIndex, regen: true });
ok(!pv.generated && /沒有產品資料/.test(pv.genError), '單封生成：什麼資料都沒有才失敗');

// 「符合條件的全部」：照篩選取要重寫的，已寄過 / 拒絕聯絡略過；since 可以接續上一批
call('handleProspectUpdate', { key: c.Key, row: c.RowIndex, fields: { Optout: true } });
let plan = call('handleProspectMailRewrite', { plan: true, filter: {} });
ok(plan.success && plan.keys.indexOf(e.Key) < 0 && plan.keys.indexOf(c.Key) < 0 && plan.keys.indexOf(a.Key) > -1 && plan.keys.indexOf(d.Key) > -1, '規劃：已寄過、拒絕聯絡不列入');
ok(plan.skipped.sent === 1 && plan.skipped.optout === 1 && plan.eligible === plan.keys.length && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(plan.now), '規劃：回報略過數量與伺服器時間');
plan = call('handleProspectMailRewrite', { plan: true, filter: {}, since: plan.now });
ok(plan.keys.indexOf(a.Key) < 0 && plan.keys.indexOf(d.Key) > -1 && plan.skipped.done >= 1, '接續上一批：已重寫過的跳過，還沒寫的保留');

// 本機撈客戶工具拿得到同一份寫法規定
const KEY = 'ck_test';
props.CLAUDE_KEY_HASH = ctx.sha256('claude:' + KEY);
const mc = ctx.handleClaudeApi({ secret: KEY, op: 'mailCfg' });
ok(mc.success && /不要介紹對方公司/.test(mc.cfg.rules.peer) && /不要推 AOI 檢測本身/.test(mc.cfg.rules.peer) && /鑫堡的產品都可以推/.test(mc.cfg.rules.equip), 'Claude 代查的寄信設定帶各款寫法規定');

// 預設模板不再有公司介紹段落
const cfg = ctx.psMailCfg_();
ok(['peer', 'equip', 'user', 'other'].every((k) => cfg[ctx.psTplField_(k, 'body')].indexOf('專注於') < 0 && cfg[ctx.psTplField_(k, 'body')].indexOf('了解到貴公司') < 0), '預設模板：沒有「鑫堡專注於」「了解到貴公司」');

// 技術與能力清單：預設就有、帶進提示詞，條列只能從清單挑；可以在寄信設定改；推薦理由回給業務看
ok(/尺寸量測 →/.test(cfg.capabilities) && /GIVI/.test(cfg.capabilities) && /FAU 光纖端面檢測/.test(cfg.capabilities) && /CPO 光纖對位/.test(cfg.capabilities), '預設的技術與能力清單（含 FAU、CPO 先進封裝）');
pv = call('handleProspectMailPreview', { key: b.Key, row: b.RowIndex, regen: true });
p = prompts[prompts.length - 1];
ok(/【鑫堡技術與能力清單】/.test(p) && p.indexOf('定位辨識／對位 →') > -1 && /只能從【鑫堡技術與能力清單】挑/.test(p) && /"reason"/.test(p), '提示詞帶能力清單、只能從清單挑、要輸出推薦理由');
ok(pv.reason === '對方做自動化組裝設備，所以推定位對位與運動控制', '預覽回傳推薦理由');
props.PS_MAIL_CFG = JSON.stringify({ capabilities: '・雷射打標檢測 → 雷射打標機廠' });
pv = call('handleProspectMailPreview', { key: b.Key, row: b.RowIndex, regen: true });
p = prompts[prompts.length - 1];
ok(p.indexOf('雷射打標檢測 → 雷射打標機廠') > -1 && p.indexOf('尺寸量測 →') < 0, '改過的能力清單會取代預設');
r = call('handleProspectMailRewrite', { keys: [b.Key] });
ok(r.results[0].reason && /推定位對位/.test(r.results[0].reason), '批次重寫也回傳推薦理由');
ok(ctx.handleClaudeApi({ secret: KEY, op: 'mailCfg' }).cfg.capabilities.indexOf('雷射打標檢測') > -1, '本機撈客戶工具拿得到能力清單');
delete props.PS_MAIL_CFG;

console.log('prospects-mail-rewrite.test.js：' + pass + ' 項通過');
