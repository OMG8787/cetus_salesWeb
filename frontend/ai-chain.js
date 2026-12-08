// AI 模型的「多模型、多金鑰」編輯（BOT 設定、文案製作共用）。
// 照 NET 製單助手的使用順序：模型 1 先用金鑰 1 → 2 → …，都不行換模型 2（再從金鑰 1 開始）；這組都不行才換下一組。
// 今日額度用完的「模型＋金鑰」後端會記住恢復時間，恢復前直接跳過（規則在 Code.gs 的 aiChain_／botCallAi_）。
// 用這支的頁面要有全域的 aiRows（每組一筆）與 renderAi()；可選的 aiChainChanged() 在打字時被呼叫（更新摘要用）。
const AI_CHAIN_MAX_MODELS = 4;
const AI_CHAIN_MAX_KEYS = 5;

/** 後端給的一組 → 畫面編輯用：models 陣列；keys = [{keep: 第幾支舊金鑰, hint} | {key: '新金鑰'}]；orig = 原本第幾組。 */
function aiChainInit(m, i) {
  const models = (Array.isArray(m.models) && m.models.length ? m.models : String(m.model || '').split(',')).map((s) => String(s).trim()).filter(Boolean);
  const hints = Array.isArray(m.keys) ? m.keys : m.hasKey ? [m.keyHint] : [];
  return Object.assign({}, m, { models, keys: hints.map((hint, k) => ({ keep: k, hint })), orig: i, exhausted: m.exhausted || [] });
}

/** 新增的一組（還沒有金鑰）。 */
function aiChainBlank(extra) {
  return Object.assign({ provider: 'gemini', models: [], keys: [{ key: '' }], endpoint: '', exhausted: [], hasKey: false, keyHint: '', _edit: true }, extra || {});
}

const aiChainNewKey = (k) => k.key !== undefined;

/** 向量（embedding）模型：名稱含 embed。只拿來算知識庫向量、不會排進對話順序（規則同 Code.gs 的 aiIsEmbedModel_）。 */
const aiChainIsEmbed = (name) => /embed/i.test(String(name || ''));

/** 這組有沒有金鑰（舊的或剛貼上的）。 */
function aiChainHasKey(m) {
  return (m.keys || []).some((k) => (aiChainNewKey(k) ? String(k.key).trim() : true));
}

/** 已存過、沒有新貼金鑰的組才能按「測試」（測的是存在系統裡的那份）。 */
function aiChainSaved(m) {
  return m.orig !== undefined && m.keys.length > 0 && !m.keys.some(aiChainNewKey);
}

/** 送給後端的欄位（models、keys、orig）。 */
function aiChainPayload(m) {
  return {
    models: (m.models || []).map((s) => String(s).trim()).filter(Boolean),
    keys: (m.keys || []).filter((k) => (aiChainNewKey(k) ? String(k.key).trim() : true)).map((k) => (aiChainNewKey(k) ? { key: String(k.key).trim() } : { keep: k.keep })),
    orig: m.orig,
  };
}

/** 卡片標題用的簡短說明：模型順序・金鑰幾支・今日用完幾項。 */
function aiChainBrief(m, def) {
  const all = (m.models || []).filter((s) => String(s).trim());
  const models = all.filter((s) => !aiChainIsEmbed(s));
  const embeds = all.filter(aiChainIsEmbed);
  const n = (m.keys || []).filter((k) => (aiChainNewKey(k) ? String(k.key).trim() : true)).length;
  const fresh = (m.keys || []).some((k) => aiChainNewKey(k) && String(k.key).trim());
  const parts = [models.length ? models.join(' → ') : all.length ? '只算向量' : def.model];
  if (embeds.length) parts.push('向量 ' + embeds.join(' → '));
  parts.push(n ? '金鑰 ' + n + ' 支' + (fresh ? '（有新金鑰，儲存後生效）' : '') : '尚未填金鑰');
  if ((m.exhausted || []).length) parts.push('⚠ ' + m.exhausted.length + ' 項今日額度用完');
  return parts.join('・');
}

