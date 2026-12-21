/**
 * api-ui.js - 「簡易操作畫面」產生器（API 手冊頁用；純函式，瀏覽器與 node 測試共用）
 *
 * 給不熟 API 的同事：勾選要用的功能 → 產生一份單檔 HTML 畫面（下拉選「要做什麼」、填寫欄位、按送出、結果用表格顯示），
 * 連同提示詞一起交給他的 AI（Muse 等）照著建畫面；HTML 本身也能直接用瀏覽器打開使用。
 * 金鑰不寫進程式碼：畫面上自己貼，可選「記住在這台電腦」。
 *
 * 參數清單來自 api-actions.js（node tools/gen-api-doc.js 從 Code.gs 產生）；這裡只補「中文標籤、輸入方式」，
 * 下拉選項只放 Code.gs 查得到的固定值（例如緊急程度 高／中／低、客戶類型 一般使用者／設備商）。
 */
(function (root) {
  // ---- 參數 → 中文標籤與輸入方式 ----
  // type：text 一行字、textarea 多行、number 數字、date 日期、bool 是／否、select 下拉、multi 複選、list 一行一個（送陣列）、numlist 一行一個數字、json 進階（JSON）
  const P = (label, type, extra) => Object.assign({ label, type: type || 'text' }, extra || {});
  const PARAMS = {
    keyword: P('關鍵字'), q: P('關鍵字'), companyName: P('公司名稱'), company: P('公司名稱'), customerName: P('客戶名稱'), endCustomerName: P('終端客戶名稱'),
    contact: P('聯絡人'), contactName: P('聯絡人姓名'), phone: P('電話'), companyPhone: P('公司電話'), contactPhone: P('聯絡人電話'), email: P('Email'), address: P('地址'), website: P('網站'), taxId: P('統一編號'),
    internalModel: P('內部型號'), supplierModel: P('供應商型號'), supplier: P('供應商'), brand: P('品牌'), category: P('分類'), name: P('名稱'), title: P('標題'), subject: P('主旨'), topic: P('主題'), bigCategory: P('大分類'),
    caseId: P('案件編號'), newCaseId: P('新案件編號'), fileId: P('檔案代號'), url: P('網址'), source: P('來源'), salesperson: P('業務'), fae: P('FAE'), username: P('帳號'),
    text: P('內容（要說的話）', 'textarea'), content: P('內容', 'textarea'), body: P('內文', 'textarea'), notes: P('備註', 'textarea'), note: P('備註', 'textarea'), summary: P('摘要', 'textarea'), question: P('問題', 'textarea'),
    requirementDetails: P('需求說明', 'textarea'), logSummary: P('聯繫內容', 'textarea'), nextFollowUpNote: P('下次追蹤要做什麼', 'textarea'), prompt: P('提示詞', 'textarea'),
    id: P('編號', 'number'), rowIndex: P('第幾列（列號）', 'number'), row: P('第幾列（列號）', 'number'), index: P('第幾個', 'number'), offset: P('從第幾筆開始', 'number'), limit: P('最多幾筆', 'number'),
    size: P('每頁幾筆', 'number'), page: P('第幾頁', 'number'), days: P('幾天內（0 = 今天與逾期）', 'number'), quantity: P('數量', 'number'), price: P('價格', 'number'), amount: P('金額', 'number'), total: P('總計', 'number'), chunkSize: P('每段字數', 'number'), level: P('等級', 'number'),
    date: P('日期', 'date'), from: P('開始日期', 'date'), to: P('結束日期', 'date'), since: P('從哪天起', 'date'), reportDate: P('日報日期', 'date'), nextFollowUpDate: P('下次追蹤日', 'date'), lastTransactionDate: P('最後交易日', 'date'), nextFollowUpTime: P('下次追蹤時間（例如 14:30）'),
    dryRun: P('只試算、不真的執行', 'bool'), force: P('強制執行', 'bool'), isActive: P('啟用', 'bool'), enabled: P('啟用', 'bool'), onlyNew: P('只看新的', 'bool'), all: P('全部', 'bool'), unhide: P('取消隱藏', 'bool'),
    keepOldContact: P('保留舊聯絡人', 'bool'), hasTransacted: P('有交易過', 'bool'), draftOnly: P('只存草稿', 'bool'), resend: P('重寄', 'bool'), useAi: P('用 AI 整理', 'bool'), noLog: P('不記聯繫紀錄', 'bool'), logsOnly: P('只看聯繫紀錄', 'bool'),
    urgency: P('緊急程度', 'select', { options: ['高', '中', '低'] }), customerType: P('客戶類型', 'select', { options: ['一般使用者', '設備商'] }),
    audience: P('給誰用', 'multi', { options: [['staff', '員工助理'], ['cs', '對外客服']] }),
    shareMode: P('分享給誰', 'select', { options: [['self', '只有我自己'], ['all', '全部人'], ['users', '指定的人'], ['groups', '指定的群組']] }),
    ids: P('編號（一行一個）', 'numlist'), rowIndexes: P('列號（一行一個）', 'numlist'), keys: P('名單代號（一行一個）', 'list'), models: P('型號（一行一個）', 'list'), shareWith: P('分享對象（一行一個帳號或群組）', 'list'),
    tags: P('標籤（逗號分開）'),
  };
  // 這些參數是一包資料（物件或陣列），放「進階」用 JSON 填
  const JSON_PARAMS = ['fields', 'config', 'items', 'rows', 'chunks', 'products', 'evaluationData', 'cfg', 'set', 'update', 'profile', 'post', 'posts', 'item', 'shortcuts', 'images', 'extra', 'filter', 'options', 'params', 'data', 'json', 'plan', 'search', 'general', 'cs', 'robot', 'notify', 'perms', 'members', 'request', 'mail', 'categories', 'log', 'nextFollowUp', 'relatedCompanies', 'ccdRequirements'];
  // 網站內部用、或要上傳檔案的參數，畫面不出現
  const SKIP_PARAMS = ['confirm', 'reset', 'token', 'apiKey', 'base64', 'fileBase64', 'mimeType', 'deviceId', 'deviceToken'];

  // 自動產生的參數清單漏抓、或要換選項的動作（依 api-actions.js 的動作說明補）
  const ACTION_PARAMS = {
    prospectQuery: ['q', 'size', 'page'],
    calGetEvents: ['from', 'to', 'scope'],
    todoGet: ['scope', 'status'],
    addMemo: ['title', 'content', 'shareMode'],
    workAgenda: ['days'],
    botAssist: ['text'],
    getProduct: ['internalModel'],
    kbSubmit: ['title', 'text', 'audience', 'bigCategory', 'topic', 'tags', 'notes'],
  };
  const ACTION_FIELDS = {
    calGetEvents: { scope: P('看誰的', 'select', { options: [['mine', '我的'], ['shared', '別人分享給我的'], ['all', '全部']] }) },
    todoGet: { scope: P('看誰的', 'select', { options: [['mine', '我的'], ['shared', '別人分享給我的'], ['all', '全部']] }), status: P('狀態', 'select', { options: [['open', '還沒做'], ['done', '做完的'], ['all', '全部']] }) },
    getCases: { status: P('案件狀態（不填 = 全部）') },
    botAssist: { text: P('想問什麼（例如：甲公司下次什麼時候要追蹤？）', 'textarea') },
    kbSubmit: { text: P('要放進知識庫的內容', 'textarea'), audience: P('給誰用（只給同事就只勾員工助理）', 'multi', { options: [['staff', '員工助理'], ['cs', '對外客服']] }) },
  };

  // 結果表格的欄名：常見欄位換成中文（來自 Code.gs SCHEMA 的客戶、案件、產品、聯繫紀錄、備忘錄等分頁；沒列到的照原名）
  const COLUMNS = {
    CompanyName: '公司名稱', Contact: '聯絡人', Phone: '電話', Email: 'Email', NextFollowUpDate: '下次追蹤日', NextFollowUpTime: '追蹤時間', NextFollowUpNote: '追蹤要做什麼', Category: '分類', Urgency: '緊急程度', Notes: '備註',
    HasTransacted: '有交易過', LastTransactionDate: '最後交易日', CompanyPhone: '公司電話', TaxId: '統一編號', Address: '地址', Website: '網站', CustomerType: '客戶類型', Level: '等級', Tags: '標籤',
    CaseID: '案件編號', CustomerName: '客戶', EndCustomerName: '終端客戶', ProjectContact: '案件聯絡人', ContactPhone: '聯絡電話', Salesperson: '業務', FAE: 'FAE', ProductApplication: '應用', TestObject: '待測物', Status: '狀態', CreatedDate: '建立日期', LastUpdated: '最後更新',
    InternalModel: '內部型號', SupplierModel: '供應商型號', Supplier: '供應商', Brand: '品牌', Interface: '介面', Resolution: '解析度', PixelSize: '像元尺寸', SensorSize: '靶面', FPS: '影格率', RefPrice: '參考價', Origin: '產地',
    Date: '日期', Method: '方式', Summary: '內容摘要', Title: '標題', Content: '內容', OwnerName: '建立者', Price: '價格', Currency: '幣別', Name: '名稱', Source: '來源', Stage: '階段',
  };

  // 一般同事常用、而且欄位簡單的動作：預設勾選
  const SIMPLE_ACTIONS = ['botAssist', 'workAgenda', 'getCustomers', 'searchProducts', 'getProduct', 'getPriceHistory', 'getCases', 'prospectQuery', 'calGetEvents', 'todoGet', 'getMemos', 'addMemo'];

  function fieldsOf(a) {
    const names = ACTION_PARAMS[a.action] || a.params || [];
    const extra = ACTION_FIELDS[a.action] || {};
    return names
      .filter((n) => SKIP_PARAMS.indexOf(n) < 0)
      .map((n) => {
        const known = extra[n] || PARAMS[n];
        // 沒有中文標籤的參數放進「進階」：JSON 類用 JSON 填，其他用一行文字（照原名）
        const def = known || (JSON_PARAMS.indexOf(n) > -1 ? P(n + '（進階：JSON）', 'json') : P(n + '（進階）'));
        return Object.assign({ name: n, advanced: !known || def.type === 'json' }, def);
      });
  }

  /** 動作要的權限是新增／修改或刪除 → 送出前請使用者確認 */
  const isWrite = (a) => /新增|修改|刪除/.test(a.level || '');

  /** 畫面要用的動作資料（只留需要的欄位） */
  function uiActions(actions) {
    return actions.map((a) => ({ action: a.action, group: a.group, desc: a.desc, level: a.level || '', write: isWrite(a), fields: fieldsOf(a) }));
  }

  // ------------------------------------------------------------
  // 產生出來的畫面執行的程式（用 toString() 放進 HTML；不能引用這支檔案的其他東西）
  // ------------------------------------------------------------
  function uiRuntime(CFG) {
    const $ = (id) => document.getElementById(id);
    const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    // muse 模式：畫面只負責選與填，送出交給 window.sendToMuse(請求)（由 AI 用它保管的金鑰呼叫 API）；direct 模式：自己貼金鑰、自己送
    const MUSE = CFG.mode !== 'direct';
    const KEY_STORE = 'aoiApiKey';
    const keyBox = $('k');
    if (!MUSE) {
      try {
        const saved = localStorage.getItem(KEY_STORE);
        if (saved) {
          keyBox.value = saved;
          $('remember').checked = true;
        }
      } catch (e) {}
    }

    // 「要做什麼」下拉：依功能分組
    const sel = $('act');
    let html = '<option value="">－ 請選擇 －</option>';
    let group = null;
    CFG.actions.forEach((a, i) => {
      if (a.group !== group) {
        if (group !== null) html += '</optgroup>';
        group = a.group;
        html += '<optgroup label="' + esc(group) + '">';
      }
      html += '<option value="' + i + '">' + esc(a.desc.split(/[：:（(]/)[0] || a.action) + (a.write ? '（會寫入）' : '') + '</option>';
    });
    if (group !== null) html += '</optgroup>';
    sel.innerHTML = html;

    function fieldHtml(f) {
      const id = 'f_' + f.name;
      const opts = (f.options || []).map((o) => (Array.isArray(o) ? o : [o, o]));
      let input;
      if (f.type === 'textarea' || f.type === 'list' || f.type === 'numlist' || f.type === 'json') input = '<textarea id="' + id + '" rows="' + (f.type === 'json' ? 5 : 3) + '"></textarea>';
      else if (f.type === 'number') input = '<input id="' + id + '" type="number" />';
      else if (f.type === 'date') input = '<input id="' + id + '" type="date" />';
      else if (f.type === 'bool') input = '<select id="' + id + '"><option value="">（不指定）</option><option value="true">是</option><option value="false">否</option></select>';
      else if (f.type === 'select') input = '<select id="' + id + '"><option value="">（不指定）</option>' + opts.map((o) => '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>').join('') + '</select>';
      else if (f.type === 'multi') input = '<div id="' + id + '">' + opts.map((o) => '<label class="chk"><input type="checkbox" value="' + esc(o[0]) + '" /> ' + esc(o[1]) + '</label>').join(' ') + '</div>';
      else input = '<input id="' + id + '" type="text" />';
      return '<div class="field' + (f.advanced ? ' adv' : '') + '"><label for="' + id + '">' + esc(f.label) + '</label>' + input + '</div>';
    }

    function showForm() {
      const a = CFG.actions[sel.value];
      // 說明裡寫的是英文參數名稱（給工程師看的）就不顯示，只留「會寫入」的提醒
      const plain = a && !/[A-Za-z]{2,}/.test(a.desc) ? a.desc : '';
      $('desc').textContent = a ? plain + (a.write ? (plain ? '　' : '') + '⚠ 這個動作會寫入系統，送出前會再問你一次。' : '') : '';
      if (!a) {
        $('form').innerHTML = '<p class="hint">先在上一步選要做什麼。</p>';
        return;
      }
      const normal = a.fields.filter((f) => !f.advanced);
      const adv = a.fields.filter((f) => f.advanced);
      $('form').innerHTML =
        (normal.length ? normal.map(fieldHtml).join('') : '<p class="hint">這個動作不用填任何資料，直接按「送出」。</p>') +
        (adv.length ? '<details><summary>進階欄位（不熟的話不用填）</summary>' + adv.map(fieldHtml).join('') + '</details>' : '');
    }
    sel.addEventListener('change', showForm);

    function readValue(f) {
      const el = $('f_' + f.name);
      if (f.type === 'multi') {
        const v = Array.prototype.slice.call(el.querySelectorAll('input:checked')).map((x) => x.value);
        return v.length ? v : undefined;
      }
      const raw = String(el.value || '').trim();
      if (!raw) return undefined;
      if (f.type === 'number') return Number(raw);
      if (f.type === 'bool') return raw === 'true';
      if (f.type === 'list') return raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      if (f.type === 'numlist') return raw.split(/[\s,，]+/).filter(Boolean).map(Number);
      if (f.type === 'json') {
        try {
          return JSON.parse(raw);
        } catch (e) {
          throw new Error('「' + f.label + '」不是正確的 JSON 格式');
        }
      }
      return raw;
    }

    // 回應裡第一個「一列一列的資料」（物件陣列）
    function findRows(r) {
      const keys = Object.keys(r);
      for (let i = 0; i < keys.length; i++) {
        const v = r[keys[i]];
        if (Array.isArray(v) && v.length && typeof v[0] === 'object' && v[0] !== null) return v;
      }
      for (let i = 0; i < keys.length; i++) {
        const v = r[keys[i]];
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          const inner = findRows(v);
          if (inner) return inner;
        }
      }
      return null;
    }

    function cell(v) {
      if (v == null) return '';
      if (typeof v === 'object') return esc(JSON.stringify(v).slice(0, 120));
      return esc(v);
    }

    let lastRows = null;
    function renderTable(rows, q) {
      const cols = [];
      rows.slice(0, 50).forEach((row) => Object.keys(row).forEach((k) => {
        if (cols.indexOf(k) < 0 && cols.length < 10 && (row[k] == null || typeof row[k] !== 'object')) cols.push(k);
      }));
      const hit = q ? rows.filter((row) => JSON.stringify(row).toLowerCase().indexOf(q.toLowerCase()) > -1) : rows;
      const shown = hit.slice(0, 300);
      $('table').innerHTML =
        '<p class="hint">共 ' + hit.length + ' 筆' + (hit.length > shown.length ? '，只顯示前 ' + shown.length + ' 筆（用上面的「在結果裡找」縮小範圍）' : '') + '</p>' +
        '<div class="scroll"><table><thead><tr>' + cols.map((c) => '<th>' + esc(CFG.columns[c] || c) + '</th>').join('') + '</tr></thead><tbody>' +
        shown.map((row) => '<tr>' + cols.map((c) => '<td>' + cell(row[c]) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    }
    $('find').addEventListener('input', () => {
      if (lastRows) renderTable(lastRows, $('find').value.trim());
    });

    function showResult(r) {
      const out = $('result');
      lastRows = null;
      $('table').innerHTML = '';
      $('findBox').style.display = 'none';
      if (!r || r.success === false) {
        out.className = 'result bad';
        out.textContent = '❌ 沒有成功：' + ((r && r.message) || '不知道原因，請稍後再試');
        return;
      }
      out.className = 'result ok';
      const lines = [];
      if (typeof r.reply === 'string') lines.push(r.reply);
      if (typeof r.message === 'string' && r.message) lines.push(r.message);
      Object.keys(r).forEach((k) => {
        const v = r[k];
        if (k === 'success' || k === 'reply' || k === 'message' || v == null || typeof v === 'object') return;
        lines.push(k + '：' + v);
      });
      out.textContent = '✅ 完成' + (lines.length ? '\n' + lines.join('\n') : '');
      const rows = findRows(r);
      if (rows) {
        lastRows = rows;
        $('findBox').style.display = '';
        $('find').value = '';
        renderTable(rows, '');
      }
      $('raw').textContent = JSON.stringify(r, null, 2);
    }

    // muse 模式沒接上 sendToMuse 時：顯示整理好的請求，讓使用者交給 AI 送出
    function showRequest(body) {
      lastRows = null;
      $('table').innerHTML = '';
      $('findBox').style.display = 'none';
      $('result').className = 'result';
      $('result').textContent = '已整理好，請把下面的內容交給你的 AI 助理送出：\n' + JSON.stringify(body, null, 2);
      $('raw').textContent = JSON.stringify(body, null, 2);
      try {
        if (navigator.clipboard) navigator.clipboard.writeText(JSON.stringify(body)).then(() => ($('result').textContent += '\n（已複製）'), () => {});
      } catch (e) {}
    }

    $('send').addEventListener('click', async () => {
      const a = CFG.actions[sel.value];
      let key = '';
      if (!MUSE) {
        key = keyBox.value.trim();
        if (!key) return alert('請先在第 1 步貼上你的 API 金鑰（ak_ 開頭）');
      }
      if (!a) return alert('請先選要做什麼');
      if (!MUSE) {
        try {
          if ($('remember').checked) localStorage.setItem(KEY_STORE, key);
          else localStorage.removeItem(KEY_STORE);
        } catch (e) {}
      }
      const body = MUSE ? { action: a.action } : { action: a.action, apiKey: key };
      try {
        a.fields.forEach((f) => {
          const v = readValue(f);
          if (v !== undefined) body[f.name] = v;
        });
      } catch (e) {
        return alert(e.message);
      }
      if (a.write && !confirm('這個動作會寫入系統，確定要送出嗎？')) return;
      const btn = $('send');
      btn.disabled = true;
      btn.textContent = '處理中…';
      $('result').className = 'result';
      $('result').textContent = '處理中，請稍等（有時要 10～30 秒）…';
      try {
        if (MUSE) {
          if (typeof window.sendToMuse === 'function') showResult(await window.sendToMuse(body));
          else showRequest(body);
        } else {
          const res = await fetch(CFG.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
          showResult(await res.json());
        }
      } catch (e) {
        showResult({ success: false, message: '連不上系統，請檢查網路（' + e.message + '）' });
      } finally {
        btn.disabled = false;
        btn.textContent = '送出';
      }
    });
  }

  const STYLE = `body{font-family:"Microsoft JhengHei","PingFang TC",sans-serif;font-size:18px;line-height:1.6;max-width:960px;margin:0 auto;padding:16px;background:#f6f7f9;color:#222}
h1{font-size:26px;margin:8px 0 16px}.step{background:#fff;border-radius:10px;padding:16px 18px;margin-bottom:14px;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.step h2{font-size:20px;margin:0 0 10px}.hint{color:#666;font-size:16px;margin:6px 0}
input,select,textarea{font-size:18px;padding:8px 10px;width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:6px}
.field{margin:10px 0}.field label{display:block;font-weight:bold;margin-bottom:4px}.chk{display:inline-block;margin-right:14px;font-weight:normal}.chk input{width:auto}
#remember{width:auto}button{font-size:20px;padding:10px 28px;border:0;border-radius:8px;background:#2c5aa0;color:#fff;cursor:pointer}button:disabled{background:#999}
.result{white-space:pre-wrap;padding:12px;border-radius:8px;background:#eef}.result.ok{background:#e8f6ec}.result.bad{background:#fdecea;color:#a00}
.scroll{overflow:auto;max-height:520px}table{border-collapse:collapse;font-size:16px;background:#fff}th,td{border:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}th{background:#eef2f7;position:sticky;top:0}
details{margin-top:10px}summary{cursor:pointer;color:#2c5aa0}pre{font-size:13px;background:#f0f0f0;padding:10px;overflow:auto;max-height:300px}`;

  /**
   * 產生單檔 HTML 畫面。actions = api-actions.js 的動作物件；opts.apiUrl 必填、opts.title 選填；
   * opts.mode：'muse'（預設，給 AI 建畫面：不放金鑰，送出交給 window.sendToMuse）或 'direct'（自己貼金鑰、直接呼叫 API）。
   */
  function buildUiHtml(actions, opts) {
    const mode = opts.mode === 'direct' ? 'direct' : 'muse';
    const cfg = { mode, apiUrl: mode === 'direct' ? opts.apiUrl : '', actions: uiActions(actions), columns: COLUMNS };
    const n = mode === 'direct' ? ['①', '②', '③', '④'] : ['', '①', '②', '③'];
    const json = JSON.stringify(cfg).replace(/</g, '\\u003c');
    const title = String(opts.title || 'AOI 業務系統 簡易操作畫面').replace(/[<>&"]/g, '');
    return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${title}</h1>
${mode === 'direct' ? `<div class="step">
  <h2>${n[0]} 貼上你的 API 金鑰</h2>
  <input id="k" type="password" placeholder="ak_ 開頭的金鑰（網站右上角「個人資料」→「我的 API 金鑰」）" autocomplete="off" />
  <label class="chk" style="margin-top:6px;"><input type="checkbox" id="remember" /> 記住在這台電腦（共用電腦不要勾）</label>
</div>
` : ''}<div class="step">
  <h2>${n[1]} 選要做什麼</h2>
  <select id="act"></select>
  <p class="hint" id="desc"></p>
</div>
<div class="step">
  <h2>${n[2]} 填資料</h2>
  <div id="form"><p class="hint">先在上一步選要做什麼。</p></div>
</div>
<div class="step">
  <button id="send">送出</button>
</div>
<div class="step">
  <h2>${n[3]} 結果</h2>
  <div id="result" class="result">還沒送出。</div>
  <div id="findBox" class="field" style="display:none;"><label for="find">在結果裡找</label><input id="find" type="text" placeholder="輸入公司名稱、型號…" /></div>
  <div id="table"></div>
  <details><summary>原始資料（給 AI 或工程師看）</summary><pre id="raw"></pre></details>
</div>
<script>
(${uiRuntime.toString()})(${json});
</script>
</body>
</html>
`;
  }

  /** 給同事的 AI（Muse 等）的提示詞：AI 照 API 做畫面讓使用者填，使用者按送出後由 AI 用它保管的金鑰照 API 送出。後面附參考畫面（muse 模式 HTML）。 */
  function buildUiPrompt(actions, opts) {
    const list = uiActions(actions)
      .map((a) => `- ${a.action}：${a.desc}${a.write ? '（會寫入，送出前要確認）' : ''}${a.fields.length ? '；欄位：' + a.fields.map((f) => f.label + '＝' + f.name + (f.advanced ? '（進階）' : '')).join('、') : '；不用填資料'}`)
      .join('\n');
    const readOnly = (actions.find((a) => !isWrite(a)) || actions[0] || { action: 'apiCatalog' }).action;
    return `請根據我的 API 做一個操作畫面給我（或我的同事）使用：畫面讓人選「要做什麼」、填欄位，按「送出」後由你用我的 API 金鑰照 API 送出，再把結果顯示在畫面上。系統是鑫堡股份有限公司（CETUS SYSTEM CORPORATION）的 AOI 業務系統。使用的人可能是年紀比較大的同事，請維持「大字、步驟清楚、按鈕少」。

分工：
1. 畫面：只負責讓人選、填、按送出。畫面裡不放 API 金鑰，也不要自己呼叫 API。
2. 你：收到畫面整理好的請求（例如 {"action":"searchProducts","keyword":"遠心"}）後，加上 apiKey，POST 到 API 網址（body 是 JSON；Content-Type 用 text/plain;charset=utf-8；要跟隨轉址），把 API 回的 JSON 交回畫面顯示。
3. 下面的參考畫面已經留好接口 window.sendToMuse(請求)：把它接到你送 API 的方式，回傳 API 的 JSON 回應就好，畫面會自己畫成表格、顯示錯誤訊息。如果你的畫面沒辦法直接叫你，按送出時畫面會把請求內容顯示出來並複製，使用者貼給你，你送出後再回報結果。
4. API 金鑰放在你的祕密／安全儲存，不要寫進畫面程式碼、不要顯示給使用者、不要傳到 API 網址以外的地方。

其他要求：
- 欄位、下拉選項、中文標籤照參考畫面，可以美化外觀、調整排版；不要自己加沒有的動作或欄位。
- 會寫入系統的動作，送出前一定要讓使用者再確認一次。
- 結果用表格或文字顯示，不要只丟原始 JSON；失敗時把 API 回的 message 原文顯示出來；「權限不足」就照實說，請使用者找系統管理員。
- 做好後先用「${readOnly}」這類只讀取的動作測一次，再告訴使用者怎麼用。

API 網址：${opts.apiUrl}
我的 API 金鑰：ak_（換成你自己的金鑰，存進安全儲存）

這個畫面包含的功能（欄位寫成「中文標籤＝送出時的參數名稱」）：
${list}

參考畫面（HTML，欄位與送出格式都已整理好）：
\`\`\`html
${buildUiHtml(actions, Object.assign({}, opts, { mode: 'muse' }))}\`\`\`
`;
  }

  const api = { COLUMNS, PARAMS, JSON_PARAMS, SKIP_PARAMS, ACTION_PARAMS, SIMPLE_ACTIONS, fieldsOf, uiActions, uiRuntime, buildUiHtml, buildUiPrompt, isWrite };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ApiUi = api;
})(typeof window !== 'undefined' ? window : globalThis);
