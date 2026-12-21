# API 動作一覽（自動產生）

由 `node tools/gen-api-doc.js` 從 `apps-script/Code.gs` 產生，共 234 個動作。用法、範例與安全規則見網站「系統 → 🔌 API 手冊」（frontend/api.html）。


## 核心：登入、產品、價格、案件、客戶、聯繫紀錄、帳號、個人工作區

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `login` | 不用登入（另有金鑰） | `username` `password` `deviceId` `deviceLabel` | 帳號密碼登入，回傳 token（網站用；AI／程式請改用 API 金鑰） |
| `requestPasswordReset` | 不用登入（另有金鑰） | `username` | 忘記密碼：寄臨時密碼或通知管理員 |
| `resumeSession` | 不用登入（另有金鑰） | `deviceId` `deviceToken` | 用記住的裝置換新的登入 token（網站自動使用） |
| `logoutDevice` | 登入就能用（個人）・查看（不開放 API 金鑰） | `deviceId` | 登出這台裝置（不開放 API 金鑰） |
| `getLoginOverview` | 只有系統管理員・查看 | — | 目前登入中的裝置（管理員） |
| `getLoginLogs` | 只有系統管理員・查看 | `from` `to` `keyword` `result` | 登入歷程查詢（管理員） |
| `forceLogout` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `scope` `username` `rowIndex` | 強制登出裝置（管理員；不開放 API 金鑰） |
| `clearLoginLogs` | 只有系統管理員・刪除（不開放 API 金鑰） | — | 清除已結束的登入歷程（管理員） |
| `setLoginKeep` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `keep` | 設定每人保留幾筆登入歷程（管理員） |
| `getProfile` | 登入就能用（個人）・查看 | — | 讀自己的個人資料與權限 |
| `updateProfile` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `displayName` `email` `birthday` `phone` | 修改自己的姓名、電話、Email、生日（不開放 API 金鑰：改 Email 可能被拿來接管帳號） |
| `changePassword` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `oldPassword` `newPassword` | 修改自己的密碼（不開放 API 金鑰） |
| `searchProducts` | 產品與詢價・查看 | `keyword` | 搜尋產品（keyword 空白 = 全部），回傳每個產品的詢價次數 |
| `getProduct` | 產品與詢價・查看 | `internalModel` `rowIndex` | 讀一個產品（internalModel 或 rowIndex），含相容產品與價格紀錄 |
| `addProduct` | 產品與詢價・新增 / 修改 | `internalModel` `supplierModel` `supplier` `supplierContact` `supplierContactEmail` `origin` `category` `compatibleGroup` `refPrice` `notes` `brand` `interface` `resolution` `pixelSize` `sensorSize` `fps` `mount` `focalLength` `magnification` `wd` `dof` `focusWd` `effectivePixels` | 新增產品（internalModel 必填，其他規格欄位選填） |
| `updateProduct` | 產品與詢價・新增 / 修改 | `rowIndex` `internalModel` `fields` | 修改產品欄位：fields = { 欄位: 值 }，用 rowIndex 或 internalModel 指定 |
| `deleteProduct` | 產品與詢價・刪除 | `rowIndex` `internalModel` | 刪除一個產品（刪除權限） |
| `deleteProducts` | 產品與詢價・刪除 | `rowIndexes` | 批次刪除產品：rowIndexes = [列號]（刪除權限） |
| `importCatalogProducts` | 產品與詢價・新增 / 修改 | — | 從公開型錄匯入相機 / 鏡頭 |
| `importDehongProducts` | 產品與詢價・新增 / 修改 | `stage` `offset` | 從德鴻官網匯入產品（分段：stage、offset） |
| `dedupeData` | 只有系統管理員・新增 / 修改 | `apply` | 檢查 / 合併重複的產品資料（管理員） |
| `importFlirProducts` | 產品與詢價・新增 / 修改 | `stage` `offset` | 從 FLIR / Teledyne 官網匯入相機 |
| `importBaslerProducts` | 產品與詢價・新增 / 修改 | `offset` | 從 Basler 文件站匯入相機 |
| `importMindvisionProducts` | 產品與詢價・新增 / 修改 | `offset` | 從邁德威視官網匯入產品 |
| `importMyutronProducts` | 產品與詢價・新增 / 修改 | `offset` | 從 Myutron 官網匯入鏡頭與光源 |
| `importCetusProducts` | 產品與詢價・新增 / 修改 | — | 從 Cetus 官網匯入工業相機 |
| `fillEffectivePixels` | 產品與詢價・新增 / 修改 | — | 推算相機的有效像素與解析度（只補空白） |
| `dbStatus` | 只有系統管理員・查看 | — | 資料庫容量（管理員） |
| `dbTrim` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | — | 釋放空白儲存格（管理員） |
| `getCalcCatalog` | 產品與詢價・查看 | — | 選型計算用的相機 / 鏡頭型錄 |
| `syncCalcCatalog` | 產品與詢價・新增 / 修改 | — | 把舊型錄分頁與公開型錄併進產品資料 |
| `addPriceRecord` | 產品與詢價・新增 / 修改 | `internalModel` `supplier` `price` `currency` `caseId` `notes` | 新增價格紀錄：internalModel、price、currency、supplier、caseId、notes |
| `getPriceHistory` | 產品與詢價・查看 | `internalModel` | 讀某產品的價格紀錄（internalModel） |
| `updatePriceRecord` | 產品與詢價・新增 / 修改 | `rowIndex` `fields` | 修改價格紀錄：rowIndex + fields |
| `deletePriceRecord` | 產品與詢價・刪除 | `rowIndex` | 刪除價格紀錄（刪除權限） |
| `generateInquiryDraft` | 產品與詢價・新增 / 修改 | `internalModel` `quantity` | 產生詢價信（有供應商 Email 會建 Gmail 草稿） |
| `getProductsExport` | 產品與詢價・查看 | `rowIndexes` `products` `mode` | 匯出產品完整資料（含規格 JSON）：rowIndexes |
| `writeProductCopy` | 產品與詢價・查看 | `products` `tone` `platform` `length` `mode` `extra` | AI 寫產品上架文案 |
| `createGmailDraft` | 產品與詢價・新增 / 修改 | `to` `subject` `body` | 建立 Gmail 草稿：to、subject、body（不會寄出） |
| `createCase` | 案件管理・新增 / 修改 | `customerName` `softwareName` `testObject` `productApplication` `endCustomerName` `projectContact` `contactPhone` `salesperson` `fae` `softwareCustomization` `softwareCustomizationNote` `status` `requirementDetails` `urgency` `ccdRequirements` `relatedCompanies` | 建立案件：customerName（要是已有客戶）、softwareName、testObject、productApplication 必填 |
| `getCases` | 案件管理・查看 | `status` `keyword` `companyName` | 查案件：status、keyword、companyName 篩選 |
| `getCase` | 案件管理・查看 | `caseId` | 讀一個案件（caseId），含 CCD 需求與相關公司 |
| `getCasesPageData` | 案件管理・查看 | — | 案件頁一次拿：案件、客戶、人員、軟體清單 |
| `getSoftware` | 登入就能用（個人）・查看 | — | 軟體名稱清單 |
| `addSoftware` | 案件管理・新增 / 修改 | `name` | 新增軟體名稱 |
| `deleteSoftware` | 只有系統管理員・刪除 | `rowIndex` | 刪除軟體名稱（管理員） |
| `updateCase` | 案件管理・新增 / 修改 | `caseId` `fields` `ccdRequirements` `relatedCompanies` | 修改案件：caseId + fields，可帶 ccdRequirements、relatedCompanies 整批覆蓋 |
| `deleteCase` | 案件管理・刪除 | `caseId` | 刪除案件（刪除權限） |
| `renameCase` | 案件管理・新增 / 修改 | `caseId` `newCaseId` | 修改案件編號（各分頁的關聯一起改） |
| `closeCase` | 案件管理・新增 / 修改 | `caseId` `result` `items` `amount` `note` | 結案：result = won（完成訂單，要 amount 或 items）/ cancelled |
| `uploadCaseAttachment` | 案件管理・新增 / 修改 | `caseId` `base64` `mimeType` `filename` | 上傳案件附件：caseId、base64、filename、mimeType |
| `deleteCaseAttachment` | 案件管理・刪除 | `caseId` `fileId` | 刪除案件附件（刪除權限） |
| `getCaseImages` | 案件管理・查看 | `caseId` | 讀案件附件裡的圖片（base64） |
| `getStaff` | 登入就能用（個人）・查看 | `role` | 業務 / FAE 人員清單 |
| `addStaff` | 只有系統管理員・新增 / 修改 | `name` `role` | 新增人員（管理員） |
| `updateStaff` | 只有系統管理員・新增 / 修改 | `rowIndex` `fields` | 修改人員（管理員） |
| `deleteStaff` | 只有系統管理員・刪除 | `rowIndex` | 刪除人員（管理員） |
| `getUsers` | 只有系統管理員・查看 | — | 帳號列表（管理員） |
| `addUser` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `username` `role` `perms` `email` `password` `displayName` | 新增帳號（管理員；不開放 API 金鑰） |
| `updateUser` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `rowIndex` `fields` | 修改帳號角色 / 權限（管理員；不開放 API 金鑰） |
| `deleteUser` | 只有系統管理員・刪除（不開放 API 金鑰） | `rowIndex` | 刪除帳號（管理員；不開放 API 金鑰） |
| `resetUserPassword` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `rowIndex` `password` | 重設別人的密碼（管理員；不開放 API 金鑰） |
| `getResetSettings` | 只有系統管理員・查看 | — | 忘記密碼通知對象（管理員） |
| `saveResetSettings` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `usernames` | 設定忘記密碼通知對象（管理員；不開放 API 金鑰） |
| `migrateRoles` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | — | 舊角色遷移成新角色（管理員；不開放 API 金鑰） |
| `getFavorites` | 登入就能用（個人）・查看 | — | 我的常用型號 |
| `toggleFavorite` | 登入就能用（個人）・新增 / 修改 | `internalModel` | 加入 / 移除常用型號：internalModel |
| `getShortcuts` | 登入就能用（個人）・查看 | — | 我的首頁常用網站 |
| `saveShortcuts` | 登入就能用（個人）・新增 / 修改 | `shortcuts` | 整批覆蓋我的常用網站：shortcuts = [{ Title, Url, OpenOnStart }] |
| `getMemos` | 登入就能用（個人）・查看 | — | 備忘錄（自己的＋分享給我的） |
| `addMemo` | 登入就能用（個人）・新增 / 修改 | `title` `content` `shareMode` `shared` `shareWith` | 新增備忘錄：title、content、shareMode（self / users / groups / all）、shareWith |
| `updateMemo` | 登入就能用（個人）・新增 / 修改 | `fields` | 修改備忘錄：rowIndex + fields（只有建立者） |
| `deleteMemo` | 登入就能用（個人）・新增 / 修改 | — | 刪除備忘錄：rowIndex（只有建立者） |
| `getCalendarEvents` | 登入就能用（個人）・查看 | `days` | 讀部署帳號的 Google 日曆（選用） |
| `calGetEvents` | 登入就能用（個人）・查看 | `scope` | 行事曆：from、to（YYYY-MM-DD）、scope（mine / shared / all） |
| `calSaveEvent` | 登入就能用（個人）・新增 / 修改 | `id` `shareMode` `shareWith` | 新增 / 修改行程：id（修改時帶）、title、startDate、startTime、endDate、endTime、allDay、location、notes、shareMode、shareWith |
| `calDeleteEvent` | 登入就能用（個人）・新增 / 修改 | `id` | 刪除自己的行程：id |
| `todoGet` | 登入就能用（個人）・查看 | `scope` `status` | 工作清單：scope（mine / shared / all）、status（open / done / all） |
| `todoSave` | 登入就能用（個人）・新增 / 修改 | `id` `shareMode` `shareWith` | 新增 / 修改工作：id、title、notes、dueDate、priority（高 / 中 / 低）、shareMode、shareWith |
| `todoSetStatus` | 登入就能用（個人）・新增 / 修改 | `id` `status` | 改工作狀態：id、status（todo / doing / done） |
| `todoDelete` | 登入就能用（個人）・新增 / 修改 | `id` | 刪除自己的工作：id |
| `getShareTargets` | 登入就能用（個人）・查看 | — | 可以分享的帳號與群組 |
| `groupGetAll` | 只有系統管理員・查看 | — | 群組清單（管理員） |
| `groupSave` | 只有系統管理員・新增 / 修改 | `name` `id` `members` | 新增 / 修改群組（管理員） |
| `groupDelete` | 只有系統管理員・刪除 | `id` | 刪除群組（管理員） |
| `wsGetSettings` | 只有系統管理員・查看 | — | 行事曆設定（管理員） |
| `wsSaveSettings` | 只有系統管理員・新增 / 修改 | `googleCalSync` | Google 日曆同步開關（管理員） |
| `generateRequirementDoc` | 案件管理・查看 | `caseId` `format` | 產生需求單：caseId、format（html / pdf / docx） |
| `generateEvaluationDoc` | 案件管理・新增 / 修改 | `caseId` `evaluationData` `format` | 產生評估單：caseId、evaluationData、format |
| `generateQuoteDoc` | 產品與詢價・查看 | `format` `customerName` `items` `quoteType` `total` | 產生報價單：customerName、items、total、format |
| `getCustomers` | 客戶與行事曆・查看 | — | 全部客戶 |
| `addCustomer` | 客戶與行事曆・新增 / 修改 | `companyName` `fromProspect` `website` `contact` `phone` `email` `nextFollowUpDate` `category` `urgency` `notes` `hasTransacted` `lastTransactionDate` `nextFollowUpNote` `nextFollowUpTime` `companyPhone` `taxId` `address` `customerType` `level` `tags` | 新增客戶：companyName 必填；contact、phone、email、category、customerType、level、tags… |
| `updateCustomer` | 客戶與行事曆・新增 / 修改 | `rowIndex` `companyName` `fields` `keepOldContact` `noLog` `logMethod` `logSummary` `caseId` | 修改客戶：rowIndex + companyName（確認用）+ fields；會自動記一筆修改紀錄 |
| `saveFollowUp` | 客戶與行事曆・新增 / 修改 | `rowIndex` `companyName` `log` `fields` `keepOldContact` `caseId` | 記錄追蹤並改下次追蹤日：rowIndex、companyName、fields、log |
| `deleteCustomer` | 客戶與行事曆・刪除 | `rowIndex` `companyName` `force` | 刪除客戶（刪除權限；有案件時要 force） |
| `customerLevel` | 客戶與行事曆・查看 | `companyName` | 查一間客戶目前的等級與類型 |
| `levelSummary` | 客戶與行事曆・查看 | — | 客戶分級統計 |
| `getCustomerContacts` | 客戶與行事曆・查看 | `companyName` | 客戶的其他聯絡窗口：companyName |
| `addCustomerContact` | 客戶與行事曆・新增 / 修改 | `companyName` `contactName` `phone` `email` `title` `notes` | 新增聯絡窗口：companyName、contactName、phone、email、title、notes |
| `updateCustomerContact` | 客戶與行事曆・新增 / 修改 | `rowIndex` `expect` `fields` | 修改聯絡窗口：rowIndex、fields、expect（確認是同一筆） |
| `deleteCustomerContact` | 客戶與行事曆・刪除 | `rowIndex` `expect` | 刪除聯絡窗口（刪除權限） |
| `addContactLog` | 客戶與行事曆・新增 / 修改 | `companyName` `contact` `method` `summary` `salesperson` `caseId` | 新增聯繫紀錄：companyName、contact、method、summary、caseId |
| `getContactLogs` | 客戶與行事曆・查看 | `date` `companyName` | 聯繫紀錄：date、companyName 篩選 |
| `updateContactLog` | 客戶與行事曆・新增 / 修改 | `rowIndex` `expect` `fields` | 修改聯繫紀錄：rowIndex、fields、expect |
| `deleteContactLog` | 客戶與行事曆・刪除 | `rowIndex` `expect` | 刪除聯繫紀錄（刪除權限） |

