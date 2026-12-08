// 案件進度與草稿助手：三格更新紀錄、AI 整理目前狀況、給設備商／客戶的草稿
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')], fetch: () => ({ code: 404, body: '' }) });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
ctx.appendObjectRow('Users', { Username: 'admin1', PasswordHash: 'x', Role: 'admin', DisplayName: '管理員' });
ctx.appendObjectRow('Users', { Username: 'vw', PasswordHash: 'x', Role: 'viewer', DisplayName: '查看' });
ctx.appendObjectRow('Users', { Username: 'cs', PasswordHash: 'x', Role: 'limited', DisplayName: '案件', Perms: JSON.stringify({ cases: 'edit' }) });
ctx.appendObjectRow('Users', { Username: 'cu', PasswordHash: 'x', Role: 'limited', DisplayName: '客戶', Perms: JSON.stringify({ customers: 'edit' }) });
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'admin1', displayName: u === 'cs' ? '小王' : '管理員' } }, body));
const can = (u, a) => {
  try {
    ctx.requirePermission_(a, { username: u });
    return true;
  } catch (e) {
    return false;
  }
};

// 假 AI：記下送出的內容，依 system 回不同結果
const aiLog = [];
let aiFail = 0;
ctx.copyAiList_ = () => [{ provider: 'gemini', model: 'm1' }, { provider: 'claude', model: 'm2' }];
ctx.botCallAi_ = (cfg, system, messages) => {
  aiLog.push({ cfg, system, text: messages[0].text });
  if (aiFail > 0) {
    aiFail--;
    throw new Error('忙碌 ' + cfg.model);
  }
  if (/固定用這四段/.test(system)) return '■ 設備\n- 分流機構開發中\n■ 客戶\n- 等打樣\n■ 公司軟體\n- 分類模型訓練中\n■ 待辦與卡關\n- 問設備商進度';
  return '您好，根據之前討論到的 AOI 物件分流，想詢問目前研發狀態如何？';
};

// 權限與登記
const routes = Object.keys(ctx.caseNotesRoutes_());
ok(routes.every((a) => ctx.caseNotesPerms_()[a]), '每個動作都有登記權限');
ok(routes.every((a) => ctx.getRoute_(a) && ctx.permFor_(a)), '核心查得到路由與權限');
ok(can('vw', 'caseNotesGet') && !can('vw', 'caseProgressAdd') && !can('vw', 'caseDraft'), 'viewer 只能看');
ok(can('cs', 'caseProgressAdd') && can('cs', 'caseDraft') && can('cs', 'caseSummaryRefresh'), '有案件編輯權限可以寫');
ok(!can('cu', 'caseNotesGet'), '沒有案件權限看不到');
ok(['CaseProgress', 'CaseSummary', 'CaseDrafts'].every((n) => ctx.getDb_(false).getSheetByName(n)), 'setup 建好三個分頁');

// 測試資料
ctx.appendObjectRow('Cases', { CaseID: 'A01-分流', CustomerName: '甲科技', ProductApplication: 'PCB 外觀', TestObject: '連接器', SoftwareName: 'CetusAOI', Status: '需求單已發出', Urgency: '高', RequirementDetails: '要做物件分流' });
ctx.appendObjectRow('Cases', { CaseID: 'B02-別案', CustomerName: '乙公司' });
ctx.appendObjectRow('CaseCompanies', { CaseID: 'A01-分流', CompanyName: '丙機械', Role: '設備商' });
ctx.appendObjectRow('ContactLogs', { Date: '2026-12-01', CompanyName: '甲科技', Method: '電話', Summary: '客戶希望月底看到打樣', CaseID: 'A01-分流' });
ctx.appendObjectRow('ContactLogs', { Date: '2026-12-02', CompanyName: '甲科技', Method: '資料修改', Summary: '改電話', CaseID: 'A01-分流' });
ctx.appendObjectRow('ContactLogs', { Date: '2026-12-03', CompanyName: '乙公司', Method: '電話', Summary: '別案的機密', CaseID: 'B02-別案' });

