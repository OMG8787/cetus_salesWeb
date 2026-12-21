// 知識投稿（開放訓練）：投稿權限、綁定碼、LINE／網站視窗／API 投稿、審核、停用、刪除、引用紀錄、PDF/Word 轉文字
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const driveCalls = [];
let driveFail = false;
const { ctx, cache } = makeEnv({
  files: [path.join(__dirname, '..', 'Code.gs')],
  fetch: (url, o) => {
    if (/batchEmbedContents/.test(url)) {
      const n = JSON.parse(o.payload).requests.length;
      return { code: 200, body: { embeddings: new Array(n).fill(0).map(() => ({ values: new Array(256).fill(0).map((_, i) => (i === 0 ? 1 : 0)) })) } };
    }
    if (/googleapis\.com\/upload\/drive/.test(url)) {
      driveCalls.push({ url, o });
      return driveFail ? { code: 403, body: { error: { message: 'no' } } } : { code: 200, body: { id: 'TMPDOC1' } };
    }
    if (/drive\/v3\/files\/TMPDOC1\/export/.test(url)) {
      driveCalls.push({ url, o });
      return { code: 200, body: '﻿從 Word 轉出來的產品規格說明，焦距 25mm，工作距離 200mm，適合 2/3 吋相機。' };
    }
    if (/drive\/v3\/files\/TMPDOC1$/.test(url)) {
      driveCalls.push({ url, o });
      return { code: 204, body: '' };
    }
    return { code: 404, body: '' };
  },
});
// 模擬 Apps Script 的 Blob（文字解碼、組 multipart）與 OAuth token
ctx.Utilities.newBlob = (a) => ({
  getBytes: () => (typeof a === 'string' ? Array.from(Buffer.from(a, 'utf8')) : a),
  getDataAsString: () => Buffer.from((Array.isArray(a) ? a : []).map((x) => (x < 0 ? x + 256 : x))).toString('utf8'),
});
ctx.ScriptApp.getOAuthToken = () => 'OAUTH-TOKEN';

let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const mk = (u, role, extra) => ctx.appendObjectRow('Users', Object.assign({ Username: u, PasswordHash: 'x', Role: role, DisplayName: u + '名' }, extra || {}));
mk('admin1', 'admin');
mk('amy', 'editor');
mk('bob', 'viewer');
mk('cal', 'limited', { Perms: JSON.stringify({ customers: 'edit' }) });
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'admin1', displayName: (u || 'admin1') + '名' } }, body));
const can = (u, a) => {
  try {
    ctx.requirePermission_(a, { username: u });
    return true;
  } catch (e) {
    return false;
  }
};
call('handleBotSaveAi', { models: [{ provider: 'gemini', apiKey: 'KEY-A-1111', uses: ['all'] }] });
const csKey = call('handleBotGenKey', { role: 'cs' }).key;
const stKey = call('handleBotGenKey', { role: 'staff' }).key;
const bot = (key, op, id, extra) => ctx.handleBotApi(Object.assign({ secret: key, op, lineUserId: id }, extra || {}));
const LINE = 'U' + 'a'.repeat(32);
const WEBV = 'V' + 'b'.repeat(32);
const LINE2 = 'U' + 'c'.repeat(32);
const TEXT = '第一段：這是公司內部整理的鏡頭選型說明，介紹焦距與工作距離的關係。\n\n第二段：遠心鏡頭適合量測，放大倍率固定，景深較淺。';

// ---- 權限 ----
ok(can('bob', 'kbTrainInfo') && can('bob', 'kbBindCode') && can('bob', 'kbSubmit'), '登入就能呼叫投稿相關動作（實際能不能投看「可投稿」）');
ok(!can('cal', 'kbSubAdmin') && !can('cal', 'kbSubReview') && can('bob', 'kbSubAdmin') && !can('bob', 'kbSubReview') && !can('amy', 'kbSubDelete') && can('admin1', 'kbSubDelete'), '看投稿要 BOT 設定查看、審核要編輯；整份刪除只有系統管理員');
ok(ctx.getRoute_('kbApi') && ctx.getRoute_('kbApi').auth === false, 'API 入口不用登入（用個人投稿金鑰）');

