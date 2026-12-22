// 開發名單庫：開發信（讀官網 → AI 寫草稿 → 預覽 → 寄出），用假網站 / 假 AI / 假 Gmail，不會真的連外或寄信
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');

const SITES = {};
SITES['https://www.cam.com.tw/'] = '<body><h1>翔笙精密機械</h1>專營滾子凸輪式分割器、中空旋轉平台、四軸五軸分度盤。<a href="/contact">聯絡我們</a> sales@cam.com.tw</body>';
SITES['https://www.cam.com.tw/contact'] = '<body>電話 06-233-1234 信箱 sales@cam.com.tw</body>';
SITES['https://www.fac.com.tw/'] = '<body>大塑膠工業 射出成型塑膠零件 info@fac.com.tw</body>';

let aiReply = '{"angle":"collab","subject":"AOI 視覺與精密旋轉平台的合作可能","body":"翔笙精密機械團隊您好：\\n\\n我是鑫堡股份有限公司的 Austin。\\n\\n了解到貴公司投入滾子凸輪式分割器與中空旋轉平台。"}';
let aiStatus = 200;
const calls = { ai: 0, prompts: [] };
const { ctx, props } = makeEnv({
  files: [path.join(__dirname, '..', 'Code.gs')],
  fetch: (url, o) => {
    if (/generativelanguage/.test(url)) {
      calls.ai++;
      calls.prompts.push(JSON.parse(o.payload));
      if (aiStatus !== 200) return { code: aiStatus, body: { error: { message: 'bad KEY-SECRET' } } };
      return { code: 200, body: { candidates: [{ content: { parts: [{ text: aiReply }] } }] } };
    }
    if (SITES[url] !== undefined) return { code: 200, body: SITES[url] };
    return { code: 404, body: '' };
  },
});
props.GEMINI_API_KEY = 'KEY-SECRET';
// 假 Gmail / Drive 檔案
const sent = [];
let sendFail = false;
const drafts = [];
ctx.GmailApp = { sendEmail: (to, subject, body, opts) => { if (sendFail) throw new Error('Service invoked too many times'); sent.push({ to, subject, body, opts }); }, createDraft: (to, subject, body, opts) => { drafts.push({ to, subject, body, opts }); return { getMessage: () => ({ getId: () => 'MSG1' }) }; } };
const DRIVE_ID = 'abcDEF1234567890xyz_-';
ctx.DriveApp.getFileById = (id) => {
  if (id !== DRIVE_ID) throw new Error('no file');
  return { getName: () => '鑫堡AOI檢測系統.pdf', getSize: () => 2939628, getBlob: () => ({ name: '鑫堡AOI檢測系統.pdf' }) };
};
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const me = { username: 'amy', displayName: 'Amy' };
const call = (fn, body) => ctx[fn](Object.assign({ _user: me }, body || {}));

const rec = (name, o) => Object.assign({ Name: name, Address: '臺南市永康區中山路1號', Category: '29機械設備製造業', Status: '生產中' }, o || {});
call('handleProspectImport', { source: '測試', rows: [
  rec('翔笙精密機械股份有限公司', { RegNo: 'M1', TaxId: '20000001', Website: 'https://www.cam.com.tw', Email: 'sales@cam.com.tw', Type: '設備商' }),
  rec('大塑膠工業股份有限公司', { RegNo: 'M2', TaxId: '20000002', Website: 'https://www.fac.com.tw', Email: 'info@fac.com.tw', Type: '一般使用者' }),
  rec('沒信箱工業社', { RegNo: 'M3', TaxId: '20000003', Website: 'https://www.cam.com.tw' }),
  rec('拒絕聯絡有限公司', { RegNo: 'M4', TaxId: '20000004', Website: 'https://www.cam.com.tw', Email: 'no@cam.com.tw' }),
  rec('沒官網工業社', { RegNo: 'M5', TaxId: '20000005', Email: 'x@nosite.com.tw' }),
] });
const find = (q) => call('handleProspectQuery', { q }).rows[0];
const optRow = find('拒絕聯絡');
call('handleProspectUpdate', { key: optRow.Key, row: optRow.RowIndex, fields: { Optout: true } });

// ---- 權限與路由 ----
ok(ctx.permFor_('prospectMailPreview')[1] === 'w' && ctx.permFor_('prospectMailSend')[1] === 'w' && ctx.permFor_('prospectMailCfgSave')[0] === 'admin', '權限：預覽 / 寄信要客戶區塊編輯權；改寄信設定要管理員');
ok(['prospectMailCfg', 'prospectMailCfgSave', 'prospectMailPreview', 'prospectMailSend'].every((a) => ctx.getRoute_(a) && ctx.getRoute_(a).auth === true), '路由都要登入');

