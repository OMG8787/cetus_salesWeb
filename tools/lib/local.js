/**
 * tools/lib/local.js - 本機小工具共用（撈客戶.bat、讀價格信.bat）
 * 找 claude 執行檔、呼叫系統（Claude 專用金鑰）、執行 claude -p、用量計算、本機 HTTP 小工具。
 * 只用 Node 內建模組。
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');

// 找 claude 執行檔（npm 安裝的是 claude.cmd 外殼，直接執行裡面的 claude.exe，參數才不會被 cmd 弄亂）
function findClaude() {
  if (process.env.CLAUDE_EXE && fs.existsSync(process.env.CLAUDE_EXE)) return process.env.CLAUDE_EXE; // 也可以是 .js（測試用假 claude）
  const cands = [];
  try {
    execFileSync('where', ['claude'], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean).forEach((p) => cands.push(p.trim()));
  } catch (e) {
    /* 不在 PATH */
  }
  cands.push(path.join(os.homedir(), '.local', 'bin', 'claude.exe'));
  for (const p of cands) {
    if (/\.exe$/i.test(p) && fs.existsSync(p)) return p;
    if (/\.cmd$/i.test(p)) {
      const exe = path.join(path.dirname(p), 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
      if (fs.existsSync(exe)) return exe;
    }
  }
  return '';
}

