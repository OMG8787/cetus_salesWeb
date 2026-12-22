// API 手冊「依工作複製的提示詞」附帶的前端 UI（給同事的 Muse 建 Space 用）。
// 每個工作一筆：key = TASK_PROMPTS 的 id；guide = 「前端 UI」說明；html = 完整單檔 HTML。
// 之後要幫其他工作加 UI，就在這裡加一筆（api.js 會自動接在那段提示詞最後）。
// html 用 String.raw：裡面的正規式反斜線（\. \r\n）才不會被吃掉；內容不可出現反引號與 ${。
const TASK_UI = {
  kb: {
    guide: `前端 UI（用最後附的完整 HTML 程式碼做成 Space，不要自己加功能或欄位）：
- UI 只供我跟你互動，功能只有 AI 助理客服 RAG 投稿。大字、步驟清楚、按鈕少。
- 畫面只負責填欄位、按送出；不放 API 金鑰、不自己呼叫 API。送出區不要標題，直接一個「送出」按鈕。
- 欄位：文件名稱、上傳 .txt/.md/.csv/.json/.html/.pdf、內容、切段方式、大分類、主題、附圖（最多 6 張＋說明）、備註、關鍵字、給誰看。文字檔在畫面讀進內容欄；PDF 和圖片原檔請我另外上傳到聊天給你讀，不要假裝已讀取。
- 切段預設 AI 拆／解析；固定字數切段只是次要選項，我主動切換才顯示每段／重疊欄位與預覽。
- 給誰看預設只勾小助手 staff；對外客服 cs 不預勾，勾了要提醒對外客人看得到、確認沒有價格、客戶資料或內部資訊。
- 按送出先跳確認摘要；確認後畫面大字顯示「✅ 已送出」，把整理好的請求複製並提醒我貼到聊天給你完成投稿，同時提醒：需要等管理員同意，該文件才會正式進入資料庫，同意前 AI 助理客服還查不到。
- 程式碼保留 window.sendToMuse(請求) 接口：畫面能直接叫你時就交給你送 API 並把回應交回畫面；不能時走複製貼上，我把請求貼給你。
- 你收到畫面請求後照上面步驟處理：aiSplit=true 時你讀完整 content 自己切成每段 300～800 字的 chunks；bigCategory、topic 先用 botKbList 對照現有名稱；notes 放 kbSubmit 的 notes（300 字內）；keywords 放 tags（字串，逗號分隔，200 字內）。
- 附圖：畫面請求的 images 只有 fileName 與 description，沒有圖片本身，要等我把圖片原檔上傳到聊天。每張圖先呼叫 kbImageUpload { filename, mimeType（image/jpeg、image/png、image/webp、image/gif）, base64（原檔 base64，不含 data:image/…;base64, 前綴；先縮到 1600px 以內，上限 8MB）}，圖片會存到公司 Google 雲端硬碟「AOI機器人圖片」資料夾；拿回傳的 id，跟畫面的 description 組成 kbSubmit 的 images = [{ id, caption: description（60 字內）}]，最多 6 張。全部圖片上傳成功後才呼叫 kbSubmit；我還沒上傳某張圖，就先問我要不要補、或先不帶那張送出。kbImageUpload 回「沒有開放投稿附圖」就告訴我，不帶圖片照樣投稿。
- 其他參數照 apiCatalog 裡 kbSubmit 的 desc 與 example，不要自己猜，不確定先問我。`,
    html: String.raw`<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI 助理客服 RAG 投稿畫面</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 20px 16px 48px; font-family: "Microsoft JhengHei", "PingFang TC", sans-serif; font-size: 19px; line-height: 1.65; color: #1c2430; background: #f4f6f9; }
  main { max-width: 920px; margin: 0 auto; }
  h1 { font-size: 30px; margin: 8px 0 18px; }
  h2 { font-size: 22px; margin: 0 0 12px; }
  .card { background: #fff; border-radius: 14px; padding: 20px; margin-bottom: 16px; box-shadow: 0 1px 5px rgba(0,0,0,.08); }
  .field { margin: 14px 0; }
  label.title { display: block; font-weight: 700; margin-bottom: 6px; }
  .hint { color: #5b6675; font-size: 17px; margin: 6px 0; }
  input[type="text"], input[type="number"], textarea { width: 100%; font-size: 19px; line-height: 1.5; padding: 11px 12px; border: 1px solid #aeb8c4; border-radius: 9px; background: #fff; }
  textarea { min-height: 220px; resize: vertical; }
  .row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  @media (max-width: 640px) { .row { grid-template-columns: 1fr; } }
  button { font-size: 20px; padding: 11px 22px; border: 0; border-radius: 10px; background: #2456a6; color: #fff; cursor: pointer; }
  button.secondary { background: #e7edf5; color: #1c3f74; }
  button:disabled { background: #9aa5b1; cursor: wait; }
  #send { width: 100%; font-size: 24px; padding: 16px; font-weight: 700; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .chip { font-size: 17px; padding: 6px 12px; border-radius: 999px; background: #eef3fa; color: #1c3f74; border: 1px solid #c3d2e8; }
  .choice { display: block; margin: 10px 0; font-size: 20px; }
  .choice input { width: 22px; height: 22px; vertical-align: -3px; margin-right: 8px; }
  .warn { display: none; background: #fff3e0; border: 1px solid #e0a23c; color: #7a4b00; border-radius: 10px; padding: 12px 14px; margin-top: 10px; font-weight: 700; }
  .error { display: none; background: #fdecea; border: 1px solid #d66; color: #8f1d1d; border-radius: 10px; padding: 12px 14px; margin: 14px 0; font-weight: 700; white-space: pre-wrap; }
  .result { display: none; border-radius: 12px; padding: 18px; margin-top: 16px; }
  .result.ok { display: block; background: #e8f6ec; border: 1px solid #58a06b; }
  .result.bad { display: block; background: #fdecea; border: 1px solid #d66; color: #8f1d1d; }
  .result .big { font-size: 28px; font-weight: 800; margin-bottom: 8px; }
  .result .remind { font-size: 21px; font-weight: 700; }
  pre { white-space: pre-wrap; word-break: break-word; background: #f0f2f5; border-radius: 9px; padding: 12px; font-size: 14px; max-height: 360px; overflow: auto; }
  .chunk { border: 1px solid #d5dce5; border-radius: 10px; padding: 12px 14px; margin: 10px 0; }
  .chunk b { display: block; margin-bottom: 4px; }
  .images { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; margin-top: 12px; }
  .image-item { border: 1px solid #d5dce5; border-radius: 10px; padding: 10px; }
  .image-item img { width: 100%; height: 130px; object-fit: contain; background: #f4f6f9; border-radius: 7px; }
  .image-item .name { font-size: 15px; word-break: break-all; margin: 7px 0; }
  .image-item input { font-size: 17px; }
  .image-item button { font-size: 16px; padding: 6px 12px; margin-top: 8px; }
  dialog { border: 0; border-radius: 16px; padding: 24px; max-width: min(620px, 92vw); font-size: 19px; line-height: 1.65; }
  dialog::backdrop { background: rgba(0,0,0,.45); }
  dialog .actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; flex-wrap: wrap; }
  .hidden { display: none !important; }
</style>
</head>
<body>
<main>
  <h1>AI 助理客服 RAG 投稿</h1>

  <section class="card">
    <h2>文件內容</h2>
    <div class="field">
      <label class="title" for="title">文件名稱</label>
      <input id="title" type="text" placeholder="例如：保存與退換貨說明">
    </div>
    <div class="field">
      <button type="button" class="secondary" id="fileBtn">上傳 .txt / .md / .csv / .json / .html / .pdf</button>
      <input id="file" type="file" accept=".txt,.md,.csv,.json,.html,.pdf" class="hidden">
      <p class="hint" id="fileHint">文字檔會直接讀進下面的內容欄。PDF 請直接上傳到聊天給 Muse 讀取。</p>
    </div>
    <div class="field">
      <label class="title" for="content">內容</label>
      <textarea id="content" placeholder="可以直接貼上；長文件會自動切成多段，方便查找"></textarea>
      <p class="hint"><span id="count">0</span> 字</p>
    </div>
  </section>

  <section class="card">
    <h2>切段方式</h2>
    <label class="choice">
      <input type="radio" name="splitMode" value="ai" checked>
      <b>AI 拆／解析（預設）</b>：先讀過整份文件，依主題分段，並幫每段下小標
    </label>
    <label class="choice">
      <input type="radio" name="splitMode" value="fixed">
      改用固定字數切段
    </label>
    <div id="fixedBox" class="hidden">
      <div class="row">
        <div class="field">
          <label class="title" for="chunkSize">每段字數</label>
          <input id="chunkSize" type="number" value="500" min="50" step="50">
        </div>
        <div class="field">
          <label class="title" for="overlap">重疊字數</label>
          <input id="overlap" type="number" value="100" min="0" step="10">
        </div>
      </div>
      <p class="hint">會盡量在段落或句號切開。段數越多找得越準，但算向量要比較久。</p>
      <button type="button" class="secondary" id="previewBtn">預覽切段</button>
      <div id="preview"></div>
    </div>
  </section>

  <section class="card">
    <h2>分類與附圖</h2>
    <div class="row">
      <div class="field">
        <label class="title" for="bigCategory">大分類（選填）</label>
        <input id="bigCategory" type="text" placeholder="例如：配送、保存、產品">
        <div class="chips" id="categoryChips"></div>
      </div>
      <div class="field">
        <label class="title" for="topic">主題（選填，比大分類再細一層）</label>
        <input id="topic" type="text" placeholder="例如：宅配">
        <div class="chips" id="topicChips"></div>
      </div>
    </div>
    <p class="hint">優先沿用現有分類；輸入新分類或新主題時，Muse 送出前會再跟你確認。</p>
    <div class="field">
      <label class="title">附圖（選填，最多 6 張）</label>
      <p class="hint">架構圖、示意圖、接線圖…客人問到相關問題時，機器人可以直接把圖傳給他。圖片存在公司的 Google 雲端硬碟（「AOI機器人圖片」資料夾，設為知道連結的人可檢視），說明請寫清楚這張圖是什麼，機器人靠說明判斷什麼時候要傳。文件型的項目，圖片會掛在每一一段上。</p>
      <button type="button" class="secondary" id="imageBtn">上傳圖片</button>
      <input id="images" type="file" accept="image/*" multiple class="hidden">
      <div class="images" id="imageList"></div>
      <p class="hint">這個畫面只會記錄圖片檔名與說明；圖片原檔請另外上傳到聊天給 Muse。</p>
    </div>
    <div class="field">
      <label class="title" for="notes">備註（寫給 AI 看的提示，選填；客人看不到）</label>
      <input id="notes" type="text" placeholder="例如：客人問運送、寄送、到貨時使用">
    </div>
    <div class="field">
      <label class="title" for="keywords">關鍵字（選填，空白分隔；幫助找到這筆）</label>
      <input id="keywords" type="text" placeholder="例如：運費 宅配 冷凍">
    </div>
  </section>

  <section class="card">
    <h2>給誰看</h2>
    <label class="choice"><input type="checkbox" id="audStaff" checked>小助手（員工 LINE、網站右下角）</label>
    <label class="choice"><input type="checkbox" id="audCs">對外客服</label>
    <div class="warn" id="csWarn">對外客人看得到，請確認內容沒有價格、客戶資料或內部資訊。</div>
  </section>

  <div class="error" id="error"></div>
  <button type="button" id="send">送出</button>
  <div class="result" id="result"></div>
</main>

<dialog id="confirmDialog">
  <h2>確認送出</h2>
  <div id="confirmBody"></div>
  <p><b>提醒：需要等管理員同意，該文件才會正式進入資料庫。</b></p>
  <div class="actions">
    <button type="button" class="secondary" id="cancelBtn">取消</button>
    <button type="button" id="confirmBtn">確定送出</button>
  </div>
</dialog>

<script>
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  };

  // 現有分類（2026-12-21 用 botKbList 查得；使用前請 Muse 再查一次現況）
  var CATEGORIES = ["公司資訊", "產品選擇詢問", "機械運動控制類別", "光源挑選", "量測相關設備"];
  var TOPICS = ["磁力尺_控制器、顯示板", "機械運動控制", "高反射物件檢測", "產品販售"];

  function addChips(boxId, inputId, values) {
    var box = $(boxId);
    values.forEach(function (value) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = value;
      b.addEventListener("click", function () { $(inputId).value = value; });
      box.appendChild(b);
    });
  }
  addChips("categoryChips", "bigCategory", CATEGORIES);
  addChips("topicChips", "topic", TOPICS);

  $("content").addEventListener("input", function () {
    $("count").textContent = String($("content").value.length);
  });

  $("fileBtn").addEventListener("click", function () { $("file").click(); });
  $("file").addEventListener("change", function () {
    var file = $("file").files && $("file").files[0];
    if (!file) return;
    if (/\.pdf$/i.test(file.name)) {
      $("fileHint").textContent = "PDF 請直接上傳到聊天給 Muse 讀取，這個畫面不會假裝已讀取。";
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      $("content").value = String(reader.result || "");
      $("count").textContent = String($("content").value.length);
      if (!$("title").value.trim()) $("title").value = file.name.replace(/\.[^.]+$/, "");
      $("fileHint").textContent = "已讀入：" + file.name;
    };
    reader.onerror = function () {
      $("fileHint").textContent = "讀不到這個檔案，請把檔案上傳到聊天給 Muse。";
    };
    reader.readAsText(file, "UTF-8");
  });

  function splitMode() {
    var checked = document.querySelector('input[name="splitMode"]:checked');
    return checked ? checked.value : "ai";
  }
  function refreshSplitMode() {
    $("fixedBox").classList.toggle("hidden", splitMode() !== "fixed");
  }
  document.querySelectorAll('input[name="splitMode"]').forEach(function (el) {
    el.addEventListener("change", refreshSplitMode);
  });
  refreshSplitMode();

  function chunkTitle(text, index) {
    var lines = text.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var first = lines.length ? lines[0].replace(/^#+\s*/, "") : "";
    return first ? first.slice(0, 40) : "第 " + (index + 1) + " 段";
  }

  function fixedChunks(content, size, overlap) {
    size = Math.max(50, Number(size) || 500);
    overlap = Math.min(Math.max(0, Number(overlap) || 0), size - 1);
    var chunks = [];
    var start = 0;
    while (start < content.length) {
      var end = Math.min(content.length, start + size);
      if (end < content.length) {
        var windowText = content.slice(start, end);
        var cut = Math.max(windowText.lastIndexOf("\n\n"), windowText.lastIndexOf("。"), windowText.lastIndexOf("\n"));
        if (cut > size * 0.55) end = start + cut + 1;
      }
      var text = content.slice(start, end).trim();
      if (text) chunks.push({ title: chunkTitle(text, chunks.length), content: text });
      if (end >= content.length) break;
      start = Math.max(start + 1, end - overlap);
    }
    return chunks;
  }

  $("previewBtn").addEventListener("click", function () {
    var content = $("content").value.trim();
    if (!content) {
      $("preview").innerHTML = '<p class="hint">先填內容，才能預覽切段。</p>';
      return;
    }
    var chunks = fixedChunks(content, $("chunkSize").value, $("overlap").value);
    $("preview").innerHTML =
      '<p class="hint">共 ' + chunks.length + ' 段</p>' +
      chunks.map(function (c, i) {
        return '<div class="chunk"><b>' + (i + 1) + ". " + esc(c.title) + "</b>" +
          esc(c.content.slice(0, 220)) + (c.content.length > 220 ? "…" : "") + "</div>";
      }).join("");
  });

  var imageItems = [];
  $("imageBtn").addEventListener("click", function () { $("images").click(); });
  $("images").addEventListener("change", function () {
    var files = Array.prototype.slice.call($("images").files || []);
    files.forEach(function (file) {
      if (imageItems.length >= 6) return;
      imageItems.push({ fileName: file.name, description: "", url: URL.createObjectURL(file) });
    });
    renderImages();
    $("images").value = "";
  });

  function renderImages() {
    var box = $("imageList");
    box.innerHTML = "";
    imageItems.forEach(function (item, index) {
      var div = document.createElement("div");
      div.className = "image-item";
      div.innerHTML =
        '<img alt="">' +
        '<div class="name"></div>' +
        '<input type="text" placeholder="圖片說明，例如：系統架構圖">' +
        '<button type="button" class="secondary">移除</button>';
      div.querySelector("img").src = item.url;
      div.querySelector(".name").textContent = item.fileName;
      var input = div.querySelector("input");
      input.value = item.description;
      input.addEventListener("input", function () { item.description = input.value; });
      div.querySelector("button").addEventListener("click", function () {
        URL.revokeObjectURL(item.url);
        imageItems.splice(index, 1);
        renderImages();
      });
      box.appendChild(div);
    });
  }

  $("audCs").addEventListener("change", function () {
    $("csWarn").style.display = $("audCs").checked ? "block" : "none";
  });

  function showError(message) {
    var box = $("error");
    box.textContent = message || "";
    box.style.display = message ? "block" : "none";
    if (message) box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function buildRequest() {
    var title = $("title").value.trim();
    var content = $("content").value.trim();
    var audience = [];
    if ($("audStaff").checked) audience.push("staff");
    if ($("audCs").checked) audience.push("cs");
    var problems = [];
    if (!title) problems.push("文件名稱還沒填");
    if (!content) problems.push("內容還沒填");
    if (!audience.length) problems.push("給誰看至少要勾一個");
    if (problems.length) {
      showError(problems.join("\n"));
      return null;
    }
    showError("");
    var mode = splitMode();
    var request = {
      action: "kbSubmit",
      title: title,
      audience: audience,
      aiSplit: mode === "ai",
      content: content
    };
    var bigCategory = $("bigCategory").value.trim();
    var topic = $("topic").value.trim();
    var notes = $("notes").value.trim();
    var keywords = $("keywords").value.trim();
    if (bigCategory) request.bigCategory = bigCategory;
    if (topic) request.topic = topic;
    if (notes) request.notes = notes;
    if (keywords) request.keywords = keywords;
    if (imageItems.length) {
      request.images = imageItems.map(function (item) {
        return { fileName: item.fileName, description: item.description.trim() };
      });
    }
    if (mode === "fixed") {
      request.chunkSize = Number($("chunkSize").value) || 500;
      request.overlap = Number($("overlap").value) || 0;
      request.chunks = fixedChunks(content, request.chunkSize, request.overlap);
    }
    return request;
  }

  var pendingRequest = null;

  $("send").addEventListener("click", function () {
    var request = buildRequest();
    if (!request) return;
    pendingRequest = request;
    var audienceText = request.audience.map(function (a) {
      return a === "cs" ? "對外客服（客人看得到）" : "小助手";
    }).join("、");
    $("confirmBody").innerHTML =
      "<p>文件名稱：" + esc(request.title) + "</p>" +
      "<p>內容：" + request.content.length + " 字</p>" +
      "<p>切段方式：" + (request.aiSplit ? "AI 拆／解析" : "固定字數切段，共 " + request.chunks.length + " 段") + "</p>" +
      "<p>大分類：" + esc(request.bigCategory || "（未填）") + "　主題：" + esc(request.topic || "（未填）") + "</p>" +
      "<p>給誰看：" + esc(audienceText) + "</p>" +
      "<p>附圖：" + (request.images ? request.images.length : 0) + " 張</p>" +
      (request.keywords ? "<p>關鍵字：" + esc(request.keywords) + "</p>" : "");
    $("confirmDialog").showModal();
  });

  $("cancelBtn").addEventListener("click", function () {
    $("confirmDialog").close();
    pendingRequest = null;
  });

  function showSent(request, copied) {
    var box = $("result");
    box.className = "result ok";
    box.innerHTML =
      '<div class="big">✅ 已送出</div>' +
      (copied
        ? "<p>已複製，請貼到聊天裡給 Muse 完成投稿。</p>"
        : "<p>請把下面的內容貼到聊天裡給 Muse 完成投稿。</p>") +
      (request.images && request.images.length
        ? "<p>有附圖：請把圖片原檔也上傳到聊天給 Muse。</p>" : "") +
      '<p class="remind">需要等管理員同意，該文件才會正式進入資料庫；管理員同意前，AI 助理客服還查不到這份文件。</p>' +
      "<details><summary>整理好的請求</summary><pre>" +
      esc(JSON.stringify(request, null, 2)) + "</pre></details>";
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function showFailed(message) {
    var box = $("result");
    box.className = "result bad";
    box.innerHTML = '<div class="big">沒有成功</div><p>' + esc(message) + "</p>";
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $("confirmBtn").addEventListener("click", async function () {
    if (!pendingRequest) return;
    var request = pendingRequest;
    pendingRequest = null;
    $("confirmDialog").close();
    var btn = $("send");
    btn.disabled = true;
    btn.textContent = "處理中…";
    try {
      if (typeof window.sendToMuse === "function") {
        var response = await window.sendToMuse(request);
        if (!response || response.success === false) {
          showFailed((response && response.message) || "不知道原因，請稍後再試");
          return;
        }
        showSent(request, false);
        return;
      }
      var copied = false;
      try {
        await navigator.clipboard.writeText(JSON.stringify(request));
        copied = true;
      } catch (e) {
        copied = false;
      }
      showSent(request, copied);
    } catch (e) {
      showFailed(e && e.message ? e.message : "連不上，請稍後再試");
    } finally {
      btn.disabled = false;
      btn.textContent = "送出";
    }
  });
})();
</script>
</body>
</html>`,
  },
};
