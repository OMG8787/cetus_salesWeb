// tools/cloud/run.js 端到端：真正的 Code.gs（gasmock）包成本機 HTTP，run.js 用 Claude 專用金鑰跑完撈客戶與讀價格信。
// AI 那段（雲端 Claude 自己做的）用寫好的 result／extract／lookup 檔代替。不連網。
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { makeEnv } = require('../../apps-script/tests/gasmock');

const ROOT = path.join(__dirname, '..', '..');
const { ctx } = makeEnv({ files: [path.join(ROOT, 'apps-script', 'Code.gs')], fetch: () => ({ code: 200, body: { claude_code_session_url: 'https://claude.ai/code/session_x' } }) });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const key = ctx.claudeKeyGenerate();
const admin = { username: 'boss', displayName: '老闆' };
ctx.appendObjectRow('Users', { Username: 'boss', PasswordHash: 'x', Role: 'admin', DisplayName: '老闆' });
ctx.handleCloudCfgSave({ fireUrl: 'https://api.anthropic.com/v1/claude_code/routines/trig_1/fire', token: 'sk-ant-oat01-' + 'x'.repeat(40) });
ctx.appendObjectRow('Products', { InternalModel: 'CAM-500', SupplierModel: 'MV-1', Supplier: '乙', Category: '相機', RefPrice: 5000 });

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-run-'));
const mailsFile = path.join(work, 'mails.json');
fs.writeFileSync(mailsFile, JSON.stringify([
  { folder: 'INBOX', uid: 1, messageId: '<m1>', date: '2026-12-01', subject: '牌價 A', from: 'a@x', to: 'me', text: 'CAM-500 NT 9,000；NEW-1 NT 100' },
  { folder: 'INBOX', uid: 2, messageId: '<m2>', date: '2026-12-03', subject: '報價 閒聊', from: 'b@x', to: 'me', text: '你好' },
  { folder: 'INBOX', uid: 3, messageId: '<m3>', date: '2026-12-04', subject: '午餐', from: 'c@x', to: 'me', text: '不相關' },
]));

const srv = http.createServer((req, res) => {
  let b = '';
  req.on('data', (d) => (b += d));
  req.on('end', () => res.end(ctx.doPost({ postData: { contents: b } }).s));
});

