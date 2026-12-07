// 多金鑰、多模型的使用順序（照 NET 製單助手）：展開順序、排序後金鑰跟著組走、額度標記、忙碌重試、重置時間、文案頁共用。
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');

// 假 AI：依「模型|金鑰」決定回應；沒指定的一律成功
let plan = {};
const calls = [];
const fakeFetch = (url, o) => {
  const h = o.headers || {};
  const key = h['x-goog-api-key'] || h['x-api-key'] || String(h.Authorization || '').replace('Bearer ', '');
  const model = /\/models\/([^:]+):generateContent/.test(url) ? decodeURIComponent(RegExp.$1) : JSON.parse(o.payload).model;
  const id = model + '|' + key;
  calls.push(id);
  const p = plan[id];
  const r = typeof p === 'function' ? p() : p;
  if (r) return r;
  return { code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK ' + id }] } }], content: [{ type: 'text', text: 'OK ' + id }], choices: [{ message: { content: 'OK ' + id } }] }) };
};
const { ctx } = makeEnv({ files: [path.join(__dirname, '..', 'Code.gs')], fetch: fakeFetch });
const props = ctx.PropertiesService.getScriptProperties();
let pass = 0;
const ok = (c, m) => {
  assert.ok(c, m);
  pass++;
};
ctx.appendObjectRow('Users', { Username: 'admin1', PasswordHash: 'x', Role: 'admin', DisplayName: 'admin1' });
const call = (fn, body) => ctx[fn](Object.assign({ _user: { username: 'admin1', displayName: 'admin1' } }, body));
const seq = (l) => l.map((c) => c.model + '|' + c.apiKey).join(',');
const err = (code, message, status) => ({ code, body: JSON.stringify({ error: { message, status } }) });
const reset = () => {
  plan = {};
  calls.length = 0;
  props.deleteProperty('AI_QUOTA');
};

// ---- 儲存：一組多模型、多金鑰；展開順序 = 模型在外、金鑰在內 ----
let r = call('handleBotSaveAi', {
  models: [
    { provider: 'gemini', name: 'A', models: ['m1', 'm2', 'm1', ''], keys: [{ key: 'KA1-SECRET' }, { key: 'KA2-SECRET' }, { key: 'KA1-SECRET' }], uses: ['all'] },
    { provider: 'openai', name: 'B', model: 'gpt-x', apiKey: 'KB1-SECRET' },
  ],
});
ok(r.success && r.ai.length === 2, '儲存成功');
ok(JSON.stringify(r.ai[0].models) === '["m1","m2"]' && r.ai[0].keys.length === 2 && r.ai[0].keys[1] === '••••CRET', '模型、金鑰去重複，金鑰只給末 4 碼');
ok(JSON.stringify(r).indexOf('KA1-SECRET') < 0 && JSON.stringify(r).indexOf('KA2') < 0, '金鑰不外流');
ok(r.ai[0].model === 'm1' && r.ai[0].hasKey && r.ai[0].keyHint === '••••CRET', '舊欄位 model / hasKey / keyHint 照給（舊畫面看得懂）');
ok(seq(ctx.botAiList_('all')) === 'm1|KA1-SECRET,m1|KA2-SECRET,m2|KA1-SECRET,m2|KA2-SECRET,gpt-x|KB1-SECRET', '展開順序：' + seq(ctx.botAiList_('all')));
const first = ctx.botAiList_('all')[0];
ok(first.keyNo === 1 && first.modelNo === 1 && first.keyCount === 2 && first.name === 'A' && first.maxRounds === 6, '每一項帶第幾個模型、第幾支金鑰');
const raw = ctx.botCfg_('ai', {}).models[0];
ok(raw.apiKey === 'KA1-SECRET' && raw.model === 'm1' && raw.apiKeys.length === 2, '存檔同時寫 apiKey / model（舊版 Code.gs 讀得懂）');

// ---- 排序後儲存：金鑰跟著自己那組走（orig），keep 可換順序、刪掉一支 ----
r = call('handleBotSaveAi', {
  models: [
    { provider: 'openai', name: 'B', models: ['gpt-x'], orig: 1, keys: [{ keep: 0 }] },
    { provider: 'gemini', name: 'A', models: ['m2', 'm1'], orig: 0, keys: [{ keep: 1 }, { key: 'KA3-NEW' }], uses: ['all'] },
  ],
});
ok(seq(ctx.botAiList_('all')) === 'm2|KA2-SECRET,m2|KA3-NEW,m1|KA2-SECRET,m1|KA3-NEW,gpt-x|KB1-SECRET', '換組順序、換模型順序、金鑰重排＋新增：' + seq(ctx.botAiList_('all')));
// 舊格式（沒有 orig / keys）：金鑰留空 = 沿用同位置的全部金鑰
r = call('handleBotSaveAi', { models: [{ provider: 'openai', model: 'gpt-x', apiKey: '' }, { provider: 'gemini', model: 'm2,m1', apiKey: '', uses: ['all'] }] });
ok(seq(ctx.botAiList_('all')) === 'm2|KA2-SECRET,m2|KA3-NEW,m1|KA2-SECRET,m1|KA3-NEW,gpt-x|KB1-SECRET', '舊格式留空沿用全部金鑰、模型可用逗號');
// 換了服務 → 不沿用舊金鑰（那組沒金鑰就被略過）
r = call('handleBotSaveAi', { models: [{ provider: 'claude', orig: 0, keys: [{ keep: 0 }] }, { provider: 'gemini', orig: 1, keys: [{ keep: 0 }], models: ['m1'] }] });
ok(r.ai.length === 1 && r.ai[0].provider === 'gemini', '換服務不沿用舊金鑰');
assert.throws(() => ctx.aiEntryFromInput_({ provider: 'gemini', keys: [{ key: 'X' }], endpoint: 'http://a' }, [], 0), /https/);
pass++;
// 金鑰上限 5、模型上限 4
const big = ctx.aiEntryFromInput_({ provider: 'gemini', models: ['a', 'b', 'c', 'd', 'e'], keys: [1, 2, 3, 4, 5, 6].map((n) => ({ key: 'K' + n })) }, [], 0);
ok(big.apiKeys.length === 5 && big.models.length === 4, '金鑰最多 5 支、模型最多 4 個');

// ---- 系統共用 GEMINI_API_KEY：已在某組金鑰清單裡（不是第一支）就不重複加 ----
call('handleBotSaveAi', { models: [{ provider: 'gemini', models: ['m1'], keys: [{ key: 'G1' }, { key: 'SYS' }], uses: ['all'] }] });
props.setProperty('GEMINI_API_KEY', 'SYS');
ok(seq(ctx.botAiList_()) === 'm1|G1,m1|SYS', '系統金鑰已在清單 → 不重複');
props.setProperty('GEMINI_API_KEY', 'SYS2');
ok(seq(ctx.botAiList_()) === 'm1|G1,m1|SYS,gemini-2.5-flash|SYS2', '系統金鑰排最後');
props.deleteProperty('GEMINI_API_KEY');

// ---- 呼叫：今日額度用完 → 記下恢復時間、換下一支；之後排最後、直接跳過不呼叫 ----
call('handleBotSaveAi', { models: [{ provider: 'gemini', models: ['m1', 'm2'], keys: [{ key: 'K1' }, { key: 'K2' }], uses: ['all'] }] });
reset();
plan['m1|K1'] = err(429, 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, GenerateRequestsPerDayPerProjectPerModel', 'RESOURCE_EXHAUSTED');
let text = ctx.botGenerate_('sys', [{ role: 'user', text: 'hi' }]);
ok(text === 'OK m1|K2' && calls.join(',') === 'm1|K1,m1|K2', '金鑰 1 今日額度用完 → 換金鑰 2：' + calls.join(','));
const q = JSON.parse(props.getProperty('AI_QUOTA'));
ok(Object.keys(q).length === 1 && Object.keys(q)[0].indexOf('gemini|m1#') === 0 && props.getProperty('AI_QUOTA').indexOf('K1') < 0, '額度標記只記指紋：' + props.getProperty('AI_QUOTA'));
ok(seq(ctx.botAiList_('all')) === 'm1|K2,m2|K1,m2|K2,m1|K1', '用完的排最後：' + seq(ctx.botAiList_('all')));
calls.length = 0;
let e1 = null;
try {
  ctx.botCallAi_(ctx.botAiList_('all')[3], 's', [{ role: 'user', text: 'x' }]);
} catch (e) {
  e1 = e;
}
ok(e1 && e1.aiKind === 'daily' && /略過.*金鑰1.*今日額度用完.*恢復/.test(e1.message) && calls.length === 0, '恢復前直接跳過，不呼叫：' + (e1 && e1.message));
const st = call('handleBotGetSettings', {});
ok(st.ai[0].exhausted.length === 1 && st.ai[0].exhausted[0].model === 'm1' && st.ai[0].exhausted[0].keyNo === 1 && /恢復/.test(st.ai[0].exhausted[0].text), '設定畫面看得到哪支用完');
// 過期的標記不算
props.setProperty('AI_QUOTA', JSON.stringify({ [Object.keys(q)[0]]: Date.now() - 1000 }));
ok(seq(ctx.botAiList_('all')) === 'm1|K1,m1|K2,m2|K1,m2|K2', '過了恢復時間 → 回到原本順序');
// 測試按鈕不管額度標記（每個模型 × 每支金鑰都測）
props.setProperty('AI_QUOTA', JSON.stringify(q));
reset();
props.setProperty('AI_QUOTA', JSON.stringify(q));
plan['m2|K2'] = err(401, 'API key not valid');
let t = call('handleBotTestAi', { index: 0 });
ok(t.success && t.results.length === 4 && calls.length === 4 && t.results[3].ok === false && t.results[3].keyNo === 2 && t.model === 'm1', '測試：4 項都測、標出失敗那支：' + JSON.stringify(t.results));
ok(JSON.stringify(t).indexOf('K2"') < 0, '測試結果不含金鑰');

// ---- 對方忙碌：等一下重試一次；連兩次忙碌 → 換下一個 ----
reset();
let n = 0;
plan['m1|K1'] = () => (n++ === 0 ? err(503, 'The model is overloaded. Please try again later.', 'UNAVAILABLE') : null);
text = ctx.botGenerate_('sys', [{ role: 'user', text: 'hi' }]);
ok(text === 'OK m1|K1' && calls.length === 2, '忙碌 → 重試一次成功');
reset();
plan['m1|K1'] = err(503, 'overloaded', 'UNAVAILABLE');
text = ctx.botGenerate_('sys', [{ role: 'user', text: 'hi' }]);
ok(text === 'OK m1|K2' && calls.join(',') === 'm1|K1,m1|K1,m1|K2' && !props.getProperty('AI_QUOTA'), '連續忙碌 → 換金鑰 2，不記額度');
// 每分鐘太頻繁、找不到模型、金鑰錯：換下一個但不記額度
reset();
plan['m1|K1'] = err(429, 'Rate limit exceeded: requests per minute', 'RESOURCE_EXHAUSTED');
plan['m1|K2'] = err(404, 'models/m1 is not found', 'NOT_FOUND');
plan['m2|K1'] = err(400, 'API key not valid. Please pass a valid API key.', 'INVALID_ARGUMENT');
text = ctx.botGenerate_('sys', [{ role: 'user', text: 'hi' }]);
ok(text === 'OK m2|K2' && !props.getProperty('AI_QUOTA'), '太頻繁／找不到／金鑰錯都換下一個、不記額度：' + calls.join(','));
ok(ctx.aiErrKind_(429, 'Rate limit per minute') === 'rate' && ctx.aiErrKind_(404, 'x') === 'missing' && ctx.aiErrKind_(400, 'API key not valid') === 'auth' && ctx.aiErrKind_(429, 'You exceeded your current quota insufficient_quota') === 'auth' && ctx.aiErrKind_(529, 'Overloaded') === 'busy' && ctx.aiErrKind_(429, 'requests per day') === 'daily' && ctx.aiErrKind_(400, 'bad') === 'other', '錯誤分類');
// 全部失敗：錯誤訊息帶金鑰編號、不含金鑰
reset();
['m1|K1', 'm1|K2', 'm2|K1', 'm2|K2'].forEach((id) => (plan[id] = err(500, 'boom K1 K2')));
let e2 = null;
try {
  ctx.botGenerate_('sys', [{ role: 'user', text: 'hi' }]);
} catch (e) {
  e2 = e;
}
ok(e2 && /Gemini m2 金鑰2/.test(e2.message) && /boom K1 ••••$/.test(e2.message), '全部失敗丟出最後一個錯誤、金鑰遮掉：' + (e2 && e2.message));

// ---- 單一金鑰的舊設定：訊息不加「金鑰N」，行為跟以前一樣 ----
ctx.botCfgSet_('ai', { models: [{ provider: 'gemini', apiKey: 'OLD1', model: 'old-m' }] });
reset();
plan['old-m|OLD1'] = err(400, 'bad request');
let e3 = null;
try {
  ctx.botGenerate_('sys', [{ role: 'user', text: 'hi' }]);
} catch (e) {
  e3 = e;
}
ok(e3 && e3.message === 'AI 服務錯誤（Gemini old-m）：bad request', '舊設定訊息格式不變：' + (e3 && e3.message));
ok(call('handleBotGetSettings', {}).ai[0].keys.length === 1, '舊設定在畫面上是 1 支金鑰');

// ---- 恢復時間：Gemini 美西午夜（含夏令時間）、其他家台灣隔天 0 點 ----
const U = (s) => Date.parse(s);
ok(ctx.aiQuotaReset_('gemini', U('2026-12-07T10:00:00Z')) === U('2026-12-08T08:00:00Z'), 'Gemini 冬令：美西午夜 = UTC 08:00');
ok(ctx.aiQuotaReset_('gemini', U('2026-07-01T12:00:00Z')) === U('2026-07-02T07:00:00Z'), 'Gemini 夏令：美西午夜 = UTC 07:00');
ok(ctx.aiQuotaReset_('gemini', U('2026-12-07T07:59:00Z')) === U('2026-12-07T08:00:00Z'), 'Gemini：美西 23:59 → 一分鐘後恢復');
ok(ctx.aiPacificOffset_(U('2026-03-08T09:59:00Z')) === -8 && ctx.aiPacificOffset_(U('2026-03-08T10:00:00Z')) === -7, '夏令開始（2026-03-08）');
ok(ctx.aiPacificOffset_(U('2026-11-01T08:59:00Z')) === -7 && ctx.aiPacificOffset_(U('2026-11-01T09:00:00Z')) === -8, '夏令結束（2026-11-01）');
ok(ctx.aiQuotaReset_('claude', U('2026-12-07T10:00:00Z')) === U('2026-12-07T16:00:00Z'), '其他家：台灣隔天 0 點');
ok(ctx.aiKeyFp_('abc') === ctx.aiKeyFp_('abc') && ctx.aiKeyFp_('abc') !== ctx.aiKeyFp_('abd') && /^[0-9a-f]{8}$/.test(ctx.aiKeyFp_('abc')), '金鑰指紋 8 碼');

// ---- 文案頁：同一套多模型、多金鑰 ----
r = call('handleCopySaveModels', { models: [{ provider: 'claude', models: ['c1', 'c2'], keys: [{ key: 'CKEY-ONE1' }, { key: 'CKEY-TWO2' }] }] });
ok(r.success && r.models[0].keys.length === 2 && JSON.stringify(r).indexOf('CKEY-ONE1') < 0, '文案：儲存多金鑰、不外流');
ok(seq(ctx.copyAiList_()) === 'c1|CKEY-ONE1,c1|CKEY-TWO2,c2|CKEY-ONE1,c2|CKEY-TWO2', '文案：展開順序同 BOT 設定');
r = call('handleCopySaveModels', { models: [{ provider: 'claude', models: ['c2'], orig: 0, keys: [{ keep: 1 }] }] });
ok(seq(ctx.copyAiList_()) === 'c2|CKEY-TWO2', '文案：keep 沿用指定那支');
reset();
t = call('handleCopyTestModel', { index: 0 });
ok(t.success && t.results.length === 1 && t.provider === 'Claude', '文案：測試這組');
reset();
plan['c2|CKEY-TWO2'] = err(400, 'nope');
const g = call('handleCopyGenerate', { prompt: '寫一篇' });
ok(g.success === false && /nope/.test(g.message), '文案：失敗訊息');
// 沒有文案專用 → 沿用 BOT 設定，測試第 index 個嘗試項目
ctx.copyCfgSet_('models', []);
t = call('handleCopyTestModel', { index: 0 });
ok(t.success && t.model === 'old-m', '文案沒設定 → 測 BOT 設定的 AI');

console.log('ai-chain checks passed: ' + pass);
