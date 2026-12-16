# PROGRESS

## 2026-11-13 建立
- 依全域規則（cds-project-init）立規矩：`CLAUDE.md`、盤點 `docs/PROJECT-INVENTORY.md` + `.claude/project-scan.json`、相依閘門 `linebot/test/depgraph-gate.test.ts`（循環 0、分層 1 條：`src` 不引用 `test`／`api`）。
- 盤點問題 9 項，全部是單檔 > 800 行（最大：`frontend/evalreport.js` 1542 行）；循環 0 組。
- 已知工具缺口：`depgraph.py --forbid` 有違規時 exit code 仍是 0，閘門測試改成讀輸出的違規數字判斷（之後應在 claude-dev-system repo 修正）。
- 下一步：用 `cds-verify-app` 生成本專案的驗證 skill（前端示範模式 + linebot）；改到大檔時順手小範圍拆。

## 2026-11-17 開發信功能（commit 410e1b5，尚未 push）
- 做完：開發名單「找官網」可同時產生開發信草稿；名單操作欄「✉️ 預覽/寄信」；「⚙️ 寄信設定」（管理員）；寄出後記 Email 聯繫紀錄並把「未處理」改「已聯絡」。後端 `Code.gs`（prospectMail*）、前端 `prospects.html/js`、測試 `apps-script/tests/prospects-mail.test.js`（36 項）、README 新增一節。
- 附件：Apps Script 讀不到 `D:\` 路徑，必須上傳 Google Drive 後在「寄信設定」貼連結；`鑫堡AOI檢測系統.pdf`（根目錄）未 commit。
- 尚待：①使用者貼整份 `Code.gs` 並發新版本（可能要重新授權 Gmail/Drive）②推送前端（等後端發布後）③真實瀏覽器點過畫面（未驗）④Gmail 每日寄信額度已查證：Apps Script 寄信收件人一般 Gmail 帳號 100 位/天、Workspace 1,500 位/天（https://developers.google.com/apps-script/guides/services/quotas，2026-11-17 查）。重新授權：Code.gs 原本就用 GmailApp、DriveApp，權限範圍應該沒有變，可能不會跳授權（未實測）。
- 2026-11-17 傍晚｜**Claude 專用金鑰已做完（待使用者貼 Code.gs 發布）**：`Code.gs` 檔尾 `handleClaudeApi`（路由 `claudeApi`，auth:false 用金鑰）、op：ping/list/index/mailCfg/importCheck/import/fill；只存雜湊（屬性 `CLAUDE_KEY_HASH`），編輯器執行 `claudeKeyGenerate` 產生、`claudeKeyRevoke` 停用。測試 `apps-script/tests/claude-key.test.js` 31 項，後端 37 檔全過。本機工具 `tools/claude-api.js`（金鑰放 `CLAUDE_KEY` 或 `.claude/claude-key.txt`，已 gitignore）。
- 2026-11-17 傍晚｜使用者要「搜尋新增不重複名單 100 間」：來源＝TEEIA 台灣電子設備協會會員名錄 https://www.teeia.org.tw/tw/about/member?page=1..44（robots 全允許，435 家）→ 篩出 174 家本地設備商候選（排除外商分公司、法人、AOI 同業 牧德/德律/由田/晶彩/致茂/程序智庫/創視紀 等）。檔案在 scratchpad `teeia/`：`teeia.json`（全部）、`candidates.json`（候選，peer=true 是光學/量測相關要先確認）、`enrich-out.json`（用 `scratchpad/enrich-run.js` 跑 psEnrichCompany_ 讀官網的信箱電話，背景執行中，可續跑）。**scratchpad 可能被清掉**，若不見了就重抓（44 頁，每頁 1 秒）。
  - 2026-11-17 傍晚：使用者已發布、給金鑰（存 `.claude/claude-key.txt`）。比對 index（696 家）剔除 33 家重複、1 家已是客戶（北聯研磨）→ **已匯入 100 家**（來源「Claude代查：TEEIA 會員名錄 2026」，總數 796）。匯入清單 scratchpad `teeia/picked.json`；剩 40 家新候選沒匯入。讀官網已跑完並用 `fill` 寫回：100 家都標了查詢結果，59 家有 Email。下一步：用 `list noMail` 讀這些公司官網、在本機寫開發信，再 `fill` 存草稿。
  - 匯入步驟（已完成，留作下次參考）：①`node tools/claude-api.js index` 取全部名稱/官網/統編 → 本機用「名稱正規化 + 官網網域」剔除已有的（第四批是英文名，只比名稱會漏）②依候選順序取前 100 家 new ③`import`，source「TEEIA 會員名錄 2026」，Type 設備商，Notes 註明來源與 peer 提醒 ④把結果與略過清單回報使用者。
- 2026-11-17 晚｜**使用者已同意，下一場對話一開始就做**（原話「好，下一場開始做 Claude 專用金鑰」）。做法：照 `handleBotApi` 的 Bot 金鑰模式（存 sha256 雜湊、限定可用 op），只開放：讀未處理名單、補寫官網/聯絡方式（只補空白）、寫信件草稿（已有就略過）、匯入新名單（不重複、不覆蓋、略過隱藏與已是客戶）；不能刪除、不能寄信；補 `apps-script/tests/` 測試；完成後使用者重貼 `Code.gs`、發新版本、產生金鑰交給我。下一步原文：做「Claude 專用金鑰」寫入管道，讓本機的 Claude Code 讀未處理名單、寫回官網、聯絡方式與信件草稿（只補空白、不覆蓋）、直接匯入新名單。原因：使用者原話「不要消耗我API的TOKEN，希望可以直接使用claude」，以及「叫你匯入潛在客戶300筆就直接匯入，然後不重複不覆蓋」。爬網站在本機跑，可以沿用 scratchpad 的 batch.js（不一定還在）。
- 2026-11-17 晚：決策｜開啟「預覽/寄信」不再自動呼叫 AI，改按「✨ 一鍵生成文案」；「找官網」的「同時寫寄信內容」改成預設不勾｜使用者要求改成按鈕｜`handleProspectMailPreview` 只在 regen=true 生成，測試已改。**需要使用者重新貼 `Code.gs` 發新版本**；前端已推。寄信視窗 UI 已補樣式（0ab6264）。CSV 匯入目前不會讀「文案 / 信件內容」欄位（`psIncoming_` 沒對應 MailSubject/MailBody），待使用者決定要不要加。
- 2026-11-17：使用者已發布後端；前端已推（60c2875），GitHub Pages 部署成功。剩真實畫面驗證（先寄給自己）。
- 2026-11-17 接手：已重跑盤點（`docs/PROJECT-INVENTORY.md`、`.claude/project-scan.json`，原始碼 67、問題 9、循環 0）；後端測試 36 檔、linebot typecheck + 147 項全過。
- 待辦：9 個檔 >800 行（`evalreport.js`、`demo.js`、`bot.js`、`calc.js`、`common.js`、`prospects.js`、`Code.gs` 等）排進拆檔（`cds-modularize`），需使用者同意才開拆。
- 其他未完：寶迪知識庫重新匯入、寶迪產品頁規格慢速重抓；cetus.tw SEO 報告已發 Artifact，給 webtech 的修改清單未做。
- 2026-11-17 晚｜使用者要求「名單中沒有開發信件的也補足，之後要直接發送」：沒有草稿且有 Email、沒拒絕聯絡的共 681 家（清單 scratchpad `teeia/todo-mail.json`，可用 `node tools/claude-api.js list '{"noMail":true}'` 重抓）。已寫 6 封（元捷、帝駒、東榮豐、春竑、承輝、昊爾，`fill` 存草稿）。**刻意略過**：三德科技（官網有薄膜檢測、黏袋視覺檢測機＝可能同業）、益賽德（Exyte 無塵室工程，非目標）。下一場：每批約 30～50 家，先抓官網文字（TEEIA 的在 `teeia/enrich-out.json` 的 text；舊名單要重讀官網），依 mailCfg 寫信 → fill；第四批標「可能是同業」的 75 家先列給使用者確認，不寫。
- 2026-11-17 晚｜開發信續寫：TEEIA 批完成（寫 43 封、略過 16 家，略過原因在 scratchpad `teeia/mail-skip.json`）。舊名單 622 家：85 家備註「可能是同業」不寫（`teeia/old-peer.json`，要給使用者確認）；537 家背景讀官網中（`enrich-run.js` → `teeia/old-out.json`，可續跑），讀完一批就用 `teeia/mailgen.py` 的範本寫信 → `fill`。scratchpad 若被清掉：用 `list noMail` 重抓即可，已寫的不會重寫（fill 不覆蓋草稿）。
- 2026-11-17 深夜｜開發信進度（持續更新）：已寫 229 封（TEEIA 43＋舊名單 186，到 mail-o14）；先前記錄：98 封已寫進名單（fill）。舊名單略過紀錄在 `teeia/old-skip.json`（同業、外商、代理商、網址錯誤）。續寫流程：`python -I teeia/nextold.py <S> 16 "列號=略過原因"` 列下一批 → 寫 `teeia/mail-oN.py`（用 mailgen.mail）→ fill。背景讀官網約 87/537，可續跑。
- 2026-11-18 凌晨｜**待補存**：`teeia/mail-o15.json`（18 封：友鋮～岱稜）寫好了但連不到 script.google.com（連線逾時）沒存進系統；網路恢復後先跑 `node tools/claude-api.js fill @<S>/teeia/mail-o15.json`。注意 `nextold.py` 會把 mail-o15 當成已完成，補存前不要刪這個檔。背景讀官網 537 家已全部讀完（`teeia/old-out.json`），剩約 222 家待寫。已存進系統：229 封。
- 2026-11-18｜o15 已確認存入（247 封）。**4 封開頭公司名寫錯，要使用者寄前手動改**：JAINNHER（寫建德工業→鍵和機械）、PERFECT MACHINE（準力機械→普發工業）、DediProg（德鑫科技→岱鐠科技）、Jiann Sheng（健昇機電→健陞機電）。之後英文名公司只用查證過的中文名或英文名。
- 2026-11-18｜**開發信全部完成：383 封**存進名單（TEEIA 43＋舊名單 340）。沒寫的 298 家整理在 `C:\Users\jason\Downloads\開發信沒寫的公司_20261118.md`：可能同業 38、名單備註可能同業 85、官網讀不到 91、非目標 84。待使用者：①改 4 封公司名（見上）②確認同業清單 ③寄信每天 100 封上限（一般 Gmail）。
- 2026-11-18｜使用者六項要求：①同業也寫信（硬體供應／軟體客製／合作）並在畫面標記 ②非同業跳過的也寫 ③「存成 Gmail 草稿」按鈕 ④CSV 匯入讀主旨／信件內容 ⑤TEEIA 剩 40 家匯入 ⑥4 封公司名直接改。
  - 已完成：程式（commit e78e968，**只在本機、還沒推**：舊後端不認得 draftOnly，前端先推會把信直接寄出）；40 家已匯入（總 836）並寫回官網查詢結果；補寫 316 封（同業 126＋通用 173＋TEEIA 17），開發信總計 699 封。排除寶迪自動化（供應商）、華洋精機（官網 / Email 是別家）。
  - **等使用者貼新版 Code.gs 發布後**：①`node tools/claude-api.js fill @<S>/teeia/peer-mark.json`（127 家同業標記）②`node tools/claude-api.js redraft @<S>/teeia/redraft4.json`（4 封公司名）③`git push` 推前端。scratchpad 不見的話：同業清單在 Downloads 的 skip 報告。
- 2026-11-18｜四種附件（設備商推 AOI／一般客戶 AOI／供應廠商／運動控制客戶）＋寄信時下拉選附件＋「🧪 測試寄出」（寄給自己、不算已寄出）完成，commit a2512ff（本機，還沒推；跟 e78e968 一起等後端發布）。
- 2026-11-18：使用者已發布後端。已完成：127 家同業標記（fill 127 updated）、4 封公司名修正（redraft 4 updated）、前端推送（78fde0d），GitHub Pages 部署成功、線上頁面已是 prospects.js?v=20261118b。剩：使用者在「⚙️ 寄信設定」貼四個 Drive 附件連結、用「🧪 測試寄出」寄給自己核對畫面（真實瀏覽器尚未點過）。待辦（需同意）：9 個超過 800 行的檔拆檔（cds-modularize）。
- 2026-11-18：開發名單（1）搜尋列加「開發狀態」下拉，左側開發狀態列出全部 7 種並移到類型下方；「清除全部條件」也清類型（原本漏了）。（2）批次列改成「選動作 → 執行」，新增 ✉️ 批次寄信（後端 `prospectMailBulk`，寄存好的草稿、略過沒信箱/沒草稿/拒絕/隱藏/已寄、先 dryRun 統計與 Gmail 額度、分批 20 家、每封記聯繫紀錄）。測試 prospects-mail 59 項、全 37 檔通過；無頭 Chrome 用假資料測試頁截圖確認淺色/深色。**要使用者重貼 Code.gs 發布**，前端已推（舊後端收到批次寄信會回「未知的操作」，不會亂寄）。
- 2026-11-18：寄出開發信（單封、批次）後狀態改成「開發中」（原本是「已聯絡」）；「已聯絡」留給雙方真的聯繫上。只改「未處理」的，後面狀態不動。手動記聯繫紀錄的第一次仍自動變「已聯絡」（沒改）。要使用者重貼 Code.gs。
- 2026-11-18：「預覽/寄信」視窗公司名稱下方加官網連結（開新分頁）；寄信 / 寄信設定視窗 z-index 提到 400，矮螢幕不再被頂部導覽列蓋住上半段。只改前端，已推。
- 2026-11-18：開發名單支援多個聯絡人（新欄 Contacts，JSON，最多 10 位）；寄信收件人預設帶主要+其他聯絡人全部信箱、一封寄給所有人；批次寄信同；查官網找到的其他信箱只列成按鈕不自動寄；額度以收件人數扣。Claude 金鑰 fill/import 可帶 Contacts（只新增）。prospects-mail 72 項、全 37 檔通過。**要使用者重貼 Code.gs**（新欄會在第一次讀名單時自動補上）。
- 2026-11-19：修多收件人只寄第一個：測試寄出原本只取第一個信箱（psEmail_）→ 改用共用 psRecipients_（逗號/分號/頓號/空白分隔、格式錯指出哪個），確認寄出/草稿/批次統一用逗號串接。若使用者還沒貼 ef10403 之後的 Code.gs，確認寄出也只會寄第一個。prospects-mail 75 項、全 37 檔通過。要使用者重貼 Code.gs。
- 2026-11-19：名片依公司彙整（後端 cardCompanies，全公司名片依 psNameKey_ 合併、標已是客戶/在開發名單）；名片專區加「依公司彙整」檢視，客戶管理聯絡窗口、開發名單聯繫視窗加「名片紀錄」（共用 frontend/cardpeople.js）。namecards-web 32 項、全 37 檔通過；示範模式截圖確認。**要使用者重貼 Code.gs**。另：2c73f45 的 Pages 部署因 GitHub 暫時錯誤失敗，已重跑成功。
- 2026-11-25：客服機器人「轉真人前先留需求與資料」阻擋（BOT 設定 → 客服設定 → 客人要找真人，三種模式：每次（預設）/ 只有第一句 / 不擋；需求、姓名、公司必填可勾）。網站視窗跳表單、送出後才轉真人；LINE 從客人回覆抓電話 / Email 記聯繫名單後轉真人；轉真人備忘錄附客人留的資料。後端 `botCsGate_`、`csLead_` gate 必填檢查、`csRemember_` gate 狀態；linebot `cs.ts` gateNeeded / parseLeadText、`widget.js` 表單。測試：後端 handoff-gate 18 項（全 38 檔過）、linebot handoff-gate 10 項（全 157 過）。**要使用者重貼 Code.gs、linebot 重新上傳 Vercel**（兩邊任一先上線都不會壞：缺另一邊時維持原本直接轉真人）。

## 2026-11-30 交接（目前狀態）
- 最新 commit：b0849c4（main，已推；GitHub Pages 部署成功）。工作目錄乾淨，只有兩個不該提交的資料夾：`Mail檔案(寄信用)/`、`kb-source/`。
- **等使用者部署（沒做完功能不會生效）**：
  1. 重貼整份 `apps-script/Code.gs` 並發新版本。生效的是 a76ee40 名片依公司彙整，以及 b0849c4 轉真人前先留資料。上次使用者說「Code發布完成」是在這兩個 commit 之前。
  2. linebot 重新發布：`cd /d D:\claude\CetusSalesWeb\linebot` → `npx.cmd vercel --prod`，然後官網按 Ctrl+F5。b0849c4 的網站表單 `widget.js` 和 LINE 擋下流程在這裡，已告訴使用者指令。
  3. 兩邊任一先上線都安全：缺另一邊時維持原本直接轉真人。
- **部署後要實測（還沒在真實環境點過）**：
  1. 官網視窗打「真人」→ 跳出表單 → 送出後才轉真人，首頁備忘錄附需求。
  2. LINE 打「小編」→ 回覆電話與需求 → 轉真人。
  3. 開發信「🧪 測試寄出」寄兩個自己的信箱，確認多收件人修正。
  4. 名片專區「依公司彙整」。
- **行為改變提醒**：轉真人前先留資料預設是「每次都要先留」。部署後客人找真人不會馬上轉，想恢復原狀要在 BOT 設定改「不擋」。
- **待辦（要使用者同意才做）**：9 個檔超過 800 行，要照 `cds-modularize` 拆。
  - 大小：`Code.gs` 14522 行、`prospects.js` 1661、`bot.js` 1612、`evalreport.js` 1542、`demo.js` 1503、`calc.js` 1393、`common.js` 1366、`products.js` 1124、`linebot/src/staff.ts` 928。
  - 建議時程：一次拆一個，先拆最常改的 `prospects.js` → `bot.js`；`Code.gs` 因為使用者要整份貼上，最後討論要不要拆。
- **待辦（自動，不用問）**：盤點索引過期，改過 31 個檔。下一場開工跑 `cds-project-audit`，重產 `docs/PROJECT-INVENTORY.md`。
- 其他舊待辦（沿用上面紀錄）：
  - 寶迪知識庫重新匯入、寶迪產品頁規格慢速重抓。
  - cetus.tw SEO 修改清單。
  - 使用者在「⚙️ 寄信設定」貼四個 Drive 附件連結。
- 測試現況：後端 `node apps-script/tests/run-all.js` 38 檔全過；linebot `npm run typecheck && npm test` 157 項全過（2026-11-25）。

## 2026-12-03 評估報告編輯器優化（commit 2f8af40，已推，只動前端，不用重貼 Code.gs、不用重發 linebot）
- 使用者原話：「新增區塊應該要在左邊…不要一直滑到最下方」「雙擊報告區塊也可以修改」「多一個換頁功能」「報告資訊的標題也是可以改的」「在圖中做標註或是圖案數字…希望可以直接在這邊完成」。
- 做了：新增區塊改左側固定工具列；雙擊預覽→打開該區塊；區塊標題列「⤓」一鍵換頁；報告資訊欄位名稱可改（theme.metaLabels，會跟「存成我的預設」一起存）；新檔 `frontend/evalreport-annotate.js` 圖片標註（Fabric.js 7.4.0，從 jsDelivr 載入）。
- 決策：2026-12-03｜標註底層用 Fabric.js 自己做視窗｜marker.js 免費版有 logo（拿掉要 $499）、Filerobot 最後版 2024-12 且沒有自動編號｜github.com/fabricjs/fabric.js、markerjs.com。
- 驗證：示範模式 Playwright 實測四項改動與標註（編號遞增、框、箭頭、文字、復原、重開還原、雙擊改號、換色、刪除、合成圖像素）全過；後端 38 檔全過。
- 待使用者實測：正式站 Ctrl+F5 後試一次標註（需要能連 cdn.jsdelivr.net）。
- 可再做（未做）：標註視窗加「裁切」、馬賽克遮蔽。

## 2026-12-03 客服機器人：第一句就請留資料＋附真人業務電話（要重貼 Code.gs、要重發 linebot）
- 使用者原話：「第一個訊息進入後就直接推撥請他寫訊息的表單，然後真人業務電話0972259172董先生也訊息告知」。
- 做了：`contactAfter` 預設 3 → 1（客人第一句問完：網站跳留資料表單、LINE 在回覆後請他直接回覆）；新增 BOT 設定「真人業務聯絡方式」`salesContactText`（預設「☎️ 想直接和真人業務聯絡，也可以打給董先生：0972259172」，留空＝預設、填「-」＝不顯示），附在請留資料、轉真人、轉真人前先留資料這三種回覆後面。
- 動到：`apps-script/Code.gs`（BOT_DEFAULT_TEXTS、botCsConfig_、csStart_）、`linebot/src/cs.ts`（withContactAsk、handoffReply、gate）、`linebot/src/gas.ts`（型別）、`frontend/bot.html`/`bot.js`/`demo.js`、README、測試。
- **使用者要做**：重貼 Code.gs 發新版本；`npx.cmd vercel --prod` 重發 linebot；BOT 設定 → 客服設定把「聊到第 N 段」改成 **1** 後按儲存（之前存過 3，預設值改了不會蓋掉已存的設定）。
- 驗證：後端 38 檔全過；linebot typecheck＋159 項全過（新增 2 項）；示範模式 BOT 設定頁讀取 / 讀表單正常、無 console 錯誤。

## 2026-12-03 網站客服視窗：一打開就跳留資料表單（要重發 linebot，不用重貼 Code.gs）
- 使用者原話：「改成一但開啟小機器人就跳出填寫公司跟聯繫資訊的表單」。
- 做了：`linebot/public/widget.js` 的 `open()` 在載入對話後，訪客還沒留過資料、畫面上沒有別的表單時，跳出 `contactCard({ start: true })`（標題「📇 開始前，請先留下公司與聯絡方式」，游標停在公司欄，不會停用歡迎訊息的按鈕）。按「稍後再說」可直接提問，下次打開再跳；`formOnOpen:false` 可關（目前後台沒有開關，預設開）。
- 驗證：本機假後端＋無頭 Chrome（CDP）：打開前無表單、打開後有表單且焦點在公司、稍後再說後消失、重開再跳、已留資料不跳、`AoiChat.contact()` 只出現 1 張；linebot typecheck＋159 項全過。
- **使用者要做**：`cd /d D:\claude\CetusSalesWeb\linebot` → `npx.cmd vercel --prod` 重發（可和上一筆一起發）。

## 2026-12-03 BOT 設定加「打開視窗就跳出留資料表單」開關（要重貼 Code.gs、要重發 linebot）
- 使用者原話：「都發布完畢，另外在 BOT 設定加一個「打開就跳表單」的開關」（上兩筆已由使用者發布）。
- 做了：BOT 設定 → 網站客服視窗新增勾選框 `web-form-open`（預設勾）；`Code.gs` botCsConfig_／csWidgetConfig_ 加 `formOnOpen`（沒設定＝開）；linebot `gas.ts` 型別、`web.ts` 傳給視窗；`demo.js` 假資料。
- 驗證：後端 38 檔全過（新增預設開／關掉／再打開 3 項）；linebot typecheck＋159 項全過（config 回傳 formOnOpen 預設 true）。
- **使用者要做**：重貼 Code.gs 發新版本；`npx.cmd vercel --prod` 重發 linebot。

## 2026-12-03 新頁「客戶替代方案建議」（只動前端，不用重貼 Code.gs、不用重發 linebot）
- 使用者原話：「我希望增加一個"客戶替代方案建議"，放在製作報告那區塊，此頁功能是可以先找出客戶需求的型號，並且協助詢問應用等填入，然後可以再上傳建議產品，需要可以塗改型號，避免同業競爭」（附 DH65-2F26X 鏡頭規格圖當範例）。
- 做了：新檔 `frontend/altplan.html`／`altplan.js`／`altplan-render.js`／`altplan.css`；導覽列「檔案製作」各頁加一項；標註視窗 `evalreport-annotate.js` 新增「■ 遮蓋型號」工具（取周圍底色蓋上＋改寫文字）與 startTool／coverText／okLabel 參數；評估報告的 `DraftStore` 搬到共用的 `frontend/draftstore.js`（同一個 IndexedDB，行為不變）。
- 決策：2026-12-03｜塗改型號用現有 Fabric.js 標註視窗加遮蓋工具，不另找套件｜同一套標註已經在評估報告用，避免兩份。
- 驗證：示範模式 Playwright：找型號（原廠型號相同／相近）、帶入類別（7 規格、11 問題）、加建議產品、上傳圖→遮蓋（原黑字像素 0、底色取到 #f0f0f0、改寫文字）、洩漏警告（客戶型號相同不警告、說明寫原廠型號會警告）、預覽、重新整理後草稿還在、下載 HTML、評估報告頁仍正常無錯誤。
- 待辦：①「讀信件報價單更新到系統」——使用者說「這個等等做」，要先回答：哪個信箱、報價格式（內文／Excel／PDF）、是進價（底價）還是對客戶報價、先確認還是直接寫、新型號怎麼處理。②9 個 >800 行檔拆檔（需同意）。

## 2026-12-03 首頁備忘錄收合＋搜尋（commit cd97627，只動前端）
- 使用者原話：「備忘錄要做可以收合，可以搜尋，不然好長」。
- 做了：每則預設收合（標題＋第一行），點標題展開；搜尋（多關鍵字、標底色、內容符合自動展開）；全部展開／收合；展開狀態存 localStorage `home_memo_open`。
- 驗證：示範模式 Playwright（收合、展開、全部展開／收合、搜尋 2/3 則、特殊字元、重新整理後展開狀態保留、深色模式截圖），無錯誤。

## 2026-12-03 不再追蹤（無須聯繫）＝一起取消進行中案件（只動前端，用既有 closeCase，不用重貼 Code.gs）
- 使用者原話：「行事曆中無須聯繫的客戶就是結案了或是取消需求了，專案案件就取消，不用繼續追了已經去銷就不用一直出現」。
- 做了：追蹤視窗（common.js openFollowUpDialog，行事曆／案件／客戶管理共用）勾「不再追蹤／無須聯繫」時，列出這位客戶自己的進行中案件（預設全勾），儲存後逐一 closeCase(result=cancelled, note=「不再追蹤（無須聯繫）：追蹤結果」)；失敗的會列出請手動結案；案件頁清單同步改狀態。
- 改到既有行為：勾「不再追蹤」以前只清追蹤日，現在預設會把案件一起取消（可取消勾選）。
- 驗證：示範模式 Playwright：甲公司 2 案＋乙公司 1 案 → 甲公司不再追蹤後 2 案「已結案／取消」、乙公司不動、行事曆進行中案件 3→1、追蹤日清空，無錯誤。
- 舊資料：之前已勾不再追蹤、但案件還開著的客戶，不會自動結案，需到案件管理按「結案」或再開一次追蹤視窗勾不再追蹤。

## 2026-12-03 替代方案建議書：顏色可選＋修深色模式表格看不到字（只動前端）
- 使用者原話：「顏色需要可以選」（附圖：深色模式下預覽表格變深底、字看不到）。
- 根因：dark.css 的 `html[data-theme="dark"] table` 背景蓋過報告樣式；報告表格選擇器改成 `.ap-doc.ap-doc` 加權重並明訂底色與字色。
- 新增「報告顏色」：主色（標題、區塊條）、表格左欄底色、表格內容底色＋恢復預設；字黑／白依底色自動切換；顏色存在草稿（colorMain/colorTh/colorTd），下載 HTML 與列印一起帶出（列印加 print-color-adjust）。
- 驗證：無頭 Chrome 深色模式預覽表格為白底深字；改色後預覽、下載 HTML、重新整理後都保留；恢復預設正常；無 console 錯誤。

## 2026-12-04 替代方案建議書改用評估報告編輯器排版（只動前端）
- 使用者原話：「建議書也需要項評估報告一樣，標題、浮水印、頁首頁尾、每頁分隔線，填寫區塊要可以命名標題跟內容，藥可以自由刪減或增加，每一個大區塊跟小區塊都需要可以自由度做修改編輯」
- 做法：不重寫一套編輯器，altplan 新增「📄 編排正式建議書」→ `apToReport()`（altplan-render.js）轉成評估報告區塊 → 存 `evalreport_替代方案_<id>` → 開 `evalreport.html?altplan=<id>`。evalreport.js 加 `loadAltplan`、`backToAltplan`、`altplanConfirmSafe`（下載 / 列印前檢查 report.leakWords 與沒遮蓋的圖）。
- 評估報告編輯器新增區塊「▤ 多欄表格」（grid：head + rows，可加欄 / 刪欄 / 左移、加列 / 刪列 / 上移），評估報告也能用。
- 原本的快速預覽、快速列印 / 下載保留。apLeakCheck 抽出 `apLeakWords` 共用。
- 驗證（無頭 Chrome 示範模式）：轉換後 11 個區塊、5 個章節自動編號、浮水印、頁尾、分頁線都有；改章節名稱、多欄表格加欄加列、刪區塊、新增文字區塊都反映在預覽；沒遮蓋的圖與「供應商A」文字都會跳警告；重新整理仍是建議書模式；回替代方案頁與再次開啟（保留修改）正常；一般評估報告自由製作不受影響；無 console 錯誤。

## 2026-12-04（二）客戶替代方案建議合併成一頁＋圖片排版修正（只動前端）
- 使用者原話：「為何要分兩頁」→「好，合併成一頁，另外如圖，為何排版完更醜，之前的還比較好看(圖二)」（圖一：兩張並排的圖片一張跑到右邊、一張掉到下一列左邊）。
- 根因：分頁線模擬（paginatePreview）把圖片推到下一頁時插入的空白 div 佔了 grid 的一格，圖片被擠歪（評估報告本來就有這個問題）；另外並排圖片固定 4:3 框，長條規格圖被縮小。
- 修正：空白改成佔滿整列（grid-column 1/-1）並插在該列第一張前面；圖片區塊新增「圖片比例：保持原圖比例」（fit=natural），建議書預設用原比例。實測 40 種文字長度（31 種有推頁）圖片都同列、順序正確。
- 合併：altplan.html 改成轉跳 `evalreport.html?altplan=<id|last>`；刪 altplan.js、altplan.css（功能搬進 evalreport-altplan.js 的「🔎 替代方案工具」分頁）；altplan-render.js 只留舊草稿轉換 apToReport；導覽列連結全部改成 evalreport.html?altplan=last。建議書模式隱藏案件相關按鈕，上方改成建議書清單＋新建議書＋刪除。
- 驗證（無頭 Chrome 示範模式）：舊網址轉跳、新範本、找型號填入需求、帶入類別（規格 / 問題 / 比較列）、加兩個方案（比較表多兩欄）、圖片並排、勾沒有型號、原廠供應商警告、複製問題、新增 / 切換 / 重新整理 / 刪除、舊版草稿轉換、一般評估報告不受影響；無 console 錯誤。

## 2026-12-05 本機「撈客戶」視窗（撈客戶.bat，不用部署）
- 使用者原話：「幫我做一個本機板的撈客戶視窗，直接在此專案多一個.bat直接執行，連接你的pro方案來使用token」
- 說明：Pro 訂閱不能直接呼叫 API（API 另計費）；做法是呼叫本機已登入的 Claude Code `claude -p`（實測 init 的 apiKeySource = none，即用訂閱登入）。
- 新檔：`撈客戶.bat`、`tools/prospect-finder/server.js`（Node 內建模組、只聽 127.0.0.1、檢查 Host、POST 要帶 X-PF 標頭）、`tools/prospect-finder/index.html`。claude 參數：stream-json＋--json-schema 結構化輸出、只開 WebSearch / WebFetch、--setting-sources "" ＋ --strict-mcp-config ＋ --disable-slash-commands（每次固定內容從約 52k 降到約 11k token）、工作資料夾是暫存空資料夾。比對重複用 claude-api `index`（名稱 / 官網網域 / 統編），匯入用 claude-api `import`（只新增不覆蓋）。
- 驗證：實際跑 haiku 找 2 家點膠機設備商，140 秒，2 家都開過官網、1 家標可能同業、0 家重複；畫面在無頭 Chrome 檢查（系統已有預設不勾、網頁資料用 textContent 不會插入 HTML）。**匯入沒有實際按**（會寫進正式名單），請使用者第一次用時自己確認。
- 待辦（hook 提醒）：超過 800 行的 9 個檔（bot.js、evalreport.js、demo.js、calc.js、prospects.js 等）要拆，等使用者同意後一次拆一個。

## 2026-12-04（三）開發信 4 款信件模板＋本機撈客戶一起寫草稿（要重貼 Code.gs）
- 使用者原話：「還要可以設定信件模板，寫幾款基本版信件 1.同業(相機鏡頭光源、推運動控制) 2.設備商(推軟硬體、推客製化、順便自薦合作整合商) 3.一般客戶(推薦視覺可以做到的事) 4.其他(公版)」
- 後端 `Code.gs`：`PS_MAIL_TPLS`／`PS_MAIL_TPL_DEFAULTS`（4 款預設主旨＋內文，代入字 {公司}{寄件人}{產品}）、設定鍵 `tpl<Key>Subject/Body` 存在 PS_MAIL_CFG（留空＝預設）；`psMailTplKind_`（Peer→同業、D→設備商、U→一般客戶、其他→公版）；AI 寫信 prompt 加入該款模板；預覽沒草稿時直接套模板（回傳 template 名稱）；匯入接受 `Peer`（只在原本空白時補）；claude-api `mailCfg` 多回 templates。
- 前端：寄信設定視窗加 4 款模板編輯（主旨、內文、恢復預設）；預覽顯示「已套用模板」；prospects.js、style.css 版本參數更新。
- 本機撈客戶：「一起寫開發信草稿」勾選框（預設勾）→ 讀 mailCfg 模板 → schema 加 mailTemplate／mailSubject／mailBody → 匯入帶 MailSubject、MailBody（＋署名）、Peer。讀不到模板就降級只找客戶。
- 改到既有行為：預覽沒草稿時原本是空白「您好：」，現在是套好的模板；AI 寫信會參考模板。
- 驗證：後端全套 38 個檔通過（prospects-mail 88 項、claude-key 37 項）；寄信設定視窗在無頭 Chrome 檢查（4 款載入、恢復預設、儲存送出 8 個模板欄位）；本機工具用假 claude／假系統 API 跑 13 項全過（模板選擇、署名、Peer、沒勾不寫、沒模板降級），畫面截圖確認。**沒有用真的 Claude 跑寫信**（正式系統的 Code.gs 要先重貼才有模板）。
- 待部署：`Code.gs` 整份重貼＋發新版本；前端 push 後 Ctrl+F5。

## 2026-12-04（四）沒有 Email 也產生信件＋預覽可切換信件版本（要重貼 Code.gs）
- 使用者原話：「找不到信箱的一樣要產生信件，因為還是可以官網發訊息」「信件內容可以選版本，有些被誤判是一般客戶，但其實我們認定是設備商，此時就可以切換文案發送」
- 後端：`psMailTplPick_`；`psMailTplFor_`／`psMailAttachDefault_`／`psMailDraft_` 可指定款式（AI 提示的對方類型照指定款式）；預覽接受 `tpl`（只回傳不存）、回 `tplKind`／`tpls`／`website`；找官網一起寫信拿掉「要有 Email」條件。
- 前端：預覽視窗加「信件版本」下拉、「📋 複製內文」；沒 Email 也顯示按鈕（「預覽/複製信件」）並提示貼官網表單。
- 改到既有行為：找官網勾寫信時，沒信箱的公司現在也會呼叫 AI 寫草稿（多用 AI 次數）；沒 Email 的名單也會出現信件按鈕。批次寄信仍會略過沒信箱的。
- 驗證：prospects-mail 97 項（新增切換款式、附件跟著換、AI 提示用指定款式、已有草稿不被蓋、沒信箱也寫草稿與預覽）、全套 38 個檔通過；預覽視窗在無頭 Chrome 檢查（切換送出 tpl、改過內容切換會先確認、複製到剪貼簿）。

## 2026-12-04（五）本機撈客戶記錄 token 用量（不用部署）
- 使用者原話：「然後爬蟲完畢可以記錄消耗多少token嗎」
- `tools/prospect-finder/server.js`：從 claude 的 result 事件取 usage（input / output / cache_read / cache_creation）、total_cost_usd、num_turns；結束（完成或失敗）時進度區寫「本次用量」，當天第二次起加「今天累計」；每次記一行到 `tools/prospect-finder/usage-log.jsonl`（已加進 .gitignore）。`index.html` 結束後計時欄改成「花了 X 分・用了 N tokens」。按「停止」的那次沒有 result 事件，不記。
- 驗證：假 claude 離線測試 17 項全過（含用量摘要、日誌文字、紀錄檔 3 行、累計 187,800）。沒用真的 Claude 跑。
- 待辦不變：800 行以上的 9 個檔拆檔（等使用者同意，建議從 evalreport.js 開始）。

## 2026-12-04（六）讀價格信（智邦 Webmail → 系統價格），本機讀價格信.bat（要重貼 Code.gs）
- 使用者原話：「現在我要增加讀取信件的價格然後寫入系統，沒有的型號就增加，不知道的規格就要上網查，如果沒有資料就要顯示尚未填寫規格跟分類。信件是智邦Webmail，該如何達成」「然後信件讀取執行可以選日期，例如我現在要讀取之前得全部資料，那就直接拉到最前面那天，之後可以選排程或是紀錄最後一次讀取的日期，然後重新讀(為了預防漏掉，補上日期前一天)」
- 使用者決定（問答）：牌價寫「價格紀錄＋更新 RefPrice」；本機 bat＋預覽確認；「如型號本來就有，可直接沿用原本供應商，如是新的產品就留空供應商」；系統規則牌價 = 底價 × 2 → 選「底價 = 牌價 ÷ 2」。
- 查證：智邦信箱可在 Webmail「環境設定 → IMAP/POP3/SMTP 服務設定」啟用 IMAP，SSL 993，主機名稱在該頁最下方（智邦 Outlook2016_IMAP.pdf、help.url.com.tw/680.html）。Apps Script 不能連 IMAP，所以做本機工具。套件 imapflow 2.12.2、mailparser 3.15.2（MIT）。
- 後端 `Code.gs`：claudeApi 加 `productIndex`、`priceImport`（`claudePriceImport_`：底價 = 牌價 ÷ 2、已有型號更新底價＋價格紀錄沿用供應商、新型號新增產品供應商留空、類別只收 8 種、`#mail:` 信件編號擋重複、非台幣不改底價、一次最多 100 筆）。新測試 `apps-script/tests/price-mail.test.js`（21 項）。
- 本機：`讀價格信.bat`、`tools/price-mail/`（server.js、index.html、package.json）。從哪天讀可選、「全部」、「接續上次」＝上次讀取日前一天；state.json 記讀取日與已處理信件；一次最多 200 封（從最舊讀、分批接續）。
- 重構：撈客戶 server.js 的找 claude、呼叫系統、claude -p 執行、用量、HTTP 小工具搬到 `tools/lib/local.js` 共用（行為不變，用假 claude 測過參數相同）。`tools/claude-api.js` 加 `CLAUDE_API_URL` 環境變數（離線測試用）。
- 前端 `products.js`：類別空白顯示「尚未分類」、類別篩選加「尚未分類（N）」、選型規格全空顯示「尚未填寫規格」；`demo.js` 加一筆沒分類的示範產品 ICS-OC Module；products.html 版本參數 20261204p。
- 改到既有行為：Claude 專用金鑰原本「不能覆蓋已有資料」，現在 `priceImport` 會更新產品底價；產品列表類別空白原本顯示空白，現在顯示「尚未分類」標籤。
- 驗證：後端全套 39 個檔通過；離線整套 28 項（假 claude＋gasmock 跑真的 Code.gs 當系統：日期篩選、關鍵字、比對、新型號查規格、寫入、重讀略過、重讀已處理→系統擋重複、全部日期、撈客戶重構後冒煙）；真的 claude haiku 抽截圖那封信 → ICS-OC Module / 2000 / TWD（9 秒、約 9 千 tokens）；產品頁在無頭 Chrome 示範模式檢查（尚未分類標籤、篩選、詳情尚未填寫規格、沒有 JS 錯誤）。**沒有連真的智邦 IMAP**（要使用者先啟用 IMAP、填帳密），**沒有按真的寫入**。
- 排程：先不做。理由：寫入要使用者確認（專案規則 AI 只能提議寫入）；目前用「記錄上次讀取日＋前一天」接續。之後要排程可做 Windows 工作排程器定時讀信、只產生待確認清單。

