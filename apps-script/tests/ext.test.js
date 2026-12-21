// 2026-12-17：個人 API 金鑰（全功能 API）、發文管理（每人獨立）、案例分享（→ 知識庫）、權限細分（開發名單 / 案例分享 / 發文管理）、新帳號預設無權限
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');
let aiReply = '適用情境：測試\n問題：某客戶的產品刮傷\n解法：同軸光';
const { ctx } = makeEnv({
  files: [path.join(__dirname, '..', 'Code.gs')],
  fetch: (url, o) => {
    if (/batchEmbedContents/.test(url)) {
      const n = JSON.parse(o.payload).requests.length;
      return { code: 200, body: { embeddings: new Array(n).fill(0).map(() => ({ values: new Array(256).fill(0).map((_, i) => (i === 0 ? 1 : 0)) })) } };
    }
    if (/generateContent/.test(url)) return { code: 200, body: { candidates: [{ content: { parts: [{ text: aiReply }] } }] } };
    return { code: 404, body: '' };
  },
});
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const post = (body) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).s);
const mk = (u, role, extra) => ctx.appendObjectRow('Users', Object.assign({ Username: u, PasswordHash: 'x', Role: role, DisplayName: u + '名' }, extra || {}));
mk('admin1', 'admin');
mk('amy', 'editor');
mk('old', 'limited', { Perms: JSON.stringify({ customers: 'edit', cases: 'view' }) });
mk('cut', 'limited', { Perms: JSON.stringify({ customers: 'edit', prospects: 'none' }) });
mk('sal', 'sales');
const call = (fn, body, u) => ctx[fn](Object.assign({ _user: { username: u || 'admin1', displayName: (u || 'admin1') + '名' } }, body));
const can = (u, a) => {
  try {
    ctx.requirePermission_(a, { username: u });
    return true;
  } catch (e) {
    return false;
  }
};

// ---- 權限細分：沒設定過的新區塊沿用 parent；明確設 none 就關掉 ----
ok(can('old', 'prospectQuery') && can('old', 'prospectImport'), '舊的特定帳號（客戶編輯）沿用：開發名單可以用');
ok(can('old', 'caseShareList') && !can('old', 'caseShareSave'), '案例分享沿用案件區塊（查看）');
ok(!can('cut', 'prospectQuery') && can('cut', 'getCustomers'), '明確關掉開發名單：客戶還能用、開發名單不行');
ok(!can('sal', 'postGetAll') && can('sal', 'prospectQuery'), '舊角色 sales：發文管理跟文案製作一樣不開放');
ok(can('amy', 'postSave') && can('amy', 'caseShareSave') && can('amy', 'caseShareToRag'), '編輯者可以用新功能');
const acc = ctx.accessOf_(ctx.findUserRow_('old'));
ok(acc.blocks.prospects === 'edit' && acc.blocks.casebank === 'view' && acc.blocks.posts === 'none', '前端拿到的等級也沿用 parent');
const gu = call('handleGetUsers', {});
const oldU = gu.users.find((u) => u.Username === 'old');
ok(oldU.PermsObj.prospects === 'edit' && oldU.PermsObj.bot === 'none', '帳號管理顯示實際等級');

// ---- 新帳號預設「特定、什麼都不開放」 ----
let r = call('handleAddUser', { username: 'newbie', password: 'pw123456' });
ok(r.success, '新增帳號');
const nb = ctx.findUserRow_('newbie');
ok(nb.Role === 'limited', '預設角色＝特定');
ok(!can('newbie', 'getCustomers') && !can('newbie', 'getCases') && !can('newbie', 'searchProducts') && !can('newbie', 'prospectQuery'), '新帳號看不到任何業務資料');
ok(can('newbie', 'calGetEvents') && can('newbie', 'getMemos') && can('newbie', 'getProfile'), '新帳號只剩個人工作區');

