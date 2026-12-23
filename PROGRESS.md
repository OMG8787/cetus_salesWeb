# PROGRESS

> 2026-11-13 ～ 2026-12-10（四）的舊日誌已搬到 `docs/progress-archive-2026-11-13_12-10.md`（原文不動）。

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

## 2026-12-16 新需求：機器人「開放訓練」（同事自行投檔 → RAG）（規劃；已於同日完成，見下一節）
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

## 2026-12-16（二）知識投稿（訓練機器人）完成（要重貼 Code.gs＋跑 setup、要 Vercel 重新上傳 linebot）
- 使用者指示：「請直接開始改」「無須管用量，直接完成」。
- 跟草案不同處：綁定碼放在新頁「知識投稿」（`train.html`，系統 ▾ 選單），不是個人資料頁；管理員也可以在同一頁幫同事產生。
- Code.gs：新模組（檔尾，`kt*`）＋分頁 KbSubmissions、KbBinds；Users 加 KbUpload、BotKnowledge 加 SubmitId／UploadedBy、BotMessages 加 Refs；機器人金鑰新 op kbStatus／kbBind／kbUnbind／kbSubmit（兩把金鑰都可）；外部 API `action: "kbApi"`（bind 拿 `kt_` 金鑰，只存雜湊）。設定預設：不審核、綁定碼 10 分鐘、每段 500 字、預設給員工助理；每人每小時 30 份、檔案 10MB。
- 前端：`train.html/.js`（投稿、綁定碼、我的投稿、管理員：設定／審核／停用／退回／刪除／改對象／看段落與引用次數／綁定清單）、`filetext.js`（與 bot.js 共用讀檔）、帳號管理加「可投稿」欄、19 頁 nav 加入口、demo.js 假資料。
- linebot：`src/kbtrain.ts`（指令與檔案投稿）；LINE 員工助理與 LINE 客服都能「綁定 碼」、傳檔投稿、「投稿 內容」；客服帳號沒綁定的人傳檔照舊不回（先查綁定才下載）；網站視窗 📎（`/api/widget/kb`，3MB）且重新整理後仍記得綁定；對外客服每則回覆記下引用段落（`refs` → BotMessages.Refs）。
- 驗證：`node apps-script/tests/run-all.js` 47 檔全過（新 `kb-train.test.js` 65 項）；linebot typecheck 通過、`npm test` 168 項全過（新 `test/kbtrain.test.ts` 8 項，含相依閘門）；無頭 Chrome 示範模式 train.html 無錯誤、手機寬度不溢出。
- 未實測：PDF／Word 經雲端硬碟轉文字（照 Google 官方文件寫、測試用假物件），重貼後請先投一份 PDF 確認。
- 部署：①Code.gs 整份重貼 → 執行 `setup`（建新分頁與欄位）→ 發新部署版本；②linebot 資料夾重新上傳 Vercel；③帳號管理勾同事「可投稿」。
- 待辦：Duet 選項 A（12-15 規劃）；超過 800 行的大檔拆分（frontend/prospects.js 1913、evalreport.js 1726、demo.js 1700、bot.js 1598、common.js 1419 等 9 個），等使用者同意再排時程。

## 2026-12-16 使用者新增待辦（還沒開始做，只記錄）
使用者原話：「先存到代辦清單」，三項如下：
1. 權限外洩：「我剛剛申辦一個新帳號進入該系統，為何她可以看到我之前一直使用的資料，例如我的行事曆等，新帳號應該只能看到他權限可做的功能。」→ 要先查新帳號看到的是哪些資料、從哪支 API 來（行事曆／備忘錄的分享判斷 `wsVisible_`、`handleGetMemos`、`handleCalGetEvents`，以及前端各頁有沒有依 `access` 隱藏），找根因後整類修好並補測試。
2. 權限分流參考：「參考"D:\claude\FonegleWeb"此專案就有很明確的權限分流，系統管理員可以設置使用者的權限，可以看到的資料，甚至頁面，不屬於他權限的使用者甚至連該頁面都看不到。」→ 先讀 FonegleWeb 的權限設計（頁面層級、資料層級、管理員設定畫面），再對照本系統的 `PERM_BLOCKS`／`ACTION_PERM`／前端選單，提出改法（屬大改：先規劃）。
3. 知識投稿補全功能：「RAG投稿功能應該要有原先的全功能，例如AI切段等，也可以針對該頁面做預設，讓系統管理員設置。」→ 投稿頁（train.html）要有 BOT 設定知識庫的完整功能（AI 切段、預覽段落、大分類／主題／備註、圖片等），並讓系統管理員在投稿頁設定預設值（例如預設切段方式、每段字數、預設對象）。
4. 案例分享（2026-12-16 追加）：「待辦清單增加一個案例分享功能，讓每個業務每個FAE每個暗自的解決分案跟資料都收集下來，然後定期生成指令給成RAG」（「暗自」應為「案子」、「分案」應為「方案」、「指令給成」應為「整理成」，照原話保留）→ 每個業務、FAE 把各案子的解決方案與相關資料（文字、檔案、圖片）填成一筆案例；系統定期把新案例整理後送進機器人知識庫（RAG）。待規劃：案例欄位（客戶產業、待測物件、問題、解法、用到的相機／鏡頭／光源、成果、附件）、可不可以掛在既有案件上（`CaseProgress`／案件資料）、定期整理用排程還是手動按鈕、整理時要拿掉客戶名稱與機密（可沿用 `cnMaskCustomers_`）、給對外客服還是只給員工助理（預設只給員工助理較安全），並可沿用知識投稿的寫入流程（`ktSubmit_`／`handleBotKbDocSave`）。屬大改：先規劃。
- 建議順序：1（安全問題，先修）→ 2（權限架構，跟 1 一起規劃）→ 3 → 4。

## 2026-12-16 投稿 API 改成只能新增（已做、未 commit；Code.gs 要重貼）
- 使用者原話：「我希望可以改成她只能新增不能讀取或是修改，一切都只能從系統操作，另外當AI打這個API的時候就要有警告跟使用守則回應AI，讓它紀錄下來」。
- Code.gs `handleKbApi`：只留 `bind`、`submit`；拿掉 `status`、`list`，其他 op 一律回 `KB_WRITE_ONLY`；每個回應（含錯誤）附 `notice`（`KT_API_NOTICE`：警告＋7 條守則＋允許的 op）。
- 前端 train.js 範例拿掉「查自己的投稿」、加說明；README 同步。測試 kb-train 補 8 項，47 檔全過。
- 同日追加（使用者要求「在前端生成提示詞…下拉選擇帳號就可以生成正確的提示詞」）：train.html 加「🤖 給 AI 的提示詞」卡片：選帳號（系統管理員可選所有可投稿的人，其他人只有自己）、AI 名稱、給誰用 → 產生綁定碼並組成完整提示詞（網址、綁定、投稿格式、守則）→ 📋 複製。守則由 `kbBindCode` 回傳 `notice`（同 `KT_API_NOTICE`，單一來源）。無頭 Chrome 示範模式實測：產生、複製鈕、手機寬度都正常、無錯誤。