## 2026-12-04（七）讀價格信：第一次實際執行＋紀錄檔
- 使用者第一次實跑（austin.tung@cetus.tw、INBOX、titan.url.com.tw:993、關鍵字「牌價」、2026-11-04 起、Haiku）：18 封、抽出 37 筆，卡在 productIndex（正式 Code.gs 還沒重貼），用了 49,094 tokens，沒有寫入任何資料。
- 使用者原話：「然後該程式碼執行如果有遇到問題就一邊寫紀錄檔，這邊在執行軟體的時候就可以根據紀錄的問題修正優化程式碼。」
- 修改：`tools/lib/local.js` 加 `makeLog`（一天一檔、遮密碼、記未處理例外）；讀價格信寫 `tools/price-mail/logs/`（已 gitignore）；讀信前先檢查 productIndex（不支援就立刻停）；抽出結果按信件存 state.extracted，重跑沿用不再花額度；單封信解析失敗只略過那封；網頁請求出錯回 500 並記錄。
- 驗證：離線整套 35 項通過（新增：沿用抽出結果不呼叫 Claude、紀錄檔內容、沒有密碼、系統不支援時不呼叫 Claude）。
- 下次接手：使用者重貼 Code.gs、重開讀價格信.bat 後再讀；有問題先讀 `tools/price-mail/logs/` 當天的檔。