// ---- 設定 ----
ok(ctx.psDriveId_('https://drive.google.com/file/d/' + DRIVE_ID + '/view?usp=sharing') === DRIVE_ID && ctx.psDriveId_('https://drive.google.com/open?id=' + DRIVE_ID) === DRIVE_ID && ctx.psDriveId_(DRIVE_ID) === DRIVE_ID && ctx.psDriveId_('D:\\claude\\x.pdf') === '', 'Drive 連結 / ID 解析；電腦路徑認不出來');
let cfg = call('handleProspectMailCfg', {});
ok(cfg.success && /Austin/.test(cfg.cfg.signature) && /AOI/.test(cfg.cfg.strategy) && cfg.cfg.attach === '' && cfg.attach.ok === false, '預設：署名、寫信原則有預設值，附件沒設定');
let r = call('handleProspectMailCfgSave', { cfg: { attach: 'D:\\claude\\CetusSalesWeb\\鑫堡AOI檢測系統.pdf' } });
ok(!r.success && /Google Drive/.test(r.message), '附件填電腦路徑 → 擋下並說明要放 Drive');
r = call('handleProspectMailCfgSave', { cfg: { attach: 'https://drive.google.com/file/d/' + DRIVE_ID + '/view', sender: 'Austin', signature: '', intro: '', strategy: '', fromName: '' } });
ok(r.success && r.attach.ok && r.attach.name === '鑫堡AOI檢測系統.pdf', '附件填 Drive 連結 → 存起來並讀到檔名');
ok(call('handleProspectMailCfg', {}).cfg.signature === ctx.PS_MAIL_DEFAULTS.signature, '欄位留空 = 用預設');
call('handleProspectMailCfgSave', { cfg: { attach: DRIVE_ID, signature: 'MY-SIG\nAustin' } });
ok(call('handleProspectMailCfg', {}).cfg.signature === 'MY-SIG\nAustin', '署名可以改');

// ---- 預覽：沒有草稿 → 現場產生（讀官網 → AI） ----
const a = find('翔笙');
ok(a.HasMail === 0 && a.MailBody === undefined, '列表：不帶信件全文，只有 HasMail 旗標');
const n0 = calls.ai;
r = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex });
ok(r.success && !r.generated && !r.hasDraft && calls.ai === n0 && /MY-SIG/.test(r.body) && r.to === 'sales@cam.com.tw', '開啟預覽不呼叫 AI：沒有草稿就套模板（署名接在最後）');
ok(find('翔笙').HasMail === 0, '只開預覽不會存草稿');
r = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex, regen: true });
ok(r.success && r.generated && r.hasDraft && r.to === 'sales@cam.com.tw' && /AOI 視覺/.test(r.subject) && /翔笙精密機械團隊您好/.test(r.body), '預覽：產生草稿（收件人、主旨、內容）');
ok(/MY-SIG/.test(r.body) && r.attach.ok && r.attach.name === '鑫堡AOI檢測系統.pdf', '預覽：署名接在最後；附件顯示檔名');
const prompt1 = JSON.stringify(calls.prompts[0]);
ok(/滾子凸輪式分割器/.test(prompt1) && /EtherCAT/.test(prompt1) && /沒有明確關聯/.test(prompt1) && /設備商/.test(prompt1), '給 AI 的提示：有官網文字、鑫堡項目、寫信原則、對方類型');
ok(find('翔笙').HasMail === 1, '草稿已存進名單');
const n = calls.ai;
r = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex });
ok(r.success && !r.generated && calls.ai === n, '再開一次預覽：用存好的草稿，不重複呼叫 AI');
r = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex, regen: true });
ok(r.success && r.generated && calls.ai === n + 1, '再按「一鍵生成文案」→ 再呼叫一次 AI');

// ---- 預覽的各種例外 ----
const fac = find('大塑膠');
aiReply = '這不是 JSON，但是有內容：貴公司從事射出成型，我們提供 AOI 產線檢測。';
r = call('handleProspectMailPreview', { key: fac.Key, row: fac.RowIndex, regen: true });
ok(r.success && r.generated && /射出成型/.test(r.body) && /鑫堡 AOI 檢測方案/.test(r.subject), 'AI 沒回 JSON：整段當正文、主旨用預設');
aiStatus = 403;
const nof = find('沒信箱');
r = call('handleProspectMailPreview', { key: nof.Key, row: nof.RowIndex, regen: true });
ok(r.success && !r.generated && /AI 都失敗/.test(r.genError) && r.genError.indexOf('KEY-SECRET') < 0 && /MY-SIG/.test(r.body) && r.to === '', 'AI 失敗：回空白草稿讓人手寫、金鑰不外洩、沒有收件人');
aiStatus = 200;
r = call('handleProspectMailPreview', { key: optRow.Key, row: optRow.RowIndex });
ok(!r.success && /拒絕聯絡/.test(r.message), '標了拒絕聯絡 → 不能預覽 / 寄信');
call('handleProspectImport', { source: '測試', rows: [rec('無站點機械有限公司', { RegNo: 'M9', TaxId: '20000009' })] });
const nosite = find('無站點');
r = call('handleProspectMailPreview', { key: nosite.Key, row: nosite.RowIndex, regen: true });
ok(r.success && r.generated && r.fromSite === false, '沒有官網但有產業分類：依名單資料照樣寫（不再直接失敗）');

