---
name: cloud-jobs
description: 執行系統送來的「雲端工作」（雲端撈客戶、更新價格信）。訊息開頭是「雲端工作 cj…」、或 Claude Code 雲端排程任務被系統觸發時使用。
---

# 雲端工作（雲端撈客戶、更新價格信）

系統網頁（手機也行）按下按鈕後，`apps-script/Code.gs` 會觸發 Claude Code 雲端排程任務，收到的訊息長這樣：

```
雲端工作 cjxxxx（雲端撈客戶）。照 repo 裡的 .claude/skills/cloud-jobs/SKILL.md 執行這個工作，做完用 jobUpdate 回報。
工作 JSON：{"jobId":"cjxxxx","kind":"prospect","params":{...}}
```

固定流程都在 `tools/cloud/run.js`，你只負責 AI 那段（上網找、抽價格、查規格）。規則跟本機的 `撈客戶.bat`／`讀價格信.bat` 共用（`tools/prospect-finder/core.js`、`tools/price-mail/core.js`），不要自己另寫一套。

## 開始前

1. 環境變數要有 `CLAUDE_KEY`（Claude 專用金鑰）。讀價格信另外要 `PM_HOST`、`PM_USER`、`PM_PASS`。缺了就執行 `node tools/cloud/run.js fail <jobId> "雲端環境缺少 <名稱>"`，然後停下。
2. 讀價格信前先安裝讀信套件：`npm install --prefix tools/price-mail --omit=dev --no-fund --no-audit`。
3. 工作 JSON 要整段原樣傳給 `run.js`，用單引號包起來；裡面有單引號時，先寫成檔案再用 `@檔案`。
4. 任何一步失敗、做不下去，一定要跑 `node tools/cloud/run.js fail <jobId> "<原因，一句話>"`。不回報的話，網頁會一直顯示「執行中」，要 90 分鐘後才會變成逾時。

## 雲端撈客戶（kind = prospect）

1. `node tools/cloud/run.js prospect-prepare '<工作 JSON>'`
2. 打開它印出來的 `prompt.md`，照裡面的條件和規則上網找公司，結果照 `schema.json` 的格式寫成同一個資料夾的 `result.json`。
3. `node tools/cloud/run.js prospect-finish <jobId>`：比對重複、套信件模板、匯入開發名單（只新增、不覆蓋），並回報完成。

找公司和寫開發信的規則。`prompt.md` 裡已經有大部分規則，下面幾條是業務特別交代、最常出錯的：
- **公司名稱不能自己翻譯**。只能用官網或可靠來源上的寫法。英文名稱的公司查不到中文名，就用英文名。曾經把 JAINNHER 寫成「建德工業」，正確是「鍵和機械」，信一開頭就叫錯名字。
- **每一家都要實際開過官網**，確認公司存在、網址正確、產品跟條件相符。電話、信箱、統編只填查到的，不能猜。
- **信箱要抓齊**。首頁、聯絡我們、各部門或各據點的窗口都要看，查到幾個就放幾個；首頁沒有就再開聯絡頁、關於我們頁找。人資、投資人關係、noreply 不要放。
- **開發信每一家都要寫**，業務看起來不合的也要寫，改推運動控制、GIVI 光學尺、AOI 這類通用項目。只有已解散的公司才略過。
- **同業以外每封都要明寫「AOI」**，例如「AOI 尺寸量測」「AOI 外觀瑕疵檢測」「AOI 讀碼」「AOI 定位對位」。對方是設備商時，把 AOI 視覺檢測當選配模組放在第一項。同業（peerRisk = true）只推運動控制、GIVI 和零組件。
- 本身做 AOI 的同業（由田、牧德、德律、晶彩、致茂、久元）不要找。
- 網站擋自動讀取的就跳過，不要偽裝瀏覽器硬抓。

## 更新價格信（kind = price）

1. `node tools/cloud/run.js price-prepare '<工作 JSON>'`：讀信箱裡主旨含「牌價／報價」的信。如果印出「沒有新的價格信」，直接跳到第 5 步。
2. 打開每一份 `extract-N.md`，照題目抽出「型號＋牌價」，照 `extract-schema.json` 寫成同名的 `extract-N.json`。`mail` 填該份題目裡的信件編號。
   - 只抽信裡明確寫出的型號和價格，不能猜；回覆或轉寄裡引用的舊信不要抽；不是價格公告的信不要抽。
3. `node tools/cloud/run.js price-lookup <jobId>`：比對系統型號，列出新型號。
4. 如果有 `lookup-N.md`，就上網查每個型號的規格和類別，照 `lookup-schema.json` 寫成 `lookup-N.json`。查不到的 `found = false`，規格只填網頁上實際看到的。
5. `node tools/cloud/run.js price-finish <jobId>`：把價格送進系統的「待確認」，並回報完成。

價格只會進「待確認」，**底價要等業務在網頁「產品搜尋 → 雲端價格待確認」勾選確認後才會改**。不要試圖用其他方式直接寫入。

## 不可以做的事

- 不要改 repo 的程式、不要 commit、不要開 PR。雲端工作只負責讀資料、寫回系統。
- 不要寄信。批次寄信由業務自己在網頁上操作。
- 不要把金鑰、信箱密碼寫進檔案、回報訊息或對話裡。