// ---- 沒有投稿權限 ----
let info = call('handleKbTrainInfo', {}, 'amy');
ok(info.success && info.canUpload === false, '一般帳號預設沒有投稿權限');
let r = call('handleKbBindCode', {}, 'amy');
ok(!r.success && /可投稿/.test(r.message), '沒權限不能產生綁定碼');
r = call('handleKbSubmit', { text: TEXT }, 'amy');
ok(!r.success && /投稿權限/.test(r.message), '沒權限不能投稿');
ok(call('handleKbTrainInfo', {}).canUpload, '系統管理員本來就能投稿');

// 管理員到帳號管理開「可投稿」
const amyRow = ctx.findUserRowIndex_('amy');
ok(call('handleUpdateUser', { rowIndex: amyRow, fields: { KbUpload: '是' } }).success, '帳號管理可以設定 KbUpload');
ok(call('handleKbTrainInfo', {}, 'amy').canUpload, '開了之後就能投稿');

// ---- 網站投稿（2026-12-21 起一律要系統管理員核准才生效）----
r = call('handleKbSubmit', { text: TEXT, title: '鏡頭選型說明', audience: ['staff'], fileName: '鏡頭.txt' }, 'amy');
ok(r.success && r.status === 'pending' && r.chunks >= 1 && r.embedded === r.chunks, '投稿一律先待審核，切段並算好向量');
const sub1 = r.id;
const sub1Chunks = r.chunks;
ok(!ctx.botStaffKnowledge_().some((k) => /遠心鏡頭/.test(k.text)), '核准前機器人看不到');
// amy 是編輯者（有 BOT 設定編輯權限）：不能核准，也不能從「BOT 設定 → 知識庫」繞過
r = call('handleKbSubReview', { id: sub1, act: 'approve' }, 'amy');
ok(!r.success && /只有系統管理員/.test(r.message), '非系統管理員不能核准');
ok(!call('handleKbSubReview', { id: sub1, act: 'audience', audience: ['cs'] }, 'amy').success, '非系統管理員不能改給誰用');
const pend = call('handleBotKbList', {}).items.filter((x) => x.FileName === 'kbsub-' + sub1);
r = call('handleBotKbSetAudience', { ids: pend.map((x) => x.ID), audience: ['cs', 'staff'] }, 'amy');
ok(!r.success && /還沒核准/.test(r.message), '知識庫頁不能改待審段落的對象');
r = call('handleBotKbSave', { rowIndex: pend[0].RowIndex, id: pend[0].ID, type: 'doc', content: '偷偷啟用', isActive: true }, 'amy');
ok(!r.success && /還沒核准/.test(r.message) && ctx.ktChunkRows_('kbsub-' + sub1).every((x) => !x.IsActive), '知識庫頁不能直接啟用待審段落');
r = call('handleBotKbDocSave', { key: 'kbsub-' + sub1, title: '鏡頭', chunks: [{ content: '偷偷整份重建' }], isActive: true }, 'amy');
ok(!r.success && /還沒核准/.test(r.message), '知識庫頁不能整份重建待審文件');
ok(call('handleKbSubReview', { id: sub1, act: 'approve' }).success, '系統管理員核准');
let kb = call('handleBotKbList', {}).items.filter((x) => x.FileName === 'kbsub-' + sub1);
ok(kb.length === sub1Chunks && kb.every((x) => x.IsActive && x.UploadedBy === 'amy名' && String(x.SubmitId) === String(sub1) && JSON.stringify(x.audience) === '["staff"]'), '段落記下投稿人員工名稱、投稿編號、只給員工助理');
ok(ctx.botStaffKnowledge_().some((k) => /遠心鏡頭/.test(k.text)) && !ctx.csKnowledge_().some((k) => /遠心鏡頭/.test(k.text)), '只給員工助理的投稿，對外客服看不到');
r = call('handleKbSubmit', { text: '太短' }, 'amy');
ok(!r.success && /太少/.test(r.message), '內容太短擋下');