// ---- 個人 API 金鑰 ----
r = post({ action: 'getCustomers', apiKey: 'ak_' + 'a'.repeat(64) });
ok(!r.success && /錯誤或已停用/.test(r.message), '沒產生的金鑰被拒');
ok(!call('handleApiKeyCreate', {}, 'amy').success, '一般帳號預設沒開放 API：不能產生金鑰');
ok(call('handleApiAccessSave', { username: 'amy', access: { on: true, level: 'delete', blocks: ['products', 'cases', 'customers', 'files', 'copy', 'bot', 'prospects', 'casebank', 'posts'], bind: true } }).success, '管理員開放 amy 的 API（綁定帳號權限；不綁的情況見 api-access.test.js）');
const k = call('handleApiKeyCreate', {}, 'amy');
ok(k.success && /^ak_[0-9a-f]{64}$/.test(k.apiKey), '產生金鑰');
ok(ctx.findUserRow_('amy').ApiKeyHash === ctx.sha256('apikey:' + k.apiKey) && ctx.findUserRow_('amy').ApiKeyHint === '••••' + k.apiKey.slice(-4), '只存雜湊與末 4 碼');
r = post({ action: 'getCustomers', apiKey: k.apiKey });
ok(r.success && Array.isArray(r.customers), 'API 金鑰可以讀資料（權限＝本人）');
r = post({ action: 'deleteCustomer', apiKey: k.apiKey, rowIndex: 2 });
ok(!r.success && /刪除只有系統管理員/.test(r.message), 'API 一樣受本人權限限制（編輯者不能刪）');
r = post({ action: 'changePassword', apiKey: k.apiKey, oldPassword: 'x', newPassword: 'yyyyyyy' });
ok(!r.success && /不開放用 API 金鑰/.test(r.message), '改密碼不開放 API');
r = post({ action: 'apiKeyCreate', apiKey: k.apiKey });
ok(!r.success && /不開放用 API 金鑰/.test(r.message), '不能用金鑰產生新金鑰');
r = post({ action: 'apiCatalog', apiKey: k.apiKey });
ok(r.success && r.count > 200 && r.actions.find((a) => a.action === 'getCustomers').allowed && !r.actions.find((a) => a.action === 'getUsers').allowed && !r.actions.find((a) => a.action === 'changePassword').allowed, 'apiCatalog 列出全部動作與能不能用');
const info = call('handleApiKeyInfo', {}, 'amy');
ok(info.key.has && info.key.hint === '••••' + k.apiKey.slice(-4), 'apiKeyInfo');
ok(!call('handleApiKeyRevoke', { username: 'admin1' }, 'amy').success, '不能停用別人的');
ok(call('handleApiKeyRevoke', { username: 'amy' }).success, '管理員可以停用別人的');
r = post({ action: 'getCustomers', apiKey: k.apiKey });
ok(!r.success, '停用後立刻失效');
const k2 = call('handleApiKeyCreate', {}, 'amy').apiKey;
const k3 = call('handleApiKeyCreate', {}, 'amy').apiKey;
ok(!post({ action: 'getCustomers', apiKey: k2 }).success && post({ action: 'getCustomers', apiKey: k3 }).success, '換新後舊的失效');
ok(!('ApiKeyHash' in call('handleGetUsers', {}).users[0]), '帳號列表不回傳金鑰雜湊');