const run = (args) =>
  new Promise((resolve) => {
    const env = Object.assign({}, process.env, { CLAUDE_KEY: key, CLAUDE_API_URL: `http://127.0.0.1:${srv.address().port}/`, CLOUD_WORK: work, PM_FAKE_MAILS: mailsFile });
    ['PM_HOST', 'PM_USER', 'PM_PASS'].forEach((k) => delete env[k]);
    const p = spawn(process.execPath, [path.join(ROOT, 'tools', 'cloud', 'run.js'), ...args], { env });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
const jobOf = (id) => ctx.handleCloudJobs({ _user: admin }).jobs.find((j) => j.id === id);
const put = (jobId, f, o) => fs.writeFileSync(path.join(work, jobId, f), JSON.stringify(o));

srv.listen(0, '127.0.0.1', async () => {
  try {
    // ---- 撈客戶 ----
    let s = ctx.handleCloudJobStart({ _user: admin, kind: 'prospect', params: { type: '設備商', keyword: 'PCB', count: 3 } });
    ok(s.success, '送出撈客戶');
    const pj = JSON.stringify({ jobId: s.job.id, kind: 'prospect', params: s.job.params });
    let r = await run(['price-prepare', pj]);
    ok(r.code === 1 && /不是 price/.test(r.out), '種類不對 → 停下');
    r = await run(['prospect-prepare', pj]);
    ok(r.code === 0 && /prospect-finish/.test(r.out), 'prepare 成功、提示下一步：' + r.out.slice(-200));
    const pdir = path.join(work, s.job.id);
    ok(/PCB/.test(fs.readFileSync(path.join(pdir, 'prompt.md'), 'utf8')) && JSON.parse(fs.readFileSync(path.join(pdir, 'schema.json'), 'utf8')).properties.companies, '寫出題目與格式');
    ok(jobOf(s.job.id).status === 'running', '回報執行中');
    r = await run(['prospect-finish', s.job.id]);
    ok(r.code === 1 && /還沒有 result\.json/.test(r.out), '沒有結果檔 → 說清楚');
    put(s.job.id, 'result.json', {
      companies: [
        { name: '甲機械股份有限公司', website: 'https://a.com', category: 'c', products: 'p', reason: 'r', peerRisk: false, sourceUrl: 's', email: 'sales@a.com', emails: ['b@a.com'], mailTemplate: 'equip', mailSubject: '主旨', mailBody: '內文' },
        { name: '乙視覺', website: 'https://b.com', category: 'c', products: '檢測設備', reason: 'r', peerRisk: true, sourceUrl: 's' },
      ],
      note: '只找到 2 家',
    });
    r = await run(['prospect-finish', s.job.id]);
    ok(r.code === 0, 'finish 成功：' + r.out.slice(-300));
    let j = jobOf(s.job.id);
    ok(j.status === 'done' && j.result.added === 2 && j.result.peers.join() === '乙視覺' && j.result.note === '只找到 2 家', '回報完成：新增 2、列出可能同業');
    const pv = ctx.psSheet_().getDataRange().getValues();
    const list = pv.slice(1).map((row) => Object.fromEntries(pv[0].map((h, i) => [h, row[i]]))).filter((x) => x.Name);
    const a = list.find((x) => x.Name === '甲機械股份有限公司');
    ok(a && a.Email === 'sales@a.com' && /內文/.test(a.MailBody) && a.Type === '設備商', '匯入名單：信箱、草稿、類型');
    ok(/雲端撈客戶/.test(a.Source), '來源標「雲端撈客戶」：' + a.Source);
    // 同一批再跑一次 → 都是重複
    s = ctx.handleCloudJobStart({ _user: admin, kind: 'prospect', params: { keyword: '甲機械' } });
    await run(['prospect-prepare', JSON.stringify({ jobId: s.job.id, kind: 'prospect', params: s.job.params })]);
    fs.copyFileSync(path.join(pdir, 'result.json'), path.join(work, s.job.id, 'result.json'));
    r = await run(['prospect-finish', s.job.id]);
    j = jobOf(s.job.id);
    ok(r.code === 0 && j.result.added === 0 && j.result.dup.length === 2, '再找到同樣的公司 → 不重複匯入');
    ok(/甲機械股份有限公司/.test(fs.readFileSync(path.join(work, s.job.id, 'prompt.md'), 'utf8')), '關鍵字相關的既有公司放進排除清單');

    // ---- 讀價格信 ----
    s = ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: { since: '2026-11-01' } });
    const mj = JSON.stringify({ jobId: s.job.id, kind: 'price', params: s.job.params });
    r = await run(['price-prepare', mj]);
    ok(r.code === 0 && /extract-0\.md/.test(r.out) && /主旨符合 2 封/.test(r.out), '讀信：主旨符合 2 封（午餐那封不算）：' + r.out.slice(-300));
    const mdir = path.join(work, s.job.id);
    ok(/CAM-500/.test(fs.readFileSync(path.join(mdir, 'extract-0.md'), 'utf8')), '寫出抽價格題目');
    r = await run(['price-lookup', s.job.id]);
    ok(r.code === 1 && /extract-0\.json/.test(r.out), '還沒抽 → 停下');
    put(s.job.id, 'extract-0.json', { items: [{ mail: 0, model: 'CAM-500', listPrice: 9000, currency: 'NT' }, { mail: 0, model: 'NEW-1', listPrice: 100, currency: 'TWD' }, { mail: 7, model: 'X', listPrice: 1, currency: 'TWD' }] });
    r = await run(['price-lookup', s.job.id]);
    ok(r.code === 0 && /新型號 1 個/.test(r.out) && fs.existsSync(path.join(mdir, 'lookup-0.md')), '比對：已有 1、新型號 1，寫出查規格題目：' + r.out.slice(-200));
    r = await run(['price-finish', s.job.id]);
    ok(r.code === 1 && /lookup-0\.json/.test(r.out), '還沒查規格 → 停下');
    put(s.job.id, 'lookup-0.json', { products: [{ model: 'NEW-1', found: true, category: '鏡頭', specs: { Brand: 'B' }, sourceUrl: 'https://b.com/new1' }] });
    r = await run(['price-finish', s.job.id]);
    ok(r.code === 0, 'finish 成功：' + r.out.slice(-300));
    j = jobOf(s.job.id);
    ok(j.status === 'done' && j.result.pending === 2 && j.result.noPrice === 1 && j.result.mails === 2, '回報：2 筆待確認、1 封沒價格');
    const pend = ctx.handleCloudPrices().items;
    const cam = pend.find((x) => x.model === 'CAM-500');
    const nw = pend.find((x) => x.model === 'NEW-1');
    ok(cam && cam.view.match === 'CAM-500' && Number(cam.view.oldRefPrice) === 5000 && cam.refPrice === 4500, '待確認：已有型號帶舊底價');
    ok(nw && nw.view.lookupFound && nw.category === '鏡頭' && nw.view.sourceUrl === 'https://b.com/new1', '待確認：新型號帶查到的規格');
    ok(Number(ctx.readProductsLite_().rows.find((x) => x.InternalModel === 'CAM-500').RefPrice) === 5000, '還沒確認 → 底價不動');
    const st = ctx.claudeMailState_();
    ok(st.done.length === 2 && st.lastRead === require('../lib/local').localDate(Date.now()), '兩封信記成處理過、讀到今天');
    // 再讀一次 → 沒有新信
    s = ctx.handleCloudJobStart({ _user: admin, kind: 'price', params: { since: '2026-11-01' } });
    r = await run(['price-prepare', JSON.stringify({ jobId: s.job.id, kind: 'price', params: s.job.params })]);
    ok(r.code === 0 && /2 封之前處理過/.test(r.out) && /price-finish/.test(r.out), '處理過的信不再讀');
    r = await run(['price-finish', s.job.id]);
    ok(r.code === 0 && jobOf(s.job.id).message === '沒有新的價格信', '沒有新信 → 回報');
    // 信箱沒設定（不是假信件模式）→ 說清楚
    const r2 = await new Promise((resolve) => {
      const env = Object.assign({}, process.env, { CLAUDE_KEY: key, CLAUDE_API_URL: `http://127.0.0.1:${srv.address().port}/`, CLOUD_WORK: work });
      ['PM_HOST', 'PM_USER', 'PM_PASS', 'PM_FAKE_MAILS'].forEach((k) => delete env[k]);
      const p = spawn(process.execPath, [path.join(ROOT, 'tools', 'cloud', 'run.js'), 'price-prepare', JSON.stringify({ jobId: 'cjtest1', kind: 'price', params: {} })], { env });
      let out = '';
      p.stderr.on('data', (d) => (out += d));
      p.on('close', (code) => resolve({ code, out }));
    });
    ok(r2.code === 1 && /PM_HOST/.test(r2.out), '沒設定信箱 → 提示環境變數');
    // 回報失敗
    r = await run(['fail', s.job.id, '網站擋住了']);
    ok(r.code === 0 && jobOf(s.job.id).status === 'error' && jobOf(s.job.id).message === '網站擋住了', 'fail 回報失敗原因');
    ok((await run(['prospect-finish', '../etc'])).code === 1, 'jobId 不合法 → 拒絕');

    console.log(`雲端執行流程 ${pass} 項通過`);
    srv.close();
    process.exit(0);
  } catch (e) {
    console.error(e);
    srv.close();
    process.exit(1);
  }
});