// ---- 綁定碼 → LINE 綁定 → LINE 投稿 ----
r = call('handleKbBindCode', {}, 'amy');
ok(r.success && /^[A-Z2-9]{8}$/.test(r.code) && r.days === 180 && r.expiresAt - Date.now() > 179 * 86400000, '產生 8 碼綁定碼，預設 180 天');
const code1 = r.code;
ok(bot(csKey, 'kbStatus', LINE).data.bound === false, '還沒綁定');
r = bot(stKey, 'kbSubmit', LINE, { text: TEXT });
ok(!r.success && /還沒有綁定/.test(r.message), '沒綁定不能投稿');
r = bot(stKey, 'kbBind', LINE, { code: 'WRONG123' });
ok(!r.success && /錯誤或已過期/.test(r.message), '綁定碼錯誤');
r = bot(stKey, 'kbBind', LINE, { code: code1.toLowerCase().slice(0, 4) + ' ' + code1.slice(4), displayName: 'Amy LINE' });
ok(r.success && r.data.bound && r.data.name === 'amy名', '綁定碼不分大小寫、可以有空白，綁到 amy');
r = bot(stKey, 'kbBind', LINE2, { code: code1 });
ok(!r.success, '綁定碼只能用一次');
ok(bot(csKey, 'kbStatus', LINE).data.bound === true, '客服金鑰也查得到綁定狀態（官網視窗用）');
r = bot(stKey, 'kbSubmit', LINE, { text: TEXT + '\n\n第三段：LINE 投稿。', title: 'LINE 投稿', audience: ['cs', 'staff'] });
ok(r.success && r.data.status === 'pending', 'LINE 綁定後可以投稿（一樣待審核）');
const subLine = r.data.id;
ok(!ctx.csKnowledge_().some((k) => /LINE 投稿/.test(k.text)), '核准前對外客服看不到');
ok(call('handleKbSubReview', { id: subLine, act: 'approve' }).success, '系統管理員核准 LINE 投稿');
ok(ctx.ktFindSub_(subLine).channel === 'LINE' && ctx.ktFindSub_(subLine).displayName === 'amy名', '投稿紀錄記管道與員工名稱');
ok(ctx.csKnowledge_().some((k) => /LINE 投稿/.test(k.text)), '給對外客服的投稿，客服看得到');

// ---- 網站客服視窗（V 開頭）綁定 ----
const code2 = call('handleKbBindCode', {}, 'amy').code;
r = bot(csKey, 'kbBind', WEBV, { code: code2 });
ok(r.success && bot(csKey, 'kbStatus', WEBV).data.bound, '網站客服視窗也能綁定');
const binds = call('handleKbTrainInfo', {}, 'amy').binds;
ok(binds.length === 2 && binds.map((b) => b.channel).sort().join() === 'LINE,網站視窗', '投稿頁看得到自己綁定的 LINE 與網站視窗');
const webBind = binds.find((b) => b.channel === '網站視窗');
ok(!call('handleKbUnbind', { id: webBind.id }, 'bob').success, '不能解除別人的綁定');
ok(call('handleKbUnbind', { id: webBind.id }, 'amy').success && !bot(csKey, 'kbStatus', WEBV).data.bound, '解除綁定後立刻不能投');

// ---- 錯誤嘗試次數上限 ----
for (let i = 0; i < 10; i++) bot(stKey, 'kbBind', LINE2, { code: 'BADCODE' + i });
const code3 = call('handleKbBindCode', {}, 'amy').code;
r = bot(stKey, 'kbBind', LINE2, { code: code3 });
ok(!r.success && /太多次/.test(r.message), '同一個編號一小時錯 10 次就鎖住（連正確的也擋）');