// 讀：一開始是空的
let r = call('handleCaseNotesGet', { caseId: 'A01-分流' });
ok(r.success && r.progress.length === 0 && r.summary === null && r.drafts.length === 0, '一開始沒有紀錄');
ok(!call('handleCaseNotesGet', { caseId: '不存在' }).success, '查無案件');

// 存更新紀錄
ok(!call('handleCaseProgressAdd', { caseId: 'A01-分流', equipment: ' ', customer: '', software: '' }).success, '三格都空白不能存');
ok(!call('handleCaseProgressAdd', { caseId: '不存在', equipment: 'x' }).success, '查無案件不能存');
r = call('handleCaseProgressAdd', { caseId: 'A01-分流', equipment: '丙機械說分流機構還在設計', customer: '', software: '分類模型訓練中' }, 'cs');
ok(r.success && r.summary && /分流機構/.test(r.summary.text) && r.summary.progressCount === 1 && /Gemini／m1/.test(r.summary.model), '存檔後 AI 整理目前狀況');
const sumPrompt = aiLog[aiLog.length - 1].text;
ok(/丙機械說分流機構還在設計/.test(sumPrompt) && /分類模型訓練中/.test(sumPrompt) && /客戶希望月底看到打樣/.test(sumPrompt) && /丙機械（設備商）/.test(sumPrompt), '整理時帶入更新紀錄、聯繫紀錄、相關公司');
ok(!/改電話/.test(sumPrompt) && !/別案的機密/.test(sumPrompt), '不帶系統修改紀錄、不帶別的案件');
ok(!/目前狀況（之前整理）/.test(sumPrompt), '整理時不拿舊的整理當資料');
r = call('handleCaseNotesGet', { caseId: 'A01-分流' });
ok(r.progress.length === 1 && r.progress[0].user === '小王' && r.progress[0].equipment === '丙機械說分流機構還在設計' && r.progress[0].customer === '' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(r.progress[0].createdAt), '更新紀錄存對');
ok(r.summary && r.summary.progressCount === 1, '目前狀況存起來');

// AI 失敗：紀錄照存，回 aiError；第一個模型失敗會換下一個
aiFail = 1;
r = call('handleCaseProgressAdd', { caseId: 'A01-分流', customer: '客戶說打樣延到 1 月' });
ok(r.success && r.summary && /Claude／m2/.test(r.summary.model), '第一個 AI 失敗換下一個');
aiFail = 5;
r = call('handleCaseProgressAdd', { caseId: 'A01-分流', software: '軟體 v2 完成' });
ok(r.success && !r.summary && /AI 都失敗了/.test(r.aiError), 'AI 全失敗：紀錄照存、回報原因');
aiFail = 0;
r = call('handleCaseNotesGet', { caseId: 'A01-分流' });
ok(r.progress.length === 3 && r.progress[0].software === '軟體 v2 完成', '最新的在最前面');
ok(r.summary.progressCount === 2, '整理失敗時保留上一次的整理');
ok(ctx.sheetToObjects('CaseSummary').rows.filter((x) => x.CaseID === 'A01-分流').length === 1, '目前狀況每個案件只有一列（更新不新增）');

// 手動重新整理
r = call('handleCaseSummaryRefresh', { caseId: 'A01-分流' });
ok(r.success && r.summary.progressCount === 3, '重新整理');
aiFail = 5;
ok(!call('handleCaseSummaryRefresh', { caseId: 'A01-分流' }).success, '重新整理失敗回錯誤');
aiFail = 0;
aiFail = 0;