## 2026-12-04（八）紀錄檔只留兩個月＋本機視窗夜間模式（不用部署）
- 使用者原話：「記錄檔會越來越多，我需要有定期刪除功能，3月刪除1月，4月刪除2月這樣，保留兩個月」「畫面(找客戶、Mail功能)要增加夜間版本可切換，不然有時太亮了」
- `tools/lib/local.js` 加 `pruneLogs(dir, now)`：只刪檔名是 yyyy-mm-dd.log 且月份早於上個月的檔；`makeLog` 啟動時與換日時各清一次，刪了哪些寫進當天紀錄。
- `tools/prospect-finder/index.html`、`tools/price-mail/index.html`：右上角「🌙 夜間／☀️ 白天」按鈕，`html.dark` 樣式，選擇存 localStorage `cetusToolTheme`（兩個視窗共用同一個鍵，但埠不同所以各自記）。
- 驗證：假紀錄檔測試（12 月刪 10 月以前、保留 11、12 月、不動 notes.txt；跨年 2027-01 刪 2026-11）；無頭 Chrome 截兩頁夜間畫面；離線整套 35 項、後端 39 個檔全過。
- 生效：關掉讀價格信.bat／撈客戶.bat 黑色視窗重開。
- 使用者追問：「撈客戶記錄檔可以做按鈕定期刪除嗎」→ 撈客戶 `server.js` 加 `pruneUsage`（同規則，看不懂的行不動）：開視窗（/api/status）與每次找完自動清；新 POST `/api/prune-usage` 與畫面「清除舊用量紀錄」按鈕（confirm 後才刪）、顯示筆數與最早日期。「上個月 1 號」統一由 `lib.keepFromDate` 算（pruneLogs 也改用它）。驗證：假用量檔（9、10 月被刪、11/12 月與壞行保留、按鈕回 0 筆、沒帶 X-PF 被擋）、離線整套 35 項通過、截圖確認按鈕位置。