## 2026-12-16 綁定碼有效期改成天數（已做、未 commit；Code.gs 要重貼）
- 使用者原話：「綁定碼改成天數，預設180天」。
- 後端：`KT_CODE_DAYS = 180`；設定欄位 `codeMinutes` → `codeDays`（1～365）；綁定碼改存指令碼屬性 `KT_CODES`（只存 sha256 雜湊＋到期時間，讀時清過期），因為 CacheService 最多只存 6 小時。同一人重新產生，舊碼作廢；只能用一次不變。
- 前端：投稿管理「綁定碼有效天數」、綁定碼與 AI 提示詞改顯示到期日期；demo.js、README 同步。
- 測試：kb-train 76 項（新增作廢、只存雜湊、過期擋下、改天數），全套 47 檔通過。
- 舊設定裡的 codeMinutes 會被忽略；部署前已產生、還在快取裡的舊綁定碼會失效，要重新產生。

## 2026-12-17 使用者新需求（大批，進行中）
使用者原話（截圖：投稿管理仍顯示「綁定碼有效分鐘數」→「沒有阿」）：原因是前端改動還沒 commit／push，GitHub Pages 仍是舊版；Code.gs 也還沒重貼。
1.「取消寄信的二次提醒功能，不要再次提醒」（開發名單寄信時的「確定寄給…？寄出後無法收回」確認框）
2.「另外將全功能開放成API呼叫，例如我之後可以請其他AI幫我整理資料匯入、也可以讀取資料或是操作網站等」
3.「撰寫API操作手冊、全功能API路徑跟使用說明等」
4.「撰寫網站操作手冊(可以在設定中尋找，有專門一頁html)，可以單獨打開，也可以在設定中的一頁開啟來看」
5.「增加一個發文的頁面，每個帳號都可以自訂義要那些網站，然後新增後就會多一個可以點擊該網站的按鈕，然後就直接開新分頁連接過去，發文頁面中要有"未發文草稿、已發文跟預計發文時間、預計發文主題(尚未有內容)"，然後要可以設置該篇SEO、GEO、AEO等，可以已直接設定每篇要共同設定的內容、結尾詞等，再API呼叫的時候就先發給AI，AI會設定當作提示詞去發想。主要是另一個AI思考完畢後會用API將資料傳入。給使用者看，可是這樣就會有不同帳號不同API嗎，我如果幫AI開通一個帳號，她傳的資料應該要登進去才看的到，所以我用我業務帳號的API給她傳入資料應該就可以在我業務系統中看到，其他帳號看不到對吧」
6.「去讀取"C:\Users\jason\Downloads\相機選型網頁"，然後看他的相機跟鏡頭計算方式跟我的有無差異。」
- 「把我之前紀錄的待辦清單一併處理，以上都完成後直接打包，等我佈署code.gs完畢後就可以發布了」→ 2026-12-16 待辦 1～4 一起做；全部完成後 commit（打包），使用者重貼 Code.gs 後才 push（發布）。
- 做法與狀態（2026-12-17，全部未 commit；Code.gs 要重貼＋**跑一次 setup**（補 Users 新欄位、PostSites／Posts／PostConfig／CaseShares 分頁；沒跑也會在第一次使用時自動補））：
  1. ✅ 寄信二次確認：開發名單單封寄信不再跳「確定寄給…？」（prospects.js）；批次寄信的確認框保留（它會列出要寄幾封、略過幾家）。
  2. ✅ 全功能 API：個人 API 金鑰（個人資料頁產生 `ak_…`，權限＝本人，伺服器照 ACTION_PERM 檢查）；`API_BLOCKED` 擋帳號／密碼／金鑰管理；每分鐘 120、每小時 3000 次；管理員可在帳號管理停用別人的金鑰；`apiCatalog` 列全部動作。使用者問「用我業務帳號的 API 傳進來，其他帳號看不到對吧」→ 對：個人資料（發文管理、備忘錄、行事曆、工作）依 Owner 隔離；共用業務資料照權限。
  3. ✅ API 手冊：frontend/api.html（不用登入）＋ docs/API-actions.md；動作一覽由 `node tools/gen-api-doc.js` 從 Code.gs 產生（230 個動作，說明在 tools/api-desc.js）。
  4. ✅ 網站操作手冊：frontend/manual.html（不用登入；系統 ▾ → 📘 操作手冊）。
  5. ✅ 發文管理：posts.html／posts.js；後端 postGetAll／postBrief／postSave／postSaveMany／postDelete／postSite*／postCfgSave；API 不能直接標已發文。
  6. ✅ 相機選型比對（只比對，沒改程式）：相機核心公式相同（像素精度＝精度÷每特徵像素、所需像素無條件進位、取畫素最小且長短邊都夠、同畫素 GigE 優先）。差異：我們多了公差方向（±／只能多／只能少 → 單邊公差 ÷2）、µm/mm 單位、W/H 自動對調；他們多了畫素／介面／fps／快門篩選、找不到時列「解析度自定義相機」（我們改用最大一台＋提示拆視野）。鏡頭差異：①基準邊：他們固定用長邊（F＝感測器寬×WD÷FOV寬、M＝感測器寬÷FOV寬），我們預設短邊（可切長邊）；②**他們有「黑角風險」：相機對角線 > 鏡頭支援靶面對角線＋0.5mm 扣 60 分，我們沒有這項檢查**；③遠心倍率差每 1% 他們扣 1.5 分、我們 0.8 分；④門檻：他們 ≥60 分才列，我們 FA ≥25、遠心 ≥15；⑤鏡頭解析力：他們優先挑「不超過相機畫素」再挑高的，我們是鏡頭低於相機扣 15 分；⑥我們多了「實際視野拍不滿 −30」；⑦FA 焦距 >80mm 他們直接不推薦、我們只警告；⑧他們遠心有軸向／WD 篩選。建議補黑角檢查（待使用者決定）。
  7. ✅ 待辦 1 權限外洩：根因＝新帳號預設「編輯者」（全部開放）＋業務行事曆的客戶追蹤／案件是全公司資料。修法：新帳號預設「特定、什麼都不開放」；業務行事曆加「看誰的」預設只看我負責的（客戶追蹤看追蹤行程擁有者、案件看業務／FAE）；沒開放開發名單的帳號 workAgenda 不回傳開發名單。
  8. ✅ 待辦 2 權限分流：FonegleWeb 是「權限代碼＋角色範本＋頁面隱藏＋伺服器 access_」，本系統原本已是同型（功能區塊＋頁面隱藏＋伺服器 requirePermission_），補強為：新增區塊 開發名單／案例分享／發文管理（沒設定過的沿用 parent，舊帳號行為不變）、「不開放」明確存成 none、帳號管理加快速套用範本（業務、FAE、AI 助理帳號、全部不開放…）。
  9. ✅ 待辦 3 投稿頁全功能：切段方式（一般／AI／整份）＋預覽段落可逐段改；大分類、主題、備註、附圖；管理員預設（切段方式、字數、大分類、對象、開放 AI 切段／附圖）。
  10. ✅ 待辦 4 案例分享：casebank.html／casebank.js；CaseShares 分頁；整理進知識庫（去識別化＋可選 AI 整理，預設只給員工助理；可每天凌晨 2 點自動）。