// ---- 發文管理：每人獨立 ----
r = call('handlePostSiteSave', { name: 'Threads', url: 'threads.net/@cetus' }, 'amy');
ok(r.success && r.sites[0].url === 'https://threads.net/@cetus', '新增網站按鈕（自動補 https）');
const siteId = r.id;
ok(!call('handlePostSiteSave', { name: 'x', url: 'javascript:alert(1)' }, 'amy').success, '擋 javascript: 網址');
r = call('handlePostCfgSave', { config: { common: '鑫堡 CETUS 簡介', ending: '歡迎洽詢', seo: '標題放關鍵字' } }, 'amy');
ok(r.success && r.config.ending === '歡迎洽詢' && /AI 搜尋引擎/.test(r.config.geo), '共同設定（沒填的用預設）');
r = call('handlePostSave', { post: { topic: 'FAU 光纖端面檢測', planAt: '2026-12-20', sites: [siteId, 999] } }, 'amy');
ok(r.success, '新增預計主題');
const ideaId = r.id;
let all = call('handlePostGetAll', {}, 'amy');
ok(all.posts.length === 1 && all.posts[0].status === 'idea' && all.posts[0].sites.join() === String(siteId), '沒內容＝預計主題；不是自己的平台被拿掉');
ok(call('handlePostGetAll', {}, 'admin1').posts.length === 0 && call('handlePostGetAll', {}, 'admin1').sites.length === 0, '別的帳號（連系統管理員）看不到');
const brief = post({ action: 'postBrief', apiKey: k3 });
ok(brief.success && /FAU 光纖端面檢測/.test(brief.prompt) && /歡迎洽詢/.test(brief.prompt) && /postSaveMany/.test(brief.prompt), 'postBrief 給 AI 的提示詞含共同設定與預計主題');
r = post({ action: 'postSaveMany', apiKey: k3, posts: [{ id: ideaId, topic: 'FAU 光纖端面檢測', title: '標題', content: '內文 歡迎洽詢', status: 'scheduled', planAt: '2026-12-20 10:00', keywords: 'FAU, AOI', faq: [{ q: '可以測嗎', a: '可以' }] }, { topic: 'x', content: 'y', status: 'posted' }, { topic: 'CPO 對位' }] });
ok(r.success && r.saved === 2 && !r.results[1].ok && /已發文/.test(r.results[1].message), 'API 一次存多篇；不能直接標已發文');
all = call('handlePostGetAll', {}, 'amy');
const sch = all.posts.find((p) => p.id === ideaId);
ok(sch.status === 'scheduled' && sch.planAt === '2026-12-20 10:00' && sch.faq.length === 1 && sch.keywords === 'FAU, AOI', 'AI 更新主題成排定文章');
ok(all.posts.find((p) => p.topic === 'CPO 對位').source === 'api', '記下來源是 API');
ok(!call('handlePostSave', { post: { id: ideaId, topic: 'x' } }, 'admin1').success, '別人不能改');
ok(call('handlePostSave', { post: { id: ideaId, topic: 'FAU', content: 'c', status: 'posted', postedUrl: 'https://threads.net/p/1' } }, 'amy').success, '本人在網站標記已發文');
ok(call('handlePostGetAll', {}, 'amy').posts.find((p) => p.id === ideaId).postedAt, '已發文記時間');
ok(!call('handlePostSave', { post: { topic: 't', content: 'c', status: 'scheduled' } }, 'amy').success, '排定一定要時間');
ok(call('handlePostDelete', { id: ideaId }, 'amy').success && !call('handlePostDelete', { id: ideaId }, 'amy').success, '刪除');