// ---- 寄出 ----
const before = call('handleProspectLogs', { key: a.Key }).logs.length;
r = call('handleProspectMailSend', { key: a.Key, row: a.RowIndex, to: 'sales@cam.com.tw', subject: '改過的主旨', body: '翔笙團隊您好：這是我改過的內容，共有二十個字以上。\n\nMY-SIG' });
ok(r.success && sent.length === 1 && sent[0].to === 'sales@cam.com.tw' && sent[0].subject === '改過的主旨' && /我改過的內容/.test(sent[0].body), '寄出：用預覽時編輯過的主旨與內容');
ok(sent[0].opts.name === '鑫堡股份有限公司 CETUS' && sent[0].opts.attachments.length === 1 && sent[0].opts.attachments[0].name === '鑫堡AOI檢測系統.pdf', '寄件人名稱用預設；附上 Drive 的 PDF');
const logs = call('handleProspectLogs', { key: a.Key }).logs;
ok(logs.length === before + 1 && logs[0].Method === 'Email' && /改過的主旨/.test(logs[0].Content) && /附件：鑫堡AOI檢測系統\.pdf/.test(logs[0].Content), '寄信後自動記一筆聯繫紀錄（Email，含主旨與附件）');
const after = find('翔笙');
ok(after.Stage === '開發中' && after.MailSentAt && r.sentAt === after.MailSentAt && after.LastContactAt, '開發狀態「未處理」→「開發中」，記下寄出時間');
r = call('handleProspectMailSend', { key: a.Key, row: a.RowIndex, to: 'sales@cam.com.tw', subject: '改過的主旨', body: '翔笙團隊您好：這是我改過的內容，共有二十個字以上。' });
ok(!r.success && /重複/.test(r.message) && sent.length === 1, '30 秒內再按寄出 → 擋下，避免重複寄');
r = call('handleProspectMailPreview', { key: a.Key, row: a.RowIndex });
ok(r.sentAt && r.subject === '改過的主旨', '再開預覽：顯示已寄出時間，內容是寄出的版本');

// ---- 寄出的各種檢查 ----
const b = find('大塑膠');
ok(!call('handleProspectMailSend', { key: b.Key, row: b.RowIndex, to: 'bad', subject: 's', body: '一'.repeat(30) }).success, '收件人格式不對 → 不寄');
ok(!call('handleProspectMailSend', { key: b.Key, row: b.RowIndex, to: 'a@b.com', subject: '', body: '一'.repeat(30) }).success, '沒有主旨 → 不寄');
ok(!call('handleProspectMailSend', { key: b.Key, row: b.RowIndex, to: 'a@b.com', subject: 's', body: '太短' }).success, '內容太短 → 不寄');
ok(!call('handleProspectMailSend', { key: optRow.Key, row: optRow.RowIndex, to: 'no@cam.com.tw', subject: 's', body: '一'.repeat(30) }).success && sent.length === 1, '拒絕聯絡 → 後端也不寄（不只前端擋）');
call('handleProspectMailCfgSave', { cfg: { attach: 'zzzzzzzzzzzzzzzzzzzz' } });
r = call('handleProspectMailSend', { key: b.Key, row: b.RowIndex, to: 'info@fac.com.tw', subject: 's', body: '一'.repeat(30) });
ok(!r.success && /附件讀取失敗/.test(r.message) && sent.length === 1, '附件讀不到 → 信不寄出（不會偷偷少附檔）');
r = call('handleProspectMailSend', { key: b.Key, row: b.RowIndex, to: 'info@fac.com.tw', subject: 's', body: '一'.repeat(30), noAttach: true });
ok(r.success && sent.length === 2 && !sent[1].opts.attachments && /沒有附件/.test(call('handleProspectLogs', { key: b.Key }).logs[0].Content), '勾「這封不附檔案」→ 照寄，紀錄寫沒有附件');
call('handleProspectMailCfgSave', { cfg: { attach: '' } });
sendFail = true;
const c = find('沒信箱');
r = call('handleProspectMailSend', { key: c.Key, row: c.RowIndex, to: 'x@y.com', subject: 's', body: '一'.repeat(30) });
ok(!r.success && /寄信失敗/.test(r.message) && !find('沒信箱').MailSentAt, 'Gmail 失敗（例如超過每日寄信額度）→ 回報原因，不記成已寄出');
sendFail = false;

// ---- 查官網時一起產生寄信內容 ----
const d = find('沒官網');
call('handleProspectUpdate', { key: d.Key, row: d.RowIndex, fields: { Website: 'https://www.fac.com.tw' } });
const plan = call('handleProspectEnrichPlan', { filter: { q: '沒官網' } });
const callsBefore = calls.ai;
let e = call('handleProspectEnrich', { items: plan.items });
ok(e.results[0].status === 'ok' && !e.results[0].mail && calls.ai === callsBefore && find('沒官網').HasMail === 0, '沒勾「同時產生寄信內容」→ 只查聯絡方式，不呼叫 AI（維持舊行為）');
e = call('handleProspectEnrich', { items: call('handleProspectEnrichPlan', { filter: { q: '沒官網' }, onlyNew: false }).items, mail: true });
ok(e.results[0].mail === 'ok' && calls.ai === callsBefore + 1 && find('沒官網').HasMail === 1, '勾了 → 查完官網順便寫好草稿');
e = call('handleProspectEnrich', { items: call('handleProspectEnrichPlan', { filter: { q: '沒官網' }, onlyNew: false }).items, mail: true });
ok(calls.ai === callsBefore + 1 && !e.results[0].mail, '已經有草稿的不重寫（不浪費 AI 次數、不蓋掉人工編輯）');
aiStatus = 500;
const g = find('大塑膠');
e = call('handleProspectEnrich', { items: [{ key: g.Key, row: g.RowIndex, name: g.Name }], mail: true });
ok(e.results[0].status === 'ok' && (e.results[0].mail === undefined || e.results[0].mail === 'fail' || e.results[0].mail === 'ok'), 'AI 失敗不影響找官網的結果');
aiStatus = 200;