- 驗證：`node apps-script/tests/run-all.js` 48 檔全過（新 ext.test.js 63 項；4 個舊測試因刻意改動更新斷言：prospects 權限區塊、limited 可不開放、getUsers 區塊數）；`node tools/tests/run-all.js` 全過；無頭 Chrome 示範模式：posts／casebank／train（預覽段落）／manual／api／profile／users／schedule／prospects 無錯誤、無橫向捲動。linebot 沒改，沒跑。獨立 agent 複查進行中。
- 改到既有行為：新帳號預設角色（編輯者 → 特定無權限）；開發名單改看 prospects 區塊（沿用客戶）；業務行事曆預設只看自己；單封開發信不再二次確認；帳號管理「特定」可以什麼都不開放。
- 待辦（hook 提醒）：超過 800 行的檔案要拆（prospects.js 1913、evalreport.js 1726、bot.js 1598、demo.js 1700+、common.js 1419、Code.gs 16,000+ 等 9 個）→ 用 cds-modularize 逐模組拆，需使用者同意後再開始；建議排在這批部署穩定之後。
- 獨立 agent 複查（2026-12-17）找到並已修：【高】API 金鑰呼叫 updateProfile 會寫入 `token_undefined` 快取（任何人帶 token:"undefined" 可冒用身分）→ 只在有 token 且非 API 時寫；【高】updateProfile 沒擋（改 Email 走忘記密碼可接管帳號）→ 加進 API_BLOCKED，另加 kbBindCode、kbUnbind、clearLoginLogs、setLoginKeep、dbTrim、prospectClear；【中】管理員重設密碼時一併停用該帳號 API 金鑰；API 不能改已發文的文章；案例沒帶狀態時保留草稿／不整理、改成草稿／不整理時刪掉知識庫那份；去識別化改不分大小寫並遮 Email／電話／金額；自動整理只在「只給員工助理」時跑（含對外客服要手動）。ext.test.js 增為 76 項，48 檔全過。
- 12-17 收尾：使用者原話「這版Code.gs佈署完畢，請發布」「黑角風險之後再處理，先放入待辦清單即可」→ Code.gs 已重貼部署，commit 7261164（＋這筆交接）已 push。
- 待辦：選型計算補「黑角風險」檢查（frontend/calc.js 的 FA／遠心鏡頭評分：相機感測器對角線 > 鏡頭支援靶面對角線＋0.5mm 時扣分，參考相機選型網頁扣 60 分）；使用者說之後再處理。
- 【下次接手從這裡開始】
  - 狀態：12-17 全部需求（6 項＋待辦 1～4）已完成、Code.gs 已部署、前端已 push（c6f17d1）。工作目錄只剩不能 commit 的 `Mail檔案(寄信用)/`、`kb-source/`。
  - 先問使用者：Ctrl+F5 後實測結果（綁定碼天數、發文管理、案例分享、操作手冊／API 手冊、新帳號預設無權限、業務行事曆「看誰的」、單封開發信不再確認）；有沒有用個人 API 金鑰讓 AI 傳發文資料。
  - 未完成待辦（依序）：①黑角風險檢查（calc.js，使用者說之後再做）；②拆 9 個超過 800 行的大檔（需同意，建議部署穩定後從 evalreport.js 開始）；③Duet 選項 A（12-15 規劃，待確認）；④盤點索引過期，下次改程式先跑 `project-scan.py . --check`＋`cds-project-audit`；⑤上面「已知限制（低）」可擇機修。
  - 改 Code.gs 後提醒使用者：重貼、編輯既有部署→新版本；新增分頁／欄位的跑一次 setup（沒跑也會自動補）。
- 已知限制（低，未修）：apiCatalog 每個動作各讀一次 Users（動作 230 個，可能偏慢）；發文網站刪掉後 ID 可能被重用、文章裡舊的網站 id 不會清；planAt 只驗格式；caseShareRun_ 沒加鎖（手動與排程同時跑會重複呼叫 AI，結果一致）；管理員把人改成「特定」且全部不開放＝只剩個人工作區（刻意）。

## 2026-12-17（晚）API 手冊提示詞、資安、手冊導覽列、每個帳號的 API 權限（未 commit）
- 使用者原話：「我希望可以像這樣清楚明瞭複製的提示詞」「這樣公開對我系統沒有資安問題嗎」「沒登入的可以看到HTML操作手冊，但是卻也看的到導覽列」；之後「D:\claude\FonegleWeb 請參考此專案，把她的API優點複製使用」（每個帳號的 API 權限：開放／等級／功能區，三關都過）。
- 已做：API 手冊「📋 複製提示詞」；登入連錯 10 次暫停 15 分鐘（handleLogin＋login-throttle.test.js）；沒登入的手冊不顯示導覽列與動作一覽（common.js initPublicPage）；Users.ApiAccess／ApiKeyScope、apiAccessOf_／apiDeny_、apiAccessSave（帳號管理「API 權限」欄＋視窗）、個人資料選金鑰範圍；api-access.test.js 24 項。後端 50 個測試檔、工具 2 個全過；無頭 Edge 看過帳號管理與個人資料（Chrome 正在更新開不起來，9333 埠被佔）。
- 改到既有行為：一般帳號 API 預設「不開放」（之前所有人都能產生金鑰）、已經有金鑰的非管理員帳號要管理員開放後才能用；管理員預設不含「🔐 帳號與系統管理」（之前金鑰可以呼叫 getUsers 等）。
- 狀態：使用者已部署 Code.gs，已 commit＋push。待使用者實測：帳號管理「API 權限」、個人資料金鑰範圍、手冊未登入畫面。拆大檔待辦照舊。

## 2026-12-18 API 權限修正、網域查重複、Claude 系統帳號
- 修正：帳號「API 權限」存不進去。原因是 extEnsure_ 只補一次欄位，Users 一直沒有 ApiAccess / ApiKeyScope 欄位。現在改用版本號 EXT_SCHEMA_VER，並在存檔後讀回確認（424c781）。
- 網址參數帶金鑰 `?apiKey=`（13b7d85，同事 Muse 要的）。
- 開發名單匯入和匯入前檢查加上官網網域比對（英文名、中文名的同一家不會再匯入兩筆）；類型寫「一般客戶」會認成一般使用者（347eecf）。
- Muse 用英文名匯入了 20 家（來源「小奧每日搜尋_20261218」）：其中 4 家重複（東佑達、錡鋒、鑫野、弘塑）已設成隱藏；10 家補上類型「一般使用者」；其餘 16 家和客戶比對過，沒有重複。
- 使用者幫 Claude 開了系統帳號 `claude`，API 金鑰在 `.claude/aoi-api-key.txt`（已 gitignore）。
- Code.gs 已部署，線上測試通過，全部已 push（d6e7bee）。
- 待辦：9 個前端檔超過 800 行，要拆檔（需使用者同意，建議從 evalreport.js 開始）；calc.js 的黑角風險；Duet 方案 A；專案盤點索引要更新。