/** 呼叫系統（tools/claude-api.js：Claude 專用金鑰）。work = 暫存檔資料夾。 */
function systemApi(op, payload, work) {
  return new Promise((resolve) => {
    const args = [path.join(ROOT, 'tools', 'claude-api.js'), op];
    let tmp = '';
    if (payload) {
      tmp = path.join(work || os.tmpdir(), `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
      fs.writeFileSync(tmp, JSON.stringify(payload));
      args.push('@' + tmp);
    }
    const p = spawn(process.execPath, args, { cwd: ROOT });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', () => {
      if (tmp) fs.rm(tmp, () => {});
      try {
        resolve(JSON.parse(out));
      } catch (e) {
        resolve({ success: false, message: (err || out || '系統沒有回應').trim().slice(0, 300) });
      }
    });
  });
}

const hasKey = () => fs.existsSync(path.join(ROOT, '.claude', 'claude-key.txt')) || !!process.env.CLAUDE_KEY;

/** claude 的 result 事件 → { input, output, cacheRead, cacheWrite, total, costUsd, turns, apiMs } */
function usageOf(ev) {
  const u = ev.usage || {};
  const x = {
    input: Number(u.input_tokens) || 0,
    output: Number(u.output_tokens) || 0,
    cacheRead: Number(u.cache_read_input_tokens) || 0,
    cacheWrite: Number(u.cache_creation_input_tokens) || 0,
    costUsd: Number(ev.total_cost_usd) || 0,
    turns: Number(ev.num_turns) || 0,
    apiMs: Number(ev.duration_api_ms) || 0,
  };
  x.total = x.input + x.output + x.cacheRead + x.cacheWrite;
  return x;
}

const fmtN = (n) => Number(n || 0).toLocaleString('en-US');

function usageText(u) {
  return `共 ${fmtN(u.total)} tokens（輸入 ${fmtN(u.input)}・輸出 ${fmtN(u.output)}・快取讀 ${fmtN(u.cacheRead)}・快取寫 ${fmtN(u.cacheWrite)}）`;
}

/** 把兩次用量加起來 */
function usageAdd(a, b) {
  if (!a) return b;
  if (!b) return a;
  const o = {};
  Object.keys(a).forEach((k) => (o[k] = (a[k] || 0) + (b[k] || 0)));
  return o;
}

function localDate(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** claude -p 共同的參數：不讀專案設定、不開 MCP / slash 指令、不存對話（固定內容從約 52k 降到約 11k token） */
function claudeArgs(schema, tools, model, effort) {
  const args = ['-p', '--output-format', 'stream-json', '--verbose', '--json-schema', JSON.stringify(schema)];
  args.push('--tools', ...(tools.length ? tools : ['']));
  if (tools.length) args.push('--allowedTools', ...tools);
  args.push('--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence');
  if (model) args.push('--model', model);
  if (effort) args.push('--effort', effort);
  return args;
}

/**
 * 執行一次 claude -p（結構化輸出）。opts：{ claude, schema, prompt, tools, model, effort, cwd, timeoutMs, onTool(name, input), onProc(p) }
 * 回 Promise<{ result, error, usage }>
 */
function runClaude(opts) {
  return new Promise((resolve) => {
    const out = { result: null, error: '', usage: null };
    const args = claudeArgs(opts.schema, opts.tools || [], opts.model, opts.effort);
    // CLAUDE_EXE 指定 .js 時用 node 執行（離線測試用的假 claude）
    const p = /\.js$/i.test(opts.claude) ? spawn(process.execPath, [opts.claude, ...args], { cwd: opts.cwd, windowsHide: true }) : spawn(opts.claude, args, { cwd: opts.cwd, windowsHide: true });
    if (opts.onProc) opts.onProc(p);
    p.stdin.end(opts.prompt, 'utf8');
    let buf = '';
    let err = '';
    const timer = setTimeout(() => {
      out.error = '超過時間，自動停止';
      p.kill();
    }, opts.timeoutMs || 20 * 60 * 1000);
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) > -1) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let ev;
        try { ev = JSON.parse(line); } catch (e) { continue; }
        if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
          ev.message.content.forEach((c) => { if (c.type === 'tool_use' && opts.onTool) opts.onTool(c.name, c.input || {}); });
        } else if (ev.type === 'result') {
          out.usage = usageOf(ev);
          if (ev.is_error || !ev.structured_output) out.error = ev.result || ev.subtype || '沒有拿到結果';
          else out.result = ev.structured_output;
        }
      }
    });
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { out.error = '無法執行 Claude Code：' + e.message; });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (!out.result) {
        out.error = out.error || err.trim().slice(-400) || `Claude Code 結束（代碼 ${code}）但沒有結果`;
        if (/login|log in|auth|401/i.test(out.error)) out.error += '\n→ 請先在命令提示字元執行 claude，用 /login 登入你的 Claude 帳號';
        if (/limit|usage|quota|429/i.test(out.error)) out.error += '\n→ 可能是 Pro 方案的用量上限到了，等額度重置後再試';
      }
      resolve(out);
    });
  });
}

// ---------------- 紀錄檔 ----------------
/**
 * 一邊執行一邊寫紀錄檔：dir/yyyy-mm-dd.log（本機日期，一天一檔）。log(level, msg, extra)
 * level：INFO / WARN / ERROR。extra 可以是 Error（寫 stack）或物件（寫 JSON，自動遮掉 pass / password / secret）。
 * 寫檔失敗不會影響主程式。另外掛上未處理的例外，當掉前也會記下來。
 */
/** 紀錄只留這個月與上個月（3 月刪 1 月、4 月刪 2 月）：回上個月 1 號 'yyyy-mm-01'，日期比它早的就刪 */
function keepFromDate(now) {
  const d = new Date(now === undefined ? Date.now() : now);
  return localDate(new Date(d.getFullYear(), d.getMonth() - 1, 1));
}

/** 刪掉 dir 裡兩個月前的紀錄檔（只動檔名是 yyyy-mm-dd.log 的檔），回傳刪掉的檔名 */
function pruneLogs(dir, now) {
  const keepFrom = keepFromDate(now);
  const gone = [];
  let names = [];
  try { names = fs.readdirSync(dir); } catch (e) { return gone; }
  names.forEach((f) => {
    if (!/^\d{4}-\d{2}-\d{2}\.log$/.test(f) || f.slice(0, 10) >= keepFrom) return;
    try { fs.unlinkSync(path.join(dir, f)); gone.push(f); } catch (e) { /* 刪不掉就下次再試 */ }
  });
  return gone;
}

function makeLog(dir, name) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { /* 建不了就只印在畫面 */ }
  const redact = (k, v) => (/^(pass|password|secret|token)$/i.test(k) ? '***' : v);
  let lastDay = '';
  const log = (level, msg, extra) => {
    const t = new Date();
    if (localDate(t) !== lastDay) { // 啟動時與換日時清一次舊紀錄
      lastDay = localDate(t);
      const gone = pruneLogs(dir, t);
      if (gone.length) log('INFO', `自動刪除兩個月前的紀錄檔：${gone.join('、')}`);
    }
    let line = `${localDate(t)} ${t.toTimeString().slice(0, 8)} [${level}] ${msg}`;
    if (extra instanceof Error) line += '\n' + (extra.stack || extra.message);
    else if (extra !== undefined) {
      try { line += ' ' + JSON.stringify(extra, redact).slice(0, 4000); } catch (e) { /* 循環參考就略過 */ }
    }
    try { fs.appendFileSync(path.join(dir, localDate(t) + '.log'), line + '\n', 'utf8'); } catch (e) { /* 忽略 */ }
    if (level === 'ERROR') console.error(line);
  };
  log.file = () => path.join(dir, localDate(Date.now()) + '.log');
  process.on('uncaughtException', (e) => {
    log('ERROR', `${name} 未處理的例外，程式結束`, e);
    process.exit(1);
  });
  process.on('unhandledRejection', (e) => log('ERROR', `${name} 未處理的 Promise 錯誤`, e instanceof Error ? e : new Error(String(e))));
  return log;
}

// ---------------- HTTP ----------------
function send(res, code, body, type) {
  res.writeHead(code, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch (e) { resolve({}); } });
  });
}

/**
 * 只在 127.0.0.1 開服務；埠被佔用就往後找。handler(req, res, url, port)。
 * 只接受本機網址開的頁面（檢查 Host），POST 一定要帶 X-PF: 1（別的網站的頁面送不出來）——由 handler 自己檢查 isSafePost。
 */
function listenLocal(port, tries, handler, onReady) {
  const srv = http.createServer((req, res) => {
    const host = String(req.headers.host || '');
    if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return send(res, 403, { success: false, message: 'forbidden' });
    handler(req, res, new URL(req.url, `http://${host}`), port);
  });
  srv.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && tries > 0) return listenLocal(port + 1, tries - 1, handler, onReady);
    console.error('無法啟動：' + e.message);
    process.exit(1);
  });
  srv.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    onReady(url);
    if (!process.env.PF_NO_OPEN) spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  });
}

const isSafePost = (req) => req.method === 'POST' && req.headers['x-pf'] === '1';

module.exports = { ROOT, makeLog, pruneLogs, keepFromDate, findClaude, systemApi, hasKey, usageOf, usageText, usageAdd, fmtN, localDate, claudeArgs, runClaude, send, readBody, listenLocal, isSafePost };