// ---- 存成 Gmail 草稿：不寄出、不記聯繫紀錄、不改開發狀態 ----
const dz = find('沒官網');
const sentBefore = sent.length;
r = call('handleProspectMailSend', { key: dz.Key, row: dz.RowIndex, to: 'x@nosite.com.tw', subject: '草稿主旨', body: '沒官網團隊您好：這是要先存成草稿的內容，確認後再寄。', draftOnly: true, noAttach: true });
ok(r.success && r.draft && /drafts/.test(r.draftUrl) && drafts.length === 1 && sent.length === sentBefore, '存成 Gmail 草稿：建立草稿、沒有寄出');
const dz2 = find('沒官網');
ok(!dz2.MailSentAt && (dz2.Stage === '' || dz2.Stage === '未處理') && call('handleProspectMailPreview', { key: dz2.Key, row: dz2.RowIndex }).subject === '草稿主旨', '存成草稿：修改的內容存回名單、狀態不變、不算已寄');
// ---- 四種附件、寄信時選附件、測試寄出 ----
const D2 = 'zzzSUPPLIER1234567890_x';
const prevGet = ctx.DriveApp.getFileById;
ctx.DriveApp.getFileById = (id) => (id === D2 ? { getName: () => '供應廠商簡介.pdf', getSize: () => 1000, getBlob: () => ({ name: '供應廠商簡介.pdf' }) } : prevGet(id));
r = call('handleProspectMailCfgSave', { cfg: { attach: DRIVE_ID, attachSupplier: 'https://drive.google.com/file/d/' + D2 + '/view', attachMotion: 'D:\\x.pdf' } });
ok(!r.success && /運動控制客戶/.test(r.message), '寄信設定：哪一欄附件格式錯就指出哪一欄');
r = call('handleProspectMailCfgSave', { cfg: { attach: DRIVE_ID, attachSupplier: D2 } });
ok(r.success && r.attaches.length === 4 && r.attaches[0].ok && r.attaches[2].name === '供應廠商簡介.pdf' && !r.attaches[1].configured, '寄信設定：四種附件各自的狀態');
const xs = find('翔笙');
let pv = call('handleProspectMailPreview', { key: xs.Key, row: xs.RowIndex });
ok(pv.attaches.length === 4 && pv.attachDefault === 'equip', '預覽：設備商預設帶「設備商推 AOI」');
const ds = find('大塑膠');
ok(call('handleProspectMailPreview', { key: ds.Key, row: ds.RowIndex }).attachDefault === 'equip', '預覽：一般使用者想帶的附件沒設定 → 改帶有設定的');
const ts = find('沒官網');
const n0s = sent.length;
r = call('handleProspectMailSend', { key: ts.Key, row: ts.RowIndex, to: 'x@nosite.com.tw', subject: '測試主旨', body: '這是一封測試信，內容要超過二十個字才可以寄出喔。', test: true, testTo: 'me@cetus.tw', attachKey: 'supplier' });
ok(r.success && r.test && sent.length === n0s + 1 && sent[sent.length - 1].to === 'me@cetus.tw' && sent[sent.length - 1].opts.attachments[0].name === '供應廠商簡介.pdf', '測試寄出：寄到自己填的信箱，附上選的附件');
const ts2 = find('沒官網');
ok(!ts2.MailSentAt && ts2.Stage === '未處理', '測試寄出：不算已寄出、不改開發狀態');
r = call('handleProspectMailSend', { key: ts.Key, row: ts.RowIndex, to: 'x@nosite.com.tw', subject: 's', body: '這是一封測試信，內容要超過二十個字才可以寄出喔。', test: true, testTo: 'bad', attachKey: 'none' });
ok(!r.success && /信箱/.test(r.message), '測試寄出：信箱格式錯擋下');
r = call('handleProspectMailSend', { key: ts.Key, row: ts.RowIndex, to: 'x@nosite.com.tw', subject: 's', body: '這是一封測試信，內容要超過二十個字才可以寄出喔。', test: true, testTo: 'me@cetus.tw', attachKey: 'motion' });
ok(!r.success && /運動控制客戶/.test(r.message), '選了還沒設定的附件 → 擋下並說明');
r = call('handleProspectMailSend', { key: ts.Key, row: ts.RowIndex, to: 'x@nosite.com.tw', subject: 's', body: '這是一封測試信，內容要超過二十個字才可以寄出喔。', test: true, testTo: 'me@cetus.tw', attachKey: 'none' });
ok(r.success && !sent[sent.length - 1].opts.attachments, '選「不附檔案」就不附');

