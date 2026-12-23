// API 手冊「依工作複製的提示詞」附帶的前端 UI（給同事的 Muse 建 Space 用）。
// 每個工作一筆，key = TASK_PROMPTS 的 id，兩種寫法（api.js 的 taskPromptText 會自動處理）：
//   full：完整交接全文（提示詞＋程式碼，使用者請 Muse 整理好的版本），複製時原樣輸出，取代系統產生的提示詞。
//         {{API_URL}} 會換成 config.js 的 API_URL。內容是一般樣板字串：反斜線、反引號、${ 都要跳脫（\\ \` \${）。
//   guide＋html：系統產生的提示詞最後接「前端 UI」說明＋完整單檔 HTML（html 用 String.raw，內容不可有反引號與 ${）。
// 使用者給新版全文時，整段換掉 full 即可。
const TASK_UI = {
  // 知識庫投稿：2026-12-22 使用者給的 Muse 版（上傳存檔＋按送出自動投稿 Space）
  // 版號在全文第一行「（x.y.z 版）」：每次改這份全文就把最後一碼加 1（1.0.1 → 1.0.2），使用者靠版號對照 Muse 拿到的是哪一版。
  //   1.0.1（2026-12-22）：Space 改成每位同事自己建、互不相通；寫死的 Space slug 換成提醒；補先建立自己的 connector 與 helper。
//   1.0.2（2026-12-23）：加「🧪 測試」分頁（第 8 節）：內部助理 botAssist、外部客服 botCsTest 測試問答＋kbTrainInfo 看核准狀態。
//   1.0.3（2026-12-23）：kbSubmit 回傳收據碼 receipt，加第 9 節「同步審核狀態」：用 kbSubStatus 查收據碼，Space 的狀態跟著系統管理員的審核結果更新。
  kb: {
    full: `鑫堡 AOI 業務系統＋AI 助理客服 RAG 投稿畫面（1.0.3 版）
你接手的是鑫堡股份有限公司（CETUS SYSTEM CORPORATION）AOI 業務系統的 AI 助理客服 RAG 知識庫投稿工作。請照下面規則操作，並用附帶的程式碼自己建立一個新的投稿 Space（上傳存檔＋按送出自動投稿版），這個 Space 只屬於這位同事。這份交接不含任何真 API 金鑰，也不含任何投稿文件內容。
0. 這個 Space 是你個人的（最先遵守）
請你（這位同事的 Muse）自己建立一個全新的 Space，不要開啟、加入或複製別人已經建好的 Space。每位同事用自己的 Muse 建立自己的 Space，用自己的 API 金鑰與自己的 connector。每個人的 Muse 與 Space 互相獨立、互不認識：不可讀取、呼叫、連結或分享其他人的 Space、connector 或投稿資料；和公司系統溝通只能透過下面的 API。
下面程式裡 agentTaskMessage 的 Space slug 寫成「【換成你自己 Space 的 slug】」，connector 名稱 custom.cetus-aoi 只是範例：建好 Space 後，一律換成你自己這個 Space 的 slug 與你自己 connector 的名稱，不可沿用別人的。
如果你還沒有連到鑫堡 AOI API 的 connector，先建立你自己的 connector 與 helper：CONNECTOR.md 寫上下面的 API 端點與呼叫格式，金鑰請使用者經 Muse 安全儲存輸入（不寫進任何檔案或程式碼）；建好後先用 getProfile、apiCatalog 測通，確認是這位同事的身分，再建立 Space。
1. 金鑰與連接（最重要）
每位同事用自己的 API 金鑰（格式像 ak_ 開頭的占位說明，這裡不放真金鑰），經 Muse 安全儲存／安全連結輸入，不要共用別人的金鑰、不要把金鑰貼在聊天、不要寫進任何檔案、程式碼、文章或回覆，也不要傳到公司 API 網址以外的服務。
API 手冊：https://omg8787.github.io/cetus_salesWeb/api.html
API 端點（Apps Script）：{{API_URL}}
呼叫格式：POST JSON，帶 action 與其他參數（同一層）；Content-Type: text/plain;charset=utf-8；跟隨 302 轉址。金鑰依手冊允許的方式送出（後端讀不到 HTTP 標頭，AI 工具只能把金鑰放在網址或標頭時，可放網址參數 ?apiKey=…）。回應看 success，失敗看 message，原文回報，不要改寫成猜測的原因。
速度限制：每分鐘 120 次、每小時 3,000 次。遇到速率限制先停，不要連續重試。
2. 先驗證權限，再做事
第一次接手或換金鑰後，先依序驗證，不要直接投稿：
apiCatalog（onlyAllowed: true）：確認 kbSubmit、botKbList、botAssist、kbImageUpload 都是 allowed=true（測試分頁另外用 botCsTest、kbTrainInfo，同步審核狀態用 kbSubStatus，沒有的話測試分頁對應功能顯示「沒有權限」即可，不影響投稿），並照回傳的 desc／example 確認 chunks、audience、bigCategory、topic、tags、notes、images 等參數格式。格式不清楚就停下來問使用者或查手冊，不要猜參數。
getProfile：確認這把金鑰對應的身分與權限範圍。
botKbList：看現有大分類、主題與既有投稿清單（同時用來查重複）。
權限不足或「不開放 API 金鑰」時照實回報、請使用者找系統管理員，不要繞過、不要換方式硬闖。
3. 操作原則（使用者訂定，務必遵守）
寫入前先查現況，避免重複。
寄信、刪除、大量修改等不可逆動作，先列對象與數量請使用者確認；已確認的固定流程照做。
結果不確定（逾時、沒回應）時先查系統狀態再決定是否重試，不重複寄信或新增。
回報講清做了什麼、成功幾筆、略過幾筆與原因；客戶電話、Email 等個資不整批抄出。
文章不寫實際產品型號，只寫規格範圍與選型方法；不編造客戶名稱、數據或價格；非真實客戶案例寫成應用情境。
RAG 投稿（kbSubmit）前完整讀過內容、確認無亂碼缺頁，讀懂再定標題／分類／切段；不編造內容。
價格、客戶資料等內部資訊只給 staff，絕不改成對外可見來做測試。
4. RAG 投稿流程
完整讀過文件與附圖：PDF 確認無亂碼、無缺頁；附圖逐張看過並對照每張說明。讀不懂、亂碼或缺頁就停下回報，不要猜測或編造。
先 botKbList 查現況：bigCategory／topic 優先沿用現有名稱、一字不差；沒有合適的才新增，新增前先問使用者（畫面送出確認視窗已明示新分類／新主題者，視為使用者已同意照輸入新增）。同時檢查是否已有同名或高度相似標題（含待管理員核准者）：有重複就停下回報，不要重複投稿；只有使用者明確確認「明知重複，照原樣再投一次」時才照原欄位投稿（見第 6 節 allowDuplicate）。
切段：預設 AI 拆／解析——先讀過整份文件，依主題分段，每段給小標、約 300～800 字，完整涵蓋內容不遺漏重點，送出的是「一篇完整文章切成 N 段」，不是摘要。不要預設 500 字切／100 字重疊；只有使用者在畫面主動選固定字數切段時，才照他選的 chunkSize／overlap 切。
audience 預設只給 ["staff"]（小助手：員工 LINE、網站右下角）。只有使用者明確勾選對外客服才加 "cs"，且送出前再檢查內容：含價格、客戶資料或內部資訊就停止投稿並回報，不要把內部資訊改成對外可見。
關鍵字與備註：畫面的「關鍵字」（空白分隔）對應 kbSubmit 的 tags 帶入；「備註」對應 notes 一併帶入，不要默默丟掉。已知限制：notes 後端清單（botKbList）可能不顯示，查不到不代表沒送進去；tags／notes 實際格式以 apiCatalog 回傳的 desc／example 為準。
附圖（若有，最多 6 張）：先逐張呼叫 kbImageUpload 上傳附圖原檔，取得每張圖的檔案代號，再依 apiCatalog 中 images 的 desc／example 把代號與每張說明對應帶入 kbSubmit 的 images。不要猜 images 格式，也不要默默丟掉附圖；上傳或格式有問題就停下回報。
kbSubmit 只呼叫一次，title／bigCategory／topic／audience／chunks／tags／notes／images 全照使用者原欄位。成功後記錄投稿編號（id）與收據碼（receipt，KS- 開頭）並回報切了幾段；之後用收據碼查審核結果（第 9 節）。失敗或逾時：先唯讀查狀態（botKbList 查同名標題）確認是否其實已投稿成功，避免重複投稿；確定未投稿且是暫時性錯誤（例如速率限制）才可重試一次；確定失敗就原文記錄 API 的 message 並回報。
投稿成功不等於查得到：需要等管理員同意，該文件才會正式進入資料庫；管理員同意前 AI 助理客服查不到，屬正常。核准後用 botAssist 驗證有引用（請它附資料來源），對外的投稿再用 botCsTest 測外部客服；查不到就回報，不要為了驗證把 audience 改成 cs。使用者也可以自己在第 8 節的「🧪 測試」分頁測。
5. 現有分類與主題（投稿前仍要以 botKbList 現況為準）
大分類：公司資訊、產品選擇詢問、機械運動控制類別、光源挑選、量測相關設備。
主題：磁力尺_控制器、顯示板、機械運動控制、高反射物件檢測、產品販售。
畫面上的快速選取按鈕就是這兩組；沿用時一字不差，不要自己改字（例如主題不要把「磁力尺_控制器」和「顯示板」混成一個新主題）。
6. 投稿畫面（Space）規格與自動投稿機制
用附帶程式碼重建同一個 Space，行為如下，不要改回舊的複製貼上版：
大字表單，步驟清楚、按鈕少。欄位：文件名稱、上傳文件（.txt／.md／.csv／.json／.html／.pdf，上限 12MB；文字檔讀進內容欄、PDF 原檔存好）、內容與字數、切段方式（預設 AI 拆／解析；固定字數才顯示每段／重疊欄位與預覽切段）、大分類與主題（現有清單快速選取＋可自填）、附圖（最多 6 張、每張上限 6MB、每張填說明）、備註（給 AI 看的提示）、關鍵字（空白分隔）、給誰看（預設只勾小助手 staff；勾對外客服 cs 顯示醒目警告）。
送出區只留一顆「送出」按鈕。按送出先跳確認摘要（新分類／新主題、勾 cs 都特別提醒），確認後才存檔，並提醒「需要等管理員同意，該文件才會正式進入資料庫」。
存檔流程：createSubmission 建立草稿（status=uploading）→ uploadSubmissionFile 逐檔上傳文件與附圖原檔（原檔以 base64 存在 Space 資料庫）→ finalizeSubmission 確認檔案齊全後標記送出。檔案不齊回錯誤，不假裝送出；上傳失敗可重試或放棄草稿（cancelDraft）。
自動投稿：finalizeSubmission 成功後立即 claim 該筆（status=processing）並 spawn 一個 Muse agent 任務（ctx.agent.spawnTask），任務照 server actions 裡 agentTaskMessage 的步驟取件（getSubmission）、讀檔、查重複、切段、呼叫 kbSubmit，再用 markSubmissionSubmitted 回填投稿編號與狀態。使用者不需要再到聊天通知。任務訊息只帶 Space slug 與投稿 id，不帶文件內容或金鑰。
防重複 claim：claim 是原子更新（pending／failed 可 claim；processing 只有超過 30 分鐘的 stale claim 可回收），同一筆同時只有一個任務在處理；連點、重整、重複 finalize 不會重複 spawn 或重複 kbSubmit。spawn 失敗時 claim 釋放回 pending，畫面顯示原因並提供「立即自動處理」。
狀態流程：uploading（草稿，畫面隱藏）→ pending（待自動處理）→ processing（自動處理中）→ submitted（已投稿待管理員核准，顯示投稿編號）／completed（已完成）／failed（處理失敗，顯示原因）。畫面清單在有 pending／processing 時每 5 秒自動 polling 更新狀態；pending 顯示「立即自動處理」、failed 顯示「重新自動處理」（processSubmission），stale processing 也可重新處理。
重複偵測與 allowDuplicate：自動任務投稿前先 botKbList 查重複；發現同名或高度相似且 allowDuplicate=false 時停下、不投稿，標記 failed 並在 resultNote 寫明疑似重複的既有標題（必須包含「重複」二字）。畫面因此顯示「確認重複，仍要投稿」按鈕；使用者按下後呼叫 confirmDuplicateAndProcess，把 allowDuplicate 設為 true、清除 failed 回到待處理並立即重新 claim＋spawn，任務照原欄位（title／bigCategory／topic／audience／notes／tags／附圖全照原樣）投稿，不因重複停下。部署或自動機制永遠不要自己設定 allowDuplicate 或觸發這條路徑，只有使用者明確確認才行。
測試資料保護：標題或內容明確標示系統測試／請勿投稿者，絕對不要呼叫 kbSubmit，直接標記 failed 說明是測試資料。
取件 actions（給 Muse 用）：listPendingSubmissions 列待處理、getSubmission 取完整欄位＋文件原檔 base64＋附圖＋allowDuplicate（fixed 切段附 fixedChunks）、getSubmissionImages 只取附圖、markSubmissionSubmitted 回填結果。畫面與資料庫都不放 API 金鑰，Space 不自己呼叫公司 API。
畫面下方保留「給下一個 Muse 的複製區」三顆按鈕（複製全部／只複製提示詞／只複製前端程式碼），內容由 client/src/handoff.ts 提供；改版後要重新產生 handoff.ts，讓複製內容永遠是目前實際運作的版本（產生方式見程式碼區說明）。
7. 使用者偏好與安全提醒
快速開啟：之後不論主聊天或副聊天，只要談到 AOI 業務系統／AI 助理客服 RAG 投稿，先主動詢問是否要直接打開投稿畫面（畫面放在最前面），讓使用者快速開啟，不用自己找；投稿畫面放在側邊欄 Spaces 區最前面。
這個畫面存的是公司內部文件原檔，只供本人使用：不要公開分享連結、不要傳給別人；取件 actions 會拒絕非本人 viewer。
不要把投稿文件內容、客戶資料整批抄到聊天或外部服務；回報只講標題、段數、投稿編號與狀態。
存量提醒：一份投稿最多約 48MB（文件 12MB＋附圖 6 張×6MB），待處理不要堆太多；10 份投稿就是 10 次 kbSubmit（一份文件一筆、一個投稿編號），botKbList 查一次共用即可。
8. 「🧪 測試」分頁：確認投稿有沒有被機器人用到（1.0.2 版新增）
下面附帶的程式碼還沒有這個分頁，請你在這位同事的 Space 加上：畫面最上方用兩個大分頁切換「📤 投稿」（原本的畫面，行為不變）與「🧪 測試」。測試分頁讓使用者自己確認投稿是否正確進入知識庫、機器人答不答得出來，分兩個對象，用大按鈕切換（預設 1）：
（1）內部助理（員工 LINE、網站右下角智能助理）：呼叫 botAssist，text 帶使用者的問題，並在問題後面自動加一句「請附資料來源」；它用得到 audience 含 staff 的知識，回答會依這位同事的帳號權限。
（2）外部客服（官網客人看到的客服）：呼叫 botCsTest，text 帶使用者的問題；回答跟官網客人看到的一樣，只用 audience 含 cs 的知識，所以只給 staff 的投稿外部客服答不出來是正常的。測試不通知同事、不留對話紀錄。
畫面：問題輸入框、「送出」、「重新開始」（對目前對象呼叫 botAssist 或 botCsTest 並帶 reset: true，清掉測試對話）。回答區像聊天，一問一答，每則標明是「內部助理」還是「外部客服」回答的；回傳的 choices 顯示成可點的建議問題；外部客服回傳 handoff 有值時，顯示「這句會轉給專人（測試不會真的通知）」。
「我的投稿狀態」區：按「重新整理核准狀態」呼叫 kbTrainInfo，列出回傳的 submissions（標題 title、投稿編號 id、狀態 statusText、時間 time）；「待審核」的旁邊提示「管理員核准前機器人查不到，屬正常」，「生效中」的可以按「拿來測試」，用標題組一句問題帶進輸入框。
運作方式比照自動投稿（第 6 節）：Space 不自己呼叫公司 API、畫面與資料庫都不放金鑰。按送出時用 server action 存一筆測試問題（對象 assist 或 cs、問題、status=pending），立即 spawn 一個 Muse agent 任務，任務訊息只帶 Space slug 與這筆測試的 id；任務取出問題、呼叫 botAssist 或 botCsTest，把 reply、choices、handoff，或失敗時 API 的 message 原文，用另一個 server action 回填（status=answered 或 failed）。畫面在有 pending 時每 3～5 秒 polling 更新。「重新整理核准狀態」也一樣：存一筆請求、spawn 任務呼叫 kbTrainInfo、回填清單。防重複比照第 6 節的 claim，連點不重複呼叫。
測試規則：只問、不寫。botAssist 回傳要求確認（pending）時，不送 confirm、不代使用者同意，畫面顯示「助理提議寫入資料，測試分頁不執行；要寫入請到 LINE 或網站智能助理自己操作」。不可為了讓外部客服答得出來而改 audience、重投或改內容；答不出來就照實顯示，讓使用者判斷。失敗（例如「網站智能助理沒有開放」「對外客服還沒連線」）就原文顯示，提醒使用者找系統管理員，不要換方式硬闖。測試問答只存在這個 Space、只給本人看，不要抄到聊天或外部服務。
加完分頁後重新產生 handoff.ts，讓「給下一個 Muse 的複製區」包含測試分頁的程式碼。
9. 同步審核狀態：用收據碼查有沒有被核准（1.0.3 版新增）
投稿送到系統後一律要系統管理員核准才生效，但 Space 原本只記到「submitted（已投稿待管理員核准）」，系統那邊核准或退回了，Space 也不會知道。從這一版起 kbSubmit 成功時多回傳 receipt（收據碼，例如 KS-1A2B3C4D5E6F），每份投稿一組、不會重複，用它問 kbSubStatus 就知道審核結果。下面附帶的程式碼還沒有這個功能，請你在這位同事的 Space 加上：
資料：submissions 加欄位 receipt（收據碼）、reviewStatus（系統的 status：pending／active／rejected／off／deleted／error）、reviewStatusText、reviewNote（退回或失敗原因）、reviewedAt、reviewCheckedAt（最後查詢時間）。markSubmissionSubmitted 加一個 receipt 參數，agentTaskMessage 第 9 步改成「submissionNo 填 API 回傳的 id、receipt 填 API 回傳的 receipt」。收據碼只是查詢用的代號，不是金鑰，可以存在 Space 資料庫與顯示在畫面；只有投稿人本人查得到，猜到別人的也查不到。
查詢：呼叫 kbSubStatus，帶 receipts（收據碼陣列，一次最多 50 組；只有一組也可以帶 receipt）。回傳 items，每組有 found、status、statusText、reviewed（系統管理員處理過了）、approved（生效中，機器人查得到）、reviewedAt、note（退回原因）。found=false 代表查不到或不是自己的投稿：照實顯示「查無收據碼」，不要重投、不要猜。
回填規則：approved=true → Space 狀態改成 completed，顯示「已核准，機器人查得到」；status=rejected → 顯示「已退回」與 note 原因（不要自動重投，讓使用者決定修改後重投）；status=off／deleted → 顯示「系統已停用／已刪除」；reviewed=false → 維持 submitted，顯示「待系統管理員核准」。每次查詢都更新 reviewCheckedAt。
觸發時機：投稿清單上方加「同步審核狀態」按鈕；打開畫面時，若有 submitted 而且還沒核准、reviewCheckedAt 超過 10 分鐘的，也自動同步一次。運作方式比照第 6、8 節：存一筆同步請求、spawn 一個 Muse agent 任務，任務只帶 Space slug 與請求 id，用 custom.cetus-aoi helper 呼叫 kbSubStatus，結果用 server action 回填；同一時間只跑一個同步任務（claim 防重複），失敗原文顯示 API 的 message。不要每幾秒一直打 API：同步請求本身只在按按鈕或開畫面時送，畫面 polling 只讀 Space 自己的資料庫。
1.0.3 之前送出的投稿沒有收據碼：同步時先呼叫一次 kbTrainInfo，用投稿編號（submissionNo 對 submissions 的 id）找到它的 receipt 補進資料庫，之後就用 kbSubStatus 查；kbTrainInfo 也找不到的照實標「查無投稿編號」。
第 8 節「我的投稿狀態」也改用這套同步結果顯示（kbTrainInfo 只用來補舊投稿的收據碼）。改完重新產生 handoff.ts。

前端程式碼：AI 助理客服 RAG 投稿（上傳存檔＋自動投稿版）
以下是目前實際運作的前端原始檔。client/src/App.tsx 會 import ./handoff（複製區內容），handoff.ts 的產生方式見最後的 stub 說明，不要手寫它。
client/src/App.tsx
\`\`\`tsx
// AI助理客服 RAG 投稿（上傳存檔版）
//
// 沿用使用者原投稿畫面的大字表單樣式，差別在送出後真的存檔並自動投稿：
// 文件原檔與附圖原檔存進這個 Space，server 立即啟動 Muse 任務取回檔案
// 投稿到公司知識庫，使用者不用再到聊天通知。畫面不放 API 金鑰、不自己
// 呼叫公司 API，也不用複製貼上請求。

import { useRef, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  SafeAreaTopScrim,
  fileToBase64,
  setFailureNoticeText,
} from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { ALL_TEXT, FRONTEND_CODE, PROMPT_TEXT } from "./handoff";

const FIELDS = actionFields<typeof Actions>();

// 錯誤都由畫面自己用中文顯示在欄位旁，不用 SDK 的英文通知。
setFailureNoticeText(() => null);

const CATEGORIES = ["公司資訊", "產品選擇詢問", "機械運動控制類別", "光源挑選", "量測相關設備"];
const TOPICS = ["磁力尺_控制器", "顯示板", "機械運動控制", "高反射物件檢測", "產品販售"];

const MAX_DOCUMENT_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_IMAGES = 6;
const DOCUMENT_EXTENSIONS = [".txt", ".md", ".csv", ".json", ".html", ".pdf"];

type Submission = ApiResponse<typeof api, "listSubmissions">["submissions"][number];
type ImageItem = { file: File; url: string; description: string };
type Phase = "idle" | "sending" | "sent" | "failed";

const inputCls =
  "w-full rounded-[9px] border border-[var(--input-border)] bg-[var(--surface)] px-3 py-[11px] text-[19px] leading-[1.5] text-[var(--text)]";
const labelCls = "mb-1.5 block font-bold";
const hintCls = "my-1.5 text-[17px] text-[var(--dim)]";
const cardCls =
  "mb-4 rounded-[14px] bg-[var(--surface)] p-5 shadow-[0_1px_5px_rgba(0,0,0,0.08)]";
const primaryBtnCls =
  "rounded-[10px] bg-[var(--accent)] px-[22px] py-[11px] text-[20px] text-[var(--on-accent)] disabled:cursor-wait disabled:opacity-60";
const secondaryBtnCls =
  "rounded-[10px] bg-[var(--accent-soft)] px-[22px] py-[11px] text-[20px] text-[var(--accent-soft-text)] disabled:opacity-60";
const chipCls =
  "rounded-full border border-[var(--chip-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-[17px] text-[var(--accent-soft-text)]";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return \`\${bytes} B\`;
  if (bytes < 1024 * 1024) return \`\${(bytes / 1024).toFixed(0)} KB\`;
  return \`\${(bytes / 1024 / 1024).toFixed(1)} MB\`;
}

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function audienceText(audience: ("staff" | "cs")[]): string {
  return audience
    .map((a) => (a === "cs" ? "對外客服（客人看得到）" : "小助手"))
    .join("、");
}

const STATUS_META: Record<
  Submission["status"],
  { label: string; bg: string; text: string }
> = {
  pending: { label: "待自動處理", bg: "var(--accent-soft)", text: "var(--accent-soft-text)" },
  processing: { label: "自動處理中", bg: "var(--accent-soft)", text: "var(--accent-soft-text)" },
  submitted: { label: "已投稿待管理員核准", bg: "var(--warn-bg)", text: "var(--warn-text)" },
  completed: { label: "已完成", bg: "var(--ok-bg)", text: "var(--ok-text)" },
  failed: { label: "處理失敗", bg: "var(--bad-bg)", text: "var(--bad-text)" },
};

function docMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".json")) return "application/json";
  if (lower.endsWith(".html")) return "text/html";
  return "text/plain";
}

function imageMimeType(file: File): string {
  if (file.type.startsWith("image/")) return file.type;
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  if (ext === "jpg") return "image/jpeg";
  return \`image/\${ext || "png"}\`;
}

function chunkTitle(text: string, index: number): string {
  const first = text
    .split(/\\r?\\n/)
    .map((s) => s.trim())
    .filter(Boolean)[0];
  const cleaned = first ? first.replace(/^#+\\s*/, "") : "";
  return cleaned ? cleaned.slice(0, 40) : \`第 \${index + 1} 段\`;
}

function fixedChunks(content: string, sizeRaw: number, overlapRaw: number) {
  const size = Math.max(50, sizeRaw || 500);
  const overlap = Math.min(Math.max(0, overlapRaw || 0), size - 1);
  const chunks: { title: string; content: string }[] = [];
  let start = 0;
  while (start < content.length) {
    let end = Math.min(content.length, start + size);
    if (end < content.length) {
      const windowText = content.slice(start, end);
      const cut = Math.max(
        windowText.lastIndexOf("\\n\\n"),
        windowText.lastIndexOf("。"),
        windowText.lastIndexOf("\\n"),
      );
      if (cut > size * 0.55) end = start + cut + 1;
    }
    const text = content.slice(start, end).trim();
    if (text) chunks.push({ title: chunkTitle(text, chunks.length), content: text });
    if (end >= content.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "送出失敗，請檢查網路後再試一次。";
}

// 給下一個 Muse 的複製區：複製目前實際運作版本的提示詞與程式碼
// （內容由 handoff.ts 提供，不含任何 API 金鑰，也不含投稿資料）。
function CopyHandoffSection() {
  const [copiedLabel, setCopiedLabel] = useState("");
  const [manualText, setManualText] = useState("");
  const [manualLabel, setManualLabel] = useState("");

  async function copyText(label: string, text: string) {
    setCopiedLabel("");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setManualText("");
      return;
    } catch {
      // Fall through to the legacy copy path / manual textarea below.
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    if (ok) {
      setCopiedLabel(label);
      setManualText("");
    } else {
      setManualLabel(label);
      setManualText(text);
    }
  }

  return (
    <section className={\`\${cardCls} mt-8\`} aria-label="給下一個 Muse 的複製區">
      <h2 className="mt-0 mb-3 text-[22px] font-bold">給下一個 Muse 的複製區</h2>
      <p className={hintCls}>
        把目前這個畫面的最新版（上傳存檔＋按送出自動投稿＋防重複＋失敗重試＋確認重複仍要投稿）
        複製給下一個 Muse／同事的 Muse 直接使用。內容包含 API 使用提示詞、前端 UI 程式碼與
        server actions，不含任何 API 金鑰（同事要用自己的金鑰經安全儲存輸入），也不含投稿資料。
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={primaryBtnCls}
          onClick={() => void copyText("全部（提示詞＋前端＋server）", ALL_TEXT)}
        >
          複製全部
        </button>
        <button
          type="button"
          className={secondaryBtnCls}
          onClick={() => void copyText("提示詞", PROMPT_TEXT)}
        >
          只複製提示詞
        </button>
        <button
          type="button"
          className={secondaryBtnCls}
          onClick={() => void copyText("前端程式碼", FRONTEND_CODE)}
        >
          只複製前端程式碼
        </button>
      </div>
      {copiedLabel && (
        <p role="status" className="mt-3 font-bold text-[var(--ok-text)]">
          ✅ 已複製{copiedLabel}，可以直接貼給下一個 Muse。
        </p>
      )}
      {manualText && (
        <div className="mt-3">
          <p className={hintCls}>
            自動複製被瀏覽器擋住了，請點下面文字框全選（{manualLabel}）後手動複製：
          </p>
          <textarea
            aria-label={\`手動複製：\${manualLabel}\`}
            className={\`\${inputCls} min-h-[220px] text-[14px]\`}
            readOnly
            value={manualText}
            onFocus={(e) => e.target.select()}
          />
        </div>
      )}
    </section>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const submissions = useQuery({
    queryKey: ["submissions"],
    queryFn: () => api.listSubmissions({}),
    // While anything is waiting or being auto-processed, poll so the
    // submission number appears in the list without a manual refresh.
    refetchInterval: (query) =>
      (query.state.data?.submissions ?? []).some(
        (item) => item.status === "pending" || item.status === "processing",
      )
        ? 5000
        : false,
  });

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docHint, setDocHint] = useState(
    "文字檔會讀進下面的內容欄；PDF 原檔會直接存好，自動處理時會讀取。文件上限 12MB。",
  );
  const [splitMode, setSplitMode] = useState<"ai" | "fixed">("ai");
  const [chunkSize, setChunkSize] = useState("500");
  const [overlap, setOverlap] = useState("100");
  const [preview, setPreview] = useState<{ title: string; content: string }[] | null>(null);
  const [bigCategory, setBigCategory] = useState("");
  const [topic, setTopic] = useState("");
  const [images, setImages] = useState<ImageItem[]>([]);
  const [notes, setNotes] = useState("");
  const [keywords, setKeywords] = useState("");
  const [audStaff, setAudStaff] = useState(true);
  const [audCs, setAudCs] = useState(false);

  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState("");
  const [sentTitle, setSentTitle] = useState("");
  const [sentAutoStarted, setSentAutoStarted] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const docInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const draftIdRef = useRef<number | null>(null);
  const uploadedRef = useRef<Set<string>>(new Set());

  const locked = phase === "sending" || phase === "failed" || phase === "sent";
  const audience: ("staff" | "cs")[] = [
    ...(audStaff ? (["staff"] as const) : []),
    ...(audCs ? (["cs"] as const) : []),
  ];

  function showError(message: string) {
    setError(message);
    if (message) {
      requestAnimationFrame(() =>
        errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
    }
  }

  async function onDocChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      showError(\`文件格式不支援：\${file.name}。只接受 .txt / .md / .csv / .json / .html / .pdf。\`);
      return;
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      showError(
        \`文件太大了（\${file.name}，\${formatBytes(file.size)}），上限 12MB，請壓縮或拆檔後再上傳。\`,
      );
      return;
    }
    if (file.size === 0) {
      showError(\`這個文件是空的（\${file.name}，0 bytes），請確認檔案後再上傳。\`);
      return;
    }
    setError("");
    setDocFile(file);
    if (!title.trim()) setTitle(file.name.replace(/\\.[^.]+$/, ""));
    if (lower.endsWith(".pdf")) {
      setDocHint(
        \`已選 PDF：\${file.name}（\${formatBytes(file.size)}）。按送出後原檔會存好並自動投稿；下面的內容欄可以留空，也可以補充說明。\`,
      );
      return;
    }
    try {
      const text = await file.text();
      setContent(text);
      setPreview(null);
      setDocHint(\`已讀入：\${file.name}（\${formatBytes(file.size)}），內容在下面，可以再修改；按送出後原檔也會存好。\`);
    } catch {
      setDocHint(\`已選文件：\${file.name}（\${formatBytes(file.size)}），但讀不進內容欄；按送出後原檔會存好，自動處理時會讀取。\`);
    }
  }

  function removeDoc() {
    setDocFile(null);
    setDocHint("文字檔會讀進下面的內容欄；PDF 原檔會直接存好，自動處理時會讀取。文件上限 12MB。");
  }

  function onImagesChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const problems: string[] = [];
    const accepted: ImageItem[] = [];
    for (const file of files) {
      if (images.length + accepted.length >= MAX_IMAGES) {
        problems.push(\`附圖最多 \${MAX_IMAGES} 張，\${file.name} 沒有加入。\`);
        continue;
      }
      if (!file.type.startsWith("image/")) {
        problems.push(\`\${file.name} 不是圖片檔，沒有加入。\`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        problems.push(\`附圖太大了（\${file.name}，\${formatBytes(file.size)}），每張上限 6MB，沒有加入。\`);
        continue;
      }
      if (file.size === 0) {
        problems.push(\`\${file.name} 是空的，沒有加入。\`);
        continue;
      }
      accepted.push({ file, url: URL.createObjectURL(file), description: "" });
    }
    if (accepted.length) setImages((prev) => [...prev, ...accepted]);
    showError(problems.join("\\n"));
  }

  function removeImage(index: number) {
    setImages((prev) => {
      const item = prev[index];
      if (item) URL.revokeObjectURL(item.url);
      return prev.filter((_, i) => i !== index);
    });
  }

  function validate(): string[] {
    const problems: string[] = [];
    if (!title.trim()) problems.push("文件名稱還沒填");
    if (!content.trim() && !docFile) problems.push("內容還沒填，也還沒上傳文件，至少要有一樣");
    if (!audience.length) problems.push("給誰看至少要勾一個");
    if (splitMode === "fixed") {
      const size = Number(chunkSize);
      const over = Number(overlap);
      if (!Number.isFinite(size) || size < 50) problems.push("每段字數至少 50");
      if (!Number.isFinite(over) || over < 0) problems.push("重疊字數不能是負數");
      if (Number.isFinite(size) && Number.isFinite(over) && over >= size)
        problems.push("重疊字數要小於每段字數");
    }
    return problems;
  }

  function onSendClick() {
    const problems = validate();
    if (problems.length) {
      showError(problems.join("\\n"));
      return;
    }
    setError("");
    setConfirmOpen(true);
  }

  async function doSubmit() {
    setPhase("sending");
    setError("");
    try {
      if (draftIdRef.current === null) {
        setProgress("正在建立投稿…");
        const { id } = await api.createSubmission({
          title: title.trim(),
          content,
          splitMode,
          chunkSize: splitMode === "fixed" ? Number(chunkSize) || 500 : null,
          overlap: splitMode === "fixed" ? Number(overlap) || 0 : null,
          bigCategory: bigCategory.trim(),
          topic: topic.trim(),
          notes: notes.trim(),
          keywords: keywords.trim(),
          audience,
          hasDocument: docFile !== null,
        });
        draftIdRef.current = id;
      }
      const id = draftIdRef.current;

      if (docFile && !uploadedRef.current.has("document")) {
        setProgress(\`正在存文件原檔：\${docFile.name}（\${formatBytes(docFile.size)}）…\`);
        const { dataBase64 } = await fileToBase64(docFile);
        await api.uploadSubmissionFile({
          submissionId: id,
          kind: "document",
          imageIndex: null,
          fileName: docFile.name,
          mimeType: docMimeType(docFile),
          description: "",
          dataBase64,
        });
        uploadedRef.current.add("document");
      }

      for (let i = 0; i < images.length; i++) {
        const item = images[i];
        if (!item || uploadedRef.current.has(\`image-\${i}\`)) continue;
        setProgress(\`正在存附圖 \${i + 1} / \${images.length}：\${item.file.name}…\`);
        const { dataBase64 } = await fileToBase64(item.file);
        await api.uploadSubmissionFile({
          submissionId: id,
          kind: "image",
          imageIndex: i,
          fileName: item.file.name,
          mimeType: imageMimeType(item.file),
          description: item.description.trim(),
          dataBase64,
        });
        uploadedRef.current.add(\`image-\${i}\`);
      }

      setProgress("正在確認存檔並啟動自動投稿…");
      const finalized = await api.finalizeSubmission({
        submissionId: id,
        hasDocument: docFile !== null,
        imageCount: images.length,
      });
      setSentAutoStarted(finalized.autoStarted);

      draftIdRef.current = null;
      uploadedRef.current.clear();
      setSentTitle(title.trim());
      setPhase("sent");
      setProgress("");
      void queryClient.invalidateQueries({ queryKey: ["submissions"] });
      requestAnimationFrame(() =>
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    } catch (e) {
      setPhase("failed");
      setProgress("");
      showError(\`沒有存好：\${errorMessage(e)}\`);
    }
  }

  async function abandonDraft() {
    const id = draftIdRef.current;
    draftIdRef.current = null;
    uploadedRef.current.clear();
    setPhase("idle");
    setError("");
    if (id !== null) {
      try {
        await api.cancelDraft({ submissionId: id });
      } catch {
        // 草稿刪不掉也不影響重新填寫，它不會出現在清單裡。
      }
    }
  }

  function resetForm() {
    for (const item of images) URL.revokeObjectURL(item.url);
    setTitle("");
    setContent("");
    setDocFile(null);
    setDocHint("文字檔會讀進下面的內容欄；PDF 原檔會直接存好，自動處理時會讀取。文件上限 12MB。");
    setSplitMode("ai");
    setChunkSize("500");
    setOverlap("100");
    setPreview(null);
    setBigCategory("");
    setTopic("");
    setImages([]);
    setNotes("");
    setKeywords("");
    setAudStaff(true);
    setAudCs(false);
    setError("");
    setSentTitle("");
    setSentAutoStarted(true);
    setPhase("idle");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onProcessClick(id: number) {
    setProcessingId(id);
    setError("");
    try {
      const result = await api.processSubmission({ submissionId: id });
      if (!result.autoStarted && result.status === "pending") {
        showError(result.message);
      }
      await queryClient.invalidateQueries({ queryKey: ["submissions"] });
    } catch (e) {
      showError(\`自動處理啟動失敗：\${errorMessage(e)}\`);
    } finally {
      setProcessingId(null);
    }
  }

  async function onConfirmDuplicateClick(id: number) {
    setProcessingId(id);
    setError("");
    try {
      const result = await api.confirmDuplicateAndProcess({ submissionId: id });
      if (!result.autoStarted && result.status === "pending") {
        showError(result.message);
      }
      await queryClient.invalidateQueries({ queryKey: ["submissions"] });
    } catch (e) {
      showError(\`確認重複投稿啟動失敗：\${errorMessage(e)}\`);
    } finally {
      setProcessingId(null);
    }
  }

  const list = submissions.data?.submissions ?? [];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto max-w-[920px] px-4 pt-5 pb-12">
        <h1 className="mt-2 mb-2 text-[30px] leading-tight font-bold">
          AI 助理客服 RAG 投稿
        </h1>
        <p className="mb-5 text-[19px] text-[var(--dim)]">
          上傳文件、填好欄位按「送出」，就會自動投稿到公司系統，不需要再到聊天通知。
          投稿編號會出現在下方清單。
        </p>

        <fieldset disabled={locked} className="m-0 border-0 p-0">
          <section className={cardCls} aria-label="文件內容">
            <h2 className="mt-0 mb-3 text-[22px] font-bold">1. 文件內容</h2>
            <div className="my-3.5">
              <label className={labelCls} htmlFor="title">
                文件名稱
              </label>
              <input
                {...FIELDS.createSubmission.title}
                id="title"
                className={inputCls}
                placeholder="例如：保存與退換貨說明"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="my-3.5">
              <button
                type="button"
                className={secondaryBtnCls}
                onClick={() => docInputRef.current?.click()}
              >
                上傳 .txt / .md / .csv / .json / .html / .pdf
              </button>
              <input
                ref={docInputRef}
                type="file"
                accept=".txt,.md,.csv,.json,.html,.pdf"
                aria-label="上傳文件"
                className="hidden"
                onChange={(e) => void onDocChange(e)}
              />
              {docFile && (
                <p className="my-2 text-[18px]">
                  文件：<b>{docFile.name}</b>（{formatBytes(docFile.size)}）{" "}
                  <button
                    type="button"
                    className="rounded-[8px] bg-[var(--accent-soft)] px-3 py-1 text-[16px] text-[var(--accent-soft-text)]"
                    onClick={removeDoc}
                  >
                    移除文件
                  </button>
                </p>
              )}
              <p className={hintCls}>{docHint}</p>
            </div>
            <div className="my-3.5">
              <label className={labelCls} htmlFor="content">
                內容
              </label>
              <textarea
                {...FIELDS.createSubmission.content}
                id="content"
                className={\`\${inputCls} min-h-[220px] resize-y\`}
                placeholder="可以直接貼上；上傳 PDF 時這裡可以留空"
                value={content}
                onChange={(e) => {
                  setContent(e.target.value);
                  setPreview(null);
                }}
              />
              <p className={hintCls}>{content.length} 字</p>
            </div>
          </section>

          <section className={cardCls} aria-label="切段方式">
            <h2 className="mt-0 mb-3 text-[22px] font-bold">2. 切段方式</h2>
            <label className="my-2.5 block text-[20px]">
              <input
                type="radio"
                name="splitMode"
                value="ai"
                checked={splitMode === "ai"}
                onChange={() => setSplitMode("ai")}
                className="mr-2 h-[22px] w-[22px] align-[-3px]"
              />
              <b>AI 拆／解析（預設）</b>：先讀過整份文件，依主題分段，並幫每段下小標
            </label>
            <label className="my-2.5 block text-[20px]">
              <input
                type="radio"
                name="splitMode"
                value="fixed"
                checked={splitMode === "fixed"}
                onChange={() => setSplitMode("fixed")}
                className="mr-2 h-[22px] w-[22px] align-[-3px]"
              />
              改用固定字數切段
            </label>
            {splitMode === "fixed" && (
              <div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="my-3.5">
                    <label className={labelCls} htmlFor="chunkSize">
                      每段字數
                    </label>
                    <input
                      {...FIELDS.createSubmission.chunkSize}
                      id="chunkSize"
                      className={inputCls}
                      value={chunkSize}
                      onChange={(e) => {
                        setChunkSize(e.target.value);
                        setPreview(null);
                      }}
                    />
                  </div>
                  <div className="my-3.5">
                    <label className={labelCls} htmlFor="overlap">
                      重疊字數
                    </label>
                    <input
                      {...FIELDS.createSubmission.overlap}
                      id="overlap"
                      className={inputCls}
                      value={overlap}
                      onChange={(e) => {
                        setOverlap(e.target.value);
                        setPreview(null);
                      }}
                    />
                  </div>
                </div>
                <p className={hintCls}>
                  會盡量在段落或句號切開。段數越多找得越準，但算向量要比較久。
                </p>
                <button
                  type="button"
                  className={secondaryBtnCls}
                  onClick={() =>
                    setPreview(
                      content.trim()
                        ? fixedChunks(content.trim(), Number(chunkSize), Number(overlap))
                        : [],
                    )
                  }
                >
                  預覽切段
                </button>
                {preview !== null &&
                  (preview.length === 0 ? (
                    <p className={hintCls}>先填內容，才能預覽切段。</p>
                  ) : (
                    <div>
                      <p className={hintCls}>共 {preview.length} 段</p>
                      {preview.map((chunk, i) => (
                        <div
                          key={i}
                          className="my-2.5 rounded-[10px] border border-[var(--border)] px-3.5 py-3"
                        >
                          <b className="mb-1 block">
                            {i + 1}. {chunk.title}
                          </b>
                          {chunk.content.slice(0, 220)}
                          {chunk.content.length > 220 ? "…" : ""}
                        </div>
                      ))}
                    </div>
                  ))}
              </div>
            )}
          </section>

          <section className={cardCls} aria-label="分類與附圖">
            <h2 className="mt-0 mb-3 text-[22px] font-bold">3. 分類與附圖</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="my-3.5">
                <label className={labelCls} htmlFor="bigCategory">
                  大分類（選填）
                </label>
                <input
                  {...FIELDS.createSubmission.bigCategory}
                  id="bigCategory"
                  className={inputCls}
                  placeholder="點下面現有的，或自己輸入"
                  value={bigCategory}
                  onChange={(e) => setBigCategory(e.target.value)}
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {CATEGORIES.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={chipCls}
                      aria-label={\`大分類選 \${value}\`}
                      onClick={() => setBigCategory(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <div className="my-3.5">
                <label className={labelCls} htmlFor="topic">
                  主題（選填，比大分類再細一層）
                </label>
                <input
                  {...FIELDS.createSubmission.topic}
                  id="topic"
                  className={inputCls}
                  placeholder="點下面現有的，或自己輸入"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {TOPICS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={chipCls}
                      aria-label={\`主題選 \${value}\`}
                      onClick={() => setTopic(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <p className={hintCls}>
              優先沿用現有分類；輸入新分類或新主題時，送出確認視窗會特別提醒，確定送出就代表同意新增。
            </p>

            <div className="my-3.5">
              <span className={labelCls}>附圖（選填，最多 {MAX_IMAGES} 張）</span>
              <p className={hintCls}>
                架構圖、示意圖、接線圖…客人問到相關問題時，機器人可以直接把圖傳給他。說明請寫清楚這張圖是什麼，機器人靠說明判斷什麼時候要傳。每張上限
                6MB，按送出後圖片原檔會存好。
              </p>
              <button
                type="button"
                className={secondaryBtnCls}
                onClick={() => imageInputRef.current?.click()}
              >
                上傳圖片
              </button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                aria-label="上傳附圖"
                className="hidden"
                onChange={onImagesChange}
              />
              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3.5">
                  {images.map((item, index) => (
                    <div
                      key={\`\${item.file.name}-\${index}\`}
                      className="rounded-[10px] border border-[var(--border)] p-2.5"
                    >
                      <img
                        src={item.url}
                        alt={\`附圖 \${index + 1}：\${item.file.name}\`}
                        className="h-[130px] w-full rounded-[7px] bg-[var(--bg)] object-contain"
                      />
                      <div className="my-1.5 text-[15px] break-all">
                        {item.file.name}（{formatBytes(item.file.size)}）
                      </div>
                      <input
                        type="text"
                        aria-label={\`附圖 \${index + 1} 說明\`}
                        className={\`\${inputCls} text-[17px]\`}
                        placeholder="圖片說明，例如：系統架構圖"
                        value={item.description}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((p, i) =>
                              i === index ? { ...p, description: e.target.value } : p,
                            ),
                          )
                        }
                      />
                      <button
                        type="button"
                        aria-label={\`移除附圖 \${index + 1}\`}
                        className="mt-2 rounded-[8px] bg-[var(--accent-soft)] px-3 py-1.5 text-[16px] text-[var(--accent-soft-text)]"
                        onClick={() => removeImage(index)}
                      >
                        移除
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="my-3.5">
              <label className={labelCls} htmlFor="notes">
                備註（寫給 AI 看的提示，選填；客人看不到）
              </label>
              <input
                {...FIELDS.createSubmission.notes}
                id="notes"
                className={inputCls}
                placeholder="例如：客人問運送、寄送、到貨時使用"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <div className="my-3.5">
              <label className={labelCls} htmlFor="keywords">
                關鍵字（選填，空白分隔；幫助找到這筆）
              </label>
              <input
                {...FIELDS.createSubmission.keywords}
                id="keywords"
                className={inputCls}
                placeholder="例如：運費 宅配 冷凍"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
              />
            </div>
          </section>

          <section className={cardCls} aria-label="給誰看">
            <h2 className="mt-0 mb-3 text-[22px] font-bold">4. 給誰看</h2>
            <label className="my-2.5 block text-[20px]">
              <input
                type="checkbox"
                checked={audStaff}
                onChange={(e) => setAudStaff(e.target.checked)}
                className="mr-2 h-[22px] w-[22px] align-[-3px]"
              />
              小助手（員工 LINE、網站右下角）
            </label>
            <label className="my-2.5 block text-[20px]">
              <input
                type="checkbox"
                checked={audCs}
                onChange={(e) => setAudCs(e.target.checked)}
                className="mr-2 h-[22px] w-[22px] align-[-3px]"
              />
              對外客服
            </label>
            {audCs && (
              <div
                role="alert"
                className="mt-2.5 rounded-[10px] border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3.5 py-3 font-bold text-[var(--warn-text)]"
              >
                ⚠️ 對外客人看得到，請確認內容沒有價格、客戶資料或內部資訊。
              </div>
            )}
          </section>
        </fieldset>

        {error && (
          <div
            ref={errorRef}
            role="alert"
            className="my-3.5 rounded-[10px] border border-[var(--bad-border)] bg-[var(--bad-bg)] px-3.5 py-3 font-bold whitespace-pre-wrap text-[var(--bad-text)]"
          >
            {error}
          </div>
        )}

        {phase === "failed" ? (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={\`\${primaryBtnCls} flex-1 py-4 text-[24px] font-bold\`}
              onClick={() => void doSubmit()}
            >
              重試送出
            </button>
            <button
              type="button"
              className={\`\${secondaryBtnCls} py-4 text-[20px]\`}
              onClick={() => void abandonDraft()}
            >
              放棄這份，重新填
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={\`\${primaryBtnCls} w-full py-4 text-[24px] font-bold\`}
            disabled={phase === "sending" || phase === "sent"}
            onClick={onSendClick}
          >
            {phase === "sending" ? "存檔中…" : "送出"}
          </button>
        )}
        {phase === "sending" && progress && (
          <p role="status" className="mt-2 text-center text-[18px] text-[var(--dim)]">
            {progress}
          </p>
        )}

        {phase === "sent" && (
          <div
            ref={resultRef}
            className="mt-4 rounded-[12px] border border-[var(--ok-border)] bg-[var(--ok-bg)] p-[18px] text-[var(--ok-text)]"
          >
            <div className="mb-2 text-[28px] font-extrabold">✅ 已送出</div>
            {sentAutoStarted ? (
              <p>
                「{sentTitle}」正在自動投稿到公司系統，不需要再到聊天通知。
                處理進度與投稿編號會自動更新在下方清單。
              </p>
            ) : (
              <p>
                「{sentTitle}」已存好，但自動處理沒有成功啟動。請在下方清單按「立即自動處理」，不需要重新上傳。
              </p>
            )}
            <p className="text-[21px] font-bold">
              需要等管理員同意，該文件才會正式進入資料庫；管理員同意前，AI
              助理客服還查不到這份文件。
            </p>
            <button type="button" className={secondaryBtnCls} onClick={resetForm}>
              再投一份
            </button>
          </div>
        )}

        <section className="mt-8" aria-label="已送出的投稿">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="m-0 text-[22px] font-bold">已送出的投稿</h2>
            <button
              type="button"
              className="rounded-[10px] bg-[var(--accent-soft)] px-4 py-2 text-[17px] text-[var(--accent-soft-text)] disabled:opacity-60"
              disabled={submissions.isFetching}
              onClick={() => void submissions.refetch()}
            >
              {submissions.isFetching ? "更新中…" : "重新整理"}
            </button>
          </div>
          {submissions.isPending ? (
            <p className={hintCls}>讀取中…</p>
          ) : submissions.isError ? (
            <div className="rounded-[10px] border border-[var(--bad-border)] bg-[var(--bad-bg)] px-3.5 py-3 text-[var(--bad-text)]">
              讀不到投稿清單：{errorMessage(submissions.error)} 請按「重新整理」再試。
            </div>
          ) : list.length === 0 ? (
            <p className={hintCls}>還沒有送出的投稿。填好上面按「送出」，就會出現在這裡。</p>
          ) : (
            <div>
              {list.map((item) => {
                const meta = STATUS_META[item.status];
                return (
                  <article
                    key={item.id}
                    className="mb-3 rounded-[14px] bg-[var(--surface)] p-4 shadow-[0_1px_5px_rgba(0,0,0,0.08)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <b className="text-[20px]">{item.title}</b>
                      <span
                        className="rounded-full px-3 py-1 text-[16px] font-bold"
                        style={{ background: meta.bg, color: meta.text }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="my-1 text-[17px] text-[var(--dim)]">
                      {item.documentFileName
                        ? \`檔案：\${item.documentFileName}\${
                            item.documentSizeBytes !== null
                              ? \`（\${formatBytes(item.documentSizeBytes)}）\`
                              : ""
                          }\`
                        : \`純文字內容（\${item.contentChars} 字）\`}
                      {item.imageCount > 0 ? \`　附圖 \${item.imageCount} 張\` : ""}
                    </p>
                    <p className="my-1 text-[17px] text-[var(--dim)]">
                      送出時間：{formatTime(item.submittedAt)}　給誰看：
                      {audienceText(item.audience)}
                    </p>
                    {(item.bigCategory || item.topic) && (
                      <p className="my-1 text-[17px] text-[var(--dim)]">
                        {item.bigCategory ? \`大分類：\${item.bigCategory}\` : ""}
                        {item.bigCategory && item.topic ? "　" : ""}
                        {item.topic ? \`主題：\${item.topic}\` : ""}
                      </p>
                    )}
                    {item.submissionNo && (
                      <p className="my-1 text-[17px]">
                        投稿編號：<b>{item.submissionNo}</b>
                      </p>
                    )}
                    {item.resultNote && (
                      <p className="my-1 text-[17px] whitespace-pre-wrap">{item.resultNote}</p>
                    )}
                    {item.status === "processing" && (
                      <p className="my-1 text-[17px] text-[var(--dim)]">
                        正在自動投稿到公司系統，狀態會自動更新，不需要再到聊天通知。
                      </p>
                    )}
                    {(item.status === "pending" ||
                      item.status === "failed" ||
                      (item.status === "processing" &&
                        item.processingStartedAt !== null &&
                        Date.now() - new Date(item.processingStartedAt).getTime() >
                          30 * 60 * 1000)) && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="rounded-[10px] bg-[var(--accent)] px-4 py-2 text-[17px] font-bold text-[var(--on-accent)] disabled:opacity-60"
                          disabled={processingId === item.id}
                          aria-label={\`\${
                            item.status === "pending" ? "立即自動處理" : "重新自動處理"
                          }：\${item.title}\`}
                          onClick={() => void onProcessClick(item.id)}
                        >
                          {processingId === item.id
                            ? "啟動中…"
                            : item.status === "pending"
                              ? "立即自動處理"
                              : "重新自動處理"}
                        </button>
                        {item.status === "failed" &&
                          item.resultNote.includes("重複") && (
                            <button
                              type="button"
                              className="rounded-[10px] border border-[var(--warn-border)] bg-[var(--warn-bg)] px-4 py-2 text-[17px] font-bold text-[var(--warn-text)] disabled:opacity-60"
                              disabled={processingId === item.id}
                              aria-label={\`確認重複，仍要投稿：\${item.title}\`}
                              onClick={() => void onConfirmDuplicateClick(item.id)}
                            >
                              {processingId === item.id
                                ? "啟動中…"
                                : "確認重複，仍要投稿"}
                            </button>
                          )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <CopyHandoffSection />
      </main>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="確認送出"
        >
          <div className="max-h-[90vh] w-full max-w-[620px] overflow-auto rounded-[16px] bg-[var(--surface)] p-6 text-[19px] text-[var(--text)]">
            <h2 className="mt-0 mb-3 text-[22px] font-bold">確認送出</h2>
            <p className="my-1.5">文件名稱：{title.trim()}</p>
            <p className="my-1.5">
              文件：
              {docFile ? \`\${docFile.name}（\${formatBytes(docFile.size)}，原檔會存好）\` : "無（純文字）"}
            </p>
            <p className="my-1.5">內容：{content.length} 字</p>
            <p className="my-1.5">
              切段方式：
              {splitMode === "ai"
                ? "AI 拆／解析"
                : \`固定字數切段（每段 \${chunkSize} 字、重疊 \${overlap} 字）\`}
            </p>
            <p className="my-1.5">
              大分類：{bigCategory.trim() || "（未填）"}　主題：{topic.trim() || "（未填）"}
            </p>
            <p className="my-1.5">給誰看：{audienceText(audience)}</p>
            <p className="my-1.5">附圖：{images.length} 張</p>
            {keywords.trim() && <p className="my-1.5">關鍵字：{keywords.trim()}</p>}
            {audCs && (
              <div
                role="alert"
                className="my-2.5 rounded-[10px] border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3.5 py-3 font-bold text-[var(--warn-text)]"
              >
                ⚠️ 有勾對外客服：對外客人看得到，請確認內容沒有價格、客戶資料或內部資訊。
              </div>
            )}
            {((bigCategory.trim() && !CATEGORIES.includes(bigCategory.trim())) ||
              (topic.trim() && !TOPICS.includes(topic.trim()))) && (
              <div
                role="alert"
                className="my-2.5 rounded-[10px] border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3.5 py-3 font-bold text-[var(--warn-text)]"
              >
                ⚠️ 這是新分類／新主題（現有清單沒有）。按「確定送出」就代表同意新增這個分類／主題。
              </div>
            )}
            <p className="my-2.5">
              按「確定送出」後會自動投稿到公司系統，不需要再到聊天通知。
            </p>
            <p className="my-2.5">
              <b>提醒：需要等管理員同意，該文件才會正式進入資料庫。</b>
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                className={secondaryBtnCls}
                onClick={() => setConfirmOpen(false)}
              >
                取消
              </button>
              <button
                type="button"
                className={primaryBtnCls}
                onClick={() => {
                  setConfirmOpen(false);
                  void doSubmit();
                }}
              >
                確定送出
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
\`\`\`
client/src/theme.css
\`\`\`css
@import "tailwindcss";
@import "tailwindcss-safe-area";

@theme {
  --text-xs: 12px;
  --text-xs--line-height: 16px;
  --text-sm: 14px;
  --text-sm--line-height: 20px;
  --text-base: 16px;
  --text-base--line-height: 24px;
  --text-lg: 18px;
  --text-lg--line-height: 28px;
  --text-xl: 20px;
  --text-xl--line-height: 28px;
  --text-2xl: 24px;
  --text-2xl--line-height: 32px;
  --text-3xl: 30px;
  --text-3xl--line-height: 36px;
  --text-4xl: 36px;
  --text-4xl--line-height: 40px;
  --text-5xl: 48px;
  --text-5xl--line-height: 52px;
}

:root {
  color-scheme: light dark;
  /* 沿用使用者原投稿畫面的配色：淺灰藍底、白卡片、深藍按鈕 */
  --bg: #f4f6f9;
  --surface: #ffffff;
  --text: #1c2430;
  --dim: #5b6675;
  --border: #d5dce5;
  --input-border: #aeb8c4;
  --accent: #2456a6;
  --on-accent: #ffffff;
  --accent-soft: #eef3fa;
  --accent-soft-text: #1c3f74;
  --chip-border: #c3d2e8;
  --warn-bg: #fff3e0;
  --warn-border: #e0a23c;
  --warn-text: #7a4b00;
  --ok-bg: #e8f6ec;
  --ok-border: #58a06b;
  --ok-text: #14532d;
  --bad-bg: #fdecea;
  --bad-border: #d66;
  --bad-text: #8f1d1d;
  --radius: 14px;
  --space-surface: var(--surface);
  --space-surface-alt: var(--surface);
  --space-muted: var(--dim);
  --space-border: var(--border);
  --space-accent: var(--accent);
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #10151d;
    --surface: #1a2230;
    --text: #eef2f8;
    --dim: #a7b3c4;
    --border: #334155;
    --input-border: #475569;
    --accent: #5b8def;
    --on-accent: #0b1526;
    --accent-soft: #1e2c47;
    --accent-soft-text: #bcd3f7;
    --chip-border: #3b5480;
    --warn-bg: #3a2a10;
    --warn-border: #e0a23c;
    --warn-text: #ffd9a0;
    --ok-bg: #123524;
    --ok-border: #58a06b;
    --ok-text: #b7e4c7;
    --bad-bg: #3d1717;
    --bad-border: #d66;
    --bad-text: #ffc9c9;
  }
}

@layer base {
  body {
    font-family: "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif;
    font-size: 19px;
    line-height: 1.65;
  }
  /* Phone tap targets: at least 32px tall. */
  button, [role="button"], select, summary, input:not([type="checkbox"], [type="radio"]) {
    min-height: 2rem;
  }
}
\`\`\`
client/src/api.ts
\`\`\`ts
// Typed RPC client. Types come straight from \`server/src/actions.ts\` — no
// codegen. \`createActionClient\` returns a proxy that POSTs \`{action, args}\`
// to \`./actions\` and returns the typed response.
//
// \`import type { Actions }\` is type-only by design: the client bundle never
// pulls in any server runtime (bun:sqlite, file APIs, etc.). With
// \`verbatimModuleSyntax: true\`, dropping \`type\` is a compile error.

import type { Actions } from "../../server/src/actions";
import { createActionClient } from "@hatch/space-sdk/client";

export const api = createActionClient<typeof Actions>();

// Re-exported for convenience so client code can do
//
//     import { api, type ApiResponse } from "./api";
//     type Article = ApiResponse<typeof api, "listArticles">["articles"][number];
//
// They are also available directly from "@hatch/space-sdk/client".
export type { ApiRequest, ApiResponse } from "@hatch/space-sdk/client";
\`\`\`
client/src/main.tsx
\`\`\`tsx
import { spaceQueryClient } from "@hatch/space-sdk/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./theme.css";

const rootEl = document.querySelector<HTMLElement>("[data-generated-space-root]");
if (!rootEl) {
  throw new Error("missing generated space root element");
}

// If you edit this file: keep \`<QueryClientProvider client={spaceQueryClient}>\`
// wrapping the app (every space shares the SDK's QueryClient), and keep
// BOTH the \`hatch-space-root\` class AND the \`data-hatch-space-root\`
// attribute on the outer div. The SDK styles select on
// \`.hatch-space-root[data-hatch-space-root]\` to apply mobile safe-area
// insets (notches, gesture bars, etc.), correct viewport sizing, and the
// hosting header/chrome offsets — dropping either breaks layout silently.
createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={spaceQueryClient}>
      <div className="hatch-space-root" data-hatch-space-root>
        <App />
      </div>
    </QueryClientProvider>
  </StrictMode>,
);
\`\`\`
client/src/handoff.ts（stub，勿手寫，照說明重新產生）
\`\`\`ts
// client/src/handoff.ts — 由目前實際運作的程式碼產生的交接複製內容。
//
// 這個檔案不要手寫：它把提示詞、前端程式碼（App.tsx／theme.css／api.ts／
// main.tsx）與 server 程式碼（actions.ts／schema.ts／drizzle migrations）
// 以字串常數形式嵌進來，供畫面下方「給下一個 Muse 的複製區」三顆按鈕複製。
// 為了避免自我參照無限膨脹，複製內容裡的 handoff.ts 只放這份說明 stub；
// 重建 Space 時，先照其他檔案建好，再用一支小腳本重新產生 handoff.ts：
// 讀取提示詞文字與上述原始檔，組出 PROMPT_TEXT／FRONTEND_CODE／ALL_TEXT
// 三個 export（用 JSON.stringify 逃逸字串），寫回 client/src/handoff.ts。
// 每次改版後都要重新產生，確保複製內容永遠是目前實際運作的版本。
// 內容不含任何 API 金鑰，也不含投稿資料。

export const PROMPT_TEXT = "（重新產生 handoff.ts 後填入提示詞全文）";
export const FRONTEND_CODE = "（重新產生 handoff.ts 後填入前端程式碼）";
export const ALL_TEXT = "（重新產生 handoff.ts 後填入提示詞＋前端＋server）";
\`\`\`

Server 程式碼：actions（含自動 spawn agent 任務、防重複 claim、allowDuplicate）＋ schema ＋ migrations
server/src/actions.ts
\`\`\`ts
// Actions for AI助理客服 RAG 投稿（上傳存檔版）.
//
// The form stores submissions (fields + original document file + image
// originals) in this Space. It never holds the company API key and never
// calls the company API directly. When the user confirms 送出,
// finalizeSubmission claims the row (status=processing) and immediately
// spawns a Muse agent task (ctx.agent.spawnTask) that retrieves the
// submission through the declared actions below, reads the document, splits
// it, and posts it to the company knowledge base via the existing
// custom.cetus-aoi connector (key stays in secure storage). The claim is
// atomic, so repeated finalize calls, refreshes, or double-clicks cannot
// spawn a second task or a duplicate kbSubmit for the same row. Rows that
// were already pending before auto-processing existed are NOT spawned by
// deployment; they wait for the user's 立即自動處理 button
// (processSubmission), as do failed rows (重新自動處理). A row that failed
// the duplicate check only posts a known duplicate after the user explicitly
// confirms via confirmDuplicateAndProcess (allowDuplicate=true); deployment
// never sets that flag or triggers such a row on its own.
//
// Upload flow from the form: createSubmission (fields, status=uploading)
// -> uploadSubmissionFile once per file -> finalizeSubmission
// (claims the row and spawns auto-processing). A failed upload leaves a hidden
// draft the form can resume or cancel; nothing is shown as sent until
// finalize succeeds.

import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import * as schema from "./schema";

const MAX_DOCUMENT_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB per image
const MAX_IMAGES = 6;
const DOCUMENT_EXTENSIONS = [".txt", ".md", ".csv", ".json", ".html", ".pdf"];

const audienceSchema = z.array(z.enum(["staff", "cs"])).min(1).max(2);
const statusSchema = z.enum([
  "pending",
  "processing",
  "submitted",
  "completed",
  "failed",
]);

// A processing claim older than this is assumed abandoned (agent task died
// without marking a result) and may be reclaimed from the UI. The spawned
// task is instructed to check for duplicates before any kbSubmit, so a
// reclaim cannot silently double-post.
const STALE_CLAIM_MS = 30 * 60 * 1000;

const submissionSummarySchema = z.object({
  id: z.number(),
  title: z.string(),
  status: statusSchema,
  bigCategory: z.string(),
  topic: z.string(),
  audience: audienceSchema,
  documentFileName: z.string().nullable(),
  documentMimeType: z.string().nullable(),
  documentSizeBytes: z.number().nullable(),
  imageCount: z.number(),
  contentChars: z.number(),
  submissionNo: z.string().nullable(),
  resultNote: z.string(),
  submittedAt: z.string().nullable(),
  markedAt: z.string().nullable(),
  processingStartedAt: z.string().nullable(),
  autoAttempts: z.number(),
  allowDuplicate: z.boolean(),
});

const imageFileSchema = z.object({
  sortIndex: z.number(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  description: z.string(),
  dataBase64: z.string(),
});

type SubmissionRow = typeof schema.submissions.$inferSelect;

// Internal company documents. Verified during the build: ctx.viewer is
// null both for the owner's local browser session and for the owner's Muse
// invoking actions through the agent channel, while a share guest or peer
// carries a verified viewer with isOwner=false. So the enforceable line is:
// refuse any present non-owner viewer; a null viewer only occurs on the
// platform-authenticated local/agent paths that already require access to
// this Space. (Requiring a non-null owner viewer was tested and breaks
// both the form and Muse's retrieval channel.)
function assertOwnerOrLocal(ctx: Ctx) {
  if (ctx.viewer && !ctx.viewer.isOwner) {
    throw new Error("這個畫面只供本人使用。");
  }
}

function parseAudience(raw: string): ("staff" | "cs")[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const values = parsed.filter(
        (v): v is "staff" | "cs" => v === "staff" || v === "cs",
      );
      if (values.length) return values;
    }
  } catch {
    // fall through to the safe default
  }
  return ["staff"];
}

function toSummary(row: SubmissionRow, imageCount: number) {
  return {
    id: row.id,
    title: row.title,
    status: row.status as
      | "pending"
      | "processing"
      | "submitted"
      | "completed"
      | "failed",
    bigCategory: row.bigCategory,
    topic: row.topic,
    audience: parseAudience(row.audience),
    documentFileName: row.documentFileName,
    documentMimeType: row.documentMimeType,
    documentSizeBytes: row.documentSizeBytes,
    imageCount,
    contentChars: row.content.length,
    submissionNo: row.submissionNo,
    resultNote: row.resultNote,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    markedAt: row.markedAt ? row.markedAt.toISOString() : null,
    processingStartedAt: row.processingStartedAt
      ? row.processingStartedAt.toISOString()
      : null,
    autoAttempts: row.autoAttempts,
    allowDuplicate: row.allowDuplicate,
  };
}

async function imageCounts(ctx: Ctx): Promise<Map<number, number>> {
  const rows = await ctx
    .db<typeof schema>()
    .select({ submissionId: schema.submissionImages.submissionId })
    .from(schema.submissionImages);
  const counts = new Map<number, number>();
  for (const row of rows) {
    counts.set(row.submissionId, (counts.get(row.submissionId) ?? 0) + 1);
  }
  return counts;
}

async function loadSubmission(ctx: Ctx, id: number): Promise<SubmissionRow> {
  const [row] = await ctx
    .db<typeof schema>()
    .select()
    .from(schema.submissions)
    .where(eq(schema.submissions.id, id))
    .limit(1);
  if (!row) throw new Error(\`找不到投稿編號 \${id} 的紀錄。\`);
  return row;
}

// Web-standard base64 (no Node Buffer: the share bundle typechecks without it).
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function base64ToBytes(dataBase64: string): Uint8Array {
  const binary = atob(dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function loadFileBase64(
  ctx: Ctx,
  submissionId: number,
  kind: "document" | "image",
  sortIndex: number,
): Promise<string | null> {
  const [row] = await ctx
    .db<typeof schema>()
    .select({ dataBase64: schema.submissionFiles.dataBase64 })
    .from(schema.submissionFiles)
    .where(
      and(
        eq(schema.submissionFiles.submissionId, submissionId),
        eq(schema.submissionFiles.kind, kind),
        eq(schema.submissionFiles.sortIndex, sortIndex),
      ),
    )
    .limit(1);
  return row ? row.dataBase64 : null;
}

async function storeFileBase64(
  ctx: Ctx,
  submissionId: number,
  kind: "document" | "image",
  sortIndex: number,
  dataBase64: string,
) {
  const db = ctx.db<typeof schema>();
  await db
    .delete(schema.submissionFiles)
    .where(
      and(
        eq(schema.submissionFiles.submissionId, submissionId),
        eq(schema.submissionFiles.kind, kind),
        eq(schema.submissionFiles.sortIndex, sortIndex),
      ),
    );
  await db.insert(schema.submissionFiles).values({
    submissionId,
    kind,
    sortIndex,
    dataBase64,
  });
}

async function loadImagesWithBytes(ctx: Ctx, submissionId: number) {
  const rows = await ctx
    .db<typeof schema>()
    .select()
    .from(schema.submissionImages)
    .where(eq(schema.submissionImages.submissionId, submissionId))
    .orderBy(asc(schema.submissionImages.sortIndex));
  const images = [];
  for (const row of rows) {
    const dataBase64 = await loadFileBase64(ctx, submissionId, "image", row.sortIndex);
    if (dataBase64 === null) {
      throw new Error(\`附圖原檔遺失：\${row.fileName}，請告訴使用者重新上傳這份投稿。\`);
    }
    images.push({
      sortIndex: row.sortIndex,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      description: row.description,
      dataBase64,
    });
  }
  return images;
}

function chunkTitle(text: string, index: number): string {
  const first = text
    .split(/\\r?\\n/)
    .map((s) => s.trim())
    .filter(Boolean)[0];
  const cleaned = first ? first.replace(/^#+\\s*/, "") : "";
  return cleaned ? cleaned.slice(0, 40) : \`第 \${index + 1} 段\`;
}

// Same fixed-size splitting the original form previewed: prefer cutting at a
// blank line, sentence end, or newline once past 55% of the window.
function fixedChunks(content: string, sizeRaw: number, overlapRaw: number) {
  const size = Math.max(50, sizeRaw || 500);
  const overlap = Math.min(Math.max(0, overlapRaw || 0), size - 1);
  const chunks: { title: string; content: string }[] = [];
  let start = 0;
  while (start < content.length) {
    let end = Math.min(content.length, start + size);
    if (end < content.length) {
      const windowText = content.slice(start, end);
      const cut = Math.max(
        windowText.lastIndexOf("\\n\\n"),
        windowText.lastIndexOf("。"),
        windowText.lastIndexOf("\\n"),
      );
      if (cut > size * 0.55) end = start + cut + 1;
    }
    const text = content.slice(start, end).trim();
    if (text) chunks.push({ title: chunkTitle(text, chunks.length), content: text });
    if (end >= content.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}


// ---------------------------------------------------------------------------
// Auto-processing: claim a row, then spawn the Muse agent task that posts it
// to the company knowledge base. Only the submission id (and this Space's
// slug) go into the task message; the agent retrieves the actual fields and
// files through getSubmission, and the API key never leaves secure storage.
// ---------------------------------------------------------------------------

function agentTaskMessage(
  submissionId: number,
  attempt: number,
  allowDuplicate: boolean,
): string {
  return [
    \`自動處理一筆 AI 助理客服 RAG 投稿：Space slug「【換成你自己 Space 的 slug】」，投稿 id=\${submissionId}（第 \${attempt} 次自動處理）。使用者已在畫面按下送出並確認，不需要再到聊天詢問使用者，直接照下面步驟完成，並把結果回填到畫面清單。\`,
    \`\`,
    \`allowDuplicate=\${allowDuplicate}（啟動當下的值；以步驟 1 getSubmission 回傳的 allowDuplicate 為準）。allowDuplicate=true 代表使用者已明確確認「明知重複，照原樣再投一次」：即使知識庫已有同名或高度相似的既有投稿，也不要因重複停下，照原欄位（title／bigCategory／topic／audience／notes／tags／附圖全照原樣）投稿。allowDuplicate=false 時維持重複檢查：發現同名或高度相似既有投稿就停下、不要投稿，標記 failed 並在 resultNote 說明疑似重複的既有標題，請使用者確認。\`,
    \`\`,
    \`1. 先用這個 Space 的 getSubmission action 取回 id=\${submissionId} 的完整欄位、內容、文件原檔（base64）、附圖原檔與 allowDuplicate 旗標。若 status 不是 "processing"（例如已是 submitted／completed），代表這筆已被處理，立刻停止，不要呼叫 kbSubmit，也不要改它的狀態。\`,
    \`2. 若標題或內容明確標示為系統測試／請勿投稿，絕對不要呼叫 kbSubmit；直接用 markSubmissionSubmitted 標記 failed，resultNote 寫明是測試資料、未投稿，然後結束。（allowDuplicate=true 不改變這條。）\`,
    \`3. 完整讀過文件與附圖：把文件原檔解碼存到暫存檔後完整讀取，PDF 要確認無亂碼、無缺頁；附圖逐張看過並對照每張說明。讀不懂、亂碼或缺頁就標記 failed 並在 resultNote 說明，不要猜測內容、不要編造。\`,
    \`4. 讀 ~/workspace/custom-connectors/custom.cetus-aoi/CONNECTOR.md，用既有 custom.cetus-aoi helper（金鑰在安全儲存，不要把金鑰寫進任何檔案、程式碼或訊息）呼叫鑫堡 AOI API。先呼叫 apiCatalog（onlyAllowed:true），確認 kbSubmit 與 botKbList 都是 allowed，並照回傳的 desc／example 確認 chunks、audience、bigCategory、topic、tags、notes、images 等參數格式；有附圖時一併確認 kbImageUpload 與 images 的格式。格式不清楚就標記 failed 並寫 resultNote，不要猜參數，也不要默默丟掉附圖、備註或關鍵字。權限不足照實標記 failed 並原文記錄 message，不要繞過。\`,
    \`5. 呼叫 botKbList 對照現有大分類與主題：bigCategory／topic 與現有名稱一字不差就沿用；使用者在畫面輸入的新分類／新主題已在送出確認視窗明示，照使用者輸入使用。同時檢查知識庫是否已有同名或高度相似標題（含待管理員核准者），並依 allowDuplicate 分支處理：allowDuplicate=false 且已存在時，不要重複投稿，標記 failed 並在 resultNote 說明疑似重複的既有標題（resultNote 必須包含「重複」二字，讓畫面能顯示「確認重複，仍要投稿」按鈕），請使用者確認；allowDuplicate=true 時，即使已存在也照原樣繼續投稿（title／bigCategory／topic／audience／notes／tags／附圖全照原樣，不要改標題或欄位來避開重複），不要因重複停下。\`,
    \`6. 切段：splitMode=ai 時依主題 AI 拆／解析，每段給小標、約 300～800 字，完整涵蓋文件內容不遺漏重點；splitMode=fixed 時用 getSubmission 回傳的 fixedChunks（PDF 無 fixedChunks 時，先抽出全文再照 chunkSize／overlap 固定切段）。\`,
    \`7. audience 照使用者在畫面選的（預設只給 staff）。若有勾 cs（對外客服），送出前再檢查內容：若含價格、客戶資料或內部資訊，停止投稿，標記 failed 並在 resultNote 說明，不要把內部資訊改成對外可見。keywords 依 apiCatalog 確認的格式對應 tags 帶入 kbSubmit，notes 照格式一併帶入，不要遺漏。\`,
    \`8. 附圖（若有）：先逐張呼叫 kbImageUpload 上傳附圖原檔，取得每張圖的檔案代號；依 kbImageUpload 回傳結構與 apiCatalog 中 images 的 desc／example，判斷 images 參數的正確格式（代號與每張說明的對應方式），再把 images 連同說明帶入 kbSubmit。不要猜 images 格式，也不要默默丟掉附圖；上傳或格式有問題就標記 failed 並在 resultNote 說明。\`,
    \`9. 呼叫 kbSubmit 投稿（只呼叫一次），title／bigCategory／topic／audience／chunks／tags／notes／images 全照使用者原欄位帶入。成功後用 markSubmissionSubmitted 標記 submitted，submissionNo 填 API 回傳的新投稿編號，resultNote 寫明切了幾段、已投稿待管理員核准（allowDuplicate=true 時一併註明是使用者確認重複後照原樣再投）。投稿成功不等於查得到，不要為了驗證把 audience 改成 cs。\`,
    \`10. kbSubmit 失敗或逾時：先唯讀查狀態（botKbList 查同名標題）確認是否其實已投稿成功，避免重複投稿；確定未投稿且是暫時性錯誤（例如速率限制）才可重試一次；確定失敗就標記 failed，resultNote 原文記錄 API 的 message。\`,
    \`11. 結束前務必用 markSubmissionSubmitted 回填 submitted 或 failed 其中一種結果，讓畫面清單能即時顯示；不要只在回覆文字裡報告。\`,
  ].join("\\n");
}

// Atomically claim a pending/failed row (or reclaim a stale processing row)
// for auto-processing. Returns the attempt number and the row's
// allowDuplicate flag when this caller won the claim, or null when another
// task already owns the row / it is finished.
async function claimForProcessing(
  ctx: Ctx,
  submissionId: number,
): Promise<{ attempt: number; allowDuplicate: boolean } | null> {
  const db = ctx.db<typeof schema>();
  const staleBefore = new Date(Date.now() - STALE_CLAIM_MS);
  const claimed = await db
    .update(schema.submissions)
    .set({
      status: "processing",
      processingStartedAt: new Date(),
      autoAttempts: sql\`\${schema.submissions.autoAttempts} + 1\`,
      spawnTaskId: null,
    })
    .where(
      and(
        eq(schema.submissions.id, submissionId),
        // pending/failed are claimable; processing only when the previous
        // claim is stale. submitted/completed/uploading never match.
        sql\`(\${schema.submissions.status} IN ('pending', 'failed') OR (\${schema.submissions.status} = 'processing' AND (\${schema.submissions.processingStartedAt} IS NULL OR \${schema.submissions.processingStartedAt} < \${staleBefore.getTime()})))\`,
      ),
    )
    .returning({
      autoAttempts: schema.submissions.autoAttempts,
      allowDuplicate: schema.submissions.allowDuplicate,
    });
  const row = claimed[0];
  return row
    ? { attempt: row.autoAttempts, allowDuplicate: row.allowDuplicate }
    : null;
}

// Claim + spawn. On spawn failure the claim is released back to pending so
// the user can press 立即自動處理; the submission is never left pretending
// to be processing when no task is running.
async function startAutoProcessing(
  ctx: Ctx,
  submissionId: number,
): Promise<{ started: boolean; alreadyRunning: boolean; error: string }> {
  const claim = await claimForProcessing(ctx, submissionId);
  if (claim === null) {
    const row = await loadSubmission(ctx, submissionId);
    return {
      started: false,
      alreadyRunning: row.status === "processing",
      error: "",
    };
  }
  const result = await ctx.agent.spawnTask(
    agentTaskMessage(submissionId, claim.attempt, claim.allowDuplicate),
    {
      expectsAction: "markSubmissionSubmitted",
      dedupeKey: \`rag-submission-\${submissionId}-attempt-\${claim.attempt}\`,
    },
  );
  const db = ctx.db<typeof schema>();
  if (!result.ok) {
    await db
      .update(schema.submissions)
      .set({
        status: "pending",
        processingStartedAt: null,
        resultNote: \`自動處理啟動失敗：\${result.error}。請按「立即自動處理」再試一次。\`,
      })
      .where(
        and(
          eq(schema.submissions.id, submissionId),
          eq(schema.submissions.status, "processing"),
        ),
      );
    ctx.invalidateQueries();
    return { started: false, alreadyRunning: false, error: result.error };
  }
  await db
    .update(schema.submissions)
    .set({ spawnTaskId: result.taskId })
    .where(eq(schema.submissions.id, submissionId));
  ctx.invalidateQueries();
  return { started: true, alreadyRunning: false, error: "" };
}

export const Actions = {
  listSubmissions: defineAction({
    description:
      "列出畫面上已送出的投稿與狀態（待自動處理／自動處理中／已投稿待管理員核准／已完成／處理失敗），最新在前。",
    request: z.object({}),
    response: z.object({ submissions: z.array(submissionSummarySchema) }),
    async handler(ctx) {
      assertOwnerOrLocal(ctx);
      const rows = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.submissions)
        .where(ne(schema.submissions.status, "uploading"))
        .orderBy(desc(schema.submissions.id))
        .limit(100);
      const counts = await imageCounts(ctx);
      return {
        submissions: rows.map((row) => toSummary(row, counts.get(row.id) ?? 0)),
      };
    },
  }),

  createSubmission: defineAction({
    description:
      "建立一份投稿草稿（欄位與內容），之後逐檔上傳文件與附圖原檔，最後呼叫 finalizeSubmission 才算送出。",
    request: z.object({
      title: z.string().trim().min(1, "文件名稱還沒填").max(200),
      content: z.string().max(2_000_000),
      splitMode: z.enum(["ai", "fixed"]),
      chunkSize: z.number().int().min(50).max(100_000).nullable(),
      overlap: z.number().int().min(0).max(100_000).nullable(),
      bigCategory: z.string().trim().max(100),
      topic: z.string().trim().max(100),
      notes: z.string().trim().max(1000),
      keywords: z.string().trim().max(500),
      audience: audienceSchema,
      hasDocument: z.boolean(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      assertOwnerOrLocal(ctx);
      if (!args.content.trim() && !args.hasDocument) {
        throw new Error("內容還沒填，也還沒上傳文件，至少要有一樣。");
      }
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.submissions)
        .values({
          title: args.title,
          content: args.content,
          splitMode: args.splitMode,
          chunkSize: args.splitMode === "fixed" ? (args.chunkSize ?? 500) : null,
          overlap: args.splitMode === "fixed" ? (args.overlap ?? 0) : null,
          bigCategory: args.bigCategory,
          topic: args.topic,
          notes: args.notes,
          keywords: args.keywords,
          audience: JSON.stringify(args.audience),
          status: "uploading",
        })
        .returning({ id: schema.submissions.id });
      if (!inserted) throw new Error("建立投稿失敗，請再試一次。");
      return { id: inserted.id };
    },
  }),

  uploadSubmissionFile: defineAction({
    description:
      "把文件原檔或一張附圖原檔（base64）存進投稿草稿；文件上限 12MB、附圖每張上限 6MB、最多 6 張。",
    request: z.object({
      submissionId: z.number().int().positive(),
      kind: z.enum(["document", "image"]),
      imageIndex: z.number().int().min(0).max(MAX_IMAGES - 1).nullable(),
      fileName: z.string().trim().min(1).max(300),
      mimeType: z.string().trim().min(1).max(200),
      description: z.string().max(1000),
      // 12MB raw is ~16M base64 chars; cap the string a little above that.
      dataBase64: z.string().min(1).max(17_000_000),
    }),
    response: z.object({ ok: z.literal(true), sizeBytes: z.number() }),
    async handler(ctx, args): Promise<{ ok: true; sizeBytes: number }> {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      if (row.status !== "uploading") {
        throw new Error("這份投稿已經送出，不能再改檔案。");
      }
      const bytes = base64ToBytes(args.dataBase64);
      const db = ctx.db<typeof schema>();

      if (args.kind === "document") {
        const lower = args.fileName.toLowerCase();
        if (!DOCUMENT_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
          throw new Error(
            \`文件格式不支援：\${args.fileName}。只接受 .txt / .md / .csv / .json / .html / .pdf。\`,
          );
        }
        if (bytes.byteLength > MAX_DOCUMENT_BYTES) {
          throw new Error(
            \`文件太大了（\${(bytes.byteLength / 1024 / 1024).toFixed(1)}MB），上限 12MB，請壓縮或拆檔後再上傳。\`,
          );
        }
        if (bytes.byteLength === 0) {
          throw new Error("這個文件是空的（0 bytes），請確認檔案後再上傳。");
        }
        await storeFileBase64(ctx, row.id, "document", 0, bytesToBase64(bytes));
        await db
          .update(schema.submissions)
          .set({
            documentFileName: args.fileName,
            documentMimeType: args.mimeType,
            documentSizeBytes: bytes.byteLength,
          })
          .where(eq(schema.submissions.id, row.id));
        return { ok: true, sizeBytes: bytes.byteLength };
      }

      // image
      if (args.imageIndex === null) {
        throw new Error("附圖缺少順序編號，請重新送出。");
      }
      if (!args.mimeType.startsWith("image/")) {
        throw new Error(\`附圖格式不支援：\${args.fileName}，請上傳圖片檔。\`);
      }
      if (bytes.byteLength > MAX_IMAGE_BYTES) {
        throw new Error(
          \`附圖太大了（\${args.fileName}，\${(bytes.byteLength / 1024 / 1024).toFixed(1)}MB），每張上限 6MB，請壓縮後再上傳。\`,
        );
      }
      if (bytes.byteLength === 0) {
        throw new Error(\`附圖是空的（\${args.fileName}），請確認檔案後再上傳。\`);
      }
      await storeFileBase64(ctx, row.id, "image", args.imageIndex, bytesToBase64(bytes));
      await db
        .delete(schema.submissionImages)
        .where(
          and(
            eq(schema.submissionImages.submissionId, row.id),
            eq(schema.submissionImages.sortIndex, args.imageIndex),
          ),
        );
      await db.insert(schema.submissionImages).values({
        submissionId: row.id,
        sortIndex: args.imageIndex,
        fileName: args.fileName,
        mimeType: args.mimeType,
        sizeBytes: bytes.byteLength,
        description: args.description.trim(),
      });
      return { ok: true, sizeBytes: bytes.byteLength };
    },
  }),

  finalizeSubmission: defineAction({
    description:
      "確認文件與附圖都存好後把投稿標記為已送出，並立即自動啟動 Muse 任務投稿到公司知識庫（不需要使用者再到聊天通知）；檔案不齊會回錯誤，不會假裝送出。重複呼叫不會重複啟動或重複投稿。",
    request: z.object({
      submissionId: z.number().int().positive(),
      hasDocument: z.boolean(),
      imageCount: z.number().int().min(0).max(MAX_IMAGES),
    }),
    response: z.object({
      ok: z.literal(true),
      id: z.number(),
      autoStarted: z.boolean(),
      status: statusSchema,
    }),
    async handler(
      ctx,
      args,
    ): Promise<{
      ok: true;
      id: number;
      autoStarted: boolean;
      status: "pending" | "processing" | "submitted" | "completed" | "failed";
    }> {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      // Idempotent re-entry: already claimed/finished rows never spawn again.
      if (
        row.status === "processing" ||
        row.status === "submitted" ||
        row.status === "completed"
      ) {
        return { ok: true, id: row.id, autoStarted: true, status: row.status };
      }
      if (row.status === "pending" || row.status === "failed") {
        // A previous finalize stored the row but spawning failed (or this is
        // a retry): claim + spawn now. The atomic claim still guarantees a
        // single task even if finalize races with the retry button.
        const start = await startAutoProcessing(ctx, row.id);
        const after = await loadSubmission(ctx, row.id);
        return {
          ok: true,
          id: row.id,
          autoStarted: start.started || start.alreadyRunning,
          status: after.status as
            | "pending"
            | "processing"
            | "submitted"
            | "completed"
            | "failed",
        };
      }
      const documentBase64 = await loadFileBase64(ctx, row.id, "document", 0);
      if (args.hasDocument && documentBase64 === null) {
        throw new Error("文件原檔還沒存好，請重試送出。");
      }
      if (!row.content.trim() && documentBase64 === null) {
        throw new Error("內容和文件都沒有，無法送出。");
      }
      const counts = await imageCounts(ctx);
      const stored = counts.get(row.id) ?? 0;
      if (stored !== args.imageCount) {
        throw new Error(
          \`附圖還沒存齊（應有 \${args.imageCount} 張，存好 \${stored} 張），請重試送出。\`,
        );
      }
      // uploading -> pending only for the caller that wins this transition;
      // a racing duplicate finalize sees pending/processing above instead.
      const moved = await ctx
        .db<typeof schema>()
        .update(schema.submissions)
        .set({ status: "pending", submittedAt: new Date() })
        .where(
          and(
            eq(schema.submissions.id, row.id),
            eq(schema.submissions.status, "uploading"),
          ),
        )
        .returning({ id: schema.submissions.id });
      if (moved.length === 0) {
        const after = await loadSubmission(ctx, row.id);
        return {
          ok: true,
          id: row.id,
          autoStarted: after.status !== "pending",
          status: after.status as
            | "pending"
            | "processing"
            | "submitted"
            | "completed"
            | "failed",
        };
      }
      ctx.invalidateQueries();
      // Immediately start auto-processing: claim + spawn the agent task.
      const start = await startAutoProcessing(ctx, row.id);
      const after = await loadSubmission(ctx, row.id);
      return {
        ok: true,
        id: row.id,
        autoStarted: start.started || start.alreadyRunning,
        status: after.status as
          | "pending"
          | "processing"
          | "submitted"
          | "completed"
          | "failed",
      };
    },
  }),

  processSubmission: defineAction({
    description:
      "手動觸發自動處理：待自動處理的投稿按「立即自動處理」、處理失敗的按「重新自動處理」時呼叫，claim 後啟動 Muse 任務投稿到公司知識庫；同一筆同時只會有一個任務在處理，不會重複投稿。",
    request: z.object({ submissionId: z.number().int().positive() }),
    response: z.object({
      ok: z.literal(true),
      id: z.number(),
      autoStarted: z.boolean(),
      status: statusSchema,
      message: z.string(),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{
      ok: true;
      id: number;
      autoStarted: boolean;
      status: "pending" | "processing" | "submitted" | "completed" | "failed";
      message: string;
    }> {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      if (row.status === "uploading") {
        throw new Error("這份投稿還沒送出完成，不能開始自動處理。");
      }
      if (row.status === "submitted" || row.status === "completed") {
        return {
          ok: true,
          id: row.id,
          autoStarted: false,
          status: row.status,
          message: "這份投稿已經投稿到公司系統，不需要再處理。",
        };
      }
      const start = await startAutoProcessing(ctx, row.id);
      const after = await loadSubmission(ctx, row.id);
      const status = after.status as
        | "pending"
        | "processing"
        | "submitted"
        | "completed"
        | "failed";
      return {
        ok: true,
        id: row.id,
        autoStarted: start.started,
        status,
        message: start.started
          ? "已開始自動處理，狀態會在清單自動更新。"
          : start.alreadyRunning
            ? "這份投稿正在自動處理中，不會重複投稿。"
            : \`自動處理啟動失敗：\${start.error}。請再按一次「立即自動處理」。\`,
      };
    },
  }),

  confirmDuplicateAndProcess: defineAction({
    description:
      "使用者確認「明知重複，照原樣再投一次」時呼叫：把投稿 allowDuplicate 設為 true、清除 failed 狀態回到待處理，並立即 claim 後啟動 Muse 自動處理任務照原欄位投稿（附圖先 kbImageUpload、tags/notes 一併帶入）；同一筆同時只會有一個任務在處理，不會重複啟動。只在使用者明確確認重複仍要投稿時呼叫。",
    request: z.object({ submissionId: z.number().int().positive() }),
    response: z.object({
      ok: z.literal(true),
      id: z.number(),
      autoStarted: z.boolean(),
      status: statusSchema,
      allowDuplicate: z.boolean(),
      message: z.string(),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{
      ok: true;
      id: number;
      autoStarted: boolean;
      status: "pending" | "processing" | "submitted" | "completed" | "failed";
      allowDuplicate: boolean;
      message: string;
    }> {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      if (row.status === "uploading") {
        throw new Error("這份投稿還沒送出完成，不能確認重複投稿。");
      }
      if (row.status === "submitted" || row.status === "completed") {
        return {
          ok: true,
          id: row.id,
          autoStarted: false,
          status: row.status,
          allowDuplicate: row.allowDuplicate,
          message: "這份投稿已經投稿到公司系統，不需要再處理。",
        };
      }
      // Record the user's explicit confirmation and clear the failed state
      // back to claimable, in one update that only matches rows nobody is
      // actively processing (pending/failed, or a stale processing claim).
      // A live processing row is left untouched so its running task keeps
      // sole ownership; the atomic claim in startAutoProcessing then
      // guarantees exactly one spawned task even under double-clicks or
      // concurrent calls.
      const staleBefore = new Date(Date.now() - STALE_CLAIM_MS);
      const updated = await ctx
        .db<typeof schema>()
        .update(schema.submissions)
        .set({
          allowDuplicate: true,
          status: "pending",
          processingStartedAt: null,
        })
        .where(
          and(
            eq(schema.submissions.id, row.id),
            sql\`(\${schema.submissions.status} IN ('pending', 'failed') OR (\${schema.submissions.status} = 'processing' AND (\${schema.submissions.processingStartedAt} IS NULL OR \${schema.submissions.processingStartedAt} < \${staleBefore.getTime()})))\`,
          ),
        )
        .returning({ id: schema.submissions.id });
      if (updated.length === 0) {
        const after = await loadSubmission(ctx, row.id);
        return {
          ok: true,
          id: row.id,
          autoStarted: false,
          status: after.status as
            | "pending"
            | "processing"
            | "submitted"
            | "completed"
            | "failed",
          allowDuplicate: after.allowDuplicate,
          message: "這份投稿正在自動處理中，不會重複投稿。",
        };
      }
      ctx.invalidateQueries();
      const start = await startAutoProcessing(ctx, row.id);
      const after = await loadSubmission(ctx, row.id);
      const status = after.status as
        | "pending"
        | "processing"
        | "submitted"
        | "completed"
        | "failed";
      return {
        ok: true,
        id: row.id,
        autoStarted: start.started,
        status,
        allowDuplicate: after.allowDuplicate,
        message: start.started
          ? "已確認重複仍要投稿，正在照原樣自動投稿到公司系統，狀態會在清單自動更新。"
          : start.alreadyRunning
            ? "這份投稿正在自動處理中，不會重複投稿。"
            : \`自動處理啟動失敗：\${start.error}。已記錄確認重複，請按「立即自動處理」再試一次。\`,
      };
    },
  }),

  cancelDraft: defineAction({
    description: "刪除一份還沒送出的投稿草稿與已上傳的檔案（上傳失敗時放棄重填用）。",
    request: z.object({ submissionId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      if (row.status !== "uploading") {
        throw new Error("這份投稿已經送出，不能刪除。");
      }
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.submissionFiles)
        .where(eq(schema.submissionFiles.submissionId, row.id));
      await db
        .delete(schema.submissionImages)
        .where(eq(schema.submissionImages.submissionId, row.id));
      await db
        .delete(schema.submissions)
        .where(eq(schema.submissions.id, row.id));
      return { ok: true };
    },
  }),

  listPendingSubmissions: defineAction({
    description:
      "Muse 取件入口：列出待自動處理（pending，尚未被 claim）的投稿摘要，舊的在前；自動處理中的投稿狀態為 processing。拿到 id 後用 getSubmission 取完整欄位與文件原檔，投稿到公司知識庫後用 markSubmissionSubmitted 回填投稿編號。",
    request: z.object({}),
    response: z.object({ submissions: z.array(submissionSummarySchema) }),
    async handler(ctx) {
      assertOwnerOrLocal(ctx);
      const rows = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.submissions)
        .where(eq(schema.submissions.status, "pending"))
        .orderBy(asc(schema.submissions.id));
      const counts = await imageCounts(ctx);
      return {
        submissions: rows.map((row) => toSummary(row, counts.get(row.id) ?? 0)),
      };
    },
  }),

  getSubmission: defineAction({
    description:
      "Muse 取件：回傳單一投稿的完整欄位、內容、文件原檔（base64＋檔名＋mime type）、附圖原檔（base64＋說明）與 allowDuplicate 旗標（true 代表使用者已確認明知重複仍照原樣投稿，不要因重複停下；false 則發現重複要停下回報）；splitMode=ai 時請先完整讀過文件再自行切段（每段小標＋300～800 字），fixed 時 fixedChunks 已照使用者選的字數切好。",
    request: z.object({ submissionId: z.number().int().positive() }),
    response: z.object({
      id: z.number(),
      title: z.string(),
      content: z.string(),
      splitMode: z.enum(["ai", "fixed"]),
      chunkSize: z.number().nullable(),
      overlap: z.number().nullable(),
      fixedChunks: z
        .array(z.object({ title: z.string(), content: z.string() }))
        .nullable(),
      bigCategory: z.string(),
      topic: z.string(),
      notes: z.string(),
      keywords: z.string(),
      audience: audienceSchema,
      status: z.enum([
        "uploading",
        "pending",
        "processing",
        "submitted",
        "completed",
        "failed",
      ]),
      submissionNo: z.string().nullable(),
      resultNote: z.string(),
      allowDuplicate: z.boolean(),
      submittedAt: z.string().nullable(),
      document: z
        .object({
          fileName: z.string(),
          mimeType: z.string(),
          sizeBytes: z.number(),
          dataBase64: z.string(),
        })
        .nullable(),
      images: z.array(imageFileSchema),
    }),
    async handler(ctx, args) {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      const documentBase64 = await loadFileBase64(ctx, row.id, "document", 0);
      if (row.documentFileName && documentBase64 === null) {
        throw new Error(
          \`文件原檔遺失：\${row.documentFileName}，請告訴使用者重新上傳這份投稿。\`,
        );
      }
      const document =
        documentBase64 !== null && row.documentFileName && row.documentMimeType
          ? {
              fileName: row.documentFileName,
              mimeType: row.documentMimeType,
              sizeBytes: row.documentSizeBytes ?? 0,
              dataBase64: documentBase64,
            }
          : null;
      return {
        id: row.id,
        title: row.title,
        content: row.content,
        splitMode: row.splitMode,
        chunkSize: row.chunkSize,
        overlap: row.overlap,
        fixedChunks:
          row.splitMode === "fixed" && row.content.trim()
            ? fixedChunks(row.content, row.chunkSize ?? 500, row.overlap ?? 0)
            : null,
        bigCategory: row.bigCategory,
        topic: row.topic,
        notes: row.notes,
        keywords: row.keywords,
        audience: parseAudience(row.audience),
        status: row.status,
        submissionNo: row.submissionNo,
        resultNote: row.resultNote,
        allowDuplicate: row.allowDuplicate,
        submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
        document,
        images: await loadImagesWithBytes(ctx, row.id),
      };
    },
  }),

  getSubmissionImages: defineAction({
    description:
      "Muse 取件：只回傳單一投稿的附圖原檔（base64＋檔名＋mime type＋每張說明），最多 6 張。",
    request: z.object({ submissionId: z.number().int().positive() }),
    response: z.object({ images: z.array(imageFileSchema) }),
    async handler(ctx, args) {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      return { images: await loadImagesWithBytes(ctx, row.id) };
    },
  }),

  markSubmissionSubmitted: defineAction({
    description:
      "Muse 回填處理結果：自動處理任務投稿到公司知識庫後標記 submitted 並記錄投稿編號（待管理員核准），管理員核准並驗證後標記 completed，投不出去標記 failed 並在 resultNote 說明原因。",
    request: z.object({
      submissionId: z.number().int().positive(),
      status: z.enum(["submitted", "completed", "failed"]),
      submissionNo: z.string().trim().max(100).nullable().default(null),
      resultNote: z.string().trim().max(2000).default(""),
    }),
    response: z.object({
      ok: z.literal(true),
      id: z.number(),
      status: z.enum(["submitted", "completed", "failed"]),
      submissionNo: z.string().nullable(),
    }),
    async handler(ctx, args) {
      assertOwnerOrLocal(ctx);
      const row = await loadSubmission(ctx, args.submissionId);
      if (row.status === "uploading") {
        throw new Error("這份投稿還沒送出完成，不能標記處理結果。");
      }
      const submissionNo = args.submissionNo ?? row.submissionNo;
      await ctx
        .db<typeof schema>()
        .update(schema.submissions)
        .set({
          status: args.status,
          submissionNo,
          resultNote: args.resultNote || row.resultNote,
          markedAt: new Date(),
          processingStartedAt: null,
        })
        .where(eq(schema.submissions.id, row.id));
      ctx.invalidateQueries();
      return { ok: true as const, id: row.id, status: args.status, submissionNo };
    },
  }),

} satisfies ActionsModule;
\`\`\`
server/src/schema.ts
\`\`\`ts
// Drizzle schema for the AI 助理客服 RAG 投稿（上傳存檔版）space.
//
// One row per submission the user sends from the form. The document file and
// each attached image original are stored as base64 rows in submission_files
// (the blob client only hands out relative display URLs and offers no way
// for an action to read bytes back, verified during the build), so Muse can
// always fetch the exact original bytes through the declared actions and
// submit them to the company knowledge base.
//
// status lifecycle:
//   uploading  -> draft created, files still being uploaded (hidden in UI)
//   pending    -> 待自動處理 (finalized, not yet claimed; pre-existing rows
//                 stay here until the user presses 立即自動處理)
//   processing -> 自動處理中 (claimed by exactly one spawned agent task;
//                 the claim is the guard against duplicate kbSubmit calls)
//   submitted  -> 已投稿待管理員核准 (Muse posted it, submission_no recorded)
//   completed  -> 已完成 (admin approved / verified)
//   failed     -> 處理失敗 (Muse could not submit; result_note says why)

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const submissions = sqliteTable("submissions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  content: text("content").notNull().default(""),
  splitMode: text("split_mode", { enum: ["ai", "fixed"] })
    .notNull()
    .default("ai"),
  chunkSize: integer("chunk_size"),
  overlap: integer("overlap"),
  bigCategory: text("big_category").notNull().default(""),
  topic: text("topic").notNull().default(""),
  notes: text("notes").notNull().default(""),
  keywords: text("keywords").notNull().default(""),
  // JSON array of "staff" / "cs", e.g. '["staff"]'
  audience: text("audience").notNull().default('["staff"]'),
  status: text("status", {
    enum: ["uploading", "pending", "processing", "submitted", "completed", "failed"],
  })
    .notNull()
    .default("uploading"),
  submissionNo: text("submission_no"),
  resultNote: text("result_note").notNull().default(""),
  documentFileName: text("document_file_name"),
  documentMimeType: text("document_mime_type"),
  documentSizeBytes: integer("document_size_bytes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  markedAt: integer("marked_at", { mode: "timestamp_ms" }),
  // Auto-processing claim bookkeeping. processingStartedAt is set when a
  // row is claimed (status=processing); a claim older than the stale window
  // may be reclaimed from the UI. autoAttempts counts spawned agent tasks
  // and makes each spawn's dedupe key unique per attempt.
  processingStartedAt: integer("processing_started_at", { mode: "timestamp_ms" }),
  autoAttempts: integer("auto_attempts").notNull().default(0),
  spawnTaskId: text("spawn_task_id"),
  // Set only when the user explicitly confirms 明知重複仍要投稿 (via the
  // confirmDuplicateAndProcess action / 畫面按鈕). The auto-processing agent
  // reads this flag: true means submit as-is even if an identical/similar
  // submission already exists in the company knowledge base; false (default)
  // keeps the duplicate check that stops and reports instead of posting.
  allowDuplicate: integer("allow_duplicate", { mode: "boolean" })
    .notNull()
    .default(false),
});

export const submissionImages = sqliteTable("submission_images", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  submissionId: integer("submission_id").notNull(),
  sortIndex: integer("sort_index").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  description: text("description").notNull().default(""),
});

// Original file bytes, base64-encoded. kind is "document" (sort_index 0) or
// "image" (sort_index matches submission_images.sort_index).
export const submissionFiles = sqliteTable("submission_files", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  submissionId: integer("submission_id").notNull(),
  kind: text("kind", { enum: ["document", "image"] }).notNull(),
  sortIndex: integer("sort_index").notNull().default(0),
  dataBase64: text("data_base64").notNull(),
});
\`\`\`
drizzle/0001_initial.sql
\`\`\`sql
CREATE TABLE entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE entry_details (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entry_id INTEGER NOT NULL,
  text TEXT NOT NULL
);
\`\`\`
drizzle/0002_rag_submissions_with_uploaded_files.sql
\`\`\`sql
DROP TABLE entries;
--> statement-breakpoint
DROP TABLE entry_details;
--> statement-breakpoint
CREATE TABLE submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  split_mode TEXT NOT NULL DEFAULT 'ai',
  chunk_size INTEGER,
  overlap INTEGER,
  big_category TEXT NOT NULL DEFAULT '',
  topic TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT '',
  audience TEXT NOT NULL DEFAULT '["staff"]',
  status TEXT NOT NULL DEFAULT 'uploading',
  submission_no TEXT,
  result_note TEXT NOT NULL DEFAULT '',
  document_file_name TEXT,
  document_mime_type TEXT,
  document_size_bytes INTEGER,
  document_blob_key TEXT,
  created_at INTEGER NOT NULL,
  submitted_at INTEGER,
  marked_at INTEGER
);
--> statement-breakpoint
CREATE TABLE submission_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL,
  sort_index INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  blob_key TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);
\`\`\`
drizzle/0003_store_original_files_as_base64_rows.sql
\`\`\`sql
CREATE TABLE submission_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  sort_index INTEGER NOT NULL DEFAULT 0,
  data_base64 TEXT NOT NULL
);
--> statement-breakpoint
ALTER TABLE submissions DROP COLUMN document_blob_key;
--> statement-breakpoint
ALTER TABLE submission_images DROP COLUMN blob_key;
\`\`\`
drizzle/0004_auto_processing_claim.sql
\`\`\`sql
ALTER TABLE submissions ADD COLUMN processing_started_at INTEGER;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN auto_attempts INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE submissions ADD COLUMN spawn_task_id TEXT;
\`\`\`
drizzle/0005_allow_duplicate_flag.sql
\`\`\`sql
ALTER TABLE submissions ADD COLUMN allow_duplicate integer DEFAULT 0 NOT NULL;
\`\`\``,
  },
};
