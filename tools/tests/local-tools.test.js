// 本機 撈客戶.bat／讀價格信.bat 的完整流程（雲端版拆出共用 core.js 後，本機版要照舊）：
// 真正的 Code.gs（gasmock）包成本機 HTTP、假 claude（fixtures/fake-claude.js）、假信件。不連網、不開瀏覽器。
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { makeEnv } = require('../../apps-script/tests/gasmock');

const ROOT = path.join(__dirname, '..', '..');
const { ctx } = makeEnv({ files: [path.join(ROOT, 'apps-script', 'Code.gs')] });
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
const key = ctx.claudeKeyGenerate();
ctx.appendObjectRow('Products', { InternalModel: 'CAM-500', SupplierModel: 'MV', Supplier: '乙', Category: '相機', RefPrice: 5000 });
ctx.appendObjectRow('Products', { InternalModel: 'ICS', SupplierModel: 'OC-01', Supplier: '甲', Category: '軟體包', RefPrice: 800 });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'local-tools-'));
fs.writeFileSync(path.join(tmp, 'cfg.json'), JSON.stringify({ host: 'h', user: 'u', pass: 'p' }));
fs.writeFileSync(path.join(tmp, 'mails.json'), JSON.stringify([
  { folder: 'INBOX', uid: 1, messageId: '<m1>', date: '2026-12-01', subject: '牌價 A', from: 'a@x', to: 'me', text: 'CAM-500 9000' },
  { folder: 'INBOX', uid: 2, messageId: '<m2>', date: '2026-12-03', subject: '報價 B', from: 'b@x', to: 'me', text: 'NEW-1 120' },
  { folder: 'INBOX', uid: 3, messageId: '<m3>', date: '2026-12-04', subject: '閒聊', from: 'c@x', to: 'me', text: 'hi' },
]));

const srv = http.createServer((req, res) => {
  let b = '';
  req.on('data', (d) => (b += d));
  req.on('end', () => res.end(ctx.doPost({ postData: { contents: b } }).s));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

srv.listen(0, '127.0.0.1', async () => {
  const base = 19300 + Math.floor(Math.random() * 500);
  const env = Object.assign({}, process.env, {
    CLAUDE_EXE: path.join(__dirname, 'fixtures', 'fake-claude.js'), CLAUDE_KEY: key, CLAUDE_API_URL: `http://127.0.0.1:${srv.address().port}/`, PF_NO_OPEN: '1',
    PF_PORT: String(base), PF_USAGE_LOG: path.join(tmp, 'usage.jsonl'), PM_PORT: String(base + 20), PM_CONFIG: path.join(tmp, 'cfg.json'), PM_STATE: path.join(tmp, 'state.json'), PM_LOG_DIR: path.join(tmp, 'logs'), PM_FAKE_MAILS: path.join(tmp, 'mails.json'),
  });
  const procs = ['prospect-finder', 'price-mail'].map((d) => spawn(process.execPath, [path.join(ROOT, 'tools', d, 'server.js')], { env }));
  const ports = {};
  procs.forEach((p, i) => p.stdout.on('data', (d) => { const m = String(d).match(/127\.0\.0\.1:(\d+)/); if (m) ports[i] = Number(m[1]); }));
  const done = (code) => { procs.forEach((p) => p.kill()); srv.close(); process.exit(code); };
  try {
    for (let i = 0; i < 50 && !(ports[0] && ports[1]); i++) await sleep(100);
    ok(ports[0] && ports[1], '兩個本機視窗都啟動了');
    const call = async (port, p, body) => (await fetch(`http://127.0.0.1:${port}${p}`, body ? { method: 'POST', headers: { 'X-PF': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})).json();
    const wait = async (port, id) => { for (;;) { const j = await call(port, '/api/job?id=' + id); if (j.status !== 'running') return j; await sleep(150); } };

    // ---- 撈客戶 ----
    ctx.handleProspectImport({ rows: [{ Name: '舊公司', Website: 'https://www.new.com/about' }], source: '既有' });
    let r = await call(ports[0], '/api/search', { type: '設備商', keyword: '鑫堡', count: 3, mail: true });
    const pf = await wait(ports[0], r.id);
    const cs = pf.result.companies;
    ok(pf.status === 'done' && cs.length === 3, '找到 3 家：' + pf.error);
    ok(cs.find((c) => c.name === '新公司').dup === '官網' && cs.find((c) => c.name === '新公司').mailTemplate === 'peer', '官網網域重複標出來；可能同業套同業模板');
    ok(cs.find((c) => c.name === '丙').mailTemplate === 'equip' && cs.find((c) => c.name === '丙').mailLabel, '指定設備商 → 設備商模板，帶模板名稱');
    r = await call(ports[0], '/api/import', { source: '本機測試', type: '設備商', companies: cs.filter((c) => !c.dup) });
    ok(r.success && r.added === 2, '匯入 2 家：' + JSON.stringify(r).slice(0, 200));

    // ---- 讀價格信 ----
    r = await call(ports[1], '/api/read', { since: '2026-11-01' });
    const pm = await wait(ports[1], r.id);
    const it = pm.result.items;
    ok(pm.status === 'done' && it.length === 4, '抽出 4 筆（不完整的略過）：' + pm.error);
    ok(it.find((x) => x.model === 'CAM-500').match.internalModel === 'CAM-500' && it.find((x) => x.model === 'OC-01').match.internalModel === 'ICS', '用內部型號與供應商型號比對');
    ok(it.find((x) => x.model === 'NEW-1').olderThan === '2026-12-03' && it.find((x) => x.model === 'NEW-1').lookup.found, '同型號較舊的標出來、新型號查到規格');
    r = await call(ports[1], '/api/write', { items: it, mailKeys: pm.result.mails.map((m) => m.key) });
    ok(r.success && r.updated >= 1 && r.added >= 1, '寫入系統：' + JSON.stringify(r).slice(0, 200));
    ok(Number(ctx.readProductsLite_().rows.find((x) => x.InternalModel === 'CAM-500').RefPrice) === 4500, '本機確認後直接改底價（9000 ÷ 2）');
    const st = JSON.parse(fs.readFileSync(path.join(tmp, 'state.json'), 'utf8'));
    ok(Object.keys(st.done).length === 2, '兩封信記成處理過');

    console.log(`本機撈客戶／讀價格信 ${pass} 項通過`);
    done(0);
  } catch (e) {
    console.error(e);
    done(1);
  }
});