// ---- 批次寄信 ----
ok(ctx.permFor_('prospectMailBulk')[1] === 'w' && ctx.getRoute_('prospectMailBulk').auth === true, '批次寄信：要登入、要客戶編輯權');
const BODY = '貴公司團隊您好：這是一封預先寫好的開發信，內容超過二十個字。';
call('handleProspectImport', { source: '批次', rows: [
  rec('批次甲股份有限公司', { RegNo: 'B1', Email: 'a@b1.com.tw', MailSubject: '甲主旨', MailBody: BODY, Type: '設備商' }),
  rec('批次乙股份有限公司', { RegNo: 'B2', Email: 'b@b2.com.tw', MailSubject: '乙主旨', MailBody: BODY }),
  rec('批次沒草稿有限公司', { RegNo: 'B3', Email: 'c@b3.com.tw' }),
  rec('批次沒信箱有限公司', { RegNo: 'B4', MailBody: BODY }),
] });
const bk = ['批次甲', '批次乙', '批次沒草稿', '批次沒信箱'].map((q) => find(q).Key).concat([optRow.Key, 'R:不存在']);
call('handleProspectUpdate', { key: optRow.Key, row: optRow.RowIndex, fields: {} });
r = call('handleProspectMailBulk', { keys: bk, dryRun: true });
ok(r.success && r.count.ok === 2 && r.count.nodraft === 1 && r.count.noemail === 1 && r.count.optout === 1 && r.count.notfound === 1 && r.attaches.length === 4, '批次寄信預覽：可寄 2、沒草稿 / 沒信箱 / 拒絕聯絡 / 找不到各 1');
const nb = sent.length;
r = call('handleProspectMailBulk', { keys: bk, attachKey: 'auto' });
const okRes = r.results.filter((x) => x.status === 'ok');
ok(r.success && okRes.length === 2 && sent.length === nb + 2, '批次寄信：只寄可寄的 2 家');
ok(sent[nb].subject === '甲主旨' && sent[nb].body === BODY && sent[nb].opts.attachments[0].name === '鑫堡AOI檢測系統.pdf', '寄出存好的主旨 / 內容，設備商自動帶「設備商推 AOI」附件');
const ga = find('批次甲');
ok(ga.MailSentAt && ga.Stage === '開發中', '寄出後記下寄出時間、狀態變開發中');
ok(call('handleProspectLogs', { key: ga.Key }).logs.some((l) => /批次/.test(l.Content) && l.Method === 'Email'), '寄出後記一筆聯繫紀錄');
r = call('handleProspectMailBulk', { keys: [ga.Key], dryRun: true });
ok(r.count.sent === 1 && r.count.ok === 0, '已經寄過的再勾 → 預設略過');
r = call('handleProspectMailBulk', { keys: [find('批次乙').Key], attachKey: 'motion', resend: true });
ok(r.results[0].status === 'error' && /運動控制客戶/.test(r.results[0].message), '選了還沒設定的附件 → 那家不寄並說明');
ok(!call('handleProspectMailBulk', { keys: bk, attachKey: 'xx' }).success && !call('handleProspectMailBulk', { keys: [] }).success, '附件種類錯 / 沒勾選 → 擋下');
ctx.CacheService.getScriptCache().remove('psmail:' + find('批次乙').Key); // 剛寄過的 30 秒防重複
const yi = find('批次乙');
call('handleProspectUpdate', { key: yi.Key, row: yi.RowIndex, fields: { Stage: '有興趣' } });
ctx.CacheService.getScriptCache().remove('psmail:' + yi.Key);
r = call('handleProspectMailBulk', { keys: [yi.Key], attachKey: 'none', resend: true });
ok(r.results[0].status === 'moved' && find('批次乙').Stage === '有興趣', '第二階段重寄：狀態已往後（有興趣）→ 略過、狀態不變');
ok(call('handleProspectMailBulk', { keys: [yi.Key], dryRun: true, resend: true }).count.moved === 1, '重寄預覽：狀態已往後的算在 moved');
for (const st of ['已聯絡', '無意願']) {
  call('handleProspectUpdate', { key: yi.Key, row: find('批次乙').RowIndex, fields: { Stage: st } });
  ok(call('handleProspectMailBulk', { keys: [yi.Key], dryRun: true, resend: true }).count.moved === 1, '重寄：' + st + ' 也略過');
}
call('handleProspectUpdate', { key: yi.Key, row: find('批次乙').RowIndex, fields: { Stage: '開發中' } });
r = call('handleProspectMailBulk', { keys: [yi.Key], attachKey: 'none', resend: true });
ok(r.results[0].status === 'ok', '第二階段重寄：還在「開發中」（寄過沒回）的照寄');
ok(call('handleProspectMailBulk', { keys: [yi.Key], dryRun: true }).count.sent === 1, '沒選重寄：寄過的照舊略過');
ctx.CacheService.getScriptCache().remove('psmail:' + yi.Key);
sendFail = true;
r = call('handleProspectMailBulk', { keys: [find('批次乙').Key], attachKey: 'none', resend: true });
ok(r.results[0].status === 'error' && r.quota === 0, 'Gmail 額度用完 → 回報錯誤、之後不再寄');
sendFail = false;