## BOT 設定：客服機器人、員工助理、知識庫、名片

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `bot` | 不用登入（另有金鑰） | `secret` `op` `lineUserId` `botUrl` | 機器人伺服器專用（用 Bot 金鑰，不是 API 金鑰） |
| `botGetSettings` | BOT 設定・查看 | — | BOT 設定全部內容 |
| `botSaveSettings` | BOT 設定・新增 / 修改 | `cs` `robot` `notify` `groundCheck` `search` `general` | 儲存 BOT 設定（客服、一般、搜尋、小機器人、通知） |
| `botSaveAi` | BOT 設定・新增 / 修改 | `models` `maxRounds` | 儲存 AI 模型清單（依順序備援）與各組用在哪些功能。每組可有多個模型、多支金鑰（aiEntryFromInput_）。 |
| `botTestAi` | BOT 設定・新增 / 修改 | `index` | 用目前存的第 index 組 AI 測試：每個模型 × 每支金鑰各發一句話（金鑰不會出現在回傳）。 |
| `botKbList` | BOT 設定・查看 | — | 知識庫全部項目 |
| `botKbSave` | BOT 設定・新增 / 修改 | `type` `content` `question` `title` `tags` `source` `isActive` `bigCategory` `topic` `notes` `audience` `images` `rowIndex` `id` | 新增 / 修改一筆知識（常見問答或文件段落） |
| `botKbImport` | BOT 設定・新增 / 修改 | `rows` `bigCategory` `topic` `notes` `audience` | 匯入文件：rows = [{ title, content, source, tags }]（前端已經切好段），一次寫入。 |
| `botKbDelete` | BOT 設定・刪除 | `ids` `source` | 刪除知識庫項目：ids = ID 陣列；或 source = 整份文件（同一個來源名稱的全部段落）。 |
| `botKbSetAudience` | BOT 設定・新增 / 修改 | `ids` `audience` | 批次設定知識庫的「誰看得到」。ids = 知識庫項目編號陣列。 |
| `botKbDocSave` | BOT 設定・新增 / 修改 | `title` `chunks` `chunkSize` `key` `tags` `isActive` `bigCategory` `topic` `notes` `audience` `images` `submitId` `uploadedBy` | 儲存一份文件（新增或整份重建）：chunks = [{ title(小標), content, overlap }] 前端已經切好段（一般切段或「讓 AI 來切」）。 key = 這份文件的代號（編輯既有文件時帶；沒帶就是新文件）：同一個 key 的舊段落會先整份刪掉（連同向量）再寫入新的。 段落標題 = 文件名稱（第幾段/共幾段）｜小標；content 開頭的 overlap 個字是上一段結尾（接回原文時要去掉）。 |
| `botKbAiSplit` | BOT 設定・新增 / 修改 | `text` `target` `profile` `model` | 讓 AI 來切文件：先把文件切成編號的句子，AI 讀過整份文件後只回傳「每一段從第幾句開始」與小標（不重寫內容，原文不會被改）。 { text, target 每段大約幾字, profile 用哪一組 AI（空白 = 整個系統那組；sys = 系統共用 Gemini；數字 = 清單第幾組，從 0 開始）, model 指定模型（空白 = 那組設定的模型） } → { chunks: [{ text, title }], model, name, units }；段落接起來 = 原文。費用記在選的那組金鑰，不備援。 |
| `botGenKey` | BOT 設定・新增 / 修改（不開放 API 金鑰） | `role` | 產生 Bot 金鑰（不開放 API 金鑰） |
| `botRevealKey` | BOT 設定・新增 / 修改（不開放 API 金鑰） | `role` | 看 Bot 金鑰（不開放 API 金鑰） |
| `botConversations` | BOT 設定・查看 | — | 對話列表：依客人分組（最近 N 筆紀錄），含最後一句、是否小編接手中。 |
| `botThread` | BOT 設定・查看 | `userId` | 一位客人的完整對話：userId |
| `botHumanReply` | BOT 設定・新增 / 修改 | `userId` `text` | 小編在後台回覆網站訪客：存成「真人」訊息，訪客視窗輪詢時會看到；LINE 客人請到官方帳號後台回覆。 |
| `botResume` | BOT 設定・新增 / 修改 | `userId` | 恢復機器人回覆這位客人：userId |
| `botTestToken` | BOT 設定・新增 / 修改 | — | 後台「測試聊天」用：簽一個 5 分鐘有效的權杖給 linebot（用 Bot 金鑰簽，瀏覽器看不到金鑰）。 |
| `botClear` | BOT 設定・刪除 | `options` `dryRun` | 清除對話資料（只有系統管理員）： history 所有客人的短期記憶（最近對話）、pauses 小編接手中全部恢復、memos 首頁「客人找真人」通知（none / done / all，這裡 done = all）、 messages 對話紀錄（all 全部 / 指定客人編號）。先回報筆數（dryRun）再真的清除。 |
| `botCsPreview` | BOT 設定・查看 | — | 預覽客服機器人「現在實際看得到」的資料：各來源筆數、產品範例，以及永遠看不到的內部資料。 |
| `botKbEmbed` | BOT 設定・新增 / 修改 | `force` `offset` | 為還沒有向量（或向量是用別的模型算的）的知識庫項目算向量，每次最多 40 筆；前端一直呼叫到 done。force = 全部重算（用 offset 分批）。 |
| `botKbImageUpload` | BOT 設定・新增 / 修改 | `mimeType` `base64` `filename` | 上傳一張知識庫圖片（網頁端先縮到 1600px 以內再傳）。回傳雲端硬碟檔案代號。 |
| `botLeads` | BOT 設定・查看 | — | 客人留下的聯繫名單 |
| `botLeadDelete` | BOT 設定・刪除 | `ids` | 刪除聯繫名單：ids（刪除權限） |
| `botAlerts` | BOT 設定・查看 | — | 待回覆提醒 |
| `botAlertAck` | BOT 設定・新增 / 修改 | `type` `id` | 標記提醒已處理：type、id |
| `botSendForm` | BOT 設定・新增 / 修改 | `userId` `kind` | 小編手動發送表單給網站訪客：kind = lead 基本資料 / camera 找相機 / lens 找鏡頭。存成一則「真人」訊息，訪客視窗輪詢到就跳出對應表單。 |
| `botVisits` | BOT 設定・查看 | `days` | 流量統計：每天的訪客數 / 瀏覽次數 / 平均停留，最常瀏覽的頁面，最近的訪問。 |
| `botTakeover` | BOT 設定・新增 / 修改 | `userId` | 後台直接把某位客人轉真人（接手）：機器人暫停回覆這位客人，小編直接回；不用等客人按「轉真人」。 |
| `botNotifyTest` | BOT 設定・新增 / 修改 | — | 測試 LINE 通知管理員 |
| `getNameCards` | 客戶與行事曆・查看 | — | 我的名片收件匣 |
| `cardCompanies` | 客戶與行事曆・查看 | `company` `q` | 回傳 { companies: [{ key, company, names:[名片上出現過的寫法], customer, prospect, people:[...], collectors:[{ owner, name, count }], count, lastTime }] }。 body.company 有給 → 只回那一家（用公司名稱比對，「XX股份有限公司」「XX公司」視為同一家）；body.q 關鍵字篩選。 只算待登入與已登入的名片（丟棄的不算）；沒有公司名稱的名片不列入。 |
| `cardUpdate` | 客戶與行事曆・新增 / 修改 | `id` `fields` | 手動修正名片欄位（辨識錯的地方）。只改這張名片的紀錄，不會動已經登入的客戶資料。 |
| `cardToCustomer` | 客戶與行事曆・新增 / 修改 | `id` `company` `category` `customerType` `fromProspect` | 登入成客戶：公司還不是客戶 → 新增客戶；已經是客戶 → 新增為聯絡窗口。回傳這次做了什麼，前端據此提示。 |
| `cardToProspect` | 開發名單・新增 / 修改 | `id` `company` `customerType` `unhide` | 名片加入開發名單（陌生開發）：來源標「名片」，負責業務是自己；公司在隱藏名單裡要使用者確認（unhide = true）才恢復。 |
| `cardDelete` | 客戶與行事曆・新增 / 修改 | `id` | 刪除一張自己的名片：id |
| `botGetStaff` | BOT 設定・查看 | — | ------------------------------------------------------------ BOT 設定頁（員工助理） ------------------------------------------------------------ |
| `botSaveStaff` | BOT 設定・新增 / 修改 | `config` | 儲存員工助理設定 |
| `botMemberSave` | BOT 設定・新增 / 修改 | `lineUserId` `status` `role` `perms` `linkedUsername` `note` `pushDaily` | 儲存成員設定：{ lineUserId, status, role, perms, linkedUsername, note, pushDaily }（沒帶的欄位不改）。 |
| `botMemberRemove` | BOT 設定・刪除 | `lineUserId` | 移除員工助理成員（刪除權限） |
| `botMemorySave` | BOT 設定・新增 / 修改 | `data` | 新增 / 修改員工助理的長期記憶 |
| `botMemoryDelete` | BOT 設定・刪除 | `ids` | 刪除員工助理的長期記憶（刪除權限） |
| `botPushNow` | BOT 設定・新增 / 修改 | — | 按「立即推播一次」：馬上請機器人伺服器推播早報給勾選的成員（測試用）。 |
| `botAssistInfo` | 登入就能用（個人）・查看 | — | ------------------------------------------------------------ 網站智能助理（右下角）：同一個機器人，用登入帳號本人的權限 網站 → 這裡驗證登入、記下「W 編號 → 帳號」10 分鐘 → 轉給機器人伺服器 /api/web；機器人拿不到登入權杖， 只能用 W 編號回頭查詢（權限 = 這個網站帳號）。 ------------------------------------------------------------ |
| `botAssist` | 登入就能用（個人）・新增 / 修改 | `text` `confirm` `reset` | 跟網站智能助理對話：text |