## 2026-12-05 讀價格信：同型號分次報價以最新的為主（要重貼 Code.gs）
- 使用者原話：「如果有相同型號分次報價不同價格會以誰為主，我希望以最新的為主」
- 原本：照送進來的順序，最後一筆蓋底價。同批從舊到新排所以剛好是最新；但之後補讀較舊的信（或勾「已處理的信也重讀」）會把新底價蓋回舊的。
- `Code.gs`：新 `claudeLatestMailPrice_`（每型號最新一筆台幣信件牌價的日期，只看備註有 `#mail:` 的價格紀錄）；`claudePriceImport_` 日期比它舊 → 新狀態 `older`（只加價格紀錄、不改底價），回傳多 `older` 筆數；`productIndex` 每列第 7 欄帶這個日期。
- 本機：`server.js` `markOlder` 預覽先標 `olderThan`；index.html 顯示「有較新報價 日期」、寫入結果顯示較舊只記紀錄筆數；`older` 也算寫成功（信記成已處理）。
- 改到既有行為：較舊日期的信件牌價不再改底價（以前會）。
- 驗證：price-mail.test.js 21 → 27 項（同批新的在前、之後補讀舊信、同一天後送為主、新型號同批舊的、productIndex 日期）；後端全套 39 檔、離線 35 項通過；markOlder 單獨測（同批較舊、系統較新、USD 不管、同日後者為主）。

## 2026-12-07 AI 模型：多金鑰、多模型、自己排順序（照 NET 製單助手；要重貼 Code.gs）
- 使用者原話：「完成尚未完成的工作，並且讀取"D:\claude\NET"查看設定檔，我需要使用他的多APIKEY、多模型的排序模式，可以自行調整」
- 參考 NET `app/ai.py`（`chain`／`_call`／`quota_reset`）：每個模型從金鑰 1 輪到最後一支，都不行換下一個模型再從金鑰 1；今日額度用完記恢復時間跳過；忙碌重試；金鑰只記指紋。（只看了 NET 的 settings.json 結構，金鑰值沒看、沒複製）
- 後端 `Code.gs`：每組改成 `apiKeys`（最多 5）＋`models`（最多 4），存檔也寫 `apiKey`／`model` 第一個給舊版相容。新函式 `aiEntryKeys_`／`aiEntryModels_`／`aiEntryNorm_`／`aiExpand_`／`aiChain_`／`aiEntryMask_`／`aiEntryFromInput_`／`aiTestEntry_`、額度 `aiQuotaGet_`／`aiQuotaMark_`／`aiQuotaReset_`（Gemini 美西午夜含夏令、其他台灣隔天 0 點）／`aiErrKind_`。`botAiList_`、`copyAiList_` 都吃 `aiChain_`（客服、小助理、文案、找官網、linebot 備援全部自動用新順序）。`botCallAi_`：額度標記未恢復直接跳過、忙碌等 3 秒重試一次、今日額度用完寫指令碼屬性 `AI_QUOTA`。
- 前端：新 `frontend/ai-chain.js`（bot.html、copy.html 共用）：模型清單、金鑰清單各自 ↑ ↓ ✕、＋；卡片顯示「模型1 → 模型2・金鑰 N 支・⚠ 幾項今日額度用完」；測試按鈕每個模型 × 每支金鑰一行。`demo.js` 同步。版本參數 20261207a。
- 改到既有行為：
  1. 錯誤訊息多一段「金鑰N」（一組只有一支金鑰時不加，訊息跟以前一樣）；今日額度用完會多「今日額度用完，HH:mm 恢復」。
  2. 忙碌（5xx／overloaded）以前不重試，現在等 3 秒再試一次。
  3. 測試按鈕以前測一個，現在測這組全部模型 × 金鑰（會多打幾次 AI）。
  4. **修舊問題**：以前用 ↑ ↓ 換組順序後按儲存、金鑰欄留空，會沿用「同位置」的舊金鑰（兩組同服務時金鑰會對調）；現在用 `orig` 找回自己那組的金鑰。
- 驗證：新 `apps-script/tests/ai-chain.test.js` 42 項（展開順序、排序後金鑰跟著組、舊格式、上限、系統金鑰去重、額度標記與跳過與過期、忙碌重試、錯誤分類、恢復時間含夏令交界、文案頁）；後端全套 40 個檔通過；讀價格信＋撈客戶離線 35 項通過；無頭 Chrome 示範模式 11 項（兩頁新增／排序／移除／儲存／測試、沒有 JS 錯誤、截圖）。**沒用真的金鑰打 AI**。
- 沒做：linebot（Vercel）那邊打 AI 遇到今日額度用完不會回寫標記（只有 Code.gs 這邊記到的會排到最後），linebot 遇 429 仍會先等 1.5 秒重試一次；要的話再改 `linebot/src/ai.ts` 並重新上傳 Vercel。
- 畫面測試腳本：`C:/Users/jason/AppData/Local/Temp/claude/s/465482780107/scratchpad/cdp.js`（複製 frontend 到同資料夾 fe/、DEMO_MODE=true、本機 8791 埠、Chrome 除錯埠 9333）。

## 交接（2026-12-07 收尾，已由 12-08 接手）
- 已完成並 push（最新 949b853；7082f34 是交接紀錄）：建議書顏色可選、建議書改用評估報告編輯器並合併一頁、本機撈客戶視窗（撈客戶.bat＋思考深度）、開發信 4 款模板、沒 Email 也寫信＋預覽切換版本、撈客戶記錄 token 用量。
- **已完成但還沒 commit**（12-04（六）～12-07，詳見上面各節）：
  - 12-07 AI 多金鑰、多模型：`apps-script/Code.gs`、`apps-script/tests/ai-chain.test.js`、`frontend/ai-chain.js`、`frontend/bot.js`／`bot.html`、`frontend/copy.js`／`copy.html`、`frontend/demo.js`、`frontend/style.css`、`frontend/dark.css`、`README.md`。
  - 讀價格信整套：`讀價格信.bat`、`tools/price-mail/`（server.js、index.html、package.json）、共用 `tools/lib/local.js`、`apps-script/tests/price-mail.test.js`（27 項）、`Code.gs`（productIndex／priceImport／claudeLatestMailPrice_）、`tools/claude-api.js`。
  - 紀錄檔：讀價格信 `logs/` 只留這個月與上個月；撈客戶 `usage-log.jsonl` 同規則＋「清除舊用量紀錄」按鈕。
  - 撈客戶、讀價格信兩個視窗的夜間模式。
  - 同型號分次報價以最新的為主（較舊只記價格紀錄、不改底價）。
  - 前端產品頁：`products.js`／`products.html`／`demo.js`（尚未分類、尚未填寫規格）、`README.md`、`.gitignore`（加 `tools/price-mail/logs/`）。
  - commit 時只 `git add` 上面這些檔；**不可加**：`Mail檔案(寄信用)/`、`kb-source/`（使用者的檔）、`tools/price-mail/logs/`、`tools/price-mail/node_modules/`、`.claude/mail-config.json`、`.claude/claude-key.txt`、`tools/prospect-finder/usage-log.jsonl`、`data.xlsx`、`客戶.xlsx`、`apps-script/ImportData.gs`。commit／push 要等使用者說。
- **使用者要做的**：
  1. `apps-script/Code.gs` 整份重貼 → 執行 `setup` → 發新部署版本（12-07 多金鑰、多模型、12-04（三）（四）的模板與切換版本、本機撈客戶「一起寫草稿」的 `mailCfg`、讀價格信的 productIndex／priceImport、以最新報價為主，全都靠這次重貼）。
  2. 關掉 讀價格信.bat／撈客戶.bat 黑色視窗重開（紀錄檔清理、夜間模式、用量清除按鈕才生效）。
  3. 讀價格信重讀：2026-11-04 起（上次 18 封、抽出 37 筆，卡在 productIndex；抽出結果已存 state.extracted，重跑不再花額度）→ 先截預覽畫面給 Claude 看，**不要先按寫入**。
  4. 前端 push 後 Ctrl+F5。
  5. 第一次在撈客戶.bat 按「匯入」自己確認（之前沒有實際按過，會寫進正式名單）；順便看用量顯示是否正常（只用假 claude 測過）。
- **下次接手先做**：使用者回報讀價格信結果 → 讀 `tools/price-mail/logs/<當天>.log` 找問題；檢查預覽裡同型號多筆是否正確標「有較新報價」。
- **未完成／等使用者**：
  - 報價信件匯入：已做成讀價格信.bat（12-04（六））；使用者已啟用 IMAP 並實跑過一次（12-04（七）），等重貼 Code.gs 後第一次實際寫入。
  - 排程讀信：先不做（寫入要使用者確認）；之後可用 Windows 工作排程器只產生待確認清單。
  - 拆檔（hook 要求）：超過 800 行的 9 個檔（prospects.js 1746、evalreport.js 1683、bot.js 1616、demo.js 1503、calc.js 1393 等）。建議時程：一次拆一個，先 evalreport.js → prospects.js → bot.js → calc.js → demo.js，每個拆完跑全套測試＋無頭 Chrome 示範模式。使用者同意才開拆。
  - 盤點索引過期（盤點後改過 66 個檔，12-05 hook 顯示 74 個）：下次開工跑 `project-scan.py . --check`，照 cds-project-audit 更新 docs/PROJECT-INVENTORY.md。
  - 離線測試腳本還在暫存區（見下），建議搬進 repo（例如 `tools/price-mail/test/`）免得重開機不見；搬之前問使用者。

## 2026-12-08 向量模型跟對話分開、有自己的順序（要重貼 Code.gs＋重新上傳 linebot）
- 使用者原話：「這樣向量模型可以使用嗎／向量模型會被拿去對話：在一組 Gemini 的模型清單裡加了 gemini-embedding-001，自動排序會把它排進對話順序。它不能用來聊天，每次都會失敗一次再換下一個，白白浪費嘗試次數。／向量只用第一把金鑰：第一把壞了或額度用完，知識庫向量就算不出來，客人的問題也轉不成向量。／所以向量模型應該有它的排序」
- 參考 NET `app/ai.py` 的 `_SKIP`（含 "embedding"）：向量模型不放進對話清單。
- `Code.gs`：新 `aiIsEmbedModel_`（名稱含 embed）；`aiEntryNorm_` 分出 `models`（對話）與 `embedModels`（只寫向量模型的組不參與對話）；`botAiOrdered_`（從 `botAiList_` 抽出組順序）；`botEmbedCfg_` 改成：組順序同對話（向量→整個系統→其餘）、模型取第一個有寫向量模型的組（沒寫用服務預設，跟以前一樣、舊向量不用重算）、金鑰 = 同服務同 Endpoint 各組依序全部、今日額度用完排最後，多回 `apiKeys`；`botEmbed_` 一支失敗換下一支（每批 50 筆，下一批從成功那支接著用），新 `botEmbedOnce_`（忙碌重試一次、今日額度用完記標記，跟對話分開記）；`aiTestEntry_` 向量模型實際算一個向量；系統共用金鑰的 `GEMINI_MODEL` 若是向量模型，對話改用預設。
- 只用一個向量模型、不自動換模型：不同向量模型的向量不能互相比，換模型等於整個知識庫要重算（`handleBotKbEmbed` 會依 `cfg.key` 判斷要重算）。
- linebot：`EmbedConfig.apiKeys`（可選）；`embed()` 一支失敗換下一支；舊版管理系統沒這欄照用 `apiKey`。
- 前端：`ai-chain.js` 向量模型那列有「向量」標籤、卡片摘要「對話模型・向量 xxx・金鑰 N 支」、說明文字；`bot.js` 「目前：向量 → 服務 模型（金鑰 N 支依序）」、對話標籤跳過向量模型；`demo.js` 測試結果標（向量）；版本參數 20261208a。
- 改到既有行為：
  1. 模型清單裡寫了 embedding 模型，以前會拿去對話（每次失敗一次），現在不會。
  2. 以前向量只用指定那組的第一支金鑰；現在依序換金鑰，給 linebot 的 `apiKey` 也改成第一支「沒用完額度」的。
  3. 以前向量錯誤訊息「embedding 服務錯誤（模型）：…」；多支金鑰時多「金鑰N」，今日額度用完多「今日額度用完，HH:mm 恢復｜」。
  4. 測試按鈕多測向量模型（多打幾次 API）。
- 驗證：新 `apps-script/tests/ai-embed.test.js` 28 項；後端全套 41 個檔通過；linebot typecheck＋160 項（新增 1 項多金鑰）通過；無頭 Chrome 示範模式 6 項（向量標籤、卡片摘要、目前摘要、測試結果、沒有 JS 錯誤；截圖 bot-embed.png）。沒用真的金鑰打 AI。

## 2026-12-08（二）官網小機器人：指定網頁放左下、可縮小（已 push；Code.gs 可晚點貼）
- 使用者原話：「有一個右下角小機器人的服務，我希望大部分調用的網站還是右下角，但是特定幾個放在左下角或是可以縮小／因為有時候會擋住重要資訊」；「https://www.cetus.tw/下方所有子分頁都是右下角／這兩個是放左下角，可以縮小 https://austincetus-maker.github.io/aoitools/ https://austincetus-maker.github.io/cetustool/」
- `robot-app.js`：`leftOnPaths`（完整網址含任一段文字、不分大小寫 → 整隻放左下，選單／泡泡／頭上文字跟著換邊）；程式預設已寫 `austincetus-maker.github.io/aoitools`、`austincetus-maker.github.io/cetustool`；後台 `leftOn` 與程式預設**合併**（concat，不蓋掉）。`minimizable`：**只有左下的網頁**有「－」縮小鈕 → 縮成 44px 小圓鈕（sessionStorage `aoi_robot_min`，本次瀏覽換頁保留、關分頁重開恢復），點小圓鈕還原並展開；`RobotWidget.minimize()`／`restore()`。cetus.tw 全站右下、沒有縮小鈕。
- `Code.gs` `botRobotCfg_`：新欄位 `leftOn`（一行一個或陣列，去空白、去重複，最多 20 條、每條 200 字）、`minimize`（預設 true）；`bot.test.js` 補 2 項。linebot `web.ts` 原樣轉送 robot，不用改。
- 後台 `bot.html`／`bot.js`：「距離右邊」改「距離左右邊緣」（同一個數字）；加「左下角的網頁顯示『－』縮小鈕」勾選、「改放左下角的網頁」文字框。README 小機器人段已補。
- 改到既有行為：後台「距離右邊」改名「距離左右邊緣」；左下網頁多了縮小鈕（右下的不變）。
- 為何 Code.gs 不用先部署：兩個網址寫在 `robot-app.js` 預設；舊版後端回傳沒有 `leftOn`／`minimize`，`applyRemote` 欄位不存在就沿用程式預設；部署後回傳 `leftOn: []` 也因合併不會洗掉。
- 驗證：後端全套 41 個檔通過；無頭 Chrome 截圖右下／左下／縮小／左下縮小四種狀態；模擬點擊流程（縮小 → 記住 → 縮小時滑過不展開 → 點小圓鈕還原並清記錄）；網址比對 6 例（cetus.tw 首頁與子頁右下、aoitools／cetustool 與子頁左下、同網域其他路徑右下）；右下無縮小鈕、左下有。沒在兩個真實網頁上看過畫面。
- commit 848998b、03b6be8 已 push（使用者：「好，push 上去」）；已清 jsDelivr 快取並確認 CDN 是新版。cetus.tw 首頁原始碼找不到 robot script（可能由網站後台插入），不影響（本來就右下）。