// ---- 多個聯絡人 / 多個收件人 ----
call('handleProspectImport', { source: '多聯絡人', rows: [rec('多窗口科技股份有限公司', { RegNo: 'C1', Email: 'sales@multi.com.tw', Contact: '王經理', MailSubject: '多窗口主旨', MailBody: BODY, Contacts: [{ name: '李工程師', title: '品保', email: 'qa@multi.com.tw' }, { name: '', email: 'bad-email' }, { name: '陳採購', phone: '04-1234567' }] })] });
let mc = find('多窗口');
let cs = JSON.parse(mc.Contacts);
ok(cs.length === 2 && cs[0].email === 'qa@multi.com.tw' && cs[1].phone === '04-1234567', '匯入可以帶其他聯絡人；格式錯的 Email 丟掉、空白的不收');
ok(call('handleProspectQuery', { q: '李工程師' }).rows.length === 1 && call('handleProspectQuery', { q: 'qa@multi' }).rows.length === 1, '其他聯絡人的姓名 / 信箱也搜尋得到');
call('handleProspectImport', { source: '多聯絡人2', rows: [rec('多窗口科技股份有限公司', { RegNo: 'C1', Contacts: [{ name: '李工程師', email: 'qa@multi.com.tw' }, { name: '張業務', email: 'zhang@multi.com.tw' }, { name: '王經理', email: 'sales@multi.com.tw' }] })] });
mc = find('多窗口');
ok(JSON.parse(mc.Contacts).length === 3 && JSON.parse(mc.Contacts)[2].email === 'zhang@multi.com.tw', '再匯入同一家：只新增沒有的聯絡人（同 Email、主要聯絡人不重複）');
r = call('handleProspectUpdate', { key: mc.Key, row: mc.RowIndex, fields: { Contacts: [{ name: 'x', email: 'not-an-email' }] } });
ok(!r.success && /Email 格式不正確/.test(r.message), '手動編輯：其他聯絡人 Email 格式錯 → 擋下');
r = call('handleProspectUpdate', { key: mc.Key, row: mc.RowIndex, fields: { Contacts: [{ name: '李工程師', email: 'qa@multi.com.tw' }, { name: '張業務', email: 'zhang@multi.com.tw' }] } });
ok(r.success && JSON.parse(r.row.Contacts).length === 2, '手動編輯：可以刪改其他聯絡人');
call('handleProspectUpdate', { key: mc.Key, row: mc.RowIndex, fields: { Email: '' } });
ok(find('多窗口').Has.indexOf('E') > -1, '沒有主要 Email、但其他聯絡人有 → 仍算「有 Email」');
call('handleProspectUpdate', { key: mc.Key, row: mc.RowIndex, fields: { Email: 'sales@multi.com.tw' } });
mc = find('多窗口');
r = call('handleProspectMailPreview', { key: mc.Key, row: mc.RowIndex });
ok(r.to === 'sales@multi.com.tw, qa@multi.com.tw, zhang@multi.com.tw', '預覽：收件人預設帶主要 + 其他聯絡人的全部信箱');
let nb2 = sent.length;
r = call('handleProspectMailSend', { key: mc.Key, row: mc.RowIndex, to: 'sales@multi.com.tw, qa@multi.com.tw；zhang@multi.com.tw', subject: '多窗口主旨', body: BODY, attachKey: 'none' });
ok(r.success && sent.length === nb2 + 1 && sent[nb2].to === 'sales@multi.com.tw,qa@multi.com.tw,zhang@multi.com.tw', '單封寄信：一封同時寄給多個收件人');
ok(/qa@multi\.com\.tw/.test(call('handleProspectLogs', { key: mc.Key }).logs[0].Content), '聯繫紀錄記下全部收件人');
r = call('handleProspectMailSend', { key: mc.Key, row: mc.RowIndex, to: 'sales@multi.com.tw, oops', subject: 's', body: BODY, attachKey: 'none' });
ok(!r.success && /oops/.test(r.message), '收件人有一個格式錯 → 指出是哪個，不寄');
call('handleProspectImport', { source: '多聯絡人', rows: [rec('多窗口二號股份有限公司', { RegNo: 'C2', Email: 'a@two.com.tw', MailBody: BODY, Contacts: [{ name: '乙', email: 'b@two.com.tw' }] })] });
const m2 = find('多窗口二號');
nb2 = sent.length;
r = call('handleProspectMailBulk', { keys: [m2.Key], attachKey: 'none' });
ok(r.results[0].status === 'ok' && sent[nb2].to === 'a@two.com.tw,b@two.com.tw', '批次寄信：寄給這家全部信箱（一封）');
// 預覽：查官網找到、但沒放進聯絡人的信箱另外列出
call('handleProspectImport', { source: '多聯絡人', rows: [rec('多窗口三號股份有限公司', { RegNo: 'C3', Email: 'a@three.com.tw' })] });
const m3 = find('多窗口三號');
ctx.claudeFill_({ items: [{ key: m3.Key, row: m3.RowIndex, ExtraContacts: '信箱：hr@three.com.tw、sales@three.com.tw｜電話：02-1234', Contacts: [{ name: '丙', email: 'c@three.com.tw' }] }] });
r = call('handleProspectMailPreview', { key: m3.Key, row: find('多窗口三號').RowIndex });
ok(r.to === 'a@three.com.tw, c@three.com.tw' && r.moreEmails.join() === 'hr@three.com.tw,sales@three.com.tw', '其他聯絡方式裡的信箱不自動寄，列在 moreEmails 讓人選；Claude 金鑰可補聯絡人');