// ---- 案例分享 → 知識庫 ----
call('handleBotSaveAi', { models: [{ provider: 'gemini', apiKey: 'KEY-A-1111', uses: ['all'] }] });
ctx.appendObjectRow('Customers', { CompanyName: '台灣精密股份有限公司' });
r = call('handleCaseShareSave', { item: { title: '台灣精密 刮傷檢測', industry: '金屬加工', problem: '台灣精密 的件反光', solution: '同軸光＋偏光', hardware: '5MP 相機' } }, 'amy');
ok(r.success, '新增案例');
const csId = r.id;
let list = call('handleCaseShareList', {}, 'old');
ok(list.items.length === 1 && list.items[0].status === 'ready' && !list.items[0].canEdit, '別人看得到、不能改');
ok(!call('handleCaseShareSave', { id: csId, item: { title: 'x' } }, 'old').success, '別人不能改');
ok(!can('old', 'caseShareToRag') && can('admin1', 'caseShareToRag'), '整理進知識庫要 BOT 設定編輯權');
r = call('handleCaseShareToRag', {});
ok(r.success && r.done === 1, '整理進知識庫');
const kb = ctx.botKbRows_().filter((x) => x.FileName === 'caseshare-' + csId);
ok(kb.length >= 1 && kb.every((x) => x.BigCategory === '案例分享' && x.Audience === 'staff'), '寫進知識庫（預設只給員工助理）');
ok(kb.every((x) => x.Content.indexOf('台灣精密') < 0 && x.Title.indexOf('台灣精密') < 0), '客戶名稱被遮掉');
list = call('handleCaseShareList', {}, 'amy');
ok(list.items[0].status === 'rag' && list.items[0].ragAt, '標成已整理');
ok(call('handleCaseShareToRag', {}).done === 0, '已整理的不會重複整理');
call('handleCaseShareSave', { id: csId, item: { title: '刮傷檢測 v2', solution: '改用環形光' } }, 'amy');
ok(call('handleCaseShareList', {}, 'amy').items[0].status === 'ready', '改內容後回到待整理');
aiReply = '';
ctx.handleBotSaveAi({ _user: { username: 'admin1' }, models: [] });
r = call('handleCaseShareToRag', {});
ok(r.done === 1, '沒有 AI 也能整理（用原文）');
ok(ctx.botKbRows_().filter((x) => x.FileName === 'caseshare-' + csId).some((x) => /環形光/.test(x.Content)), '更新後的內容取代舊的');
ok(call('handleCaseShareCfgSave', { auto: true, audience: ['cs', 'staff'] }).config.audience.length === 2, '設定自動整理與對象');
ok(call('handleCaseShareDelete', { id: csId }, 'amy').success && ctx.botKbRows_().filter((x) => x.FileName === 'caseshare-' + csId).length === 0, '刪除案例連知識庫一起刪');

// ---- 行事曆：只看我負責的客戶追蹤；沒開放開發名單就不回傳開發名單 ----
ctx.appendObjectRow('CalEvents', { ID: 900, Owner: 'amy', Title: '客戶追蹤：甲', StartDate: '2026-12-20', Source: 'followup', RefKey: '甲公司' });
ctx.appendObjectRow('CalEvents', { ID: 901, Owner: 'admin1', Title: '客戶追蹤：乙', StartDate: '2026-12-20', Source: 'followup', RefKey: '乙公司' });
const wa = call('handleWorkAgenda', { days: 'all' }, 'amy');
ok(wa.myFollowups.join() === '甲公司' && wa.myName === 'amy名', 'workAgenda 回傳我負責的客戶追蹤');
const wc = call('handleWorkAgenda', { days: 'all' }, 'cut');
ok(wc.success && wc.prospects.length === 0 && wc.prospectLogs.length === 0, '沒開放開發名單的帳號拿不到開發名單');

// ---- 知識投稿：預先切好的段落、分類主題備註、管理員預設、AI 切段 / 附圖的開關 ----
let kr = call('handleKbTrainCfgSave', { splitMode: 'ai', bigCategory: '產品資料', allowAi: false, allowImages: false });
ok(kr.success && kr.config.splitMode === 'ai' && kr.config.bigCategory === '產品資料' && !kr.config.allowAi, '管理員設定投稿頁預設');
const ti = call('handleKbTrainInfo', {});
ok(ti.splitMode === 'ai' && ti.bigCategory === '產品資料' && ti.allowAi === false && ti.allowImages === false, '投稿頁拿到預設');
ok(!call('handleKbAiSplit', { text: 'x'.repeat(100) }).success, '關掉 AI 切段後不能用');
ok(!call('handleKbImageUpload', { base64: 'AA==', mimeType: 'image/png' }).success, '關掉附圖後不能上傳');
ok(!call('handleKbExtract', { fileBase64: 'AA==', fileName: 'a.txt' }, 'amy').success, '沒有投稿權限不能轉檔');
kr = call('handleKbSubmit', { title: '手動切段', chunks: [{ title: '第一段', content: '遠心鏡頭的倍率決定視野大小，倍率越大視野越小。' }, { content: '' }, { title: '第二段', content: '工作距離是鏡頭前端到物體的距離，遠心鏡頭是固定的。' }], topic: '遠心鏡頭', notes: '給業務參考', audience: ['staff'] });
ok(kr.success && kr.chunks === 2, '用預先切好的段落投稿（空段被拿掉）');
const krows = ctx.botKbRows_().filter((x) => x.FileName === 'kbsub-' + kr.id);
ok(krows.length === 2 && krows[0].BigCategory === '產品資料' && krows[0].Topic === '遠心鏡頭' && /給業務參考/.test(krows[0].Notes) && /第一段/.test(krows[0].Title), '大分類用預設、主題 / 備註 / 小標都有寫進知識庫');
call('handleKbTrainCfgSave', { splitMode: 'normal', bigCategory: '', allowAi: true, allowImages: true });