## 2026-12-08（三）真實網頁確認小機器人＋客服視窗跟著放左邊（要重新上傳 linebot）
- 使用者原話：「Code.gs發布完畢」；「第 5 項：打開 aoitools、cetustool，確認機器人在左下、有「－」縮小鈕。幫我完成」；「都完成後發布」。
- 真實網頁確認（無頭 Chrome＋DevTools 協定）：aoitools、cetustool 機器人都在左下（距左 80px）、有「－」鈕，點了縮成小圓鈕、sessionStorage `aoi_robot_min`=1。
- 發現：第一次進站自動跳出的「線上客服」視窗（linebot `widget.js`，後台 autoOpen）仍開在右下，會蓋住右邊的推薦相機表格。
- 修正：`robot-app.js` 在左下的網頁載入 widget.js 時加 `data-position="left"`；`linebot/public/widget.js` 讀 `script.dataset.position`，有帶就用它，沒帶照後台 `position`。右下的網頁不帶，行為不變。
- 改到既有行為：aoitools、cetustool 的客服視窗改開在左邊（原本右邊）；其他網頁不變。
- 驗證：真實網頁換成本機檔測，aoitools／cetustool 客服視窗 `w left`（距左 20px），www.cetus.tw `w right`（距右 20px）；linebot typecheck＋160 項通過。
- 發布：commit eaa966e 已 push；linebot `vercel --prod` 已發布（正式 widget.js 已含 dataset.position）；jsDelivr 已清快取 2 次，但部分節點仍回舊版 robot-app.js，之後再清一次後 CDN 全面更新。2026-12-08 真實網頁（不換本機檔、robot-app.js?v=499085）最終確認：aoitools、cetustool 客服視窗 `w left`（距左 20px），www.cetus.tw `w right`（距右 20px）。完成。（以後 CDN 卡舊版：清 `https://purge.jsdelivr.net/gh/OMG8787/cetus_salesWeb@main/robot-app.js`。）

## 2026-12-08（四）案件進度與草稿助手（Code.gs 已重貼部署；已 commit／push）
- 使用者原話：「每次跟客戶或是設備商對談時都需要先列出草稿，但是每次要列草稿都需要先跟AI講述整個案子跟現在問題，然後才能有草稿，我希望AI可以知道我每次的紀錄，或是我點開專案的時候會自動整理關於此專案的資料，然後幫我加上現在問題生成草稿給客戶或是設備商」；補充：「應該每次專案更新資料的時候都會有三格，1.設備2.客戶3.公司軟體／然後如果哪部分有問題或是訊息更新就可以寫入，然後儲存後AI會察看更新紀錄，然後整理現在情況，直到我之後看專案時，如果說"我要詢問設備咖發狀態"，AI會把這段訊息整理跟我之前紀錄整理一起，給我一個可以傳設備商的官發說詞"您好，根據之前討論到的AOI物件分流，想詢問目前研發狀態如何"」；草稿格式選「每次自己選」（LINE／Email）。
- 後端 `Code.gs` 檔尾新模組：分頁 `CaseProgress`（三格紀錄）、`CaseSummary`（AI 整理的目前狀況，每案一列）、`CaseDrafts`（草稿）；動作 `caseNotesGet`（cases r）、`caseProgressAdd`／`caseSummaryRefresh`／`caseDraft`（cases w）；AI 用 `copyAiList_()`（文案 AI 順序，沒設定退回 BOT AI），一個失敗換下一個；存紀錄後自動整理，AI 失敗紀錄照存回 `aiError`。送 AI 的資料：案件欄位、相關公司、CCD、該案聯繫紀錄（略過「資料修改／改期」、最近 15 筆）、更新紀錄（超過 3 萬字砍最舊）、目前狀況、最近 5 份草稿。草稿規則：不編造、缺的標【待補：…】、不寫底價／進價等內部資訊。沒跑 setup 時第一次使用自動建分頁。
- 改到核心（說明）：`permFor_`、`getRoute_`、`allSchemas_` 各加一段掛上新模組（同 copy／prospect 的寫法），不影響既有動作。
- 前端：新 `frontend/casenotes.js`；`cases.html` 案件詳情最上方加區塊；`cases.js` 只加兩行（打開案件讀取、「儲存修改」時三格有寫就一起存）；`demo.js` 假資料；`style.css`／`dark.css` 樣式；版本參數 20261208a。README 已補。
- 改到既有行為：案件「儲存修改」若「這次更新」三格有寫，會多存一筆更新紀錄並呼叫 AI（多等幾秒、用 AI 額度）；三格空白時跟以前一樣。
- 驗證：新測試 `apps-script/tests/casenotes.test.js` 36 項；後端全套 42 個檔通過；示範模式無頭 Chrome：存進度→整理、從儲存修改順便存、產生草稿、切換案件清空、淺色／深色截圖，沒有 JS 錯誤。**沒用真的 AI 跑過**（正式 Code.gs 要先重貼）。
- 待部署：使用者決定後 commit／push 前端；重貼 `Code.gs` 發新版本（前端先上、後端沒貼時，案件頁新區塊會顯示「讀不到案件進度：未知的操作」，其他功能不受影響）。
- 12-08 使用者：「Code.gs部屬完畢了，幫我把功能都一起 commit 並 push」→ 已和改進事項一起 commit／push。下一步：前端 Ctrl+F5 後，在真的案件填一次三格、產生一次草稿，確認真 AI 的整理與草稿品質。

## 2026-12-08（五）評估報告：新區塊「改進事項（圖＋紅字）」（只動前端；已 commit／push）
- 使用者原話：「評估報告編輯器增加一個工具，讀取"D:\claude\NET"之中的這個功能"改進事項：圖＋紅字（放在產樣照片下方、注意事項上方；文字紅色粗體；可以只有文字、不放圖）"其中的編輯圖片區塊如圖，我希望可以加上此功能，我之後再做數據的時候就可以自己打字、以及數據標註(圖二範例)」（圖一 NET 的編輯圖片工具列：箭頭／方框／圓框／文字、6 色、細中粗、復原、全部清除；圖二 11～17 藍色編號標籤）。
- 判斷：NET 的編輯圖片工具＝本專案既有的 `evalreport-annotate.js`（功能更多：編號、遮蓋型號、直線、螢光框、手繪），不另做；缺的是 NET 的「改進事項」區塊。NET 是 Excel 範本固定位置，這裡做成可自由排序的區塊。
- 做了：`BLOCK_TYPES.improve`（🛠 改進事項）：`{ title:'改進事項', imageWidth:45, items:[{ src, annot, text }] }`；預覽圖在左、紅色粗體字（#e60012）在右，沒圖就整行字；編輯器每項可放圖／移除圖／✏ 標註／上下移／刪除、文字框；`imageRef` 支援 improve（標註存在 item.annot）；Ctrl+V 貼到第一個沒圖的項目，都有圖就新增一項；替代方案建議書的「遮蓋型號」檢查也看 improve 的圖。檔案：`evalreport.js`、`evalreport-render.js`、`evalreport-altplan.js`、`evalreport.html`（新增按鈕、版本參數 20261208a、css 20261208b）、`style.css`、`dark.css`、README。
- 驗證：示範模式無頭 Chrome：新增區塊預設值、兩項（圖＋字、只有字）、預覽紅色 rgb(230,0,18)／粗體 700／換行、標註視窗從改進事項的圖打開（10 種工具），沒有 JS 錯誤；截圖 imp-page.png、imp-annot.png（暫存區）。沒在真實瀏覽器手動畫過標註後按「套用到報告」（沿用既有流程）。

## 2026-12-08（六）案件草稿多幾個選項（要重貼 Code.gs；尚未 commit）
- 使用者原話：「然後產生草稿的地方可以多一些選擇，"不提客戶名稱"、"簡潔"等」。
- 做了：草稿區「給／格式」下面加勾選：不提客戶名稱、簡潔、口語親切、條列重點、委婉催促，加一格「其他要求」（最多 200 字）。後端 `CN_DRAFT_OPTS`、`cnDraftOpts_`、`cnMaskCustomers_`；勾「不提客戶名稱」時，送給 AI 前先把主要客戶、終端客戶、角色含「客戶」的相關公司名稱（含去掉股份有限公司的簡稱，案件編號裡的也算）換成【客戶】，AI 看不到名稱；設備商名稱照常保留。草稿紀錄的「要做的事」後面記下用了哪些選項。檔案：`Code.gs`、`casenotes.js`、`cases.html`（版本 casenotes／demo 20261208b、css 20261208c）、`style.css`、`demo.js`、`casenotes.test.js`。
- 驗證：casenotes 測試 41 項（新增 5 項）、後端全套 42 檔通過；前端 `node --check` 通過。**畫面沒測到**：無頭 Chrome 這次開不起來（cn-ui.mjs 連不上除錯埠），用量快到上限沒再追。下次接手先跑一次示範模式畫面，或請使用者 Ctrl+F5 後看。
- 使用者要做：同意後 commit／push；重貼 `Code.gs` 發新版本（前端先上、後端還沒貼時，勾選項目會被舊後端忽略，草稿照常產生）。

## 2026-12-08（七）案件查詢預設只顯示進行中（只動前端；尚未 commit）
- 使用者原話：「案件查詢這邊住要先顯示尚未結案的專案，除非查看全專案再做顯示，可以查詢專案已成交、已取消、進行中，預設顯示進行中」。
- 做了：`cases.html` 狀態選單改成 進行中（尚未結案，預設）／已成交／已取消／已結案（全部）／全部專案／進行中：需求單已發出／進行中：評估單已發出，旁邊顯示「顯示 N 筆（共 M 筆）」；`cases.js` 新增 `caseStatusMatch`，篩選改在畫面上做（`renderCaseTable`），切換選單不用重新查詢；`loadCases` 不再把狀態送給後端；「↻ 重撈資料」只在有公司／關鍵字篩選時才再查一次。已成交＝已結案且結案結果「完成訂單」、已取消＝「取消」；舊的已結案案件沒有結案結果的只出現在「已結案（全部）」「全部專案」。cases.js 版本 20261208b。
- 改到既有行為：案件管理一打開不再顯示已結案的案件（要看請把狀態改成全部專案）；從客戶管理「相關案件」點過來也一樣只先顯示進行中。
- 驗證：`node --check` 通過；用 node 跑 `caseStatusMatch` 5 種案件 × 6 種選項筆數正確。畫面沒測到（無頭 Chrome 這次開不起來）。

## 2026-12-09 開發名單／客戶：自訂分類、來源改名、依匯入日期查詢（Code.gs 已重貼部署；已 commit／push）
- 使用者原話：「撈客戶功能我希望可以新增匯入的時候可以改分類名稱，這樣我之後再看的時候就可以知道我找的日期或是名稱等。另外開發客戶跟客戶名單應該要可以分類、做備註等。另外要可以根據匯入日期查詢」（附開發名單左側「來源」清單截圖）。
- 做了：
  - 開發名單：新欄位 `Tags`（自訂分類，「、」分隔、最多 10 個、每個 20 字；舊名單分頁第一次讀到會自動補欄位）。匯入時可填「自訂分類」整批加上；來源名稱預設帶今天日期（例如「2026-12-09 檔名」），可改。左側多「自訂分類」「匯入日期」兩個篩選；「來源」「自訂分類」每項滑過去有 ✏️ 可改名（所有名單一起改；改成已有名稱 = 合併；分類改成空白 = 移除）。編輯視窗多「自訂分類」欄；批次多「加上／移除自訂分類」。列表公司欄下顯示匯入日期、分類標籤、備註摘要。
  - 客戶管理：新欄位 `Tags`（同規則），編輯視窗多「自訂分類」欄（會提示已用過的分類），篩選列多「全部自訂分類」下拉（含「未分類」），搜尋也會找分類；列表公司欄下顯示分類標籤與備註摘要；修改紀錄寫「自訂分類：A → B」。名單轉客戶時分類一起帶過去。
  - 後端：`psTagList_`／`psTags_`、`handleProspectRename`（action `prospectRename`，客戶區塊編輯權限）、`custTagsEnsure_`；`psRun_` 多兩個分面（tag、imp）；`prospectImport` 收 `tags`；`prospectBulk` 收 `TagsAdd`／`TagsRemove`。版本：prospects.js、customers.js、demo.js、style.css 都是 20261209a。
- 驗證：新測試 `apps-script/tests/prospects-tags.test.js` 25 項；後端全套 43 檔通過；前端 `node --check` 通過。客戶頁用無頭 Chrome 示範模式測過：存分類、標籤顯示、篩選都對（截圖看過）。**開發名單頁畫面沒測到**：示範模式沒有開發名單的假資料（demo.js 沒有 prospect 動作），要使用者 Ctrl+F5 後看。
- 畫面測試排錯：上次無頭 Chrome「開不起來」的原因之一是本機 8765 埠被別的程式（「任務看板」）占用，打開的根本不是我們的頁面；這次改用 8791 埠就正常。腳本 `serve.mjs`、`ui.mjs`、`site/`（DEMO_MODE=true 的前端副本）在暫存區 `C:/Users/jason/AppData/Local/Temp/claude/s/942914582147/scratchpad/`。
- 使用者要做：重貼 `Code.gs` 發新版本（還沒貼之前，前端的分類欄、改名、匯入日期篩選都不會生效）→ 前端 Ctrl+F5 → 開發名單左側看「自訂分類」「匯入日期」、點來源旁的 ✏️ 改名試一次。