// ---- 綁定碼存在指令碼屬性（快取只能存 6 小時）：重新產生舊的作廢、過期擋下 ----
const codeOld = call('handleKbBindCode', {}, 'amy').code;
const codeNew = call('handleKbBindCode', {}, 'amy').code;
ok(!bot(stKey, 'kbBind', 'U' + 'e'.repeat(32), { code: codeOld }).success, '同一個人重新產生，舊的綁定碼作廢');
const P = ctx.PropertiesService.getScriptProperties();
const codes = JSON.parse(P.getProperty('KT_CODES'));
ok(Object.keys(codes).length >= 1 && !JSON.stringify(codes).includes(codeNew), '指令碼屬性只存雜湊值，不存綁定碼本身');
Object.keys(codes).forEach((h) => (codes[h].exp = Date.now() - 1000));
P.setProperty('KT_CODES', JSON.stringify(codes));
r = bot(stKey, 'kbBind', 'U' + 'e'.repeat(32), { code: codeNew });
ok(!r.success && /錯誤或已過期/.test(r.message), '過期的綁定碼擋下');
ok(call('handleKbTrainCfgSave', { codeDays: 30 }, 'admin1').success && call('handleKbBindCode', {}, 'amy').days === 30, '管理員可以改有效天數');
call('handleKbTrainCfgSave', { codeDays: 180 }, 'admin1');

// ---- 管理員代產生綁定碼 ----
ok(!call('handleKbBindCode', { username: 'admin1' }, 'amy').success, '一般人不能幫別人產生');
r = call('handleKbBindCode', { username: 'bob' });
ok(!r.success && /可投稿/.test(r.message), '對方沒有投稿權限就不能代產生');
r = call('handleKbBindCode', { username: 'amy' });
ok(r.success && r.name === 'amy名', '系統管理員可以代產生');
ok(r.notice && /警告/.test(r.notice.warning) && r.notice.rules.length >= 5, '產生綁定碼時附上 API 使用守則（前端組提示詞用）');

// ---- API（員工自己的 agent）----
r = ctx.handleKbApi({ op: 'bind', code: r.code, label: 'Amy 的 Muse' });
ok(r.success && /^kt_/.test(r.token) && r.name === 'amy名', 'API 用綁定碼換個人投稿金鑰');
const tok = r.token;
ok(!ctx.sheetToObjects('KbBinds').rows.some((b) => String(b.TokenHash).indexOf(tok) > -1) && ctx.sheetToObjects('KbBinds').rows.some((b) => b.TokenHash === ctx.sha256('kt:' + tok)), '只存金鑰的雜湊');
ok(!ctx.handleKbApi({ op: 'submit', token: 'kt_wrong', text: TEXT }).success, '金鑰錯誤擋下');
r = ctx.handleKbApi({ op: 'submit', token: tok, text: TEXT + '\n\nAPI 投稿內容。', title: 'API 投稿' });
ok(r.success && r.status === 'pending' && JSON.stringify(r.audience) === '["staff"]', 'API 投稿成功（待審核），沒指定對象用預設（只給員工助理）');
ok(r.notice && /警告/.test(r.notice.warning) && r.notice.rules.length >= 5 && JSON.stringify(r.notice.allowedOps) === '["bind","submit"]', 'API 成功回應附警告與使用守則');
['list', 'status', 'update', 'delete', ''].forEach((op) => {
  const x = ctx.handleKbApi({ op, token: tok });
  ok(!x.success && x.code === 'KB_WRITE_ONLY' && !x.submissions && x.notice, 'API 只能新增：' + (op || '空白') + ' 被拒絕且附守則');
});
const wrong = ctx.handleKbApi({ op: 'submit', token: 'kt_wrong', text: TEXT });
ok(!wrong.success && wrong.notice, '金鑰錯誤的回應也附守則');
ok(ctx.handleKbApi({ op: 'bind', code: 'XXXXXXXX' }).notice, '綁定失敗也附守則');
const apiBind = call('handleKbTrainInfo', {}, 'amy').binds.find((b) => b.channel === 'API');
ok(apiBind && call('handleKbUnbind', { id: apiBind.id }).success, '系統管理員可以解除任何人的 API 金鑰');
ok(!ctx.handleKbApi({ op: 'submit', token: tok, text: TEXT }).success, '解除後金鑰立刻失效');

// ---- 拿掉投稿權限：綁定也跟著失效 ----
const code4 = call('handleKbBindCode', {}, 'amy').code;
const tok2 = ctx.handleKbApi({ op: 'bind', code: code4 }).token;
call('handleUpdateUser', { rowIndex: amyRow, fields: { KbUpload: '' } });
ok(!bot(stKey, 'kbSubmit', LINE, { text: TEXT }).success && !ctx.handleKbApi({ op: 'submit', token: tok2, text: TEXT }).success, '帳號被拿掉投稿權限，LINE 與 API 都不能投');
call('handleUpdateUser', { rowIndex: amyRow, fields: { KbUpload: '是' } });