// ---- 複查修正：金鑰不能改個人資料（Email → 忘記密碼接管）、不會寫 token_undefined 快取、重設密碼停用金鑰、不能改已發文、案例狀態 / 去識別化 ----
const kz = call('handleApiKeyCreate', {}, 'admin1').apiKey;
let rz = post({ action: 'updateProfile', apiKey: kz, displayName: 'x', email: 'evil@x.com' });
ok(!rz.success && /不開放用 API 金鑰/.test(rz.message), 'updateProfile 不開放 API 金鑰');
['kbBindCode', 'kbUnbind', 'dbTrim', 'prospectClear', 'clearLoginLogs'].forEach((a) => ok(!post({ action: a, apiKey: kz }).success, a + ' 不開放 API 金鑰'));
ctx.handleUpdateProfile({ _user: { username: 'admin1', viaApi: true }, displayName: '管理員' });
ok(!post({ action: 'getProfile', token: 'undefined' }).success, '不會留下 token_undefined 快取');
const adminRow = ctx.findUserRowIndex_('amy');
call('handleResetUserPassword', { rowIndex: adminRow });
ok(!post({ action: 'getCustomers', apiKey: k3 }).success, '管理員重設密碼後，那個帳號的 API 金鑰一起停用');
const kAmy = call('handleApiKeyCreate', {}, 'amy').apiKey;
ctx.findUserRow_('amy');
ctx.updateRowFields('Users', adminRow, { MustChange: '' });
const pid = call('handlePostSave', { post: { topic: '已發', content: 'c', status: 'posted' } }, 'amy').id;
rz = post({ action: 'postSave', apiKey: kAmy, post: { id: pid, topic: '已發', content: '改掉' } });
ok(!rz.success && /已經發文/.test(rz.message), 'API 不能改已發文的文章');
const cz = call('handleCaseShareSave', { item: { title: '測試', solution: '聯絡王經理 0912-345-678、test@acme.com，報價 NT$120,000，ACME 公司', status: 'skip' } }, 'amy').id;
call('handleCaseShareSave', { id: cz, item: { title: '測試2', solution: 's' } }, 'amy');
ok(call('handleCaseShareList', {}, 'amy').items.find((x) => x.id === cz).status === 'skip', '沒帶狀態時保留「不整理」');
ctx.appendObjectRow('Customers', { CompanyName: 'Acme' });
const masked = ctx.caseShareMask_('聯絡 0912-345-678、test@acme.com，報價 NT$120,000，ACME 公司', '');
ok(!/0912|acme\.com|120,000|ACME/i.test(masked), '去識別化：電話、Email、金額、英文公司名（不分大小寫）');
const cr = call('handleCaseShareSave', { item: { title: '要整理', solution: '同軸光' } }, 'amy').id;
call('handleCaseShareToRag', { ids: [cr] });
ok(ctx.botKbRows_().some((x) => x.FileName === 'caseshare-' + cr), '整理進知識庫');
call('handleCaseShareSave', { id: cr, item: { title: '要整理', solution: '同軸光', status: 'skip' } }, 'amy');
ok(!ctx.botKbRows_().some((x) => x.FileName === 'caseshare-' + cr), '改成不整理 → 知識庫那份一起刪');

console.log('ext checks passed: ' + pass);