## 文案製作

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `copyGetData` | 文案製作・查看 | — | 文案製作全部資料（文案、素材、風格、模型） |
| `copySavePost` | 文案製作・新增 / 修改 | `post` `id` | 儲存一篇文案：id、post |
| `copySetLiked` | 文案製作・新增 / 修改 | `id` `liked` | 標記喜歡的文案（AI 會學風格） |
| `copyDeletePost` | 文案製作・刪除 | `id` | 刪除文案（刪除權限） |
| `copyGenerate` | 文案製作・新增 / 修改 | `prompt` | 送出瀏覽器組好（使用者確認過）的提示詞給 AI；依序備援，回傳文字與用到的模型。 |
| `copySaveLib` | 文案製作・新增 / 修改 | `item` `id` | 儲存素材（人設 / 風格 / 結尾） |
| `copyToggleLib` | 文案製作・新增 / 修改 | `id` `enabled` | 啟用 / 停用素材 |
| `copyDeleteLib` | 文案製作・刪除 | `id` | 刪除素材（刪除權限） |
| `copyImport` | 文案製作・新增 / 修改 | `json` | 匯入發文助手的檔案：settings.json（prompts / styles / endings）或 data.json（文案陣列） |
| `copySaveStyle` | 文案製作・新增 / 修改 | `profile` `enabled` | ------------------------------------------------------------ AI 學習風格 / AI 模型 ------------------------------------------------------------ |
| `copySaveModels` | 文案製作・新增 / 修改 | `models` | 文案專用 AI 模型 |
| `copyTestModel` | 文案製作・新增 / 修改 | `index` | 測試文案專用的第 index 組（每個模型 × 每支金鑰）；沒有文案專用的組就測 BOT 設定那份的第 index 個。 |

