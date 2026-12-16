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