## 2026-12-09（二）開發信學習業務改過的信（Code.gs 已重貼部署；已 commit／push；本機撈客戶工具要重開）
- 使用者原話：「然後陌生開發信件要學習，因為目前都不是我要的內容，我都要重新改過」。
- 做了：業務在「✉️ 預覽/寄信」改過內容後按「寄出」或「存成 Gmail 草稿」，內容跟系統原本給的（AI 草稿或模板）不同 → 存成學習範例（名單試算表新分頁 `MailSamples`，最多 300 封，超過刪最舊）；沒改過的不存、批次寄信與測試寄出不存。AI 寫新信（一鍵生成、查官網時一起寫）帶入最新 4 封範例（同款模板優先），有範例時開頭、長度、語氣照範例寫，不再硬性 300～450 字。寄信設定多「📚 學習範例」：開關（預設開）、範例清單（改後 vs 原本對照）、「不要學這封」刪除。Claude 代查的 `mailCfg` 也回傳最新 6 封範例，本機 `tools/prospect-finder/server.js` 的寫信提示詞帶入。
- 後端：`psMailLearn_`、`psMailSamples_`、`psMailSamplesText_`、`handleProspectMailSamples`、`handleProspectMailSampleDelete`（action `prospectMailSamples` 查看 / `prospectMailSampleDelete` 客戶區塊編輯）；寄信設定新鍵 `learn`。前端 prospects.js 20261209b、style.css 20261209b。
- 驗證：新測試 `prospects-mail-learn.test.js` 13 項；後端全套 44 檔通過；前端、本機工具 `node --check` 通過。**畫面沒測到**（示範模式沒有開發名單假資料），要使用者 Ctrl+F5 後看。
- 使用者要做：重貼 Code.gs 發新版本；Ctrl+F5；改幾封信寄出或存草稿，再到「⚙️ 寄信設定」看範例有沒有記到；撈客戶.bat 關掉重開。

## 2026-12-10 「遮蓋型號」改成智慧消除（尚未 commit；只改前端，不用重貼 Code.gs）
- 使用者原話：「原廠給我們的都有包含浮水印……現在有修改文字，但是感覺是辨識背景色然後覆蓋而已，如果背景顏色複雜就會弄錯顏色，會很突兀」。
- 改 `frontend/evalreport-annotate.js`：新增 annotTextMask／annotDiffuse／annotFindClone／annotInpaint／annotErasePatch（純 JS）。做法：挖掉框內跟框外顏色不同的像素 → 在附近找紋理最像的背景搬過來並做 Poisson 式色差補平 → 找不到就由外往內推進補色＋加周圍顆粒。工具列多「消除方式」：智慧去字（預設）／整塊補背景（淡浮水印）／純色覆蓋（舊做法），選擇記在 localStorage `annot_cover_mode`。補好的背景存成 annoKind='erase' 圖片物件（鎖住不能拖、可刪除還原）。`evalreport.html` 版本參數改 20261210a，README 第 62 行已更新。
- 驗證：合成圖 node 測試（暫存區 `C:/Users/jason/AppData/Local/Temp/claude/s/681403433367/scratchpad/inp/t.js`、`t2.js`）框內平均誤差：漸層 18.8→0.0、條紋 27→1.5～2.2、漸層+網格 22.8→0.1～0.4、雜訊顆粒 15→10～14；整行字中只擦一個字不會把隔壁字搬進來；500×150 框約 70ms。無頭 Chrome 實際操作標註視窗（`ui.html`）黑字＋改寫、淡浮水印整塊都正確。
- 限制：附近沒有相似背景（例如字壓在照片的複雜物件上）時只能平滑補色，會比較糊。

## 2026-12-10（二）開發信新寫法＋批次重寫（已 commit 8a99a36；Code.gs 已部署；撈客戶.bat 要重開）
- 使用者原話：「目前信件都很不滿意都要再改過一次」「要讓AILLM理解公司品項，目前就是AOI，遇到同業就推機台應台、GIVI光學尺、磁力尺等、遇到設備商就都推，主要是用合作當目的切入，不要太多廢話，不需要介紹他們公司，只要知道他們有甚麼可以配合上就好，現在很多贅詞」「應該直接說明我們目的跟配合項目最後問候即可」。
- `Code.gs`：新增 `PS_MAIL_RULES`／`PS_MAIL_PUSH`／`psMailRulesText_`（寫死、不受寄信設定影響）；`psMailDraft_` 拿掉「說明從官網了解到對方能力」「300～450 字」，改帶寫法規定、原本的草稿、這次額外要求；4 款預設模板改短版（不介紹對方、加 GIVI）、同業／設備商模板標籤改名；公司簡介預設加 GIVI 代理；新動作 `prospectMailRewrite`（一次 ≤10 家、200 秒內，已寄出／拒絕聯絡／隱藏略過，沒官網用名單資料＋原草稿，什麼都沒有回 nosource）；Claude 代查 `mailCfg` 多回 `rules`。
- `tools/prospect-finder/server.js`：寫信提示加入系統的寫法規定（`mailRulesPrompt`），官網內容只用來挑配合項目。
- `frontend/prospects.js`：批次動作「✨ 重寫開發信」（款式下拉＋這次額外要求，每次送 3 家、顯示進度，完成後保留勾選方便接著批次寄信）；`prospects.html` 版本參數 20261210a。示範模式本來就不支援開發名單，沒有補假資料。
- 測試：新增 `apps-script/tests/prospects-mail-rewrite.test.js`（22 項）；`prospects-mail.test.js`、`prospects-mail-learn.test.js` 中檢查舊模板文字／300～450 字的斷言改成新寫法；後端全套 45 個檔全過。批次重寫按鈕沒在真實瀏覽器點過（開發名單要登入真資料）。
- 待確認：「機台應台」解讀為「機台應用（運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動）」，使用者若是別的意思要改 `PS_MAIL_PUSH.peer` 與 peer 模板。寄信設定若曾自訂過模板，要按各款「還原預設」才會換成新短版（寫法規定不受影響，一律套用）。

## 2026-12-10（三）單封重寫補強＋「符合條件的全部」重寫（已 commit 8a99a36 並 push；GitHub Pages 已發布；使用者 12-10 回報 Code.gs 已重貼部署）
- 使用者 12-10 已部署（二）的版本，問「可以針對這封信重寫，也可以批次選數量跟條件全部重寫嗎」，回覆三項限制後原話：「都要，三項都補上」。
- `Code.gs`：`handleProspectMailPreview` 的一鍵生成帶 `extra`（額外要求）、`prevBody`（視窗目前內容，沒有就用存的草稿）；讀不到官網時改依名單資料＋原內容寫，連產品／產業／草稿都沒有才失敗；回傳多 `fromSite`。`handleProspectMailRewrite` 加 `plan: true`（`psRewritePlan_`）：照篩選取前 200 家要重寫的（已寄過、拒絕聯絡略過），`since` 可接續上一批（跳過 MailAt ≥ since），回傳伺服器時間 `now`。
- 前端：預覽視窗加「一鍵生成文案的額外要求」欄；批次重寫允許「符合條件的全部」，第二次執行同一篩選會問要不要接著做（記在頁面記憶體，重新整理就忘記）。`prospects.js?v=20261210b`。
- 改到的既有行為：沒官網但名單有產業分類的公司，按「一鍵生成文案」以前直接失敗，現在會照名單資料寫。測試 `prospects-mail.test.js` 這條改成新行為，「沒官網」改用新的一筆測試資料；`prospects-mail-rewrite.test.js` 加 8 項（共 30 項）。後端全套 45 個檔全過。
- 沒驗證：預覽視窗與批次接續的畫面沒在真實瀏覽器點過（開發名單要登入、示範模式不支援）。

## 2026-12-10（四）開發信加「鑫堡技術與能力清單」＋推薦理由（未 commit；Code.gs 要重貼）
- 使用者原話：「應該可以寫提示詞，讓AI這邊知道我們公司現有的技術、能力，然後寫一個合適推薦」。
- `Code.gs`：寄信設定多一個 `capabilities`（技術與能力清單，最多 4000 字，有預設：AOI 各檢測項目、視覺零組件、運動控制、GIVI，每行「能力 → 適合的對象 / 用途」）；`psMailDraft_` 提示詞帶入清單，`PS_MAIL_RULES` 第 1 條改成條列只能從清單挑、寫成「能力：對對方的用途」；AI 多輸出 `reason`（推薦理由，不放進信裡），單封預覽與批次重寫都回傳；Claude 代查的 `mailCfg` 也帶 `capabilities`。
- 前端：寄信設定加「鑫堡技術與能力清單」欄；預覽狀態列顯示「💡 推薦理由」。`prospects.js?v=20261210c`。本機撈客戶工具 `server.js` 提示詞加能力清單（`mailCapsPrompt`）。
- 改到的既有行為：AI 條列的配合項目改成只能從能力清單挑（以前是依簡介自由挑）。推薦理由沒有存進試算表，只在當下產生時顯示。
- 測試：`prospects-mail-rewrite.test.js` 加 6 項（共 36 項）。
- 12-10 使用者原話：「FAU、CPO等先進封裝。需要寫入實際能力」，勾選四項為實際做得到：FAU 光纖端面檢測、FAU 光纖間距／位置量測、CPO 光纖對位（主動／被動）、CPO 封裝外觀檢測 → 加進 `PS_MAIL_DEFAULTS.capabilities`「先進封裝（FAU、CPO）」段（→ 後面的適用對象是推論，請使用者核對）；未 commit，Code.gs 要重貼。
- 使用者問「撈客戶.bat 也會先讀公司能力跟喜好信件嗎？我需要他一起讀取」：本來就會讀（勾「寫開發信」時，從系統 mailCfg 讀能力清單與學習範例），`server.js` 執行紀錄改成明列「已讀能力清單 N 行／已讀你改過的信 N 封」，沒讀到會警告。
- 待辦（hook 提醒）：9 個檔超過 800 行（prospects.js 1910、evalreport.js 1726、bot.js 1635、demo.js 1579、common.js 1419 等），要拆檔，等使用者同意再開始。

## 交接（2026-12-08 第二次收尾，下一個對話從這裡接）
- 12-09 收尾：使用者原話「部屬完畢，寫交接後發布」→ Code.gs 已重貼、發新部署版本（不用 setup：Tags 欄、MailSamples 分頁第一次用到時自動補）；12-09 兩節的修改已 commit 並 push（GitHub Pages 會自動發布前端）。12-08（六）（七）兩節標題寫「尚未 commit」，實際已在 commit 86c0c32。12-09 使用者還要做：Ctrl+F5 看開發名單「自訂分類／匯入日期」篩選與 ✏️ 改名、改兩三封信寄出或存草稿後到「⚙️ 寄信設定」看學習範例、撈客戶.bat 重開；下次接手先問開發信學了之後品質如何。拆檔清單裡 prospects.js 現在 1831 行、demo.js 1579 行，建議時程照下面不變；拆檔清單裡 prospects.js 現在 1795 行、demo.js 1579 行，建議時程照下面不變。
- 這場對話做完（12-08 全部已 commit／push、已部署）：
  - 小機器人左下＋客服視窗跟著放左邊（robot-app.js、linebot widget.js；commit eaa966e、a8eb877）：linebot 已發布 Vercel、Code.gs 已重貼，Claude 用無頭 Chrome 在 aoitools、cetustool 真實網頁確認過。
  - 案件進度與草稿助手（見 12-08（四））＋評估報告「🛠 改進事項」區塊（見 12-08（五））：commit 3a2a49c 已 push；使用者原話：「Code.gs部屬完畢了，幫我把功能都一起 commit 並 push」。
- 前一次收尾（12-08）留下的紀錄：使用者原話「部屬完畢，繼續完工」→ Code.gs 已重貼、setup、發新部署版本；`linebot` 已重新上傳 Vercel。已 commit 並 push 9f03eec（12-04～12-07 全部：AI 多金鑰／多模型、讀價格信整套、產品頁、夜間模式、紀錄檔清理）。盤點索引已重跑（2026-12-08，`docs/PROJECT-INVENTORY.md`、`.claude/project-scan.json`）：原始碼 73、循環 0、問題 9 項（都是超過 800 行）。使用者「Code.gs發布完畢」→ 後台 BOT 設定可以自己加左下網頁、關縮小鈕。
  - 前一次收尾的原句（保留）：「之後的 commit 是盤點索引＋這份交接」；使用者要做的（12-08 向量那段之後）第 0 項「`apps-script/Code.gs` 整份重貼 → 發新部署版本；`linebot` 重新上傳 Vercel」已完成（12-08 使用者：「部屬完畢」）；第 1 項原文「前端 Ctrl+F5（BOT 設定、文案製作的 AI 區才會是新版）」；第 5 項「（12-08 小機器人）打開 aoitools、cetustool 確認機器人在左下、有「－」縮小鈕」→ 已由 Claude 用無頭 Chrome 在兩個真實網頁確認（見 12-08（三））；第 6 項「（可晚點）`Code.gs` 整份重貼 → 發新部署版本」已完成。
  - 當時的行數（已更新為下面新的）：evalreport.js 1683、bot.js 1618、demo.js 1534；當時後端測試「12-08 41 個檔全過，含 ai-embed.test.js」（現在 42 個）。
- **使用者要做的**：
  1. 前端 Ctrl+F5。
  2. 找一個真的案件，在「🧭 案件進度與草稿助手」三格各填一點按「儲存進度」，看 AI 整理的目前狀況；再輸入一句要做的事產生一次草稿（**第一次用真 AI 跑**，之前只在示範模式用假 AI 測過）。
  3. 評估報告加一個「🛠 改進事項」，放圖 →「✏ 標註」→「套用到報告」，確認流程正常（這段沒在真實瀏覽器手動測過）。
  4. 到 BOT 設定 → AI 模型按一次「測試」確認每個模型 × 金鑰都 ✓（12-07 多金鑰功能後還沒回報）。
  5. 關掉 讀價格信.bat／撈客戶.bat 黑色視窗重開。
  6. 讀價格信重讀：2026-11-04 起（抽出結果已存 state.extracted，重跑不再花額度）→ 先截預覽畫面給 Claude 看，**不要先按寫入**。
  7. 第一次在撈客戶.bat 按「匯入」自己確認（會寫進正式名單）；順便看用量顯示是否正常。