## 開發名單（陌生開發、開發信）

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `prospectStatus` | 開發名單・查看 | — | ---------- 查詢 / 狀態 ---------- |
| `prospectQuery` | 開發名單・查看 | `size` `page` | 查開發名單：q、sources、cities、cats、stages、tags、has、assigned、follow、page、size |
| `prospectExport` | 開發名單・查看 | — | 匯出符合篩選的開發名單（最多 5000 筆） |
| `prospectUpdate` | 開發名單・新增 / 修改 | `fields` `key` `row` | 修改一筆開發名單：key、row、fields（Stage、Notes、Website、Phone、Email、Contact、Contacts、Tags、NextFollowUp、Type…） |
| `prospectBulk` | 開發名單・新增 / 修改 | `set` `keys` `filter` | 一次改很多筆（勾選的，或是「符合目前篩選的全部」）的開發狀態 / 指派 / 拒絕聯絡。用整欄讀寫，十萬筆也只要幾秒。 |
| `prospectImport` | 開發名單・新增 / 修改 | `rows` `source` `update` `tags` | 匯入開發名單：source 必填；rows = [{ Name, TaxId, Address, Phone, Email, Website, Products, Category, Type, Notes… }]（一次最多 3000 筆，只補空白不覆蓋） |
| `prospectEnrichPlan` | 開發名單・新增 / 修改 | `onlyNew` `limit` `keys` `filter` | 規劃要查哪些：勾選的（keys）或符合篩選的全部（filter），預設只查「還沒查過」的、排除拒絕聯絡的。回傳 [{key,row,name}]。 |
| `prospectEnrich` | 開發名單・新增 / 修改 | `items` `mail` | 實際查一小批（前端每次送 3 家左右）；單次請求有時間上限，沒處理完的回 remaining 讓前端再送。 |
| `prospectLogs` | 開發名單・查看 | `key` | 一家公司的聯繫紀錄，新的在前。 |
| `workAgenda` | 客戶與行事曆・查看 | `days` `logsOnly` `reportDate` | body.days：看今天起幾天內要追蹤的（0 = 今天與逾期；預設 0；all = 不限）。 body.reportDate：工作日報要哪一天的開發名單聯繫紀錄（預設今天）。 |
| `prospectImportCheck` | 開發名單・新增 / 修改 | `rows` | 匯入前檢查（新的 / 已存在 / 已是客戶 / 重複），不寫入 |
| `prospectLogAdd` | 開發名單・新增 / 修改 | `key` `method` `content` `nextFollowUp` `stage` `row` | 新增一筆聯繫紀錄：同時更新名單的最後聯繫時間、下次追蹤日、開發狀態（有給才改）； 這家還沒有負責業務的話，記錄的人自動成為負責人。 |
| `prospectClear` | 只有系統管理員・刪除（不開放 API 金鑰） | `confirm` | 清空整個開發名單庫（管理員，confirm = "CLEAR"） |
| `prospectMailCfg` | 開發名單・查看 | — | 開發信寄信設定 |
| `prospectMailCfgSave` | 只有系統管理員・新增 / 修改 | `cfg` | 修改開發信寄信設定（管理員） |
| `prospectMailPreview` | 開發名單・新增 / 修改 | `key` `row` `tpl` `regen` `prevBody` `extra` | 預覽一家的開發信（regen = true 用 AI 重寫） |
| `prospectMailSend` | 開發名單・新增 / 修改 | `key` `to` `subject` `body` `row` `draftOnly` `test` | 寄出開發信：key、to、subject、body、attachKey（test = true 寄測試信；draftOnly = true 只存 Gmail 草稿） |
| `prospectMailBulk` | 開發名單・新增 / 修改 | `keys` `attachKey` `resend` `dryRun` | 批次寄信：body.keys（最多 PS_MAIL_BULK_MAX）每家寄出自己存好的主旨 / 內容； attachKey：auto（預設，依每家類型帶附件）/ equip / user / supplier / motion / none。 dryRun = true 只統計（可寄幾家、各種略過原因、今天剩下的寄信額度），不寄。 沒有信箱、沒有草稿、拒絕聯絡、隱藏、已經寄過（resend = true 才重寄）一律略過。寄出後跟單封寄信一樣記聯繫紀錄。 |
| `prospectMailRewrite` | 開發名單・新增 / 修改 | `plan` `keys` `extra` `tpl` `since` | body.keys：要重寫的公司；body.extra：這次額外交代（例如「主旨都改成…」，可空白）；body.tpl：指定款式（空白＝依每家類型）。 已寄出、拒絕聯絡、隱藏的略過；讀不到官網時改用名單資料與原本的草稿寫，連這些都沒有才略過（nosource）。 回 { results: [{ key, name, status: ok ／ sent ／ optout ／ hidden ／ nosource ／ error ／ later ／ notfound, message }] }。 |
| `prospectToCustomer` | 開發名單・新增 / 修改 | `key` `row` `category` `customerType` `level` | 一鍵轉客戶：客戶管理還沒有這家就用名單資料新增；已經有了就只把名單標成已轉客戶。 |
| `prospectDelete` | 開發名單・刪除 | `keys` `all` `filter` | 刪除名單（勾選的 keys，或 all = true 時刪除符合目前篩選的全部），連同聯繫紀錄。刪掉的之後可以再匯入；不想再出現請用「隱藏」。 |
| `prospectLookup` | 客戶與行事曆・查看 | `name` `taxId` | 新增客戶前比對：開發名單（含隱藏名單）裡有沒有這家（統編或名稱相同，還沒轉過客戶的）。 |
| `prospectRename` | 開發名單・新增 / 修改 | `field` `from` `to` | 改名：field = Source（來源）或 Tags（自訂分類）；from → to。 來源不能改成空白；分類改成空白 = 從所有名單移除這個分類。同名合併（不會出現兩個一樣的）。 |
| `prospectMailSamples` | 開發名單・查看 | — | 業務改過的開發信範例（AI 會學） |
| `prospectMailSampleDelete` | 開發名單・新增 / 修改 | `id` | 刪掉不想讓 AI 學的範例（例如寫壞的、特殊情況的）。 |
| `claudeApi` | 不用登入（另有金鑰） | `secret` `op` `rows` | 本機 / 雲端 Claude 專用（用 Claude 專用金鑰，不是 API 金鑰） |