// 草稿
ok(!call('handleCaseDraft', { caseId: 'A01-分流', target: 'boss', request: 'x' }).success, '對象不對');
ok(!call('handleCaseDraft', { caseId: 'A01-分流', target: 'equipment', request: '  ' }).success, '沒寫要做的事');
r = call('handleCaseDraft', { caseId: 'A01-分流', target: 'equipment', format: 'line', request: '我要詢問設備開發狀態' }, 'cs');
ok(r.success && /根據之前討論到的/.test(r.draft.draft) && r.draft.target === '設備商' && r.draft.format === 'LINE 訊息', '產生給設備商的 LINE 草稿');
let last = aiLog[aiLog.length - 1];
ok(/設備商/.test(last.system) && /LINE 訊息/.test(last.system) && /不可自己編造/.test(last.system) && /底價/.test(last.system), '草稿規則：對象、格式、不編造、不洩漏內部資訊');
ok(/我要詢問設備開發狀態/.test(last.text) && /目前狀況（之前整理）/.test(last.text) && /軟體 v2 完成/.test(last.text), '草稿帶入需求、目前狀況、更新紀錄');
r = call('handleCaseDraft', { caseId: 'A01-分流', target: 'customer', format: 'email', request: '告訴客戶打樣時間' });
last = aiLog[aiLog.length - 1];
ok(r.success && r.draft.format === 'Email' && /主旨/.test(last.system) && /客戶/.test(last.system), 'Email 草稿給客戶');
ok(/最近寫過的草稿/.test(last.text) && /我要詢問設備開發狀態/.test(last.text), '寫草稿時參考之前的草稿');
r = call('handleCaseDraft', { caseId: 'A01-分流', target: 'customer', format: 'fax', request: 'x' });
ok(r.success && r.draft.format === 'LINE 訊息', '不認得的格式當 LINE');
r = call('handleCaseNotesGet', { caseId: 'A01-分流' });
ok(r.drafts.length === 3 && r.drafts[0].request === 'x' && r.drafts[2].user === '小王', '草稿存起來、最新在前');
ok(call('handleCaseNotesGet', { caseId: 'B02-別案' }).drafts.length === 0, '草稿只屬於自己的案件');
aiFail = 5;
r = call('handleCaseDraft', { caseId: 'A01-分流', target: 'equipment', request: 'y' });
ok(!r.success && /AI 都失敗了/.test(r.message) && call('handleCaseNotesGet', { caseId: 'A01-分流' }).drafts.length === 3, 'AI 失敗不存草稿');
aiFail = 0;

// 草稿選項：不提客戶名稱（送給 AI 前就換掉）、簡潔等、其他要求
r = call('handleCaseDraft', { caseId: 'A01-分流', target: 'equipment', format: 'line', request: '問甲科技的設備進度', options: ['noCustomer', 'concise', 'bogus'], extra: '請週五前回覆' });
last = aiLog[aiLog.length - 1];
ok(r.success && !/甲科技/.test(last.text) && /【客戶】/.test(last.text), '不提客戶名稱：送給 AI 的資料（含需求）沒有客戶名稱');
ok(/丙機械/.test(last.text), '設備商名稱照常保留');
ok(/不可寫出任何客戶/.test(last.system) && /盡量精簡/.test(last.system) && /週五前回覆/.test(last.system) && !/bogus/.test(last.system), '選項與其他要求寫進規則，不認得的選項略過');
ok(/（不提客戶名稱、簡潔、其他：請週五前回覆）$/.test(r.draft.request), '草稿紀錄記下用了哪些選項');
r = call('handleCaseDraft', { caseId: 'A01-分流', target: 'customer', request: '告訴甲科技進度' });
last = aiLog[aiLog.length - 1];
ok(/甲科技/.test(last.text) && !/【額外要求】/.test(last.system) && r.draft.request === '告訴甲科技進度', '沒勾選項時跟以前一樣');

// 太長：每格截斷、送給 AI 的資料有上限（砍最舊的更新紀錄）
r = call('handleCaseProgressAdd', { caseId: 'B02-別案', equipment: 'x'.repeat(5000), summarize: false });
ok(r.success && ctx.sheetToObjects('CaseProgress').rows.find((x) => x.CaseID === 'B02-別案').Equipment.length === 3000, '每格最多 3000 字');
for (let i = 0; i < 15; i++) call('handleCaseProgressAdd', { caseId: 'B02-別案', equipment: '第' + i + '次' + 'y'.repeat(2900), summarize: false });
const big = ctx.cnCaseContext_('B02-別案', {});
ok(big.text.length <= 30000 && /較舊的 \d+ 筆省略/.test(big.text) && /第14次/.test(big.text), '資料太多時保留最新的紀錄');

console.log('casenotes ok ' + pass);