- **下次接手先做**：問使用者第 2、3 項的結果（AI 整理／草稿品質要不要調提示詞，提示詞在 `Code.gs` 的 `CN_SUMMARY_SYSTEM`、`cnDraftSystem_`）；使用者回報讀價格信結果 → 讀 `tools/price-mail/logs/<當天>.log` 找問題，檢查預覽裡同型號多筆是否正確標「有較新報價」。
- **未完成／等使用者**：
  - linebot 額度回寫（可選）：linebot 遇今日額度用完不會回寫標記；要的話改 `linebot/src/ai.ts` 並重新上傳 Vercel。
  - 排程讀信：先不做（寫入要使用者確認）；之後可用 Windows 工作排程器只產生待確認清單。
  - 拆檔（hook 要求，使用者同意才開拆）：超過 800 行的 9 個檔——prospects.js 1746、evalreport.js 1726、bot.js 1635、demo.js 1574、common.js 1419、calc.js 1393、products.js 1144、linebot/src/staff.ts 928、cases.js 874。建議時程：一次拆一個，先 evalreport.js → prospects.js → bot.js → calc.js → products.js → cases.js → staff.ts → demo.js，common.js 最後（核心檔，被每頁引用）；每個拆完跑全套測試＋無頭 Chrome 示範模式。
  - 盤點索引之後改過 25 個檔（hook 門檻 20）：下次開工先跑 `py -3 ~/.claude/claude-dev-system/tools/project-scan.py . --check`，照 `cds-project-audit` 重跑盤點更新 `docs/PROJECT-INVENTORY.md`。
  - 離線測試腳本還在暫存區（見下），建議搬進 repo（例如 `tools/price-mail/test/`）免得重開機不見；搬之前問使用者。
- **不可 commit**：`Mail檔案(寄信用)/`、`kb-source/`、`tools/price-mail/logs/`、`node_modules/`、`.claude/mail-config.json`、`.claude/claude-key.txt`、`tools/prospect-finder/usage-log.jsonl`、`tools/price-mail/state.json`、`data.xlsx`、`客戶.xlsx`、`apps-script/ImportData.gs`。
- **測試指令**：
  - 後端 `node apps-script/tests/run-all.js`（12-08 42 個檔全過，含 casenotes.test.js 36 項）。
  - 讀價格信＋撈客戶離線整套：`node C:/Users/jason/AppData/Local/Temp/claude/s/959437693640/scratchpad/pm/run-test.js D:/claude/CetusSalesWeb`（35 項；同資料夾 fake-gas.js、假 claude；用 PM_LOG_DIR、CLAUDE_EXE、CLAUDE_API_URL、PF_NO_OPEN=1）。用量清除測試：同暫存區 `pu/t.js`。
  - 本機撈客戶的假 claude 測試腳本在暫存區（pf-fake.js／pf-test.js，重開機可能不見），重寫時用環境變數 PF_PORT、PF_FAKE_LOG、PF_USAGE_LOG、CLAUDE_EXE、PF_NO_OPEN=1。
  - 案件助手、改進事項的畫面測試腳本在暫存區 `C:/Users/jason/AppData/Local/Temp/claude/s/942914582147/scratchpad/`（cn-ui.mjs、imp-ui.mjs；fe/ 是 DEMO_MODE=true 的前端副本），重開機可能不見。
  - 畫面：無頭 Chrome `--headless=new --screenshot`（測夜間模式時在 `<script>` 前插 `document.documentElement.classList.add("dark")`）。

## 2026-12-10（五）Claude 代寫開發信（不用系統 AI 金鑰）
- 使用者原話：「一次檢查我的"未處理"的公司開發信件，檢查他們的官網，並且撰寫新的信件，不要使用我APIKEY的流量，使用claude，先寫一封我檢查看看」→ 確認後「先做10家」。
- 做法：`node tools/claude-api.js list` 取未處理名單 → `websearch.py fetch` 讀官網 → 照寫法規定＋能力清單寫信 → `claude-api.js fill` 只在沒有草稿時存（不寄出）。
- 已存草稿 3 家：天正國際（row 96）、建暐精密（row 99）、貝達先進材料（row 114）。
- 第 2～11 筆其餘 8 家沒寫：聯宙（環境監測系統）、Entegris（材料／污染控制外商分公司）、GTI（EDA 軟體代理）、Maxell 台灣（電池膠帶銷售）、台灣三菱電機自動化（FA 大廠，運動控制是競品）→ 跟能力清單不合；德瑞精密（官網讀不到內容）、K-Max（網站擋自動讀取）、Lintec（只看到膠帶，設備業務不確定）→ 待人工判斷。
- 下一步：未處理 788 家，下一個對話從名單第 12 筆起（list offset 約 12）繼續，每批 20 家；不合的請使用者決定要不要標「無效」或隱藏。

## 2026-12-10（六）開發狀態加「其他業務已開發」「同業不開發」（未 commit；Code.gs 要重貼）
- 使用者原話：「開發信件多幾個狀態，1.其他業務已經開發2.同業不開發，因為現在都是點無效，但有些是真正無效，所以三種狀態會混合」。
- `PS_STAGES` 加兩個（排在「已轉客戶」後、「無效」前）；前端初始清單、顏色（style.css）同步；`prospects.test.js` 狀態數 7→9 並加一項斷言。後端全套 45 檔通過。
- 已經標成「無效」的舊資料不會自動分類，要使用者自己改。

## 2026-12-10（七）Claude 代寫開發信第 2 批（10 家已存草稿）
- 使用者原話：「再做10家未處理」。
- 已存草稿（只在沒有草稿時存，沒寄出）：暉盛科技 207、達航科技 216、TAIWAN MABUCHI 259、台超企業 282、鑫野智動 297、耀毅企業 349、弘翔精密 364、台燿科技 625、宏崴實業 703、聚賢研發 706。
- 當同業寫（只推運動控制、GIVI、零組件）：台超（影像量測儀）、耀毅（代理 Panasonic、有 AOI 系統）、弘翔（視覺零組件代理）。
- 這批略過：沃豐貿易、Technic、信紘科、吉利康（跟能力清單不合）；台灣先進智動、亙順（網站連不上）、研杰（網站建置中）、順達、創研（官網沒有內容）→ 待人工判斷。
- 下一步：沒有草稿的未處理名單 list(noMail) 從 offset 約 30（台灣脈動、多亦…）繼續。

## 2026-12-11 Claude 代寫開發信：補寫之前略過的公司（17 家已存草稿）
- 使用者原話：「業務不合也會需要自動化或是運動控制等需求，所以還是要撰寫開發信，幫我全部完成」。
- 已存草稿（只在沒有草稿時存，沒寄出）：聯宙科技 111、德瑞精密機械 136、Entegris 142、Grand Technology 156、建泓科技（K-Max）190、琳得科先進科技 200、台灣麥克賽爾 201、台灣三菱電機自動化 205、利機企業 211、沃豐貿易 239、Technic Taiwan 263、信紘科技 277、吉利康 288、順達科技 693、研杰科技 704、亙順企業社 705、創研科技 708。
- 官網讀不到的公司，改用搜尋查業務：順達（電池模組）、研杰（IIoT 系統整合）、創研（LCD／觸控面板設備）、K-Max＝建泓科技（ESC 靜電吸盤）。亙順企業社查不到業務，寫成通用版（運動控制、AOI、GIVI）。
- 中文名查不到的用英文名：Entegris、Grand Technology、Technic Taiwan。
- 沒寫：台灣先進智動 701，已解散（2025-05-05 撤銷登記）→ 建議標「無效」。
- 下一步：未處理名單從 711 多亦開始，接著是奧圖麥森、群智自動化……

## 2026-12-11 多信箱擷取＋Claude 代寫開發信第 3 批（30 家）
- 使用者原話：「1.如果沒有信箱就在抓一次，然後系統要擷取多信箱，如果一間公司抓到多個信箱就全部拿下來，存在系統中，因為我寄信可以一次寄出多信件。2.幫我把抓取多信箱的指令也寫道入撈客戶的工具中 3.繼續修改接下來30間」。
- 系統（Code.gs `psApplyEnrich_`）：「找官網與聯絡方式」抓到的多個信箱，除了第一個存主要 Email，其餘也加進「其他聯絡人」（Contacts），寄信時一起寄。人資、投資人關係、noreply 這類不加，只留在「其他聯絡方式」。最多從 5 個放寬到 10 個。測試：prospects-enrich 加 2 項，全套 45 個檔都通過。**要重貼 Code.gs 並部署。**
- 撈客戶工具（tools/prospect-finder/server.js）：結果新增 `emails` 欄（所有信箱），提示詞要求首頁、聯絡頁、各部門／據點都要看，沒有就再找一次。匯入時第一個存 Email，其餘存 Contacts。
- 第 3 批 30 家草稿已存（沒寄出）：711～786。信箱查三輪：官網＋聯絡頁 → 會執行網頁程式的讀取工具＋搜尋 → 讀取工具存下的全文＋協會（TEEIA）廠商頁。只收同網域或官網、協會頁直接列出的信箱。18 家有信箱，其中騰柏、詠翊、健昇、勤友有多個。
- 三輪都沒查到信箱（信已寫好，可貼聯絡表單）：多亦、奧圖麥森、群智、亞達、宙揚、台灣脈動、奈米趨勢、準力、美橙、凱勒斯、倢鋒、翔緯。
- 當同業寫（只推運動控制、GIVI、零組件）：奈米趨勢、鑑微、翔緯。運動控制同業（改推 AOI、GIVI、相機）：台灣脈動、健昇、宙揚。
- 頌欣機械官網換成 https://www.sunghsing.com/（系統裡的舊網址已關站，代寫工具只補空白不能改，請人工更新）。多亦查不到業務，寫成通用版。
- 下一步：未處理名單從 786 之後繼續。

## 2026-12-11 補寫 AOI＋Claude 代寫開發信第 4 批（30 家）
- 使用者原話：「看到這篇，沒提到任何AOI」（建暐精密）；千附、明遠「這篇似乎是舊的」。
- 規則（已存記憶 mail-aoi-explicit）：同業以外，每封內文都要明寫「AOI」；設備商也要把 AOI 當選配模組放第一項。
- 修正 32 封（redraft，只改沒寄出的）：我之前寫的 30 封裡內文沒出現「AOI」的，條列改成「AOI 尺寸量測／AOI 外觀瑕疵檢測／AOI 讀碼／AOI 定位對位」；建暐、Grand Technology、長智、勤友重寫加 AOI 項目；千附 97、明遠 98 舊格式改新寫法。天正、貝達已不在未處理名單，沒動。
- 第 4 批 30 家草稿已存（787～843，跳過已解散的 701）：28 家有信箱。丸正科技、靄崴科技官網打不開也查不到業務，寫成通用版、沒信箱。同業寫法（不推 AOI）：可成應材、和全豐、陽程、凱諾、麥科、光焱、大量、立璽。
- **舊格式草稿很多**：未處理名單 787 家中有 735 封沒寄的草稿，我寫的約 90 封，其餘 600 多封是之前系統 AI 或匯入時寫的舊格式（會介紹對方公司、可能沒寫 AOI）。代寫工具讀不到草稿內文，無法一封封挑；要重寫需使用者決定範圍。
- 下一步：沒有草稿的未處理名單還有約 21 家（844 起）；舊格式草稿要不要重寫等使用者決定。
- 待辦（hook）：9 個檔超過 800 行（prospects.js 1913、evalreport.js 1726、bot.js 1635、demo.js 1579、common.js 1419…），要使用者同意才拆。

## 2026-12-11 舊格式開發信全部重寫（685 封，用 Claude）
- 使用者原話：「好，加讀草稿的功能，用Claude重寫舊錯誤格式的信件」→ 部署後「Code.gs部屬完畢，請開始執行」。
- Claude 專用金鑰新增 `drafts`（只讀未寄出草稿全文；Code.gs `claudeDrafts_`，claude-key 測試 +3 項）。已部署。
- 未寄出草稿 765 封：舊格式（介紹對方公司、另寫鑫堡介紹段）673 封 + 非同業沒寫 AOI 12 封，共 685 封全部用 redraft 改寫，署名統一換成目前版本。檢查：重讀後舊格式 0、非同業沒 AOI 0。
- 改法（沿用舊信裡依官網挑好的檢測項目，不重讀官網）：
  - 同業（Peer 或舊信寫「互相支援」）119 封 → 同業寫法（運動控制、GIVI、相機零組件）。
  - 舊信以產線角度寫的 → 一般客戶寫法（AOI 項目 2～3 項＋樣品取像測試）。
  - 設備商 → AOI 放第一項（可作為設備選配模組）＋運動控制＋GIVI。
  - 舊信本來就是通用版（官網讀不到）173 封 → 照類型的通用版。
- 下一步：沒有草稿的未處理名單約 21 家（844 起）。

## 2026-12-11 通用版改寫＋沒草稿的補寫＋信箱補抓（用 Claude）
- 使用者原話：「173 封舊信也要依照新的開發信格式，請查詢對方公司資料並撰寫，另外把全部沒完成的都完成」。
- 通用版 173 封：查官網後依對方業務重寫；21 家沒草稿的（844～864，點膠機廠為主）新寫；另 26 家通用版（傳動元件、工業電腦等）用對應類型重寫。丸正 797、靄崴 810 查不到業務，維持通用版。
- 重寫時誤蓋了 12 封我寫的同業信（Peer 欄空白）→ 已用原稿恢復，22 家同業的 Peer 欄補上「本身做視覺／檢測或量測相關（Claude 代寫時判定同業）」。
- 信箱補抓：官網爬到的同網域信箱補進 Contacts 40 個；沒有信箱的 50 家（不含已解散的 701）再抓一次，45 家補到（官網、同網域或 TEEIA 等名錄列出的；人資、投資人關係、範例信箱不收）。
- 仍沒信箱 5 家：SEM-SOURCES 239、台灣馬淵 259（萬寶至馬達是別家，不收）、美橙 756、成印 848、武藏 855。
- 請人工處理：701 台灣先進智動已解散，標「無效」；頌欣官網改 https://www.sunghsing.com/。
- 待辦（hook）：9 個檔超過 800 行（prospects.js 1913、evalreport.js 1726、bot.js 1635、demo.js 1579、common.js 1419…），要使用者同意才拆。

## 2026-12-11 評估報告「智慧去字」改用範例式補圖（只改前端，不用重貼 Code.gs）
- 使用者原話：「剛剛嘗試，兩功能都沒辦法智慧回補」（深色圖表上擦 0.94／0.74 標籤，留下紅色、藍綠色糊斑）。
- 根因：①判斷字的規則把「框外出現過的顏色」都當背景，紅字跟旁邊紅虛線同色就擦不掉；②舊補法整塊搬背景或平滑推進，線條接不回去、會吸到旁邊資料線的顏色。修 2 次不好＝方法錯，改用現成方法。
- 改 `frontend/evalreport-annotate.js`：
  - 判斷字：框外一圈至少 4% 的顏色才算背景；碰到框邊或「細長且框外同列／同行有同色線」的一串（格線、虛線、資料線）保留，只挖整個在框內的字。
  - 補圖：Criminisi 2004 範例式補圖（[論文](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/criminisi_tip2004.pdf)），先補有線條穿進來的邊；拆成平滑底色（兩次方框模糊、排除線條，半徑 20）＋細節，只在細節上貼小塊；要貼的那半也要細節小，避免平白貼進別處線條。框大時小塊變大、比對位置變少。拿掉舊的 annotFindClone／顆粒雜訊。
  - `evalreport.html` 版本參數 20261211a；README 第 62 行補一句。
