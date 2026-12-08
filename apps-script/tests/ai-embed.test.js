// 向量（embedding）模型跟對話分開：向量模型不排進對話順序、向量有自己的順序（模型固定一個、金鑰一支不行換下一支）。
const assert = require('assert');
const path = require('path');
const { makeEnv } = require('./gasmock');

// 假 AI：依「模型|金鑰」決定回應；沒指定的一律成功
let plan = {};
const calls = [];
const fakeFetch = (url, o) => {
  const h = o.headers || {};
  const key = h['x-goog-api-key'] || h['x-api-key'] || String(h.Authorization || '').replace('Bearer ', '');
  const p = JSON.parse(o.payload);
  const embed = /:batchEmbedContents$/.test(url) || /\/embeddings$/.test(url);
  const model = /\/models\/([^:]+):/.test(url) ? decodeURIComponent(RegExp.$1) : p.model;
  const id = model + '|' + key;
  calls.push((embed ? 'E:' : 'C:') + id);
  const r = typeof plan[id] === 'function' ? plan[id]() : plan[id];
  if (r) return r;
  if (embed) {
    const n = p.requests ? p.requests.length : p.input.length;
    const vec = () => [3, 4].concat(new Array(254).fill(0));
    return { code: 200, body: JSON.stringify({ embeddings: Array.from({ length: n }, () => ({ values: vec() })), data: Array.from({ length: n }, () => ({ embedding: vec() })) }) };
  }
  return { code: 200, body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK ' + id }] } }], choices: [{ message: { content: 'OK ' + id } }] }) };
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

// ---- 同一組裡寫了向量模型：對話順序不會用到它 ----
let r = call('handleBotSaveAi', {
  models: [
    { provider: 'gemini', name: 'A', models: ['chat-1', 'gemini-embedding-001', 'chat-2'], keys: [{ key: 'GKEY-1111' }, { key: 'GKEY-2222' }], uses: ['all'] },
    { provider: 'gemini', name: 'B', models: ['chat-3'], keys: [{ key: 'GKEY-3333' }] },
  ],
});
ok(r.success && JSON.stringify(r.ai[0].models) === '["chat-1","gemini-embedding-001","chat-2"]', '畫面上照存的順序（向量模型也看得到）');
ok(seq(ctx.botAiList_('cs')) === 'chat-1|GKEY-1111,chat-1|GKEY-2222,chat-2|GKEY-1111,chat-2|GKEY-2222,chat-3|GKEY-3333', '對話順序沒有向量模型：' + seq(ctx.botAiList_('cs')));
ok(ctx.aiIsEmbedModel_('gemini-embedding-001') && ctx.aiIsEmbedModel_('text-embedding-3-small') && ctx.aiIsEmbedModel_('models/Embedding-X') && !ctx.aiIsEmbedModel_('gemini-2.5-flash'), '向量模型辨識');

// ---- 向量的順序：模型 = 有寫的那個；金鑰 = 同服務各組依序全部 ----
let e = ctx.botEmbedCfg_();
ok(e.provider === 'gemini' && e.model === 'gemini-embedding-001' && e.key === 'gemini:gemini-embedding-001:256', '向量模型：' + e.model);
ok(JSON.stringify(e.apiKeys) === '["GKEY-1111","GKEY-2222","GKEY-3333"]' && e.apiKey === 'GKEY-1111', '向量金鑰依序全部：' + JSON.stringify(e.apiKeys));

// 第一支壞了 → 換第二支，結果照算出來
reset();
plan['gemini-embedding-001|GKEY-1111'] = err(400, 'API key not valid. GKEY-1111', 'INVALID_ARGUMENT');
let v = ctx.botEmbed_(e, ['問題'], 'query');
ok(v.length === 1 && Math.abs(v[0][0] - 0.6) < 1e-9 && Math.abs(v[0][1] - 0.8) < 1e-9, '第一支壞了改用第二支，向量照算');
ok(calls.join(',') === 'E:gemini-embedding-001|GKEY-1111,E:gemini-embedding-001|GKEY-2222', '嘗試順序：' + calls.join(','));

// 今日額度用完 → 記標記，下次直接跳過，而且排到最後
reset();
plan['gemini-embedding-001|GKEY-1111'] = err(429, 'Quota exceeded for metric: embed_content_free_tier_requests, limit: 0 per day', 'RESOURCE_EXHAUSTED');
ctx.botEmbed_(e, ['問題'], 'query');
ok(JSON.parse(props.getProperty('AI_QUOTA') || '{}')[ctx.aiQuotaId_({ provider: 'gemini', model: 'gemini-embedding-001', apiKey: 'GKEY-1111' })] > Date.now(), '向量今日額度用完有記下來');
ok(!ctx.aiQuotaGet_()[ctx.aiQuotaId_({ provider: 'gemini', model: 'chat-1', apiKey: 'GKEY-1111' })], '對話模型同一支金鑰不受影響（分開記）');
ok(seq(ctx.botAiList_('cs')).indexOf('chat-1|GKEY-1111') === 0, '對話順序沒被向量的額度標記動到');
calls.length = 0;
ctx.botEmbed_(e, ['問題'], 'query');
ok(calls.join(',') === 'E:gemini-embedding-001|GKEY-2222', '用完的那支直接跳過：' + calls.join(','));
e = ctx.botEmbedCfg_();
ok(JSON.stringify(e.apiKeys) === '["GKEY-2222","GKEY-3333","GKEY-1111"]' && e.apiKey === 'GKEY-2222', '給機器人伺服器的順序：用完的排最後：' + JSON.stringify(e.apiKeys));

// 多批（> 50 筆）：中途換金鑰，之後的批次接著用成功那支
reset();
let n = 0;
plan['gemini-embedding-001|GKEY-1111'] = () => (++n >= 2 ? err(503, 'overloaded', 'UNAVAILABLE') : null);
e = ctx.botEmbedCfg_();
v = ctx.botEmbed_(e, new Array(120).fill('段落'), 'doc');
ok(v.length === 120, '120 筆全部算完');
ok(calls.join(',') === 'E:gemini-embedding-001|GKEY-1111,E:gemini-embedding-001|GKEY-1111,E:gemini-embedding-001|GKEY-1111,E:gemini-embedding-001|GKEY-2222,E:gemini-embedding-001|GKEY-2222', '忙碌重試一次仍失敗才換、下一批從第二支接著用：' + calls.join(','));

// 全部失敗 → 丟出最後一個錯誤（金鑰遮掉）；回傳格式錯誤不換金鑰
reset();
['GKEY-1111', 'GKEY-2222', 'GKEY-3333'].forEach((k) => (plan['gemini-embedding-001|' + k] = err(403, 'denied ' + k, 'PERMISSION_DENIED')));
let x = null;
try {
  ctx.botEmbed_(ctx.botEmbedCfg_(), ['問題'], 'query');
} catch (er) {
  x = er;
}
ok(x && x.message === 'embedding 服務錯誤（gemini-embedding-001 金鑰3）：denied ••••' && calls.length === 3, '全部失敗：' + (x && x.message));
reset();
plan['gemini-embedding-001|GKEY-1111'] = { code: 200, body: JSON.stringify({ embeddings: [] }) };
x = null;
try {
  ctx.botEmbed_(ctx.botEmbedCfg_(), ['問題'], 'query');
} catch (er) {
  x = er;
}
ok(x && /回傳數量不對/.test(x.message) && calls.length === 1, '回傳格式不對不換金鑰');

// ---- 知識庫存檔時算向量也走同一套（第一支壞了照樣算得出來）----
reset();
plan['gemini-embedding-001|GKEY-1111'] = err(401, 'bad key', 'UNAUTHENTICATED');
r = call('handleBotKbSave', { type: 'qa', question: '有光源嗎', content: '有環形光源' });
ok(r.success && r.embedded === true && !r.embedError, '知識庫存檔算向量：' + JSON.stringify(r));
ok(calls.join(',') === 'E:gemini-embedding-001|GKEY-1111,E:gemini-embedding-001|GKEY-2222', '知識庫：換第二支：' + calls.join(','));

// ---- 沒寫向量模型 → 服務預設；向量模型排第一個；只放向量模型的組不參與對話 ----
r = call('handleBotSaveAi', {
  models: [
    { provider: 'gemini', name: 'A', models: ['chat-1'], orig: 0, keys: [{ keep: 0 }], uses: ['all'] },
    { provider: 'gemini', name: 'V', models: ['text-embedding-x', 'gemini-embedding-001'], keys: [{ key: 'VKEY-9999' }], uses: ['vector'] },
  ],
});
ok(r.success, '儲存：另開一組只放向量模型');
e = ctx.botEmbedCfg_();
ok(e.model === 'text-embedding-x' && JSON.stringify(e.apiKeys) === '["VKEY-9999","GKEY-1111"]', '指定「向量」那組優先、只用排第一的向量模型：' + e.model + ' ' + JSON.stringify(e.apiKeys));
ok(seq(ctx.botAiList_('cs')) === 'chat-1|GKEY-1111', '只放向量模型的組不會拿去對話：' + seq(ctx.botAiList_('cs')));
ok(seq(ctx.botAiList_('vector')) === 'chat-1|GKEY-1111', '「向量」功能的對話順序也不會變成向量模型');
r = call('handleBotSaveAi', { models: [{ provider: 'gemini', name: 'A', models: ['chat-1'], orig: 0, keys: [{ keep: 0 }], uses: ['all'] }] });
e = ctx.botEmbedCfg_();
ok(e.model === 'gemini-embedding-001' && JSON.stringify(e.apiKeys) === '["GKEY-1111"]', '沒寫向量模型 → 服務預設 gemini-embedding-001（跟以前一樣，舊向量不用重算）');

// ---- OpenAI 相容：只收同 Endpoint 的金鑰；Claude 不算 ----
r = call('handleBotSaveAi', {
  models: [
    { provider: 'claude', name: 'C', models: ['claude-x'], keys: [{ key: 'CKEY-0001' }], uses: ['all'] },
    { provider: 'openai', name: 'O1', models: ['gpt-x'], endpoint: 'https://a.example/v1', keys: [{ key: 'OKEY-0001' }] },
    { provider: 'openai', name: 'O2', models: ['gpt-y'], endpoint: 'https://b.example/v1', keys: [{ key: 'OKEY-0002' }] },
    { provider: 'openai', name: 'O3', models: ['gpt-z'], endpoint: 'https://a.example/v1', keys: [{ key: 'OKEY-0003' }] },
  ],
});
e = ctx.botEmbedCfg_();
ok(e.provider === 'openai' && e.model === 'text-embedding-3-small' && e.endpoint === 'https://a.example/v1' && JSON.stringify(e.apiKeys) === '["OKEY-0001","OKEY-0003"]', 'OpenAI 相容：同 Endpoint 的金鑰才放一起：' + JSON.stringify(e.apiKeys));

// ---- 測試按鈕：對話模型發一句話、向量模型算一個向量 ----
r = call('handleBotSaveAi', { models: [{ provider: 'gemini', name: 'A', models: ['chat-1', 'gemini-embedding-001'], keys: [{ key: 'GKEY-1111' }, { key: 'GKEY-2222' }], uses: ['all'] }] });
reset();
plan['gemini-embedding-001|GKEY-2222'] = err(403, 'denied', 'PERMISSION_DENIED');
const t = call('handleBotTestAi', { index: 0 });
ok(t.results.length === 4 && t.results[2].model === 'gemini-embedding-001（向量）' && t.results[2].ok && !t.results[3].ok && t.results[3].keyNo === 2, '測試：2 行對話 + 2 行向量：' + JSON.stringify(t.results.map((z) => z.model + z.keyNo + z.ok)));
ok(calls.join(',') === 'C:chat-1|GKEY-1111,C:chat-1|GKEY-2222,E:gemini-embedding-001|GKEY-1111,E:gemini-embedding-001|GKEY-2222', '測試打的 API：' + calls.join(','));

// ---- 文案頁：向量模型不拿去寫文案 ----
r = call('handleCopySaveModels', { models: [{ provider: 'gemini', models: ['gemini-embedding-001', 'chat-c'], keys: [{ key: 'CPKEY-001' }] }] });
ok(seq(ctx.copyAiList_()) === 'chat-c|CPKEY-001', '文案：向量模型不在順序裡：' + seq(ctx.copyAiList_()));

// ---- 系統共用金鑰的模型誤設成向量模型 → 對話改用預設 ----
props.setProperty('GEMINI_API_KEY', 'SYS-KEY-0001');
props.setProperty('GEMINI_MODEL', 'gemini-embedding-001');
ok(ctx.botAiList_('cs').slice(-1)[0].model === ctx.BOT_AI_PROVIDERS.gemini.model, '系統金鑰的模型是向量模型時，對話改用預設模型');

console.log('ai-embed checks passed: ' + pass);
