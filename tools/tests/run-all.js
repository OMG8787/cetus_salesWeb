// 一次跑完 tools/ 的檢查（本機撈客戶／讀價格信、雲端工作流程）：node tools/tests/run-all.js
// 用 gasmock 跑真正的 Code.gs、假 claude、假信件，不連網。
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', timeout: 180000 });
  const last = (r.stdout || '').trim().split('\n').pop();
  if (r.status === 0) console.log('✔ ' + f.padEnd(24) + last);
  else {
    failed++;
    console.log('✖ ' + f);
    console.log((r.stderr || r.stdout || '').split('\n').slice(0, 12).join('\n'));
  }
}
console.log(failed ? '\n' + failed + ' 個檔案有失敗' : '\n全部通過（' + files.length + ' 個檔案）');
process.exit(failed ? 1 : 0);