## 2026-12-19 API 紀錄（APILOG）（已部署、實測、push）
- 使用者原話：「增加一個功能APILOG，要記錄所有使用API的」「他做了甚麼、誰做的，時間等」「要可以查看LOG」。
- 已做：
  - 後端：新分頁 ApiLogs（Time、Username、DisplayName、Action、Block、Level、Result、Message、Params、Count、Ms、Via）；doPost 只要是用 API 金鑰呼叫（內容或網址）就記一筆，成功、被擋下、失敗、金鑰錯誤都記；金鑰、密碼、token 不記。
  - 新增三個動作：getApiLogs（管理員看全部、其他人只看自己）、clearApiLogs、setApiLogKeep。後兩個只有管理員能用，也不開放 API 呼叫（加進 API_BLOCKED）。紀錄預設保留 5000 筆，超過保留＋200 筆時自動刪最舊的。EXT_SCHEMA_VER 升到 3，舊部署會自動補建分頁。
  - 前端：apilog.html／apilog.js（導覽「系統 → 📜 API 紀錄」，用 sync-nav.py 補到 24 頁）；demo.js 加示範資料；README 檔案結構有登記；API 手冊動作一覽已重產。
- 驗證：api-log.test.js 31 項；後端 51 個測試檔、工具 2 個全部通過；無頭 Chrome 在示範模式截圖看過頁面。
- 改到既有行為：每次 API 呼叫多寫一列試算表（約多 0.1～0.3 秒）；網站本身（登入 token）的操作不受影響。
- 狀態（12-19 晚）：使用者已部署 Code.gs。用 claude 帳號實測：apiCatalog 記成「成功、回傳 234 筆、約 31 秒」；searchProducts 記成「被擋下：沒有開放產品與詢價」；非管理員只看到自己的紀錄，統計正確。已 commit 5518047 並 push。
- 沒實測：「API 不能呼叫 clearApiLogs」沒有實際打（被本機安全檢查擋下）；有本機測試涵蓋。
- 備註：claude 帳號目前 API 權限沒有「產品與詢價」，要讓它查產品，請使用者到「帳號管理 → API 權限」勾選。