// ---- 審核（一律開啟、關不掉）----
ok(call('handleKbTrainCfgSave', { review: false, defaultAudience: ['cs', 'staff'] }).config.review === true, '審核關不掉（舊畫面送 review:false 也一樣）');
r = call('handleKbSubmit', { text: TEXT + '\n\n系統管理員自己投的內容。', title: '管理員稿' });
ok(r.success && r.status === 'active', '系統管理員自己投的直接生效（本人就是核准者）');
r = call('handleKbSubmit', { text: TEXT + '\n\n待審內容。', title: '待審稿' }, 'amy');
ok(r.success && r.status === 'pending', '一般人投稿先待審');
const subP = r.id;
ok(ctx.ktChunkRows_('kbsub-' + subP).every((x) => !x.IsActive) && !ctx.botStaffKnowledge_().some((k) => /待審內容/.test(k.text)), '待審的段落停用，機器人看不到');
ok(ctx.sheetToObjects('Memos').rows.some((m) => m.LinkType === 'kbSub' && String(m.LinkId) === String(subP) && m.NeedBlock === 'bot'), '待審時通知有 BOT 設定權限的人');
r = call('handleKbSubReview', { id: subP, act: 'approve' });
ok(r.success && r.submission.status === 'active' && ctx.botStaffKnowledge_().some((k) => /待審內容/.test(k.text)), '審核通過後生效');
ok(!ctx.sheetToObjects('Memos').rows.some((m) => m.LinkType === 'kbSub' && String(m.LinkId) === String(subP)), '審完通知自動清掉');
r = call('handleKbSubmit', { text: TEXT + '\n\n要退回的內容。', title: '退回稿' }, 'amy');
const subR = r.id;
r = call('handleKbSubReview', { id: subR, act: 'reject', note: '內容不正確' });
ok(r.success && r.submission.status === 'rejected' && r.submission.note === '內容不正確' && !ctx.ktChunkRows_('kbsub-' + subR).length, '退回：段落刪掉、記下原因');
ok(!call('handleKbSubReview', { id: subR, act: 'approve' }).success, '退回的不能再通過');

// ---- 停用 / 改對象 / 刪除 ----
r = call('handleKbSubReview', { id: sub1, act: 'off' }, 'amy');
ok(r.success && r.submission.status === 'off' && !ctx.botStaffKnowledge_().some((k) => /遠心鏡頭適合量測/.test(k.text) && k.id.indexOf('k') === 0 && ctx.ktChunkRows_('kbsub-' + sub1).some((c) => 'k' + c.ID === k.id)), '停用後機器人看不到');
ok(!call('handleKbSubReview', { id: sub1, act: 'on' }, 'amy').success, '非系統管理員可以停用（讓內容下線），但不能重新啟用');
r = call('handleKbSubReview', { id: sub1, act: 'on' });
ok(r.success && r.submission.status === 'active', '系統管理員可以重新啟用');
r = call('handleKbSubReview', { id: sub1, act: 'audience', audience: ['cs'] });
ok(r.success && ctx.ktChunkRows_('kbsub-' + sub1).every((x) => x.Audience === 'cs') && JSON.stringify(r.submission.audience) === '["cs"]', '可以改給誰用');
const vecBefore = ctx.botVecRows_().length;
const nChunks = ctx.ktChunkRows_('kbsub-' + sub1).length;
r = call('handleKbSubDelete', { id: sub1 });
ok(r.success && r.removed === nChunks && !ctx.ktChunkRows_('kbsub-' + sub1).length && ctx.botVecRows_().length === vecBefore - nChunks, '整份刪除：段落與向量都刪掉');
ok(ctx.ktFindSub_(sub1).status === 'deleted' && ctx.ktFindSub_(sub1).reviewedBy === 'admin1名', '投稿紀錄留著，標已刪除與誰刪的');