## 案件進度與草稿助手

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `caseNotesGet` | 案件管理・查看 | `caseId` | 案件的進度紀錄、目前狀況、草稿：caseId |
| `caseProgressAdd` | 案件管理・新增 / 修改 | `caseId` `equipment` `customer` `software` `summarize` | 新增案件進度：caseId、equipment、customer、software |
| `caseSummaryRefresh` | 案件管理・新增 / 修改 | `caseId` | 用 AI 重新整理案件目前狀況：caseId |
| `caseDraft` | 案件管理・新增 / 修改 | `caseId` `target` `format` `request` | 依案件狀況寫訊息草稿：caseId、target（equipment / customer）、format（line / email）、request |

## 雲端工作

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `cloudJobs` | 客戶與行事曆・查看 | — | 雲端工作清單 |
| `cloudJobStart` | 客戶與行事曆・新增 / 修改 | `kind` `params` | 送出雲端工作：kind（prospect / price）、params |
| `cloudCfgSave` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `clear` `fireUrl` | 雲端觸發設定（管理員；不開放 API 金鑰） |
| `cloudPrices` | 產品與詢價・查看 | — | 雲端讀到、待確認的價格 |
| `cloudPriceConfirm` | 產品與詢價・新增 / 修改 | `ids` `categories` | 確認寫入待確認價格：ids、categories |
| `cloudPriceSkip` | 產品與詢價・新增 / 修改 | `ids` | 略過待確認價格：ids |