- 驗證（暫存區 `C:/Users/jason/AppData/Local/Temp/claude/s/681403433367/scratchpad/wm/`，用使用者的截圖跑 annotInpaint）：智慧去字不論框緊或框寬，0.94／0.74／0.64 都乾淨、虛線實線保留；提示框也能擦掉。合成圖（`inp/t.js`）smart 框內誤差：漸層 1.0、條紋 1.5、漸層+網格 2.5～3.0、雜訊 9.5（舊版 0／2.2／0.1／10.2）；500×150 大框 1.3 秒（舊版 0.08 秒）。**沒用無頭 Chrome 點過標註視窗**（對外介面 annotErasePatch 沒改）。
- 已知限制：「整塊補背景」框到一大段虛線時，框內虛線會斷；圖表上的字請用「智慧去字」。

## 2026-12-14 撈客戶／讀價格信改成雲端也能跑（進行中）
- 使用者原話：「我想要讓他可以線上執行我找客戶，開發客戶的功能」「還有接收報價」「這些bat的功能都希望讓線上也能執行」「要，關機也要能跑，先測 IMAP」。目的：用 Claude Duet 叫雲端 Claude Code 做事，電腦關機也行。
- 現況：`撈客戶.bat`、`讀價格信.bat` 都是本機 127.0.0.1 小網頁＋本機 `claude -p`＋`tools/claude-api.js`（金鑰在 POST 內容，雲端只能用環境變數 `CLAUDE_KEY`，網路密鑰不適用）。讀價格信用 IMAP titan.url.com.tw:993。
- 第一步：已派雲端 agent 測 993 埠能不能連（只讀歡迎訊息、不登入）＋網頁連線等級。結果出來再決定讀價格信能否上雲端。
- 之後計畫（大改）：把兩個 server.js 的流程拆成命令列工具（本機與雲端共用）、規則寫進 repo 的 skill（記憶只在本機）、使用者在 claude.ai/code 建 Full 網路的雲端環境並放 `CLAUDE_KEY`。
- 2026-12-14 測試結果：雲端 agent 實際落在本機跑（Agent 的 remote 隔離沒生效），本機 993 能連（Dovecot 歡迎訊息）、網頁全通——**不代表雲端**。下一步：使用者在 claude.ai/code 建 Full 網路環境，開雲端對話跑測試指令。
- 2026-12-14 使用者追加原話：「我希望兩方式都保留 然後網頁版也可以直接連，這樣我用手機開APP的時候就可以直接呼叫更新價格信、撈客戶、批次寄信」。
  - 批次寄信：網頁已有（Code.gs `handleProspectMailBulk`），不用新做。
  - 觸發方式〔已查證 https://code.claude.com/docs/en/routines〕：雲端排程任務（routine）加 API 觸發 → `POST https://api.anthropic.com/v1/claude_code/routines/<trig_id>/fire`，標頭 `Authorization: Bearer <token>`、`anthropic-beta: experimental-cc-routine-2026-04-01`、`anthropic-version: 2023-06-01`，內容 `{"text": "..."}`，回 `claude_code_session_url`。research preview、算使用者帳號用量。
  - 設計（大改，尚未動工；讀完兩支 server.js 定案）：
    1. 拆共用模組：`tools/prospect-finder/core.js`（PEERS、SCHEMA/schemaFor、buildPrompt、mail*Prompt、markDuplicates、mailKindFor、toRow）、`tools/price-mail/core.js`（readMails/IMAP、EXTRACT/LOOKUP schema 與 prompt、markOlder、toImportItem、比對）。server.js 改引用，行為不變（純重構要腳本比對前後輸出）。
    2. 雲端入口 `tools/cloud/run.js`：`prospect prepare <條件JSON>` 輸出 prompt+schema 檔 → 雲端 Claude 自己上網做、寫結果 JSON → `prospect finish @結果` 比對重複、套模板、import。`price prepare` 讀 IMAP（帳密走環境變數）輸出抽價 prompt → Claude 抽 → `price lookup`／`price finish` 寫「待確認」（不直接 priceImport）。不依賴雲端裡再跑 `claude -p`。
    3. 讀過的信狀態：雲端 VM 不保留檔案，state 要存系統（新 claudeApi op，或靠系統擋重複＋lastRead 存 Script Properties）。
    4. Code.gs：新 action 送雲端工作（Fire URL、token 存 Script Properties，只有管理者可設；「雲端工作」表記錄 id／種類／參數／對話網址／狀態；同種工作跑著不能再送）；claudeApi 加 op：回報工作狀態、寫待確認價格、讀待確認；網頁確認後才 priceImport。setup 要可重跑。
    5. 前端：撈客戶（條件）、更新價格信按鈕、工作狀態與對話連結、待確認價格勾選頁；demo.js 補假資料；README 登記。
    6. `.claude/skills/` 寫雲端任務說明（開發信規則：要寫 AOI、公司名不自翻、排除同業、不重複不覆蓋）——記憶只在本機。
  - 使用者要做：claude.ai/code 建 Full 網路環境（環境變數 CLAUDE_KEY、IMAP 帳密）、跑 IMAP 測試指令（見本節上方對話）、建 routine 加 API 觸發、把 Fire URL＋token 填進系統、重貼 Code.gs。
  - 2026-12-14 用量守門 80%，停在設計完成、未改程式。下次從第 1 步開始。
- 2026-12-14 22:00 後完成實作（使用者說「繼續」）：
  - `3e44f11` 純邏輯拆到 `tools/prospect-finder/core.js`、`tools/price-mail/core.js`（純函式改前後輸出逐位元組相同 30,901 bytes；假 claude＋假系統完整流程新舊版逐位元組相同 8,038 bytes）。
  - `8585338` Code.gs 雲端工作模組（CloudJobs／CloudPrices／CloudMails、cloudJobStart 觸發 routine、cloudCfgSave 只有管理員、價格待確認；金鑰加 jobUpdate／mailState／pricePending）；測試 cloud-jobs 50 項。過程中抓到編號同毫秒重複的 bug，已改「時間＋亂數」。
  - `27b8941` `tools/cloud/run.js`＋`.claude/skills/cloud-jobs/SKILL.md`（開發信規則寫進 repo）＋`tools/tests`（cloud-run 28 項、local-tools 11 項）。
  - 前端 `cloud.html`／`cloud.js`（入口：開發名單庫標題旁、產品搜尋標題旁）、demo.js 假資料、README、CLAUDE.md 測試指令。無頭 Chrome 示範模式操作：送出／重送被擋／完成／確認價格／略過／價格信、手機 390px 無橫向捲動、無 console 錯誤。
  - 全套：後端 46 檔、tools 2 檔通過。linebot 沒動。
- **還沒做（要使用者）**：① 重貼 Code.gs＋執行 setup＋發新部署版本 ② claude.ai/code 建 Full 網路環境（CLAUDE_KEY、PM_HOST／PM_USER／PM_PASS）③ 在雲端跑 IMAP 測試（`titan.url.com.tw:993`，還沒驗證雲端連不連得到）④ 建 routine＋API 觸發，Fire URL 與 token 貼到「雲端工作 → 雲端設定」⑤ 第一次實際跑一次撈客戶（建議 3 家）看結果。
- 未驗證：routine 的 `/fire` 真實回應格式（照官方文件寫，research preview 可能變）；雲端 Claude 會不會照 SKILL.md 做完（要第一次實跑才知道）。

## 2026-12-15 雲端環境實測：IMAP 被擋；價格信維持本機；要串 Muse、Duet（規劃中）
- 使用者在 claude.ai/code 設好雲端環境：Default 環境、網路「完整」、4 個環境變數（CLAUDE_KEY、PM_HOST、PM_USER、PM_PASS）。介面跟文件不同：新對話畫面的「☁ 雲端 ▾」選單沒有「新增環境」，是先開對話再用標題旁 ⋯ →「編輯環境」改的。GitHub 是 OMG8787 帳號（repo OMG8787/cetus_salesWeb）；提醒：OMG8787 要在 2027-01-19 前開雙重認證。
- IMAP 實測（雲端）：`ECONNREFUSED connect 210.59.228.232:993`，npm install 正常 → 雲端只放行 HTTPS，IMAP 993 連不到。
- 使用者決定原話：「雲端只撈客戶，價格信維持本機讀」。已改 `frontend/cloud.html`：更新價格信卡片停用並說明原因（後端、`startPrice()`、待確認價格區都保留，日後改轉寄 Gmail 可再開）。尚未 commit。
- 使用者追加原話：「另外我希望可以選擇串接muse、Duet」；問答選「兩種都要」（App 裡講話就能做＋網頁上選誰做）、「兩個一起做」。
- 查證結果：
  - Duet（[說明](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet)）：共用 Claude 帳號的連接器、skill；能開 Claude Code 對話；能設定時例行工作。查無可從外部叫醒它的 API／webhook（[第三方整理](http://zerosettle.io/blog/claude-duet-imessage)）。
  - Muse（Meta 的 AI 助理）：靠「連接器」（MCP）串外部服務，但連接器要送 Meta 審核，需公司資料驗證、隱私條款、資料處理問卷（[規範](https://platform.muse.ai/docs)）。Meta 另有 Muse Code（終端機程式代理，可無人值守在 CI 跑，[文件](https://dev.meta.ai/docs/muse-code/extending)），走 Meta Model API（付費）。
- 規劃草案（待使用者確認後才動工，大改）：
  1. 一個 MCP 伺服器放 linebot（Vercel），工具：查開發名單、新增潛在客戶（只新增不覆蓋）、查產品價格、建立／查詢雲端工作；用金鑰保護。Duet：claude.ai 設定→連接器→新增自訂連接器。Muse：同一個伺服器送 Meta 審核。
  2. 網頁「雲端工作」加執行者選單：Claude Code（現有 routine）／Muse（GitHub Actions 跑 Muse Code，Apps Script 觸發，要 Meta 金鑰）／Duet（無 API，只能放佇列由 Duet 定時用連接器取件，會延遲）。
  3. 未查證：GitHub Actions 主機能否連 IMAP 993（若可，雲端讀價格信可改走這條）。
- 4 筆 commit（3e44f11～9307e9f）仍未 push，等使用者答覆。
- 待辦（hook）：9 個檔超過 800 行要拆（需同意）；盤點索引過期（改過 52 個檔），下次改程式時重跑 `project-scan.py . --check`＋`cds-project-audit`。
- 2026-12-15 使用者原話：「因為我現在有500美金的使用在Duet，我希望可以串到他身上一起使用，這樣找客戶我就可以直接從我開發的網站作執行，不會耗費我的pro方案(可選)」「muse可以先不做」→ Muse 取消。
- Duet 額度查證（[官方](https://support.claude.com/en/articles/18709048-claude-duet-promotional-credit-december-offer)）：每週 500 美元、到 2027-01-08 23:59 PT 止、週重設時作廢不累積、部分帳號每 24 小時上限 75 美元（Settings > Usage 看）；先扣額度再扣方案。**不涵蓋「Duet 開的 Claude Code 對話」**、Cowork、Fast mode → 要省 Pro 用量，撈客戶必須由 Duet 自己做（自己上網＋用連接器寫回），不能叫 Claude Code。
- 新規劃（待使用者確認）：網頁撈客戶加「執行者：Claude Code（Pro）／Duet（額度）」；選 Duet → 工作排佇列；Vercel 上的 MCP 連接器提供「取待辦工作／查重複／取開發信模板與規則／寫入客戶與草稿／回報狀態」；Duet 設例行工作定時取件（或在 App 說「處理雲端工作」立刻做）。

## 2026-12-16 新需求：機器人「開放訓練」（同事自行投檔 → RAG），規劃中、尚未動工
- 使用者原話：「我想要將右下角那個客服小機器人做成可開放訓練式，現在有兩種，一種是給內部的，一種是給外部使用者的，我現在希望說讓公司內部的人可以自行丟檔案，然後我可以設置是否需要審查，通過後就直接將檔案作切割變成RAG的一分子，然後我可以隨時回來檢討看他是否正確，現在是用API方式給LINE或是其他網站，我希望也維持，但可能要增加一個密碼鎖，例如進來後需要先綁定，綁定後才可以丟檔案訓練」
- 問答決定：投檔入口 =「網站+LINE+API(如果他員工自己開發自己的muse或是其他agent)」；綁定方式 = 綁定碼；給誰用 =「先讓投稿人選，然後後端管理員可以隨時清除剛剛的資訊，避免有人亂丟資料，也要可以從後段設定改成需要先審核通過，預設是直接使用，然後要附上上傳的人的員工名稱。」
- 現況（已查）：知識庫切段／向量／搜尋、Audience（cs／staff）、後台上傳 txt/md/csv/json/html/pdf（瀏覽器讀 PDF）都已有；LINE 員工助理有待開通→開通流程；LINE 收檔案目前不處理（只有名片照片）；網站客服視窗沒有綁定。
- 設計草案：
  1. 綁定碼（12-16 使用者確認流程：「所以需要從後端先建立使用者，然後她的通行碼會放在她的網站中」）：管理員在「帳號管理」建帳號並開「可投稿」權限 → 員工登入網站，在自己的「個人資料」頁產生綁定碼（有期限、用一次；管理員也可代產生）；在 LINE、網站視窗輸入「綁定 XXXX」或 API 帶入 → 綁到該員工帳號；後台可隨時解除。綁定後取得「投稿權」，API 另發個人投稿金鑰（只存雜湊）。
  2. 投稿：網站專頁（登入即可、瀏覽器讀檔）、LINE 傳檔（linebot 下載後交 GAS）、API（給員工自己的 agent，送文字或檔案）。投稿人勾選對外客服／員工助理。PDF／Word 在 GAS 端用 Drive 轉文字〔未查證，動工前實測〕。
  3. 新分頁 KbSubmissions（編號、時間、投稿人員工名稱、管道、檔名、對象、狀態、段數、審查人）；BotKnowledge 加 SubmitId／UploadedBy；設定「需要審查」預設關（=直接生效）；開啟時投稿先進待審。
  4. 管理員檢討頁：依投稿看切出的段、可整份停用／刪除（連向量）、改對象；記錄每則回覆引用了哪幾段（linebot 回傳 chunk id，寫進對話紀錄）以便回頭檢查正確性。
- 影響：Code.gs（新模組）、frontend 新頁＋bot.html 管理區、linebot（LINE 檔案、綁定指令、投稿 API、引用紀錄）→ 完成後要重貼 Code.gs、Vercel 重新上傳 linebot。
- 排程：跟 Duet 選項 A 一樣是大改；等 Pro 每週用量 12/17 15:00 重設後在新對話動工，順序待使用者決定。