// ---- 管理頁 ----
const adm = call('handleKbSubAdmin', {});
ok(adm.success && adm.submissions.length >= 5 && adm.uploaders.some((u) => u.username === 'amy') && adm.count.deleted === 1, '管理頁看得到全部投稿、可投稿的人、各狀態數量');

// ---- 引用紀錄：對外客服回覆引用了哪幾段 ----
const lineChunks = ctx.ktChunkRows_('kbsub-' + subLine);
const ref = 'k' + lineChunks[0].ID;
ctx.handleBotApi({ secret: csKey, op: 'csRemember', lineUserId: 'V' + 'd'.repeat(32), turns: [{ u: true, t: '遠心鏡頭適合做什麼？' }, { u: false, t: '適合量測。' }], refs: [ref, 'x1', ref] });
const msgs = ctx.sheetToObjects('BotMessages').rows;
ok(msgs.some((m) => m.Role === 'bot' && m.Refs === ref) && msgs.some((m) => m.Role === 'user' && !m.Refs), '只在機器人的回覆記引用（去重、格式不對的丟掉）');
r = call('handleKbSubChunks', { id: subLine }, 'amy');
ok(r.success && r.chunks[0].hits === 1 && r.uses.length === 1 && r.uses[0].question === '遠心鏡頭適合做什麼？' && r.uses[0].answer === '適合量測。', '投稿頁看得到哪一段被引用、客人問了什麼、機器人怎麼答');
ok(!call('handleKbSubChunks', { id: subLine }, 'cal').success && call('handleKbSubChunks', { id: subLine }, 'bob').success, '別人的投稿：沒有 BOT 權限不能看，有 BOT 查看權限可以');

// ---- 檔案：文字檔與 Word（雲端硬碟轉換）----
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
r = call('handleKbSubmit', { fileBase64: b64('﻿' + TEXT + '\n\n文字檔內容。'), fileName: '說明.md' }, 'amy');
ok(r.success && r.title === '說明' && ctx.ktChunkRows_('kbsub-' + r.id).some((k) => /文字檔內容/.test(k.Content) && k.Content.indexOf('\ufeff') < 0), 'md 文字檔直接讀（去 BOM），標題用檔名（待審核，段落已寫入）');
r = call('handleKbSubmit', { fileBase64: b64('PK-fake-docx'), fileName: '規格.docx' }, 'amy');
ok(r.success && ctx.ktChunkRows_('kbsub-' + r.id).some((k) => /從 Word 轉出來/.test(k.Content)), 'Word 交給雲端硬碟轉成文字（待審核，段落已寫入）');
const up = driveCalls.find((c) => /upload\/drive/.test(c.url));
ok(up && up.o.headers.Authorization === 'Bearer OAUTH-TOKEN' && /multipart\/related/.test(up.o.contentType) && /ocrLanguage=zh/.test(up.url), '轉換用 OAuth、multipart 上傳、帶 OCR 語言');
ok(driveCalls.some((c) => c.o && c.o.method === 'delete'), '轉完刪掉暫存檔');
driveFail = true;
r = call('handleKbSubmit', { fileBase64: b64('%PDF-fake'), fileName: 'a.pdf' }, 'amy');
ok(!r.success && /雲端硬碟轉換失敗/.test(r.message), '轉換失敗回報原因');
r = call('handleKbSubmit', { fileBase64: b64('xx'), fileName: 'a.exe' }, 'amy');
ok(!r.success && /不支援/.test(r.message), '不支援的檔案擋下');

// ---- 網站助理（W，用登入帳號，不用綁定）----
const W = ctx.botWebId_('amy');
ctx.botCachePut_('webid:' + W, 'amy', 600);
ok(bot(stKey, 'kbStatus', W).data.bound === true && !bot(stKey, 'kbBind', W, { code: 'X' }).success, '網站助理直接用登入帳號，不用綁定');

// ---- 投稿頻率上限 ----
Object.keys(cache).filter((k) => k.indexOf('ktsub:amy:') === 0).forEach((k) => (cache[k] = '30'));
r = call('handleKbSubmit', { text: TEXT }, 'amy');
ok(!r.success && /太頻繁/.test(r.message), '每人每小時最多 30 份');

console.log('知識投稿 ' + pass + ' 項通過');