## 知識投稿（訓練機器人）

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `kbApi` | 不用登入（另有金鑰） | `op` `code` `label` | 知識投稿專用（用投稿金鑰，只能新增） |
| `kbTrainInfo` | 登入就能用（個人）・查看 | — | 投稿頁資料：我的投稿、綁定、管理員預設 |
| `kbExtract` | 登入就能用（個人）・新增 / 修改 | `fileBase64` `fileName` `mimeType` | 投稿頁「預覽段落」：檔案先轉成文字（PDF、Word 走雲端硬碟），前端再切段讓投稿人檢查、修改。 |
| `kbAiSplit` | 登入就能用（個人）・新增 / 修改 | `text` `target` | 投稿頁「讓 AI 切段」：沿用 BOT 設定知識庫的 AI 切段（用整個系統那組 AI）；管理員可以在投稿管理關掉。 |
| `kbImageUpload` | 登入就能用（個人）・新增 / 修改 | — | 投稿頁上傳圖片（架構圖、示意圖）：同 BOT 設定知識庫的圖片。 |
| `kbBindCode` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `username` | 產生綁定碼：自己的；系統管理員可以帶 username 幫別人產生。 |
| `kbUnbind` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `id` | 解除綁定：自己的，或系統管理員解除任何人的。 |
| `kbSubmit` | 登入就能用（個人）・新增 / 修改 | — | 投稿：text 或 fileBase64 + fileName，或 chunks = [{ title, content }]；title、audience（["staff","cs"]）、tags、bigCategory、topic、notes、images |
| `kbSubChunks` | 登入就能用（個人）・查看 | `id` | 看一份投稿切成哪些段、各段被對外客服引用過幾次與最近的問答。投稿人本人或有 BOT 設定查看權限的人可以看。 |
| `kbSubAdmin` | BOT 設定・查看 | — | ---------- 管理（BOT 設定權限）---------- |
| `kbSubReview` | BOT 設定・新增 / 修改 | `act` `id` `note` `audience` | act：approve 通過 / on 重新啟用 / off 停用 / reject 退回（段落刪掉）/ audience 改給誰用（audience: ['cs','staff']）。 |
| `kbTrainCfgSave` | BOT 設定・新增 / 修改 | `review` `codeDays` `chunkSize` `splitMode` `bigCategory` `allowAi` `allowImages` `defaultAudience` | 投稿頁預設（BOT 設定權限）：review、codeDays、chunkSize、splitMode、bigCategory、allowAi、allowImages、defaultAudience |
| `kbSubDelete` | BOT 設定・刪除 | `id` | 整份刪除（連段落與向量）：只有系統管理員。投稿紀錄留著標「已刪除」，看得到誰投的、誰刪的。 |