// ---- 測試寄出也可以多個收件人；頓號分隔也行 ----
nb2 = sent.length;
r = call('handleProspectMailSend', { key: mc.Key, row: mc.RowIndex, to: 'sales@multi.com.tw', subject: 's', body: BODY, test: true, testTo: 'me@cetus.tw, boss@cetus.tw、sales@cetus.tw', attachKey: 'none' });
ok(r.success && sent[nb2].to === 'me@cetus.tw,boss@cetus.tw,sales@cetus.tw', '測試寄出：多個測試信箱全部收到（逗號、頓號都可以）');
r = call('handleProspectMailSend', { key: mc.Key, row: mc.RowIndex, to: 'sales@multi.com.tw', subject: 's', body: BODY, test: true, testTo: 'me@cetus.tw, oops', attachKey: 'none' });
ok(!r.success && /oops/.test(r.message), '測試寄出：有一個格式錯 → 指出是哪個');
ctx.CacheService.getScriptCache().remove('psmail:' + mc.Key); // 前面剛寄過的 30 秒防重複
nb2 = sent.length;
r = call('handleProspectMailSend', { key: mc.Key, row: mc.RowIndex, to: 'sales@multi.com.tw、qa@multi.com.tw', subject: '多窗口主旨', body: BODY, attachKey: 'none' });
ok(r.success && sent[nb2].to === 'sales@multi.com.tw,qa@multi.com.tw', '確認寄出：頓號分隔也會寄給全部');