## 下次接手（2026-12-19 交接）
- 目前沒有未完成的改動；工作目錄裡沒追蹤的 `Mail檔案(寄信用)/`、`kb-source/` 不可 commit；個資檔與金鑰檔（.claude/*.txt）也不可 commit。
- 待辦（都要使用者同意才開始）：
  1. 拆超過 800 行的前端檔，共 9 支（prospects.js 1913、demo.js 1891、evalreport.js 1726、bot.js 1570、common.js 1442 等）。建議從 evalreport.js 開始，一次拆一支，每支都跑測試、截圖比對畫面。
  2. calc.js 黑角風險。
  3. Duet 選項 A。
  4. 重跑盤點索引（docs/PROJECT-INVENTORY.md），上次盤點之後已改過 100 多個檔。
- 可以改進的地方（沒排進待辦）：apiCatalog 一次要 30 秒左右，原因是每個動作都逐一檢查權限，之後可以改成只讀一次帳號資料。

## 2026-12-20～21 員工助理先查知識庫、linebot 部署修正（已部署、push）
- 使用者原話：「對內助手也改成每句先自動查RAG知識庫，如果資料庫沒資料才會使用AI自己」「如果是這種有爭議的就要說明RAG答案以及AI答案 例如 根據系統資料庫答案是789，但AI計算是579」。
- 3096580：員工助理每句話先自動查知識庫放進提示詞（規則 0-1 知識庫優先、0-2 不一致時兩個都講）；自動查詢記在助理紀錄；查詢失敗不擋回覆。
- 714ca11：linebot 一直部署失敗（api/ 13 支 > Vercel Hobby 上限 12，起因是 a8d0fd3 新增 api/widget/kb.ts）→ 📎 投稿併進 /api/widget/chat、刪 kb.ts；新增 test/vercel-limit.test.ts 閘門。linebot 測試 173 項全過；已 vercel --prod 部署，/api/cs、/api/line 健康檢查 ok。
- 沒實測：員工助理實際問「123+456」的回答（要使用者在 LINE 試）。
- 12-21 使用者問「帳號沒有功能權限、但 API 權限有開」可不可以：查證 API 要三關都過，第 1 關是網站功能權限，所以 API 實際上什麼都做不了（個人功能、投稿除外）；api-access.test.js 30 項有涵蓋。帳號管理畫面的「API 權限」欄沒顯示實際生效範圍，容易誤會（未改，等使用者決定）。
- 待辦不變（見上一節）：9 個超過 800 行的前端檔要拆、重跑盤點索引（盤點後已改 107 個檔），都等使用者同意。
- 12-21 使用者問「功能都關了，為何 AntonyMuse 還看得到 BOT 設定頁」：原因是權限只在登入時存進瀏覽器（sessionStorage），之後換頁不重讀，管理員改權限後選單沒跟著變（伺服器有擋，畫面顯示「權限不足」）。已改 common.js：每頁載入（最多 30 秒一次）背景用 getProfile 取最新權限，有變就重新套用隱藏／擋頁，不重新整理頁面；25 頁 common.js 版本號換成 20261221a。無頭 Chrome 驗證：權限拿掉 → BOT 頁被擋、首頁 12 個 BOT 選單隱藏；權限沒變 → 照舊。未 commit；前端是 GitHub Pages，push 後才生效。

## 2026-12-21 帳號／API 權限分開、只看得到能用的功能、重跑盤點（71134e9 已 push；Code.gs 要重貼）
- 使用者原話：「1.我希望權限分開，帳號是帳號，API是API，但是管理員可以從後端設置要不要綁定，預設不綁。2.專案盤點索引重跑 3.然後使用者只看的到他可以做的功能」。
- 解讀：「要不要綁定」做成每個帳號 API 權限裡的勾選「綁定帳號權限」（`ApiAccess.bind`，預設 false）。
- 1 權限分開：Code.gs 拆出 `requireAccount_`；doPost 不綁時只過 requireAccount_＋apiDeny_，綁定才加 requirePermission_；新增 `apiBound_`、`apiAsAccess_`、`accessFor_`，6 處功能內部判斷（備忘錄機器人通知、警示確認、工作日報開發名單、投稿段落、案例分享）改用 accessFor_；apiCatalog 同規則。帳號管理視窗加勾選框、列表摘要顯示「🔗 綁定帳號權限」；demo.js、API 手冊、個人資料、README、api-desc 一起改，已重產動作一覽。
- 改到既有行為：API 預設不再受網站權限限制（之前一律受限）；一般帳號 API 給「讀寫刪」就能刪；非管理員 API 勾「帳號與系統管理」就能用那些動作（API_BLOCKED 仍不開放）。舊測試 ext.test.js 的 amy 改成明確 bind: true。
- 3 只看得到能用的：accessOf_ 多回 kbUpload、api；common.js 新增 `canNeed`／`data-need`（任一符合；舊後端沒回欄位時當可以）；知識投稿 = 可投稿或 BOT 設定，API 手冊／紀錄 = 開放 API（sync-nav.py 同步 24 頁）；train.html、apilog.html 整頁擋；首頁「常用型號」要產品權限、個人資料 API 區塊要開放 API。js 版本號：common/demo/home/profile/users 全換 20261221a。
- 驗證：後端 51 檔全過（api-access 51 項）、工具 2 檔全過；無頭 Chrome：無權限帳號只剩 首頁／系統（登入紀錄、操作手冊）、投稿與 API 紀錄頁被擋；可投稿＋API 帳號看得到並進得去；BOT 查看者進得了投稿頁；舊後端不誤藏；帳號管理勾選框讀存正確。
- 2 盤點：project-scan 重跑（原始碼 84、循環 0、10 檔 > 800 行）；新增 docs/ARCHITECTURE.md、docs/PROJECT-ISSUES.md（5 項、無高級；Code.gs 1.8 萬行掃描工具看不到已列入）。已問使用者要不要分階段重整，等回覆。
- 12-21（續）簡易操作畫面：使用者原話「我希望API提示詞做一個簡易UI程式碼，依照該API的功能寫一些輸入拉選、填寫等功能，因為此API會丟給同事muse使用，有些是老人家…將UI一起當提示詞給他，讓他的muse建立畫面」。新增 frontend/api-ui.js（產生器）、api.html「★ 簡易操作畫面」區塊（api.js），apps-script/tests/api-ui.test.js 30 項（含 9 種畫面送出格式打真的 Code.gs）。無頭 Chrome 實際操作產生的畫面：沒金鑰提醒、表格中文欄名與篩選、失敗顯示原話、JSON 錯誤提醒、會寫入先確認、金鑰不在程式碼。後端 52 檔全過。未 commit；只改前端（Code.gs 沒為這項改）。
- 12-21（續）使用者補充：「其實就是讓muse根據我API做一個UI，讓使用者填，然後muse還是依照API傳送」→ 預設改 muse 模式：畫面不放金鑰、不放 API 網址，送出交給 `window.sendToMuse(請求)`，沒接上就顯示整理好的請求讓使用者交給 AI；「下載可直接用的 HTML」保留 direct 模式（自己貼金鑰）。api-ui.test.js 34 項；無頭 Chrome 三種模式（direct、muse 有接、muse 沒接）都實際操作過，muse 模式畫面自己不打 API。

## 2026-12-21 知識投稿一律要系統管理員核准、LINE 可選內外、API 手冊只顯示開放的功能（71134e9 已 push；Code.gs 要重貼、linebot 要重新部署）
- 使用者原話：「優先完成BOT訓練需要可以選擇內外客服，但是都要經過系統管理員同意才會正式進入」「🔌 API 操作手冊這邊也是依照他開方的API做顯示，有些它沒有的功能就不顯示」。
- 投稿核准（Code.gs）：`ktCfg_` 一律 review=true（設定存不掉關閉）；系統管理員自己投的直接生效，其他人（網頁、LINE、網站視窗、API、kbApi）都先「待審核」；`handleKbSubReview` 的 approve／on／audience 只有系統管理員，退回、停用 BOT 編輯者仍可；新增 `ktPendingGuard_`：待審核投稿的段落，非系統管理員不能從 BOT 知識庫改內容／改對象（botKbSave、botKbDocSave、botKbSetAudience）。
- 前端 train.js／html：核准、啟用、改對象按鈕只給系統管理員；審核勾選框鎖定「一律要系統管理員核准（不能關）」；train.js 版本 20261221a。無頭 Chrome：管理員看到 核准／退回／改對象／刪除，BOT 編輯者只剩 退回／停用。
- linebot：LINE「投稿 對外／內部／內外 內容…」指定對象（對應 cs／staff／兩者），沒寫用後台預設；待審核訊息與「投稿說明」改成系統管理員核准。gas.ts 的 kbSubmit 輸入多一個選填 `audience`（只加欄位，不影響其他 23 個引用檔）。
- API 手冊：範例區塊與第 5 節標 `data-actions`，登入後照 apiCatalog 藏掉沒開放的；AI 提示詞「常用動作」與相關操作原則（文章、投稿）只列開放的、重新編號；沒登入照舊全部顯示（公開給 AI 讀）。api.js 版本 20261221b。無頭 Chrome 驗兩種情況。
- 改到既有行為：①原本預設「不審核直接生效」→ 現在一律要系統管理員核准；②BOT 編輯者原本可以通過／啟用／改對象 → 現在只能退回／停用；③API 手冊登入後會藏內容。
- 沒改：案例分享「整理進知識庫」（casebank）是另一條路，不經投稿核准。
- 驗證：後端 52 檔全過（kb-train 87 項）、工具 2 檔全過、linebot typecheck＋173 項全過、前端語法檢查全過。
- 12-21 使用者說「commit 並 push」→ 71134e9（51 檔）已 push，前端由 GitHub Pages 發布。

## 下次接手（2026-12-21 交接）
- 程式全部已 commit／push（71134e9），工作目錄只剩不可 commit 的 `Mail檔案(寄信用)/`、`kb-source/`；個資檔（data.xlsx、客戶.xlsx、apps-script/ImportData.gs）與金鑰檔（.claude/*.txt）也不可 commit。
- **還沒部署（要使用者自己做，做完請他告訴我再實測）**：
  1. Code.gs：Apps Script 貼上整份 → 新部署版本。沒部署前，線上仍是「API 綁網站權限」「投稿預設直接生效」的舊行為，前端新畫面（綁定勾選框、只有系統管理員能核准）會跟後端對不上。
  2. linebot：`cd linebot && npx.cmd vercel --prod`（LINE「投稿 對外／內部／內外 內容…」）。
- 部署後要實測：
  - 一般帳號投稿 → 顯示待審核；BOT 編輯者只能退回／停用；系統管理員核准後 botAssist 查得到。
  - LINE 傳「投稿 內部 ……（20 字以上）」→ 投稿頁顯示對象「員工助理」、狀態待審核。
  - API 權限「綁定帳號權限」不勾的帳號：網站沒權限的功能 API 也能用（照 API 權限）；勾了就受網站權限限制。
  - 只開少數 API 的帳號登入 API 手冊：範例與提示詞只列開放的。
- 沒驗到：投稿頁上方「投稿後要等系統管理員核准才會生效」那句沒在無頭 Chrome 顯示確認（測試假資料沒走到）。
- 等使用者決定（不要自己開始）：
  1. 10 個超過 800 行的檔要不要分階段重整（prospects.js 1913、demo.js 1891、evalreport.js 1726、bot.js 1570、common.js 1490…；建議從 evalreport.js 一次拆一支）。
  2. 帳號管理「API 權限」欄沒顯示實際生效範圍（不綁時與網站權限無關，容易誤會）。
  3. 舊待辦：calc.js 黑角風險、Duet 選項 A。
- 可改進（未排）：apiCatalog 約 30 秒（逐動作檢查權限），可改成只讀一次帳號資料。

## 2026-12-21（續）API 手冊「沒更新」排查
- 使用者貼 AntonyMuse 看到的 API 手冊：沒有「★ 簡易操作畫面」、提示詞沒過濾。查證：線上 api.html 與 9 個 js／css 跟 repo 逐檔相同（Pages 08:43 部署成功），是瀏覽器暫存的舊頁（Pages 快取 10 分鐘），Ctrl+F5 即可。
- 用 AntonyMuse 的 76 個可用動作模擬新版提示詞：常用動作只剩 botAssist、kbSubmit、caseShareSave；但操作原則第 1 條仍寫 prospectImportCheck／dryRun → 已修 api.js（writeFirstRule，只舉有開放的例子），api.js 版本 20261221c。後端 52 檔全過。未 commit／push。
- 觀察：AntonyMuse 網站權限沒有 BOT，但 API 可用 botSaveAi、botSaveSettings、botPushNow 等（代表新版 Code.gs 已部署、不綁定生效）；建議使用者縮小，等使用者決定。

## 2026-12-22 API 說明改成 AI 拿到就會用（參考 FonegleWeb；未 commit；Code.gs 要重貼）
- 使用者原話：「參考"D:\claude\FonegleWeb"的API說明，你的API說明很模糊，其他AI使用提是還要再次在AI中說明用法」。
- 根因：AI 第一步呼叫的 apiCatalog 只回動作名稱與 allowed，沒有說明、參數範例、回傳格式；產生器抓參數只看處理函式本身，漏掉在輔助函式讀的（prospectQuery 只抓到 2 個，實際 16 個）。
- 已做：
  - Code.gs 新增 `API_DOC`（唯一來源，234 個動作的說明；204 個能用 API 的都有參數範例）與 `API_GUIDE`（呼叫、回應、編號、格式、錯誤、限制、原則）；`tools/api-desc.js` 內容搬進來後刪除。
  - apiCatalog 回傳 guide、每個動作 desc／example／why（不能用的原因），新增 `onlyAllowed: true`；帳號資料只讀一次（權限判斷拆出純函式 `accountDenyReason_`／`permDenyReason_`，requireAccount_／requirePermission_ 行為與訊息不變），原本約 30 秒。
  - `tools/api-doc-lib.js`：參數擷取會跟進把 body 傳下去的輔助函式（最多 3 層），gen-api-doc 與測試共用。
  - API 手冊：通用提示詞改成「先呼叫 apiCatalog onlyAllowed，照 desc 與 example 組參數」；新增「★ 依工作複製的提示詞」7 段（匯入開發名單、寄開發信、客服機器人管理、知識庫投稿、寫文章、今日工作、唯讀分析，只顯示有開放的）；第 2 節補回應格式、測試連線、Python／JS call()；動作一覽加「完整範例」欄。api.js 20261222a、demo.js（api.html）20261222a、api-actions.js 20261222a。
  - demo.js 假 apiCatalog 改成同格式；CLAUDE.md、README 改寫說明位置。
- 驗證：新增 apps-script/tests/api-doc.test.js 27 項（每個動作有說明、能用 API 的有範例、範例參數名稱是程式會讀的、apiCatalog 的 allowed 跟實際呼叫一致、只讀幾次帳號資料、api-actions.js 已同步）；後端 53 檔、工具 2 檔全過；無頭 Chrome 示範模式：7 段工作提示詞、範例欄、204 個動作都正常。
- 改到既有行為：①apiCatalog 回傳多了 desc／example／why／guide／total／allowedCount；②不用 API 金鑰的動作（login、bot、kbApi、claudeApi）在 apiCatalog 改成 allowed=false（原本 true，但本來就不能用 API 金鑰呼叫），手冊一覽不再列這 4 個；③簡易操作畫面沒有自訂欄位的動作，現在拿到完整參數（例如 calSaveEvent 多了標題、日期、地點）。
- 沒驗到：線上（Code.gs 還沒重貼）實際呼叫 apiCatalog 的速度與內容；部署後用 claude 帳號金鑰實測。

### 2026-12-22（續）線上實測（使用者已重貼 Code.gs 並部署）
- claude 帳號金鑰：getProfile 成功（約 5.5 秒）；apiCatalog onlyAllowed 約 5 秒（改前約 30 秒），回 guide 8 項、能用 120 / 234 個動作，120 個都有 desc 與 example；不帶 onlyAllowed 回 234 個、114 個附 why。
- 待辦：前端（api.html、api.js 等）還沒 commit / push，GitHub Pages 仍是舊版手冊。

## 2026-12-22 第二階段重寄依開發狀態略過（使用者原話：「有些人會做信件回復…下次第2階段廣告才不會打到有回信的客戶，沒回的就不需要備註，下次再回頭寄信就再寄信一次」→ 後來改成「我打算不連動mail我手動更換狀態」，選「看開發狀態」）
- 先做過讀 Gmail 自動標註回信的版本，使用者不要連動 mail，已整個還原（沒有 commit 過）。
- 現在的做法：批次寄信新增「第一次寄 / 第二階段重寄」選項；重寄（resend）只寄給開發狀態還是「未處理 / 開發中」的，已聯絡、有興趣、無意願等一律略過（psMailBulkWhy_ 回 moved）。回信的客戶由業務手動改開發狀態。
- 改到既有行為：以前 API 用 resend: true 會寄給任何狀態的已寄名單，現在狀態往後的會略過；網頁以前沒有重寄選項。
- 驗證：prospects-mail.test.js 103 項（改了「有興趣重寄」那項並補已聯絡、無意願、開發中、沒選重寄）；後端 53 檔、工具 2 檔全過。
- 待辦：使用者重貼 Code.gs 並發新部署版本；還沒 commit。

## 2026-12-22 API 手冊：知識庫投稿提示詞附前端 UI
- 使用者原話：「幫我把API說明改成，我之後UI換慢慢增加，先幫我將"投稿知識到機器人知識庫（RAG）"改成這樣」（貼了 Muse 用的完整提示詞＋單檔 HTML）。
- 新增 `frontend/api-task-ui.js`（TASK_UI：每個工作一筆 guide＋html）；`api.js` 的 taskPromptText 有 UI 的工作會在最後接「前端 UI」說明＋完整 HTML，開頭改用安全金鑰寫法（不叫人貼金鑰、失敗訊息與權限不足原文回報）。其他工作的提示詞不變。
- kb 標題改「📚 知識庫投稿＋AI 助理客服 RAG 投稿 UI」，步驟 3 加「這就是預設的 AI 拆／解析，不要預設 500 字切、100 字重疊」。
- 與貼上版差異：共同原則沒放「文章不寫實際產品型號…」那條（跟投稿無關，依現有規則只在發文工作出現）。
- 待辦：其他工作的 UI 之後逐一加進 TASK_UI；前一節的「還沒 commit」已在 5fbf5b0 commit。

## 下次接手（2026-12-22 交接）
- 程式全部已 commit／push（6868234），GitHub Pages 三次部署都成功；工作目錄只剩不可 commit 的 `Mail檔案(寄信用)/`、`kb-source/`。
- 線上 Code.gs 已含第二階段重寄（2026-12-22 用 claude 帳號金鑰呼叫 apiCatalog，prospectMailBulk 說明已是新版），不用再重貼。
- 等使用者提供（不要自己做）：其他 6 段工作提示詞的前端 UI，逐一加進 `frontend/api-task-ui.js` 的 TASK_UI。
- 等使用者決定：見〈下次接手（2026-12-21 交接）〉的 3 項（大檔重整、API 權限欄顯示實際範圍、calc.js 黑角／Duet 選項 A）；AntonyMuse 的 API 權限要不要縮小。
- 「可改進：apiCatalog 約 30 秒」已在 2026-12-22 改好（約 5 秒）。

## 2026-12-22 投稿附圖說明補齊（Code.gs 要重貼）
- 使用者貼 Muse 畫面：「要先確認公司系統的圖片上傳格式（先上傳圖片取得代號、再放進投稿）…格式沒寫清楚」，使用者原話：「客服機器人圖片好像沒有告知位置」。
- 根因：API_DOC 只寫「回傳檔案代號放進 images」，沒寫 images 格式；程式實際要 `[{ id, caption（60 字內）}]`、最多 6 張，格式不對會被默默丟掉（botKbImages_）。
- 已改：Code.gs API_DOC 的 kbImageUpload、kbSubmit、botKbImageUpload、botKbSave、botKbDocSave 寫明 mimeType、base64 不含 data: 前綴、1600px／8MB、存到雲端硬碟「AOI機器人圖片」、回傳 { id, name }、images 格式、tags 字串逗號分隔、notes 300 字；kbSubmit 範例加 tags 與 images。api-task-ui.js 投稿提示詞改成具體步驟（先逐張 kbImageUpload 再 kbSubmit，畫面的 fileName／description 怎麼換成 { id, caption }），版本 20261222b。重跑 gen-api-doc。
- 驗證：後端 53 檔、工具 2 檔全過。沒驗到：Muse 實際照新提示詞上傳圖片投稿。
- 待辦：使用者重貼 Code.gs 並發新部署版本（apiCatalog 的說明才會更新）；Muse 要重新複製 API 手冊的知識庫投稿提示詞。

## 2026-12-22 知識庫投稿提示詞換成 Muse 整理的完整版
- 使用者原話：「幫我把機器人那段API提示詞改這樣，這是我請muse理解後寫出來的，應該更方便下一個muse理解」（貼了 7 節提示詞＋React 前端 App.tsx／theme.css／api.ts／main.tsx／handoff.ts stub＋server actions.ts／schema.ts＋drizzle 0001～0005）。
- 做法：api-task-ui.js 的 TASK_UI 新增 `full` 寫法（完整全文原樣輸出，取代系統產生的提示詞），kb 改用 full；API 端點換成 `{{API_URL}}`，api.js 輸出時帶入 config.js 的 API_URL（唯一來源）。原本的 guide＋html 寫法保留給其他工作。單反引號包的程式碼改成 ``` 區塊，其餘逐字照貼（跳脫後與原文比對相同，97,230 字）。api-task-ui.js 20261222c、api.js 20261222d。
- 驗證：node 載入 config／api-task-ui／api 實跑 taskPromptText：kb 輸出全文、網址已帶入；其他 6 段改前改後輸出相同。後端測試全過。沒驗到：瀏覽器實際畫面與複製按鈕。
- 提醒使用者：全文裡 agentTaskMessage 寫死 Space slug「aizhu-li-ke-fu-rag-tou-gao-shang-chuan-cun-dang-ban」與 connector 路徑 custom.cetus-aoi，同事重建的 Space slug 會不同。

## 2026-12-22 確認 Code.gs 已重貼
- 使用者原話：「可是剛剛muse成功將圖片放上來了，為何」。
- 查線上 apiCatalog：kbImageUpload 說明已是新版（寫明 images = [{ id, caption }]、存到「AOI機器人圖片」）→ Code.gs 已重貼部署。
- 說明：圖片上傳功能（kbImageUpload／botKbImages_）本來就在線上，之前缺的只是說明文字；Muse 先前是自己摸索格式才卡住。

## 2026-12-22 投稿 Space 改成每人自己建（互不相通）
- 使用者原話：「我希望每個muse彼此不認識，他們都碰不到，他們對話窗口只有API直接去系統溝通」「所以這個Space應該是個人的」「提示詞中需要讓他自己建立」。
- 已改 api-task-ui.js 的 kb 全文：開頭改成「自己建立一個新的投稿 Space，只屬於這位同事」；新增「0. 這個 Space 是你個人的」：不開啟／加入／複製別人的 Space、各用自己的金鑰與 connector、不碰別人的 Space／connector／投稿、只透過 API 和系統溝通；程式裡寫死的 Space slug 換成「【換成你自己 Space 的 slug】」，connector 名稱 custom.cetus-aoi 註明是範例要換。api.html 版本 20261222e。
- 驗證：載入 config＋api-task-ui 實跑，全文含 API 網址、沒有舊 slug；後端測試 53 檔全過。沒驗到：同事的 Muse 實際照新提示詞建 Space。
- 使用者自己現有的 Space 不受影響（不用重建）。
- 追加（使用者轉貼 Muse 建議：同事還沒有 connector 時要先建立）：第 0 條補「還沒有連到鑫堡 AOI API 的 connector，先建立自己的 connector 與 helper（CONNECTOR.md 寫端點與呼叫格式、金鑰經安全儲存輸入），用 getProfile、apiCatalog 測通確認身分後再建 Space」。api.html 版本 20261222f。
- 追加（使用者原話：「不要寫"最新版，幫我寫1.0.1版"，然後下次更新就直接增加，方便我對版號」）：kb 全文第一行改成「（1.0.1 版）」；api-task-ui.js 的 kb 上方註解寫明規則（每次改全文最後一碼加 1）與版本紀錄。api.html 版本 20261222g。

## 2026-12-22 手冊、README、API 手冊檢查修正
- 使用者原話：「先把功能操作手冊API等檢查修改完畢後寫交接」。
- 對照今天與 12-21 的功能逐項檢查，修正：
  - 操作手冊 manual.html：開發名單補「第二階段重寄」；知識投稿刪掉已不存在的「審核開關」，改寫成一律要系統管理員核准（誰能核准、重新啟用、改對象、刪除；BOT 設定權限能退回、停用、改預設），並補「用自己的 Muse 建個人投稿 Space、互不相通、看版號」；帳號管理的 API 權限補「綁定帳號權限（預設不綁）」；系統工具補「📜 API 紀錄」說明（原本只有按鈕）。
  - README：檔案結構 api-task-ui.js 描述更新；API 段落新增「依工作的提示詞：知識庫投稿」（個人 Space、slug 提醒、connector、版號規則與使用者原話）。
  - API 手冊：api.html「依工作複製的提示詞」說明補個人 Space 與金鑰用 Muse 祕密儲存；api.js 新增 taskVersion，標題旁自動顯示全文第一行的版號（知識庫投稿顯示 1.0.1 版，其他工作沒有版號不顯示）。api.js 版本 20261222e。
- 已確認不用改：README 的第二階段重寄、投稿核准、API 權限綁定都已寫；docs/API-actions.md 與 Code.gs API_DOC 一致（api-doc 閘門測試過）。
- 驗證：後端 53 檔、工具 2 檔全過；無頭 Chrome 示範模式打開 api.html 看到「（1.0.1 版）」、manual.html 四處新內容都在。
- 過程意外（已處理）：用 bash 雙引號包 node -e 寫 README 時，文字裡的反引號被 shell 當成指令，執行了 frontend/api-task-ui.js（只產生「找不到指令」錯誤，檔案內沒有會改檔或連網的指令行；檢查工作目錄只有 README 被改，已 git checkout 還原後改用腳本檔重做）。之後含反引號的文字一律寫成腳本檔再跑。

## 下次接手（2026-12-22 下午交接）
- 狀態：全部已提交推送；線上 Code.gs 已是最新（含第二階段重寄、投稿附圖說明）；這次只改網頁，不用重新部署 Code.gs 或 linebot。
- 知識庫投稿提示詞目前 1.0.1 版；之後每改一次全文，第一行版號最後一碼加 1，並在 api-task-ui.js kb 上方註解記一行。
- 等使用者決定（沒說要做就不動）：
  1. 其他 6 段工作的 Muse 畫面（匯入開發名單、寄開發信、客服機器人管理、寫文章、今日工作、唯讀分析），使用者給一段就加一段進 TASK_UI。
  2. AntonyMuse 的 API 權限要不要縮小（網站沒有 BOT 權限，但 API 能改機器人設定、推播）。
  3. 投稿前查重用 botKbList 會讀到整個知識庫內文（含別人投的）；要更嚴格可改成只回標題與分類。
  4. 10 個超過 800 行的大檔分批重整（prospects.js 1915、demo.js 1897、evalreport.js 1726、bot.js 1570、common.js 1490 等），建議從 evalreport.js 開始，需使用者同意。
  5. 帳號管理「API 權限」欄顯示實際能用的範圍；calc.js 黑角風險、Duet 選項 A。

## 2026-12-23 投稿 Space 加「🧪 測試」分頁（提示詞 1.0.2）
- 使用者轉述同事反映：「API的RAG機器人應該要增加一個分頁畫面確認是否有正確投稿測試使用，1.內部助理2.外部客服」。
- 現況：內部助理已有 botAssist（任何登入帳號、可用 API 金鑰）；外部客服只有 botTestToken（要 BOT 設定編輯權限，且由瀏覽器直連 linebot），不符合「Muse 只跟系統 API 溝通」。
- Code.gs：新增 botCsTest（['*','w']，可用 API 金鑰）：系統在伺服器端轉給 linebot /api/test，跟官網客人一樣只用 cs 知識、不通知同事、不留紀錄；回傳 reply／choices／handoff，不回權杖、網址、金鑰。簽章抽成 botTestSign_（handleBotTestToken 也改用它，行為不變），同一帳號跟後台「🧪 測試聊天」是同一段測試對話。API_DOC 已寫、API 手冊已重產；demo.js 補示範模式回應。
- 提示詞升 1.0.2：新增第 8 節「🧪 測試」分頁規格（兩個對象切換、重新開始、choices、handoff 提示、kbTrainInfo 看我的投稿核准狀態；Space 仍不自己呼叫 API，由 Muse 任務代問再回填；只問不寫，助理提議寫入不代為確認；不可為了測試改 audience）；第 2、4 節補 botCsTest／kbTrainInfo。附帶的前端程式碼還沒有這個分頁，由同事的 Muse 自己加。
- README、操作手冊補說明；api.html 的 api-task-ui.js 版本 20261223a。
- 改到既有行為：無（handleBotTestToken 只是改呼叫共用函式，輸出相同，bot.test.js 的測試權杖檢查照過）。
- 驗證：新增 apps-script/tests/bot-cs-test.test.js 17 項（權限、未連線、簽章與 linebot 驗法一致、測試編號依帳號、不外洩權杖、轉專人、reset、錯誤）；後端 54 檔、工具 2 檔全過；無頭 Chrome 示範模式 api.html 顯示「（1.0.2 版）」與 botCsTest、manual.html 新說明在。linebot 沒改。
- 沒驗到：真的連線上 linebot 跑 botCsTest（要先重貼 Code.gs）、同事的 Muse 照 1.0.2 加出測試分頁。
- 部署：**Code.gs 要重貼並發新部署版本**（botCsTest 才會生效）；linebot 不用重新上傳。

## 下次接手（2026-12-23 交接）
- 狀態：已提交推送；**等使用者重貼 Code.gs**（botCsTest）。重貼後可用 apiCatalog 確認有 botCsTest，再實際問一次外部客服。
- 知識庫投稿提示詞目前 1.0.2 版；之後每改一次全文最後一碼加 1，並在 api-task-ui.js kb 上方註解記一行。
- 等使用者決定的 5 件事同上一節（其他 6 段 Muse 畫面、AntonyMuse 權限、botKbList 查重露出全文、10 個大檔重整、API 權限欄顯示實際範圍／calc.js 黑角／Duet 選項 A）。

## 2026-12-23 投稿收據碼＋kbSubStatus 查審核結果（提示詞 1.0.3）
- 使用者原話：「因為知識庫從API過來需要審核，但是muse那端還是會顯示未審核，我應該要增加一個查詢回復，每個文件都有帶一個隨機馬，然後muse可以打API詢問該隨機馬是否已經審查過這樣」
- 後端（Code.gs）：`KbSubmissions` 加 `Receipt` 欄（`KS-` + 12 碼大寫十六進位，隨機不重複）；`ktEnsure_` 改成版本號 `KT_SCHEMA_VER = '2'`，舊投稿第一次用到時補收據碼；`kbSubmit` 回傳 `receipt`、`reviewed`；新動作 `kbSubStatus`（['*','r']、可用 API 金鑰）帶 `receipt` 或 `receipts`（≤50）回 status / statusText / reviewed / approved / reviewedAt / note。只查得到自己的（有 BOT 設定權限查得到全部；查看角色也有 BOT 查看權）；別人的與不存在的同一句 found=false。
- `kbApi`（kt_ 投稿金鑰）照使用者 12-16 規定維持只能新增，沒有加查詢；查詢要用個人 API 金鑰（Muse 就是用這把）。
- 前端：train.js「我的投稿」與投稿管理列表顯示收據碼（train.js?v=20261223a）；demo.js 補 kbSubStatus 與示範收據碼；api-task-ui.js 提示詞 1.0.3 加第 9 節「同步審核狀態」（api-task-ui.js?v=20261223b）；API 手冊重產（236 個動作）；manual.html、README 補說明。
- 驗證：新增 `apps-script/tests/kb-sub-status.test.js` 15 項；後端全套 55 檔、tools 2 檔全過；無頭 Chrome 示範模式投稿頁看得到收據碼、API 手冊顯示 1.0.3 版。未驗證：線上（要重貼 Code.gs）、同事 Muse 照第 9 節加出同步功能。

## 下次接手（2026-12-23 晚交接）
- 狀態：已提交推送；**等使用者重貼 Code.gs**（botCsTest＋kbSubStatus 都要）。重貼後用 apiCatalog 確認兩個動作都在，再實際問一次外部客服、查一次收據碼。
- 知識庫投稿提示詞目前 1.0.3 版；下次改全文是 1.0.4。
- 等使用者決定的 5 件事同上一節。