/** 模型清單＋金鑰清單的編輯區（可排序）。i：第幾組；def：服務預設值；wc：可寫入時才顯示的 class（唯讀帳號會被藏掉）。 */
function aiChainEditor(i, m, def, wc) {
  const btn = (kind, op, j, label, title, off) => `<button type="button" class="btn-mini ${wc}" ${off ? 'disabled' : ''} onclick="aiChainOp(${i}, '${kind}', '${op}', ${j})" title="${title}">${label}</button>`;
  const tools = (kind, j, len) => btn(kind, 'up', j, '↑', '往前', j === 0) + btn(kind, 'down', j, '↓', '往後', j === len - 1) + btn(kind, 'del', j, '✕', '移除', false);
  const models = m.models.length ? m.models : [''];
  const modelRows = models
    .map(
      (x, j) => `<div class="ai-chain-item"><span class="ai-chain-no">${j + 1}</span>
        <input value="${htmlEsc(x)}" placeholder="${j === 0 ? '預設 ' + htmlEsc(def.model) : '備用模型'}" oninput="aiChainSet(${i}, 'models', ${j}, this.value)" />
        <span class="nowrap">${tools('models', j, models.length)}</span>${aiChainIsEmbed(x) ? '<span class="ai-chain-tag">向量</span>' : ''}</div>`
    )
    .join('');
  const keyRows = m.keys
    .map((k, j) => {
      const out = aiChainNewKey(k)
        ? `<input type="password" autocomplete="new-password" placeholder="貼上 API Key" value="${htmlEsc(k.key)}" oninput="aiChainSet(${i}, 'keys', ${j}, this.value)" />`
        : `<span class="ai-chain-key">${htmlEsc(k.hint)}</span>`;
      const used = aiChainNewKey(k) ? [] : (m.exhausted || []).filter((e) => e.keyNo === k.keep + 1);
      const warn = used.length ? `<span class="ai-chain-warn">⚠ ${used.map((e) => htmlEsc(e.model + ' 今日額度用完，' + e.text)).join('；')}</span>` : '';
      return `<div class="ai-chain-item"><span class="ai-chain-no">${j + 1}</span>${out}<span class="nowrap">${tools('keys', j, m.keys.length)}</span>${warn}</div>`;
    })
    .join('');
  return `<div class="ai-chain">
    <div><label>模型（依序使用，最多 ${AI_CHAIN_MAX_MODELS} 個）</label>${modelRows}
      <button type="button" class="btn-mini ${wc}" onclick="aiChainOp(${i}, 'models', 'add', 0)">＋ 加備用模型</button></div>
    <div><label>API Key（依序使用，最多 ${AI_CHAIN_MAX_KEYS} 支）</label>${keyRows || '<div class="calc-hint">還沒有金鑰</div>'}
      <button type="button" class="btn-mini ${wc}" onclick="aiChainOp(${i}, 'keys', 'add', 0)">＋ 加一支金鑰</button></div>
  </div>
  <div class="calc-hint">使用順序：模型 1 先用金鑰 1 → 2 → …，都不行換模型 2（再從金鑰 1 開始，金鑰有時只對某個模型失效）；這組都不行才換下一組。今日額度用完的會記住恢復時間，恢復前直接跳過；對方忙碌會等 3 秒再試一次。<br />
    名稱含 <b>embedding</b> 的是<b>向量模型</b>（例如 gemini-embedding-001），只拿來算知識庫向量、不會拿去對話；可以跟對話模型寫在同一組，也可以另開一組只放向量模型。向量只用排第一的那個向量模型（換模型要整個知識庫重算），金鑰則依序一支不行換下一支。</div>`;
}

function aiChainSet(i, kind, j, v) {
  if (kind === 'models') aiRows[i].models[j] = v;
  else aiRows[i].keys[j].key = v;
  if (typeof aiChainChanged === 'function') aiChainChanged();
}

function aiChainOp(i, kind, op, j) {
  const list = aiRows[i][kind];
  if (op === 'add') {
    if (kind === 'models') {
      if (!list.length) list.push('');
      if (list.length >= AI_CHAIN_MAX_MODELS) return alert('一組最多 ' + AI_CHAIN_MAX_MODELS + ' 個模型');
      list.push('');
    } else {
      if (list.length >= AI_CHAIN_MAX_KEYS) return alert('一組最多 ' + AI_CHAIN_MAX_KEYS + ' 支金鑰');
      list.push({ key: '' });
    }
  } else if (op === 'del') {
    list.splice(j, 1);
  } else {
    const k = j + (op === 'up' ? -1 : 1);
    if (k < 0 || k >= list.length) return;
    [list[j], list[k]] = [list[k], list[j]];
  }
  renderAi();
}

/** 測試結果：每個模型 × 每支金鑰一行（舊版後端只回一個結果也看得懂）。 */
function aiChainTestHtml(r) {
  const okc = (s) => `<span style="color:#1e8e3e;">${s}</span>`;
  const bad = (s) => `<span style="color:#c0392b;">${s}</span>`;
  if (!Array.isArray(r.results)) return r.success ? okc(`✓ 成功（${htmlEsc(r.provider)} ${htmlEsc(r.model)}，${r.ms} ms）`) : bad('✗ ' + htmlEsc(r.message || '失敗'));
  if (!r.results.length) return bad('✗ ' + htmlEsc(r.message || '沒有可測的金鑰'));
  return r.results
    .map((x) => (x.ok ? okc(`✓ ${htmlEsc(x.model)} 金鑰${x.keyNo}（${x.ms} ms）`) : bad(`✗ ${htmlEsc(x.model)} 金鑰${x.keyNo}：${htmlEsc(x.message || '失敗')}`)))
    .join('<br />');
}