## API 金鑰、發文管理、案例分享

| 動作 | 權限 | 參數（body 欄位） | 說明 |
|---|---|---|---|
| `apiKeyInfo` | 登入就能用（個人）・查看 | — | 我的 API 金鑰狀態與 API 網址 |
| `apiKeyCreate` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `scope` | 產生 / 換新我的 API 金鑰（只能登入網站操作） |
| `apiKeyRevoke` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `username` | 停用 API 金鑰（管理員可帶 username 停用別人的；只能登入網站操作） |
| `apiCatalog` | 登入就能用（個人）・查看 | — | 全部動作清單，以及這個帳號能不能用（帳號 API 權限＋金鑰範圍；綁定帳號權限時再加網站權限；AI 開工前先呼叫這個） |
| `apiAccessSave` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `username` `access` | 系統管理員設定某個帳號的 API 權限（開放、等級、功能區、是否綁定帳號權限 bind，預設不綁；不開放 API 金鑰呼叫） |
| `postGetAll` | 發文管理・查看 | — | 我的發文管理：網站按鈕、文章、共同設定 |
| `postBrief` | 發文管理・查看 | — | 給 AI 的發文提示詞（共同內容、結尾詞、SEO / GEO / AEO 規則、還沒內容的預計主題、回傳格式） |
| `postSave` | 發文管理・新增 / 修改 | `post` | 新增 / 修改一篇：post = { id, topic, title, content, status（idea / draft / scheduled / posted）, planAt, sites, keywords, metaTitle, metaDesc, slug, geoNotes, faq, postedUrl, notes }（API 不能直接設 posted） |
| `postSaveMany` | 發文管理・新增 / 修改 | `posts` | 一次存多篇（最多 50）：posts = [post…]，每篇各自回報成功或失敗 |
| `postDelete` | 發文管理・新增 / 修改 | `id` | 刪除自己的一篇：id |
| `postSiteSave` | 發文管理・新增 / 修改 | `name` `url` `id` `sort` | 新增 / 修改發文網站按鈕：id、name、url、sort |
| `postSiteDelete` | 發文管理・新增 / 修改 | `id` | 刪除發文網站按鈕：id |
| `postCfgSave` | 發文管理・新增 / 修改 | `config` | 發文共同設定：config = { common, ending, hashtags, seo, geo, aeo, ai } |
| `caseShareList` | 案例分享・查看 | — | 全部案例分享 |
| `caseShareSave` | 案例分享・新增 / 修改 | `item` `id` | 新增 / 修改案例：id、item = { title, caseId, industry, testObject, problem, solution, hardware, result, notes, status（ready / draft / skip） } |
| `caseShareDelete` | 案例分享・新增 / 修改 | `id` | 刪除自己的案例（知識庫裡整理過的一起刪） |
| `caseShareUpload` | 案例分享・新增 / 修改 | `id` `base64` `filename` `mimeType` | 案例附件：id、base64、filename、mimeType |
| `caseShareToRag` | BOT 設定・新增 / 修改 | `ids` | 把待整理的案例整理進知識庫（BOT 設定編輯權）：ids 空白 = 全部待整理 |
| `caseShareCfgSave` | BOT 設定・新增 / 修改 | `auto` `useAi` `audience` | 案例整理設定：auto（每天自動）、useAi、audience |
| `getApiLogs` | 登入就能用（個人）・查看 | `from` `to` `keyword` `limit` `username` `result` `level` | API 紀錄：誰、什麼時間、用 API 做了什麼、帶了哪些資料、結果（系統管理員看全部帳號，其他人只看自己；可用 from/to/username/level/result/keyword 篩選） |
| `clearApiLogs` | 只有系統管理員・刪除（不開放 API 金鑰） | `before` | 清除 API 紀錄（系統管理員；before＝只清這天以前；不開放 API 金鑰呼叫） |
| `setApiLogKeep` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `keep` | API 紀錄最多保留幾筆（系統管理員；不開放 API 金鑰呼叫） |