// ---- 信件模板（4 款）：依同業 / 設備商 / 一般使用者 / 其他自動選 ----
ok(/設備商（AOI、運動控制、光學尺都推/.test(prompt1) && /設備選配模組/.test(prompt1), '給 AI 的提示：附上這類對象（設備商）的信件範本');
cfg = call('handleProspectMailCfg', {});
ok(cfg.tpls.length === 4 && ['peer', 'equip', 'user', 'other'].every((k) => cfg.tpls.some((t) => t.key === k)) && /相機、鏡頭、光源/.test(cfg.cfg.tplPeerBody) && /運動控制/.test(cfg.cfg.tplPeerBody) && /選配模組/.test(cfg.cfg.tplEquipBody) && /GIVI/.test(cfg.cfg.tplEquipBody) && /GIVI/.test(cfg.cfg.tplPeerBody) && /外觀瑕疵/.test(cfg.cfg.tplUserBody) && cfg.cfg.tplOtherSubject, '預設 4 款模板：同業推運動控制＋GIVI（附帶相機鏡頭光源）、設備商全推（AOI 選配＋運動控制＋GIVI）、一般客戶介紹視覺能做的事、公版');
ok(ctx.psMailTplKind_({ Peer: '也做 AOI', Type: '設備商' }) === 'peer' && ctx.psMailTplKind_({ Type: '設備商' }) === 'equip' && ctx.psMailTplKind_({ Type: '一般使用者' }) === 'user' && ctx.psMailTplKind_({}) === 'other', '選模板：同業優先，其次設備商 / 一般使用者，其他用公版');
call('handleProspectImport', { source: '模板測試', rows: [
  rec('模板同業視覺股份有限公司', { RegNo: 'T1', Email: 'a@t1.com.tw', Type: '設備商', Peer: '本身也賣 AOI' }),
  rec('模板設備股份有限公司', { RegNo: 'T2', Email: 'a@t2.com.tw', Type: '設備商', Products: '點膠機、塗佈機' }),
  rec('模板工廠股份有限公司', { RegNo: 'T3', Email: 'a@t3.com.tw', Type: '一般使用者', Products: '射出成型零件' }),
  rec('模板其他有限公司', { RegNo: 'T4', Email: 'a@t4.com.tw' }),
] });
const tp = (q) => { const x = find(q); return call('handleProspectMailPreview', { key: x.Key, row: x.RowIndex }); };
r = tp('模板同業');
ok(r.success && !r.hasDraft && /同業/.test(r.template) && /相機、鏡頭、光源/.test(r.body) && /^模板同業視覺團隊您好/.test(r.body) && /Austin/.test(r.body) && r.body.endsWith(call('handleProspectMailCfg', {}).cfg.signature) && r.subject === ctx.PS_MAIL_DEFAULTS.tplPeerSubject, '沒有草稿：同業套同業模板，換上公司簡稱、寄件人，接署名');
r = tp('模板設備');
ok(/設備商/.test(r.template) && /選配模組/.test(r.body) && r.body.indexOf('專精於') < 0, '設備商模板：不介紹對方公司，直接條列可配合的項目');
ok(ctx.psMailTplFor_(Object.assign({}, ctx.psMailCfg_(), { tplEquipBody: '了解到貴公司專精於{產品}' }), { Name: 'X 股份有限公司', Type: '設備商', Products: '點膠機、塗佈機' }).body === '了解到貴公司專精於點膠機', '自訂模板仍可用 {產品}：換成名單產品的第一項');
r = tp('模板工廠');
ok(/一般客戶/.test(r.template) && /外觀瑕疵檢測/.test(r.body) && r.body.indexOf('射出成型零件') < 0, '一般客戶模板：直接條列 AOI 能做的事，不複述對方產品');
r = tp('模板其他');
ok(/公版/.test(r.template) && /AOI 視覺檢測/.test(r.body) && !/\{/.test(r.body), '其他用公版；沒有留下未替換的 {變數}');
ok(find('模板其他').HasMail === 0, '套模板只是預覽，不會自動存成草稿');
const cfgNow = call('handleProspectMailCfg', {}).cfg;
const sigNow = cfgNow.signature;
r = call('handleProspectMailCfgSave', { cfg: Object.assign({}, call('handleProspectMailCfg', {}).cfg, { tplOtherSubject: '自訂主旨', tplOtherBody: '{公司}您好，我是{寄件人}，自訂內容。' }) });
ok(r.success && r.cfg.tplOtherBody === '{公司}您好，我是{寄件人}，自訂內容。' && r.cfg.signature === sigNow && r.cfg.attach === cfgNow.attach && r.cfg.attachUser === cfgNow.attachUser, '模板可以改，存模板不會弄丟署名與附件');
r = tp('模板其他');
ok(r.subject === '自訂主旨' && /^模板其他您好，我是Austin，自訂內容。/.test(r.body), '預覽用改過的模板');
call('handleProspectMailCfgSave', { cfg: Object.assign({}, call('handleProspectMailCfg', {}).cfg, { tplOtherSubject: '', tplOtherBody: '' }) });
ok(call('handleProspectMailCfg', {}).cfg.tplOtherBody === ctx.PS_MAIL_DEFAULTS.tplOtherBody, '模板清空 = 恢復預設');
ok(find('模板同業').Peer === '本身也賣 AOI', '匯入時可帶「可能同業」說明（Peer）');
call('handleProspectImport', { source: '模板測試2', rows: [rec('模板同業視覺股份有限公司', { RegNo: 'T1', Peer: '別的說明' }), rec('模板設備股份有限公司', { RegNo: 'T2', Peer: '後來發現也做檢測' })] });
ok(find('模板同業').Peer === '本身也賣 AOI' && find('模板設備').Peer === '後來發現也做檢測', '再匯入：同業說明只補空白，不覆蓋');

// ---- 業務手動切換模板（例如系統判成一般客戶，業務認定是設備商） ----
const tpx = (q, extra) => { const x = find(q); return call('handleProspectMailPreview', Object.assign({ key: x.Key, row: x.RowIndex }, extra)); };
r = tpx('模板工廠');
ok(r.tplKind === 'user' && r.tpls.length === 4, '預覽回傳目前用的款式與 4 款清單');
r = tpx('模板工廠', { tpl: 'equip' });
ok(r.tplKind === 'equip' && /設備商/.test(r.template) && /選配模組/.test(r.body) && /^模板工廠團隊您好/.test(r.body) && r.attachDefault === 'equip', '切換成設備商模板：內文換成設備商版、附件預設跟著換');
r = tpx('模板工廠', { tpl: 'peer' });
ok(r.tplKind === 'peer' && /相機、鏡頭、光源/.test(r.body), '也可以切成同業模板');
r = tpx('模板工廠', { tpl: 'xxx' });
ok(r.tplKind === 'user' && /一般客戶/.test(r.template), '不認得的款式 → 照自動選');
ok(find('模板工廠').Type === '一般使用者' && find('模板工廠').HasMail === 0, '切換模板只換這封信，不改名單類型、不存草稿');
const withDraft = find('翔笙');
const draftBefore = call('handleProspectMailPreview', { key: withDraft.Key, row: withDraft.RowIndex });
r = call('handleProspectMailPreview', { key: withDraft.Key, row: withDraft.RowIndex, tpl: 'other' });
ok(draftBefore.hasDraft && /公版/.test(r.template) && r.body !== draftBefore.body && call('handleProspectMailPreview', { key: withDraft.Key, row: withDraft.RowIndex }).body === draftBefore.body, '已有草稿也能切換模板；沒按寄出前不會蓋掉存著的草稿');
const fac2 = find('大塑膠');
const nAi = calls.ai;
r = call('handleProspectMailPreview', { key: fac2.Key, row: fac2.RowIndex, regen: true, tpl: 'equip' });
const lastPrompt = JSON.stringify(calls.prompts[calls.prompts.length - 1]);
ok(r.generated && calls.ai === nAi + 1 && /信件範本：設備商/.test(lastPrompt) && /類型：設備商/.test(lastPrompt) && !/類型：一般使用者/.test(lastPrompt), '一鍵生成文案用選的模板；對方類型照業務的判斷寫進 AI 提示');

// ---- 沒有 Email 也要能產生信件（可以到官網聯絡表單貼上） ----
SITES['https://www.nomail.com.tw/'] = '<body>無信箱機械 自動化組裝設備 線上詢問表單</body>';
call('handleProspectImport', { source: '沒信箱測試', rows: [rec('無信箱機械股份有限公司', { RegNo: 'NM1', Website: 'https://www.nomail.com.tw', Type: '設備商' })] });
const nm = find('無信箱機械');
e = call('handleProspectEnrich', { items: [{ key: nm.Key, row: nm.RowIndex, name: nm.Name }], mail: true });
ok(e.results[0].mail === 'ok' && find('無信箱機械').HasMail === 1, '找官網時勾寫信：沒有 Email 也寫草稿');
r = tpx('無信箱機械');
ok(r.success && r.hasDraft && r.to === '' && r.website === 'https://www.nomail.com.tw', '沒有 Email 也能開預覽（收件人空白、帶官網網址）');

console.log('prospects-mail checks passed: ' + pass);
