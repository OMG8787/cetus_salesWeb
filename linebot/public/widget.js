/*!
 * AOI 客服視窗 —— 嵌入到任何網站（貼在 </body> 前面）：
 *   <script src="https://你的網域/widget.js" defer></script>
 *
 * 選用屬性：
 *   data-api   API 網址（預設是這支 script 所在的網域）
 *   data-open  "true" 載入後直接展開
 *   data-launcher  "false" 不顯示右下角的圓形按鈕（由官網的小機器人選單來開啟客服）
 *
 * 網頁上也可以用 window.AoiChat.open() / close() / toggle() / ask("問題") / contact()（開啟並跳出留資料表單）/ human()（直接轉真人）控制；
 * window.AoiChat.ready 是 Promise，客服設定載入完成回傳 true（客服沒啟用 / 載入失敗回傳 false）。
 * 外觀、歡迎詞、按鈕、允許嵌入的網站，都在網站「BOT 設定 → 網站客服視窗」設定。
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script) return;
  if (window.AoiChat) return; // 同一頁只載入一次

  var BOT = "aoi";
  var NO_LAUNCHER = script.dataset.launcher === "false";
  var POSITION = script.dataset.position; // 嵌入的網頁指定左右（官網小機器人放左下的網頁會帶 left），沒帶就照後台設定
  var API = (script.dataset.api || new URL(script.src, location.href).origin).replace(/\/$/, "") + "/api/widget";
  var POLL_MS = 2000;
  var POLL_MAX_MS = 30 * 60 * 1000;

  /* ───────── 訪客編號與狀態（存在瀏覽器；無痕模式等拿不到 storage 時退回記憶體） ───────── */
  var mem = {};
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
  };
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var a = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; });
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  var vkey = "aoi_visitor_" + BOT;
  var visitor = store.get(vkey);
  if (!visitor || !/^[A-Za-z0-9_-]{16,64}$/.test(visitor)) { visitor = uuid(); store.set(vkey, visitor); }

  // 知識投稿：同事在視窗傳「綁定 綁定碼」後，記住綁定時的訪客編號（重新整理會換訪客編號，綁定要跟著這個走）
  var kbKey = "aoi_kb_" + BOT;
  function kbVisitor() { var v = store.get(kbKey); return v && /^[A-Za-z0-9_-]{16,64}$/.test(v) ? v : ""; }

  function api(path, opts) {
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || "系統忙碌中，請稍後再試"); e.status = r.status; throw e; }
        return d;
      });
    });
  }

  /* ───────── 畫面 ───────── */
  var CSS = [
    ":host{all:initial}",
    "*{box-sizing:border-box}",
    ".w{all:initial;--c:#1d6fd8;--ci:#fff;--bg:#fff;--soft:#f3f6fa;--line:#e3e9f0;--tx:#1b2733;--mu:#6b7a89;--bot:#fff;--cl:var(--c);font:14px/1.55 system-ui,-apple-system,'Segoe UI','Noto Sans TC','Microsoft JhengHei',sans-serif;color:var(--tx)}",
    "@media(prefers-color-scheme:dark){.w{--bg:#1b2229;--soft:#141a20;--line:#2b3641;--tx:#e8eef4;--mu:#93a1af;--bot:#232d37;--cl:color-mix(in srgb,var(--c) 50%,#fff)}}",
    ".launch{position:fixed;bottom:20px;width:56px;height:56px;border-radius:50%;border:0;background:var(--c);color:var(--ci);font-size:26px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.28);z-index:2147483000;display:flex;align-items:center;justify-content:center;transition:transform .15s}",
    ".launch:hover{transform:scale(1.06)}",
    ".launch:focus-visible,.hd button:focus-visible,.send:focus-visible,.chips button:focus-visible{outline:3px solid rgba(80,140,255,.7);outline-offset:2px}",
    ".w.right .launch,.w.right .panel{right:20px}.w.left .launch,.w.left .panel{left:20px}",
    ".badge{position:absolute;top:-2px;right:-2px;min-width:18px;height:18px;border-radius:9px;background:#e5484d;color:#fff;font-size:11px;line-height:18px;text-align:center;padding:0 4px;display:none}",
    ".badge.on{display:block}",
    ".panel{position:fixed;bottom:88px;width:380px;max-width:calc(100vw - 24px);height:min(620px,calc(100vh - 110px));background:var(--bg);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;z-index:2147483000;opacity:0;transform:translateY(12px) scale(.98);pointer-events:none;transition:opacity .18s,transform .18s}",
    ".panel.open{opacity:1;transform:none;pointer-events:auto}",
    ".hd{display:flex;align-items:center;gap:10px;padding:12px 10px 12px 14px;background:var(--c);color:var(--ci)}",
    ".av{width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;font-size:19px;flex:none}",
    ".ti{flex:1;min-width:0}.ti b{display:block;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ti span{font-size:12px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}",
    ".hd button{border:0;background:transparent;color:inherit;width:34px;height:34px;border-radius:10px;cursor:pointer;font-size:17px;opacity:.9}.hd button:hover{background:rgba(255,255,255,.2);opacity:1}",
    ".body{flex:1;overflow-y:auto;padding:14px 12px 6px;display:flex;flex-direction:column;gap:8px;background:var(--soft)}",
    ".row{display:flex;max-width:100%}.row.me{justify-content:flex-end}",
    ".col{display:flex;flex-direction:column;max-width:84%;min-width:0}.row.me .col{align-items:flex-end}.row.ai .col,.row.err .col{align-items:flex-start}",
    ".bub{padding:8px 12px;border-radius:14px;white-space:pre-wrap;word-break:break-word;max-width:100%;background:var(--bot);border:1px solid var(--line);border-bottom-left-radius:5px}",
    ".row.me .bub{background:var(--c);color:var(--ci);border-color:transparent;border-bottom-left-radius:14px;border-bottom-right-radius:5px}",
    ".row.err .bub{background:#fdecec;border-color:#f3c2c2;color:#8a1f1f}",
    ".bub a{color:inherit;text-decoration:underline}",
    ".who{font-size:11px;color:var(--mu);margin:0 0 2px 4px}",
    ".note{align-self:center;font-size:12px;color:var(--mu);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:2px 12px}",
    ".chips{display:flex;flex-wrap:wrap;gap:6px}",
    ".chips button{border:1px solid var(--cl);background:var(--bg);color:var(--cl);border-radius:999px;padding:4px 12px;font:inherit;font-size:13px;cursor:pointer}",
    ".chips button:hover:not(:disabled){background:var(--c);border-color:var(--c);color:var(--ci)}.chips button:disabled{opacity:.4;cursor:default}",
    ".typing{display:inline-flex;gap:4px;padding:11px 14px}.typing i{width:7px;height:7px;border-radius:50%;background:var(--mu);animation:b 1.2s infinite}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}",
    "@keyframes b{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-4px);opacity:1}}",
    ".ft{border-top:1px solid var(--line);padding:10px 10px 8px;background:var(--bg)}",
    ".in{display:flex;align-items:flex-end;gap:8px;background:var(--soft);border:1px solid var(--line);border-radius:14px;padding:5px 5px 5px 12px}",
    ".in:focus-within{border-color:var(--c)}",
    ".in textarea{flex:1;border:0;background:transparent;color:var(--tx);resize:none;outline:none;font:inherit;max-height:110px;padding:5px 0}",
    ".kbf{width:32px;height:36px;border:0;border-radius:10px;background:transparent;color:var(--mu);font-size:17px;cursor:pointer;flex:none;display:none}.kbf.on{display:block}.kbf:hover:not(:disabled){color:var(--cl)}.kbf:disabled{opacity:.4;cursor:default}",
    ".send{width:36px;height:36px;border:0;border-radius:10px;background:var(--c);color:var(--ci);font-size:17px;cursor:pointer;flex:none}.send:disabled{opacity:.4;cursor:default}",
    ".hint{font-size:11px;color:var(--mu);text-align:center;margin-top:5px}",
    ".bub img{display:block;max-width:100%;border-radius:10px;margin-top:6px;cursor:zoom-in;background:var(--soft)}.bub img:first-child{margin-top:0}",
    ".cap{font-size:11px;color:var(--mu);margin-top:2px}",
    ".hand{margin-top:3px}.hand button{border:0;background:transparent;color:var(--mu);cursor:pointer;font:inherit;font-size:12px;padding:2px 6px;border-radius:8px}.hand button:hover:not(:disabled){color:var(--cl);background:var(--bg)}.hand button:disabled{opacity:.4;cursor:default}",
    ".card{background:var(--bot);border:1px solid var(--line);border-radius:14px;padding:10px 12px;width:100%;display:flex;flex-direction:column;gap:6px}",
    ".card b{font-size:13px}.card p{margin:0;font-size:12px;color:var(--mu)}",
    ".card input,.card textarea{width:100%;border:1px solid var(--line);border-radius:8px;background:var(--soft);color:var(--tx);font:inherit;padding:6px 9px;outline:none;resize:none}.card input:focus,.card textarea:focus{border-color:var(--c)}",
    ".card .acts{display:flex;gap:8px;margin-top:2px}.card .acts button{border:1px solid var(--cl);background:var(--bg);color:var(--cl);border-radius:999px;padding:5px 14px;font:inherit;font-size:13px;cursor:pointer}.card .acts .go{background:var(--c);border-color:var(--c);color:var(--ci)}.card .acts button:disabled{opacity:.5;cursor:default}",
    ".card .cerr{font-size:12px;color:#c0392b}",
    ".card select{border:1px solid var(--line);border-radius:8px;background:var(--soft);color:var(--tx);font:inherit;padding:6px 9px;outline:none}.card select:focus{border-color:var(--c)}",
    ".card .flab{font-size:12px;color:var(--mu);margin-top:2px}.card .fgrid{display:flex;gap:6px;align-items:center}.card .fgrid input{min-width:0}.card .fgrid span{color:var(--mu);font-size:12px;flex:none}",
    ".chips .qa{border-style:dashed}",
    ".chips .more{background:var(--c);border-color:var(--c);color:var(--ci);font-weight:600}.chips .more:hover:not(:disabled){filter:brightness(.92)}",
    ".w.nolaunch .launch{display:none}.w.nolaunch .panel{bottom:100px}",
    "@media(max-width:575px){.panel{inset:0;width:100%;max-width:none;height:100dvh;border-radius:0}.w.open-m .launch{display:none}}",
    "@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}",
  ].join("");

  var host = document.createElement("div");
  host.setAttribute("data-aoi-chat", "");
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    "<style>" + CSS + "</style>" +
    '<div class="w right">' +
    '<button class="launch" aria-label="開啟客服視窗" aria-expanded="false"><span class="ico">💬</span><span class="badge"></span></button>' +
    '<section class="panel" role="dialog" aria-label="客服視窗" aria-hidden="true">' +
    '<div class="hd"><div class="av"></div><div class="ti"><b></b><span></span></div>' +
    '<button class="reset" title="開始新對話" aria-label="開始新對話">↻</button><button class="x" title="關閉" aria-label="關閉">✕</button></div>' +
    '<div class="body" aria-live="polite"></div>' +
    '<div class="ft"><div class="in"><button class="kbf" title="投稿檔案給機器人學習（PDF、Word、文字檔）" aria-label="投稿檔案">📎</button><input class="kbin" type="file" accept=".pdf,.doc,.docx,.txt,.md,.csv,.rtf,.odt,.html,.htm,.json" hidden><textarea rows="1" maxlength="1000"></textarea><button class="send" aria-label="送出" disabled>➤</button></div>' +
    '<div class="hint">Enter 送出・Shift + Enter 換行</div></div>' +
    "</section></div>";

  var $ = function (s) { return root.querySelector(s); };
  var wrap = $(".w"), launch = $(".launch"), panel = $(".panel"), body = $(".body"), input = $("textarea"), sendBtn = $(".send"), badge = $(".badge"), kbBtn = $(".kbf"), kbIn = $(".kbin");

  var readyDone, ready = new Promise(function (r) { readyDone = r; });
  var cfg = null, busy = false, lastId = 0, unread = 0, pollTimer = null, pollSince = 0, humanWait = false, welcomed = false, loaded = false, welcomeRow = null, hasChat = false, endedNote = false, handedOff = false, leaveAsked = false;

  /* ───────── 訊息顯示（一律用 textContent / DOM，不用 innerHTML 塞使用者或 AI 的文字） ───────── */
  function linkify(el, text) {
    var re = /https?:\/\/[^\s<>"']+/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      var url = m[0].replace(/[),.;!?。，；！？）]+$/, "");
      var a = document.createElement("a");
      a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = url;
      el.appendChild(a);
      last = m.index + url.length; re.lastIndex = last;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }

  function scrollDown() { body.scrollTop = body.scrollHeight; }
  function disableChips() { body.querySelectorAll(".chips button").forEach(function (b) { b.disabled = true; }); }

  /* 回覆裡的圖片標記 [[img:網址|說明]]（還原對話時用）→ 圖片清單；只接受 https 網址 */
  function extractImages(text) {
    var imgs = [];
    var clean = String(text).replace(/\[\[img:([^|\]]+)\|?([^\]]*)\]\]/g, function (_, u, c) {
      if (/^https:\/\//.test(u)) imgs.push({ url: u, caption: c });
      return "";
    }).replace(/\n{3,}/g, "\n\n").trim();
    return { text: clean, images: imgs };
  }

  function addImages(bubble, images) {
    var seen = {};
    (images || []).forEach(function (im) {
      if (!im || !/^https:\/\//.test(im.url) || seen[im.url]) return;
      seen[im.url] = 1;
      var img = document.createElement("img");
      img.src = im.url; img.alt = im.caption || "圖片"; img.loading = "lazy";
      img.onclick = function () { window.open(im.url, "_blank", "noopener"); };
      img.onload = scrollDown;
      bubble.appendChild(img);
      if (im.caption) { var cp = document.createElement("div"); cp.className = "cap"; cp.textContent = im.caption; bubble.appendChild(cp); }
    });
  }

  function add(kind, text, opts) {
    opts = opts || {};
    if (kind === "me") hasChat = true; // 這一段對話訪客說過話：關閉視窗時要結束這一段
    var pics = opts.images || [];
    if (kind === "ai") { var ex = extractImages(text); text = ex.text; pics = pics.concat(ex.images); }
    disableChips(); // 只有最新一則的按鈕能按
    var row = document.createElement("div");
    row.className = "row " + (kind === "me" ? "me" : kind === "err" ? "err" : "ai");
    var col = document.createElement("div");
    col.className = "col";
    if (opts.who) { var w = document.createElement("div"); w.className = "who"; w.textContent = opts.who; col.appendChild(w); }
    var b = document.createElement("div");
    b.className = "bub";
    linkify(b, text);
    addImages(b, pics);
    if (!b.firstChild) b.textContent = "……";
    col.appendChild(b);
    // 每則客服回覆下方都有「轉真人」按鈕（專人的回覆、錯誤訊息、已經轉真人的那則不用）
    if (kind === "ai" && !opts.who && !opts.noHand && cfg && cfg.handoffButton !== false) {
      var hd = document.createElement("div"); hd.className = "hand";
      var hb = document.createElement("button"); hb.type = "button"; hb.textContent = cfg.handoffLabel || "🙋 轉真人";
      hb.onclick = function () { human(); };
      hd.appendChild(hb); col.appendChild(hd);
    }
    row.appendChild(col);
    body.appendChild(row);
    if ((opts.choices && opts.choices.length) || opts.quick || opts.more) chips(opts.choices || [], col, opts.quick, opts.more ? text : null);
    scrollDown();
    return row;
  }

  /* 選項按鈕；quick = true 時後面再接「轉真人客服 / 找相機 / 找鏡頭」快捷按鈕（打招呼、不確定時） */
  function chips(choices, after, quick, moreCtx) {
    var box = document.createElement("div");
    box.className = "chips";
    box.style.marginTop = "6px";
    if (moreCtx) { // 選型計算出結果後：「看更多」→ 請訪客留下資料，專人再提供更多適合的方案
      var mb = document.createElement("button");
      mb.type = "button"; mb.className = "more"; mb.textContent = "🔎 看更多";
      mb.onclick = function () { contactCard({ more: true, ctx: moreCtx }); };
      box.appendChild(mb);
    }
    choices.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = c;
      b.onclick = function () { send(c); };
      box.appendChild(b);
    });
    if (quick) {
      [
        { label: "🙋 轉真人客服", run: function () { human(); } },
        { label: "📷 找相機", run: function () { findForm("camera"); } },
        { label: "🔍 找鏡頭", run: function () { findForm("lens"); } },
      ].forEach(function (q) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "qa"; b.textContent = q.label;
        b.onclick = q.run;
        box.appendChild(b);
      });
    }
    (after || body).appendChild(box);
  }

  function note(text) {
    var n = document.createElement("div");
    n.className = "note"; n.textContent = text;
    body.appendChild(n); scrollDown();
  }

  function typing() {
    var row = document.createElement("div");
    row.className = "row ai";
    row.innerHTML = '<div class="bub typing" aria-label="客服正在輸入"><i></i><i></i><i></i></div>';
    body.appendChild(row); scrollDown();
    return row;
  }

  function setBusy(on) {
    busy = on;
    sendBtn.disabled = on || !input.value.trim();
    input.placeholder = on ? "客服回覆中…" : (cfg && cfg.placeholder) || "輸入訊息…";
  }

  /* ───────── 載入設定、還原對話 ───────── */
  function applyConfig(c) {
    cfg = c;
    wrap.className = "w " + ((POSITION || c.position) === "left" ? "left" : "right") + (NO_LAUNCHER ? " nolaunch" : "");
    wrap.style.setProperty("--c", c.color);
    // 依背景亮度挑文字顏色
    var n = parseInt(c.color.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    wrap.style.setProperty("--ci", (0.299 * r + 0.587 * g + 0.114 * b) > 170 ? "#111" : "#fff");
    $(".av").textContent = c.avatar || "💬";
    $(".ti b").textContent = c.title;
    $(".ti span").textContent = c.subtitle || "";
    $(".ico").textContent = c.avatar || "💬";
    input.placeholder = c.placeholder || "輸入訊息…";
    panel.setAttribute("aria-label", c.title);
  }

  function welcome() {
    if (welcomed || !cfg || !cfg.welcome) return;
    welcomed = true;
    if (endedNote) { endedNote = false; note("上一段對話已結束，歡迎重新提問"); }
    welcomeRow = add("ai", cfg.welcome.text, { choices: cfg.welcome.choices, quick: true }); // 打招呼：附「轉真人客服 / 找相機 / 找鏡頭」
  }

  function restore() {
    if (loaded) return Promise.resolve();
    loaded = true;
    welcome(); // 先馬上顯示歡迎訊息（預設文字），不用等歷史對話載入；之後若發現有舊對話再把它拿掉
    return api("/messages?visitorId=" + encodeURIComponent(visitor)).then(function (d) {
      if (d.messages && d.messages.length && welcomeRow) {
        if (welcomeRow.parentNode) welcomeRow.parentNode.removeChild(welcomeRow);
        welcomeRow = null;
      }
      (d.messages || []).forEach(function (m) { show(m, false); });
      if (!d.messages || !d.messages.length) welcome(); else welcomed = true;
      if (d.paused) humanWait = true;
      if (d.paused || (d.messages && d.messages.length)) startPolling();
    }).catch(function () { loaded = false; });
  }

  function show(m, live) {
    if (m.id && m.id <= lastId) return;
    if (m.id) lastId = m.id;
    var form = m.role === "human" ? /^\[\[form:(lead|camera|lens)\]\]$/.exec(String(m.text).trim()) : null;
    if (form) { // 小編在後台手動發送的表單
      if (live === true) {
        add("ai", "客服人員請您填寫以下資料，方便為您服務 👇", { who: "客服人員", noHand: true });
        if (form[1] === "lead") contactCard(); else findForm(form[1]);
      }
      return;
    }
    if (m.role === "user") add("me", m.text);
    else add("ai", m.text, { who: m.role === "human" ? "客服人員" : "", choices: m.choices });
  }

  /* ───────── 送出 ───────── */
  function send(text) {
    if (busy) return;
    text = (text == null ? input.value : text).trim();
    if (!text) return;
    input.value = ""; resize();
    add("me", text);
    ask(text);
  }

  function ask(text, silent, isHuman) {
    setBusy(true);
    var t = silent ? null : typing();
    return api("/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitorId: visitor, text: text, human: isHuman === true, kbVisitorId: kbVisitor() || undefined }) })
      .then(function (d) {
        if (t) t.remove();
        if (d.kb === "bound") { store.set(kbKey, visitor); kbShow(); }
        else if (d.kb === "unbound") { store.set(kbKey, ""); kbShow(); }
        if (d.reply) add("ai", d.reply.text, { choices: d.reply.choices, images: d.reply.images, noHand: d.reply.handoffButton === false, quick: d.reply.quickActions === true, more: d.reply.seeMore === true });
        else if (d.paused) note("客服人員處理中，請稍候，回覆會顯示在這裡");
        humanWait = !!d.paused;
        if (isHuman === true || d.paused) handedOff = true; // 轉過真人：關閉視窗前要再提醒一次留資料
        startPolling(); // 訪客說過話後開始輪詢：轉真人後每 2 秒，沒轉則每 10 秒（後台也能直接接手）
        if (d.gate && !silent) contactCard({ gate: d.gate }); // 轉真人前要先留需求與資料（BOT 設定）：送出後才轉真人
        else if (d.askContact && !silent && !store.get(leadKey())) contactCard();
      })
      .catch(function (e) {
        if (t) t.remove();
        var row = add("err", e.message || "系統忙碌中，請稍後再試");
        if (e.status !== 429 && e.status !== 403) {
          var box = document.createElement("div");
          box.className = "chips"; box.style.marginTop = "6px";
          var retry = document.createElement("button");
          retry.type = "button"; retry.textContent = "↻ 再試一次";
          retry.onclick = function () { row.remove(); ask(text, false, isHuman); };
          box.appendChild(retry);
          row.firstChild.appendChild(box);
        }
      })
      .then(function () { setBusy(false); if (isOpen()) input.focus(); });
  }

  /* ───────── 轉真人（回覆下方的按鈕）───────── */
  function human() {
    if (busy) return;
    leaveAsked = false;
    add("me", (cfg && cfg.handoffLabel) || "🙋 轉真人");
    ask("", false, true);
  }

  /* ───────── 找相機 / 找鏡頭：小表單（檢測範圍 FOV、精度、工作距離 WD…），送出後整理成一句話交給客服做選型計算 ───────── */
  var findRow = null;
  function findForm(kind) {
    var lens = kind === "lens";
    if (findRow) { findRow.remove(); findRow = null; }
    var row = document.createElement("div");
    row.className = "row ai";
    var col = document.createElement("div");
    col.className = "col"; col.style.maxWidth = "92%"; col.style.width = "100%";
    var card = document.createElement("form");
    card.className = "card";
    card.innerHTML =
      "<b>" + (lens ? "🔍 找鏡頭" : "📷 找相機") + "</b><p>填寫您的檢測需求，我幫您試算並推薦" + (lens ? "鏡頭" : "相機") + "型號（檢測範圍與精度要填，其他不確定的可以空白）。</p>" +
      '<div class="flab">檢測範圍 FOV（mm）</div>' +
      '<div class="fgrid"><input name="fa" type="number" min="0" step="any" inputmode="decimal" placeholder="長"><span>×</span><input name="fb" type="number" min="0" step="any" inputmode="decimal" placeholder="寬"><span>mm</span></div>' +
      '<div class="flab">最小檢測精度（要抓到多小的缺陷 / 要量到多準）</div>' +
      '<div class="fgrid"><input name="acc" type="number" min="0" step="any" inputmode="decimal" placeholder="例如 10"><select name="unit"><option value="um">µm（微米）</option><option value="mm">mm（毫米）</option></select></div>' +
      '<div class="flab">工作距離 WD（mm）' + (lens ? "：鏡頭到被測物的距離" : "（選填）") + "</div>" +
      '<input name="wd" type="number" min="0" step="any" inputmode="decimal" placeholder="例如 200">' +
      (lens ? '<div class="flab">鏡頭類型</div><select name="lt"><option value="">不限（幫我推薦）</option><option value="FA 定焦鏡頭">FA 定焦鏡頭</option><option value="遠心鏡頭">遠心鏡頭</option></select>' : "") +
      '<div class="flab">其他需求（選填，例如移動速度、曝光、產能）</div>' +
      '<textarea name="note" rows="2" maxlength="200"></textarea>' +
      '<div class="cerr" role="alert"></div>' +
      '<div class="acts"><button type="submit" class="go">送出</button><button type="button" class="skip">取消</button></div>';
    col.appendChild(card); row.appendChild(col); body.appendChild(row); scrollDown();
    findRow = row;
    var err = card.querySelector(".cerr");
    card.querySelector(".skip").onclick = function () { row.remove(); findRow = null; };
    card.onsubmit = function (e) {
      e.preventDefault();
      var f = function (n) { return card.elements[n] ? String(card.elements[n].value).trim() : ""; };
      var pos = function (v) { var n = parseFloat(v); return isFinite(n) && n > 0; };
      if (!pos(f("fa")) || !pos(f("fb"))) { err.textContent = "請填檢測範圍的長與寬（mm，要大於 0）"; return; }
      if (!pos(f("acc"))) { err.textContent = "請填最小檢測精度（要大於 0）"; return; }
      if (f("wd") && !pos(f("wd"))) { err.textContent = "工作距離要是大於 0 的數字"; return; }
      if (busy) { err.textContent = "客服回覆中，請稍後再送出"; return; }
      var text = "我要找" + (lens ? "鏡頭" + (f("lt") ? "（" + f("lt") + "）" : "") : "相機") +
        "。檢測範圍 FOV：" + f("fa") + " × " + f("fb") + " mm；最小檢測精度：" + f("acc") + " " + (f("unit") === "mm" ? "mm" : "µm") +
        (f("wd") ? "；工作距離 WD：" + f("wd") + " mm" : "") + (f("note") ? "；其他需求：" + f("note") : "") +
        "。請幫我做選型計算並推薦" + (lens ? "鏡頭" : "相機") + "型號。";
      row.remove(); findRow = null;
      send(text);
    };
    var first = card.elements.fa; if (first) first.focus();
  }

  /* ───────── 聊了幾段後，請訪客留下聯繫資料（段數在後台「客服設定」；0 = 不問）───────── */
  function leadKey() { return "aoi_lead_" + BOT + "_" + visitor; }
  var cardOpen = false, cardRow = null;
  function contactCard(opt) {
    opt = opt || {};
    if (cardOpen && cardRow) { cardRow.remove(); cardOpen = false; } // 客服又發了新表單：關掉前一張，開新的
    if (cardOpen) return;
    if (opt.more && store.get(leadKey())) { add("ai", "您已經留下聯繫資料了，專人會依您的需求提供更多適合的方案 🙏", { noHand: true }); return; }
    cardOpen = true;
    if (!opt.more && !opt.start) disableChips(); // 「看更多」與打招呼的按鈕留著，填到一半取消還可以再按
    var row = document.createElement("div");
    row.className = "row ai";
    var col = document.createElement("div");
    col.className = "col"; col.style.maxWidth = "92%"; col.style.width = "100%";
    var card = document.createElement("form");
    card.className = "card";
    var g = opt.gate || null; // 轉真人前的表單：哪些欄位必填照 BOT 設定
    var req = function (on, label) { return label + (on ? "（必填）" : ""); };
    card.innerHTML =
      (g
        ? "<b>🙋 轉接專人前，請先留下需求與聯絡方式</b><p>送出後馬上幫您轉接，專人看到需求就能直接協助您。</p>"
        : opt.start
        ? "<b>📇 開始前，請先留下公司與聯絡方式</b><p>專人可以更快協助您；也可以按「稍後再說」直接提問。</p>"
        : opt.more
        ? "<b>🔎 想看更多適合的方案？</b><p>留下聯繫資料，專人會依您剛才的需求整理更多型號與建議，主動與您聯繫。</p>"
        : "<b>📇 方便留下聯繫資料嗎？</b><p>之後有新的資訊或需要進一步討論，專人可以主動聯繫您。</p>") +
      (g ? '<textarea name="note" rows="3" maxlength="300" placeholder="' + req(g.need, "您的需求：想詢問的產品、檢測物件或問題") + '"></textarea>' : "") +
      '<input name="name" placeholder="' + req(g && g.name, "姓名") + '" maxlength="40" autocomplete="name">' +
      '<input name="company" placeholder="' + req(g && g.company, "公司") + '" maxlength="60" autocomplete="organization">' +
      '<input name="phone" placeholder="電話（電話或 Email 擇一必填）" maxlength="30" autocomplete="tel" inputmode="tel">' +
      '<input name="email" placeholder="Email" maxlength="80" autocomplete="email" inputmode="email">' +
      (g ? "" : '<textarea name="note" rows="2" maxlength="300" placeholder="想了解什麼（選填）"></textarea>') +
      '<div class="cerr" role="alert"></div>' +
      '<div class="acts"><button type="submit" class="go">' + (g ? "送出並轉接專人" : "送出") + '</button><button type="button" class="skip">' + (g ? "取消" : "稍後再說") + "</button></div>";
    col.appendChild(card); row.appendChild(col); body.appendChild(row); cardRow = row; scrollDown();
    var err = card.querySelector(".cerr"), go = card.querySelector(".go");
    // 「看更多」：備註前面自動帶上剛才的選型結果摘要，專人不用再問一次需求（後端備註上限 300 字）
    var leadNote = function (n) {
      if (!opt.more) return n;
      var head = "[選型看更多] " + String(opt.ctx || "").replace(/\s+/g, " ").slice(0, 200);
      return n ? (head + " ／ " + n).slice(0, 300) : head;
    };
    card.querySelector(".skip").onclick = function () { row.remove(); cardOpen = false; };
    card.onsubmit = function (e) {
      e.preventDefault();
      var f = function (n) { return card.elements[n].value.trim(); };
      if (g && g.need && !f("note")) { err.textContent = "請填寫您的需求，專人才能直接協助您"; return; }
      if (g && g.name && !f("name")) { err.textContent = "請填寫您的姓名"; return; }
      if (g && g.company && !f("company")) { err.textContent = "請填寫公司名稱"; return; }
      if (!f("phone") && !f("email")) { err.textContent = "請至少留下電話或 Email，專人才能聯繫您"; return; }
      if (g && busy) { err.textContent = "客服回覆中，請稍後再送出"; return; }
      err.textContent = ""; go.disabled = true;
      api("/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitorId: visitor, name: f("name"), company: f("company"), phone: f("phone"), email: f("email"), note: leadNote(f("note")), gate: !!g }) })
        .then(function () {
          store.set(leadKey(), "1"); row.remove(); cardOpen = false;
          if (g) { note("已收到您的資料，正在幫您轉接專人…"); ask("", false, true); return; } // 資料留好了：這時才真正轉真人
          add("ai", "謝謝您！已收到您的聯繫資料，專人會盡快與您聯繫 🙏", { noHand: true });
        })
        .catch(function (e2) { go.disabled = false; err.textContent = e2.message || "送出失敗，請稍後再試"; });
    };
  }

  /* ───────── 小編接手後，輪詢小編的回覆 ───────── */
  var slowTick = 0;
  function startPolling() {
    pollSince = Date.now(); // 有新的互動就重新計時
    if (pollTimer) return;
    pollTimer = setInterval(function () {
      if (Date.now() - pollSince > POLL_MAX_MS) return stopPolling();
      if (document.hidden) return;
      if (!humanWait && ++slowTick % 5) return; // 還沒轉真人：每 10 秒才問一次（小編可能從後台直接接手）
      api("/messages?visitorId=" + encodeURIComponent(visitor) + "&after=" + lastId).then(function (d) {
        var fresh = (d.messages || []).filter(function (m) { return m.role === "human" && m.id > lastId; }); // 只顯示專人的回覆（機器人的回覆已經在畫面上了）
        fresh.forEach(function (m) { show(m, true); pollSince = Date.now(); if (!isOpen()) { unread++; badge.textContent = unread; badge.classList.add("on"); } });
        humanWait = !!d.paused;
      }).catch(function () { /* 下次再試 */ });
    }, POLL_MS);
  }
  function stopPolling() { clearInterval(pollTimer); pollTimer = null; }

  /* ───────── 開關 ───────── */
  function isOpen() { return panel.classList.contains("open"); }
  function open() {
    panel.classList.add("open"); wrap.classList.add("open-m");
    panel.setAttribute("aria-hidden", "false"); launch.setAttribute("aria-expanded", "true");
    unread = 0; badge.classList.remove("on");
    try { window.dispatchEvent(new CustomEvent("aoichat:open")); } catch (e) { /* 舊瀏覽器略過 */ }
    restore().then(function () {
      // 一打開視窗就跳出「公司與聯繫資料」表單（還沒留過資料才跳；已有別的表單在畫面上就不重複；後台 formOnOpen:false 可關）
      if (cfg && cfg.formOnOpen !== false && !store.get(leadKey()) && !cardOpen) contactCard({ start: true });
      setTimeout(function () { var c = cardRow && cardRow.querySelector('input[name="company"]'); (cardOpen && c ? c : input).focus(); }, 120);
      scrollDown();
    });
  }
  /* 轉真人後、還沒留聯繫資料就要關閉視窗：先再問一次要不要留下資料（文字與按鈕在後台「客服設定」可改；每次轉真人只問一次） */
  function askLeave() {
    leaveAsked = true;
    var L = (cfg && cfg.leave) || {};
    var row = add("ai", L.text || "您還沒有留下聯絡方式，專員可能無法主動聯繫您。離開前要不要留下資料？", { noHand: true });
    var box = document.createElement("div");
    box.className = "chips"; box.style.marginTop = "6px";
    var mk = function (label, fn) { var b = document.createElement("button"); b.type = "button"; b.textContent = label; b.onclick = fn; box.appendChild(b); };
    mk(L.yes || "📇 留下資料", function () { box.remove(); contactCard(); });
    mk(L.no || "不用了，離開", function () { box.remove(); close(true); });
    row.firstChild.appendChild(box);
    scrollDown();
  }
  function close(force) {
    if (force !== true && handedOff && !leaveAsked && !store.get(leadKey()) && isOpen()) { askLeave(); return; }
    panel.classList.remove("open"); wrap.classList.remove("open-m");
    panel.setAttribute("aria-hidden", "true"); launch.setAttribute("aria-expanded", "false");
    try { window.dispatchEvent(new CustomEvent("aoichat:close")); } catch (e) { /* 舊瀏覽器略過 */ }
    endChat();
    if (!humanWait) stopPolling();
  }
  /* 訪客關閉視窗 = 這一段對話結束：通知後台（記一筆「客人關閉聊天室」，之前的紀錄都留著），下次打開是全新的一段。
     沒說過話 / 客服正在回覆 / 專人接手中（還在等專人回覆）時只是收起視窗，不結束對話。 */
  function endChat() {
    if (!hasChat || busy || humanWait) return;
    hasChat = false;
    try {
      fetch(API + "/close", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitorId: visitor }) }).catch(function () { /* 關閉通知失敗不影響訪客 */ });
    } catch (e) { /* 舊瀏覽器略過 */ }
    body.innerHTML = ""; lastId = 0; welcomed = false; welcomeRow = null; loaded = false; cardOpen = false; endedNote = true;
  }
  function toggle() { isOpen() ? close() : open(); }

  function resize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 110) + "px"; }

  function newChat() {
    if (busy) return;
    stopPolling();
    body.innerHTML = ""; lastId = 0; welcomed = false;
    ask("重新開始", true).then(function () { body.innerHTML = ""; lastId = 0; welcomed = false; welcome(); });
  }

  launch.onclick = toggle;
  /* 轉真人後還沒留資料就直接關掉整個網頁：瀏覽器會跳出「確定要離開？」的提醒（瀏覽器規定不能自訂文字） */
  window.addEventListener("beforeunload", function (e) { if (handedOff && !store.get(leadKey()) && isOpen()) { e.preventDefault(); e.returnValue = ""; } });
  $(".x").onclick = close;
  $(".reset").onclick = newChat;
  sendBtn.onclick = function () { send(); };

  /* ───────── 知識投稿（綁定過的同事才看得到 📎）───────── */
  function kbShow() { kbBtn.classList.toggle("on", !!kbVisitor()); }
  kbShow();
  kbBtn.onclick = function () { if (!busy) kbIn.click(); };
  kbIn.onchange = function () {
    var f = kbIn.files && kbIn.files[0];
    kbIn.value = "";
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) { add("err", "檔案太大了（這裡上限 3MB，大檔請到網站「知識投稿」頁上傳）"); return; }
    add("me", "📎 " + f.name);
    setBusy(true);
    var t = typing();
    new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).replace(/^data:[^,]*,/, "")); }; r.onerror = function () { rej(new Error("讀不到這個檔案")); }; r.readAsDataURL(f); })
      .then(function (b64) { return api("/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitorId: kbVisitor() || visitor, fileBase64: b64, fileName: f.name }) }); })
      .then(function (d) { t.remove(); add("ai", d.reply || "已收到", { noHand: true }); })
      .catch(function (e) { t.remove(); add("err", e.message || "投稿失敗，請稍後再試"); })
      .then(function () { setBusy(false); });
  };
  input.addEventListener("input", function () { resize(); sendBtn.disabled = busy || !input.value.trim(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
  });
  root.addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen()) close(); });

  function afterReady(fn) { ready.then(function (ok) { if (ok) fn(); }); }
  window.AoiChat = {
    ready: ready,
    open: function () { afterReady(open); },
    close: close,
    toggle: function () { afterReady(toggle); },
    ask: function (t) { afterReady(function () { open(); restore().then(function () { add("me", t); ask(t); }); }); },
    contact: function () { afterReady(function () { open(); restore().then(function () { contactCard(); }); }); },
    human: function () { afterReady(function () { open(); restore().then(human); }); },
    findCamera: function () { afterReady(function () { open(); restore().then(function () { findForm("camera"); }); }); },
    findLens: function () { afterReady(function () { open(); restore().then(function () { findForm("lens"); }); }); },
  };

  /* ───────── 啟動 ───────── */
  function isReload() {
    try {
      var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (nav) return nav.type === "reload";
      return !!(performance.navigation && performance.navigation.type === 1);
    } catch (e) { return false; }
  }

  /* ───────── 網站流量：每個頁面載入回報一次，之後（頁面看不到時不計） ───────── */
  function trackVisit() {
    try {
      var akey = "aoi_av_" + BOT;
      var av = store.get(akey);
      if (!av || !/^[A-Za-z0-9_-]{16,64}$/.test(av)) { av = uuid(); store.set(akey, av); }
      var vid = uuid().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24);
      var send = function () {
        fetch(API + "/messages", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ visitorId: av, visitId: vid, page: location.pathname + (location.hash || ""), ref: document.referrer ? new URL(document.referrer).hostname : "" }) }).catch(function () { /* 流量回報失敗不影響訪客 */ });
      };
      send(); // 進站記一次
      document.addEventListener("visibilitychange", function () { if (document.hidden) send(); }); // 離開 / 切走分頁再記一次，用來算停留時間
      window.addEventListener("pagehide", send);
    } catch (e) { /* 略過 */ }
  }

  api("/config").then(function (c) {
    // 後台勾選「F5 重新整理就重新開始」（預設開）：這次載入是重新整理 → 換一組新的訪客編號 = 全新對話
    if (c.resetOnReload !== false && isReload()) { visitor = uuid(); store.set(vkey, visitor); }
    applyConfig(c);
    if (c.trackTraffic === true) trackVisit(); // 網站流量擷取：後台「網站客服視窗」勾選才開始（預設關閉）
    (document.body || document.documentElement).appendChild(host);
    readyDone(true);
    if (script.dataset.open === "true") open();
    else if (c.autoOpen && !store.get("aoi_auto_" + BOT)) {
      setTimeout(function () { if (!isOpen()) { open(); store.set("aoi_auto_" + BOT, "1"); } }, 3000);
    }
  }).catch(function (e) { readyDone(false); console.warn("[AOI] 客服視窗未啟用：" + e.message); });
})();
