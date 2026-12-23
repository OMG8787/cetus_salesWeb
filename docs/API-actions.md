# API 動作一覽（自動產生）

由 `node tools/gen-api-doc.js` 從 `apps-script/Code.gs` 產生，共 236 個動作。用法、範例與安全規則見網站「系統 → 🔌 API 手冊」（frontend/api.html）。


## 核心：登入、產品、價格、案件、客戶、聯繫紀錄、帳號、個人工作區

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `login` | 不用登入（另有金鑰） | `username` `password` `deviceId` `deviceLabel` | 帳號密碼登入，回傳 token（網站用；AI／程式請改用 API 金鑰） | — |
| `requestPasswordReset` | 不用登入（另有金鑰） | `username` | 忘記密碼：寄臨時密碼或通知管理員 | — |
| `resumeSession` | 不用登入（另有金鑰） | `deviceId` `deviceToken` | 用記住的裝置換新的登入 token（網站自動使用） | — |
| `logoutDevice` | 登入就能用（個人）・查看（不開放 API 金鑰） | `deviceId` | 登出這台裝置（不開放 API 金鑰） | — |
| `getLoginOverview` | 只有系統管理員・查看 | — | 目前登入中的裝置（系統管理員） | `{}` |
| `getLoginLogs` | 只有系統管理員・查看 | `from` `to` `keyword` `result` | 登入歷程查詢（系統管理員）：from / to 日期 yyyy-MM-dd、keyword 帳號或裝置、result（成功 / 失敗） | `{"from":"2026-12-01","to":"2026-12-31","keyword":"amy"}` |
| `forceLogout` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `scope` `username` `rowIndex` | 強制登出裝置（系統管理員；不開放 API 金鑰） | — |
| `clearLoginLogs` | 只有系統管理員・刪除（不開放 API 金鑰） | — | 清除已結束的登入歷程（系統管理員；不開放 API 金鑰） | — |
| `setLoginKeep` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `keep` | 設定每人保留幾筆登入歷程（系統管理員；不開放 API 金鑰） | — |
| `getProfile` | 登入就能用（個人）・查看 | — | 讀自己的帳號、姓名與網站權限。拿來測試金鑰能不能用最簡單 | `{}` |
| `updateProfile` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `displayName` `email` `birthday` `phone` | 修改自己的姓名、電話、Email、生日（不開放 API 金鑰：改 Email 可能被拿來接管帳號） | — |
| `changePassword` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `oldPassword` `newPassword` | 修改自己的密碼（不開放 API 金鑰） | — |
| `searchProducts` | 產品與詢價・查看 | `keyword` | 搜尋產品：keyword 比對型號、品牌、規格（空白 = 全部）。回傳 products 陣列（InternalModel 內部型號、Brand、Category、規格欄位、RowIndex 列號），以及每個型號被詢價幾次 | `{"keyword":"遠心"}` |
| `getProduct` | 產品與詢價・查看 | `internalModel` `rowIndex` | 讀一個產品的完整資料，含相容產品與價格紀錄：internalModel（內部型號）或 rowIndex（searchProducts 回傳的 RowIndex）擇一 | `{"internalModel":"TL-0.5X-110"}` |
| `addProduct` | 產品與詢價・新增 / 修改 | `internalModel` `supplierModel` `supplier` `supplierContact` `supplierContactEmail` `origin` `category` `compatibleGroup` `refPrice` `notes` `brand` `interface` `resolution` `pixelSize` `sensorSize` `fps` `mount` `focalLength` `magnification` `wd` `dof` `focusWd` `effectivePixels` | 新增產品：internalModel 必填（內部型號，不能重複），其他欄位選填：brand、category（相機 / 鏡頭 / 光源…）、supplier、supplierModel、refPrice、interface、resolution、pixelSize、sensorSize、fps、mount、focalLength、magnification、wd、dof、notes | `{"internalModel":"CAM-5MP-GIGE","brand":"Basler","category":"相機","supplier":"甲代理商","supplierModel":"acA2440-20gm","interface":"GigE","resolution":"2448x2048","pixelSize":"3.45","sensorSize":"2/3\"","fps":"23","mount":"C","refPrice":"32000"}` |
| `updateProduct` | 產品與詢價・新增 / 修改 | `rowIndex` `internalModel` `fields` | 修改產品：rowIndex 或 internalModel 指定哪一個；fields = { 欄位: 值 }，欄位名稱用英文（Brand、Category、RefPrice、Notes、Interface、Resolution、PixelSize、Mount、WD…，跟 getProduct 回傳的一樣），只送要改的 | `{"internalModel":"CAM-5MP-GIGE","fields":{"RefPrice":"30000","Notes":"2026 新報價"}}` |
| `deleteProduct` | 產品與詢價・刪除 | `rowIndex` `internalModel` | 刪除一個產品（刪除等級）：rowIndex 或 internalModel | `{"internalModel":"CAM-5MP-GIGE"}` |
| `deleteProducts` | 產品與詢價・刪除 | `rowIndexes` | 批次刪除產品（刪除等級）：rowIndexes = searchProducts 回傳的 RowIndex 陣列 | `{"rowIndexes":[12,13]}` |
| `importCatalogProducts` | 產品與詢價・新增 / 修改 | — | 從公開型錄匯入相機 / 鏡頭（只補沒有的型號） | `{}` |
| `importDehongProducts` | 產品與詢價・新增 / 修改 | `stage` `offset` | 從德鴻官網匯入產品，分段執行：第一次不帶參數，之後照回傳的 stage、offset 再呼叫，直到 done | `{"stage":"list","offset":0}` |
| `dedupeData` | 只有系統管理員・新增 / 修改 | `apply` | 檢查重複的產品資料（系統管理員）：不帶 apply 只列出重複；apply = true 才真的合併 | `{"apply":false}` |
| `importFlirProducts` | 產品與詢價・新增 / 修改 | `stage` `offset` | 從 FLIR / Teledyne 官網匯入相機，分段：照回傳的 stage、offset 再呼叫直到 done | `{"stage":"list","offset":0}` |
| `importBaslerProducts` | 產品與詢價・新增 / 修改 | `offset` | 從 Basler 文件站匯入相機，分段：照回傳的 offset 再呼叫直到 done | `{"offset":0}` |
| `importMindvisionProducts` | 產品與詢價・新增 / 修改 | `offset` | 從邁德威視官網匯入產品，分段：照回傳的 offset 再呼叫直到 done | `{"offset":0}` |
| `importMyutronProducts` | 產品與詢價・新增 / 修改 | `offset` | 從 Myutron 官網匯入鏡頭與光源，分段：照回傳的 offset 再呼叫直到 done | `{"offset":0}` |
| `importCetusProducts` | 產品與詢價・新增 / 修改 | — | 從 Cetus 官網匯入工業相機 | `{}` |
| `fillEffectivePixels` | 產品與詢價・新增 / 修改 | — | 推算相機的有效像素與解析度（只補空白） | `{}` |
| `dbStatus` | 只有系統管理員・查看 | — | 資料庫（試算表）容量：各分頁列數與儲存格用量（系統管理員） | `{}` |
| `dbTrim` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | — | 釋放空白儲存格（系統管理員；不開放 API 金鑰） | — |
| `getCalcCatalog` | 產品與詢價・查看 | — | 選型計算用的相機 / 鏡頭型錄 | `{}` |
| `syncCalcCatalog` | 產品與詢價・新增 / 修改 | — | 把舊型錄分頁與公開型錄併進產品資料 | `{}` |
| `addPriceRecord` | 產品與詢價・新增 / 修改 | `internalModel` `supplier` `price` `currency` `caseId` `notes` | 新增一筆價格紀錄：internalModel、price 必填；currency（TWD / USD / CNY / JPY…）、supplier、caseId（相關案件）、notes 選填 | `{"internalModel":"TL-0.5X-110","price":12500,"currency":"TWD","supplier":"甲代理商","caseId":"C2026-015","notes":"10 支以上單價"}` |
| `getPriceHistory` | 產品與詢價・查看 | `internalModel` | 讀某產品的價格紀錄（新的在前）：internalModel | `{"internalModel":"TL-0.5X-110"}` |
| `updatePriceRecord` | 產品與詢價・新增 / 修改 | `rowIndex` `fields` | 修改價格紀錄：rowIndex（getPriceHistory 回傳的 RowIndex）＋ fields（Price、Currency、Supplier、CaseID、Notes） | `{"rowIndex":8,"fields":{"Price":12000,"Notes":"改報價"}}` |
| `deletePriceRecord` | 產品與詢價・刪除 | `rowIndex` | 刪除價格紀錄（刪除等級）：rowIndex | `{"rowIndex":8}` |
| `generateInquiryDraft` | 產品與詢價・新增 / 修改 | `internalModel` `quantity` | 產生詢價信內容；產品有供應商 Email 時另外建一封 Gmail 草稿（不會寄出）：internalModel、quantity | `{"internalModel":"TL-0.5X-110","quantity":10}` |
| `getProductsExport` | 產品與詢價・查看 | `rowIndexes` `products` `mode` | 匯出產品完整資料（含規格 JSON）：rowIndexes = 要匯出的 RowIndex 陣列 | `{"rowIndexes":[12,13]}` |
| `writeProductCopy` | 產品與詢價・查看 | `products` `tone` `platform` `length` `mode` `extra` | 用系統的 AI 寫產品上架文案：products = 產品資料陣列（getProductsExport 拿的）、platform（官網 / 蝦皮 / FB…）、tone（專業 / 親切…）、length（short / medium / long）、extra 額外交代 | `{"products":[{"InternalModel":"TL-0.5X-110"}],"platform":"官網","tone":"專業","length":"medium","extra":"強調低畸變"}` |
| `createGmailDraft` | 產品與詢價・新增 / 修改 | `to` `subject` `body` | 在部署帳號的 Gmail 建一封草稿（不會寄出）：to、subject、body | `{"to":"buyer@example.com","subject":"報價","body":"您好，附上報價…"}` |
| `createCase` | 案件管理・新增 / 修改 | `customerName` `softwareName` `testObject` `productApplication` `endCustomerName` `projectContact` `contactPhone` `salesperson` `fae` `softwareCustomization` `softwareCustomizationNote` `status` `requirementDetails` `urgency` `ccdRequirements` `relatedCompanies` | 建立案件：customerName（要是客戶管理裡已有的公司名稱，一字不差）、softwareName（getSoftware 的清單）、testObject（檢測物）、productApplication（應用）必填；requirementDetails、salesperson、fae、urgency（高 / 中 / 低）、endCustomerName、projectContact、contactPhone 選填。回傳新的 caseId | `{"customerName":"甲公司","softwareName":"CetusVision","testObject":"PCB","productApplication":"外觀檢測","requirementDetails":"檢測刮傷、髒汙，速度 1 片 / 秒","salesperson":"王小明","urgency":"中"}` |
| `getCases` | 案件管理・查看 | `status` `keyword` `companyName` | 查案件：status（例如 評估中 / 已結案）、keyword（比對案件編號、客戶、檢測物、需求）、companyName（只看這家客戶）都可省略 | `{"keyword":"PCB","companyName":"甲公司"}` |
| `getCase` | 案件管理・查看 | `caseId` | 讀一個案件的完整資料，含 CCD 需求與相關公司：caseId | `{"caseId":"C2026-015"}` |
| `getCasesPageData` | 案件管理・查看 | — | 一次拿案件、客戶、人員、軟體清單（資料量大，查特定案件請用 getCases） | `{}` |
| `getSoftware` | 登入就能用（個人）・查看 | — | 軟體名稱清單（createCase 的 softwareName 從這裡選） | `{}` |
| `addSoftware` | 案件管理・新增 / 修改 | `name` | 新增軟體名稱：name | `{"name":"CetusVision Pro"}` |
| `deleteSoftware` | 只有系統管理員・刪除 | `rowIndex` | 刪除軟體名稱（系統管理員）：rowIndex | `{"rowIndex":5}` |
| `updateCase` | 案件管理・新增 / 修改 | `caseId` `fields` `ccdRequirements` `relatedCompanies` | 修改案件：caseId ＋ fields（欄位用英文：Status、RequirementDetails、Salesperson、FAE、Urgency、TestObject、ProductApplication…，只送要改的）；ccdRequirements、relatedCompanies 有帶就整批覆蓋 | `{"caseId":"C2026-015","fields":{"Status":"評估中","Urgency":"高"}}` |
| `deleteCase` | 案件管理・刪除 | `caseId` | 刪除案件（刪除等級）：caseId | `{"caseId":"C2026-015"}` |
| `renameCase` | 案件管理・新增 / 修改 | `caseId` `newCaseId` | 修改案件編號（各分頁的關聯一起改）：caseId → newCaseId | `{"caseId":"C2026-015","newCaseId":"C2026-015A"}` |
| `closeCase` | 案件管理・新增 / 修改 | `caseId` `result` `items` `amount` `note` | 結案：result = won（完成訂單：amount 成交金額，或 items = [{ name, quantity, unitPrice }] 自動加總）/ cancelled（取消）；note 備註。會把客戶標成已交易並記一筆聯繫紀錄 | `{"caseId":"C2026-015","result":"won","amount":350000,"note":"首批 2 台"}` |
| `uploadCaseAttachment` | 案件管理・新增 / 修改 | `caseId` `base64` `mimeType` `filename` | 上傳案件附件：caseId、filename、mimeType、base64（檔案內容 base64，不含 data: 開頭） | `{"caseId":"C2026-015","filename":"樣品照.jpg","mimeType":"image/jpeg","base64":"/9j/4AAQ…"}` |
| `deleteCaseAttachment` | 案件管理・刪除 | `caseId` `fileId` | 刪除案件附件（刪除等級）：caseId、fileId（getCase 回傳的附件 id） | `{"caseId":"C2026-015","fileId":"1AbC…"}` |
| `getCaseImages` | 案件管理・查看 | `caseId` | 讀案件附件裡的圖片（base64）：caseId | `{"caseId":"C2026-015"}` |
| `getStaff` | 登入就能用（個人）・查看 | `role` | 業務 / FAE 人員清單：role（業務 / FAE）可省略 | `{"role":"業務"}` |
| `addStaff` | 只有系統管理員・新增 / 修改 | `name` `role` | 新增人員（系統管理員）：name、role（業務 / FAE） | `{"name":"王小明","role":"業務"}` |
| `updateStaff` | 只有系統管理員・新增 / 修改 | `rowIndex` `fields` | 修改人員（系統管理員）：rowIndex ＋ fields（Name、Role） | `{"rowIndex":3,"fields":{"Role":"FAE"}}` |
| `deleteStaff` | 只有系統管理員・刪除 | `rowIndex` | 刪除人員（系統管理員）：rowIndex | `{"rowIndex":3}` |
| `getUsers` | 只有系統管理員・查看 | — | 帳號列表（系統管理員） | `{}` |
| `addUser` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `username` `role` `perms` `email` `password` `displayName` | 新增帳號（系統管理員；不開放 API 金鑰） | — |
| `updateUser` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `rowIndex` `fields` | 修改帳號角色 / 權限（系統管理員；不開放 API 金鑰） | — |
| `deleteUser` | 只有系統管理員・刪除（不開放 API 金鑰） | `rowIndex` | 刪除帳號（系統管理員；不開放 API 金鑰） | — |
| `resetUserPassword` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `rowIndex` `password` | 重設別人的密碼（系統管理員；不開放 API 金鑰） | — |
| `getResetSettings` | 只有系統管理員・查看 | — | 忘記密碼通知對象（系統管理員） | `{}` |
| `saveResetSettings` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `usernames` | 設定忘記密碼通知對象（系統管理員；不開放 API 金鑰） | — |
| `migrateRoles` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | — | 舊角色遷移成新角色（系統管理員；不開放 API 金鑰） | — |
| `getFavorites` | 登入就能用（個人）・查看 | — | 我的常用型號 | `{}` |
| `toggleFavorite` | 登入就能用（個人）・新增 / 修改 | `internalModel` | 加入 / 移除常用型號（已經有就移除）：internalModel | `{"internalModel":"TL-0.5X-110"}` |
| `getShortcuts` | 登入就能用（個人）・查看 | — | 我的首頁常用網站 | `{}` |
| `saveShortcuts` | 登入就能用（個人）・新增 / 修改 | `shortcuts` | 整批覆蓋我的常用網站：shortcuts = [{ Title, Url, OpenOnStart }]（沒列到的會被刪掉，先 getShortcuts 讀出來再改） | `{"shortcuts":[{"Title":"公司官網","Url":"https://www.cetus.tw","OpenOnStart":false}]}` |
| `getMemos` | 登入就能用（個人）・查看 | — | 備忘錄（自己的＋分享給我的），每筆有 RowIndex | `{}` |
| `addMemo` | 登入就能用（個人）・新增 / 修改 | `title` `content` `shareMode` `shared` `shareWith` | 新增備忘錄：title、content；shareMode = self（只有自己，預設）/ users（指定帳號）/ groups（指定群組）/ all（所有人），users / groups 時 shareWith = 帳號或群組陣列（getShareTargets 拿） | `{"title":"週五前寄報價","content":"甲公司 2 台","shareMode":"self"}` |
| `updateMemo` | 登入就能用（個人）・新增 / 修改 | `fields` `rowIndex` | 修改備忘錄（只有建立者）：rowIndex（getMemos 拿）＋ fields（Title、Content、ShareMode、ShareWith） | `{"rowIndex":5,"fields":{"Content":"已寄出"}}` |
| `deleteMemo` | 登入就能用（個人）・新增 / 修改 | `rowIndex` | 刪除備忘錄（只有建立者）：rowIndex | `{"rowIndex":5}` |
| `getCalendarEvents` | 登入就能用（個人）・查看 | `days` | 讀部署帳號的 Google 日曆（選用功能）：days 往後幾天 | `{"days":7}` |
| `calGetEvents` | 登入就能用（個人）・查看 | `scope` `from` `to` | 讀系統行事曆：from、to（yyyy-MM-dd）、scope = mine（自己的）/ shared（分享給我的）/ all | `{"from":"2026-12-01","to":"2026-12-31","scope":"all"}` |
| `calSaveEvent` | 登入就能用（個人）・新增 / 修改 | `id` `shareMode` `shareWith` `title` `startDate` `startTime` `allDay` `endDate` `endTime` `location` `notes` | 新增 / 修改行程：title、startDate（yyyy-MM-dd）必填；startTime / endTime（HH:mm，沒給 = 整天）、endDate、allDay、location、notes、shareMode、shareWith（同 addMemo）。修改時帶 id | `{"title":"拜訪甲公司","startDate":"2026-12-24","startTime":"14:00","endTime":"15:30","location":"新竹","notes":"帶樣品","shareMode":"self"}` |
| `calDeleteEvent` | 登入就能用（個人）・新增 / 修改 | `id` | 刪除自己的行程：id（calGetEvents 回傳的） | `{"id":31}` |
| `todoGet` | 登入就能用（個人）・查看 | `scope` `status` | 工作清單：scope = mine / shared / all；status = open（未完成）/ done / all | `{"scope":"mine","status":"open"}` |
| `todoSave` | 登入就能用（個人）・新增 / 修改 | `id` `shareMode` `shareWith` `title` `dueDate` `priority` `notes` | 新增 / 修改工作：title 必填；notes、dueDate（yyyy-MM-dd）、priority（高 / 中 / 低）、shareMode、shareWith；修改時帶 id | `{"title":"整理報價","dueDate":"2026-12-26","priority":"高","notes":"甲公司"}` |
| `todoSetStatus` | 登入就能用（個人）・新增 / 修改 | `id` `status` | 改工作狀態：id、status = todo / doing / done | `{"id":12,"status":"done"}` |
| `todoDelete` | 登入就能用（個人）・新增 / 修改 | `id` | 刪除自己的工作：id | `{"id":12}` |
| `getShareTargets` | 登入就能用（個人）・查看 | — | 可以分享的帳號與群組（shareWith 用） | `{}` |
| `groupGetAll` | 只有系統管理員・查看 | — | 群組清單（系統管理員） | `{}` |
| `groupSave` | 只有系統管理員・新增 / 修改 | `name` `id` `members` | 新增 / 修改群組（系統管理員）：name、members（帳號陣列）；修改時帶 id | `{"name":"業務部","members":["amy","ben"]}` |
| `groupDelete` | 只有系統管理員・刪除 | `id` | 刪除群組（系統管理員）：id | `{"id":2}` |
| `wsGetSettings` | 只有系統管理員・查看 | — | 行事曆設定（系統管理員） | `{}` |
| `wsSaveSettings` | 只有系統管理員・新增 / 修改 | `googleCalSync` | Google 日曆同步開關（系統管理員）：googleCalSync = true / false | `{"googleCalSync":true}` |
| `generateRequirementDoc` | 案件管理・查看 | `caseId` `format` | 產生需求單檔案：caseId、format（html / pdf / docx），回傳檔案連結 | `{"caseId":"C2026-015","format":"pdf"}` |
| `generateEvaluationDoc` | 案件管理・新增 / 修改 | `caseId` `evaluationData` `format` | 產生評估單：caseId、evaluationData（評估報告頁產生的評估內容物件）、format（html / pdf / docx）。內容格式複雜，建議在網站「評估報告」頁製作 | `{"caseId":"C2026-015","evaluationData":"（評估報告頁的評估內容物件）","format":"pdf"}` |
| `generateQuoteDoc` | 產品與詢價・查看 | `format` `customerName` `items` `quoteType` `total` | 產生報價單：customerName、quoteType（客戶類型）、items = [{ name, quantity, unitPrice, subtotal }]、total（總計文字）、format（html / pdf / docx） | `{"customerName":"甲公司","quoteType":"一般使用者","items":[{"name":"AOI 檢測機","quantity":1,"unitPrice":350000,"subtotal":350000}],"total":"350,000","format":"pdf"}` |
| `getCustomers` | 客戶與行事曆・查看 | — | 全部客戶。每筆有 RowIndex（修改時用）、CompanyName、Contact、Phone、Email、Category、CustomerType、Level（1～8 級）、NextFollowUpDate、Tags… | `{}` |
| `addCustomer` | 客戶與行事曆・新增 / 修改 | `companyName` `fromProspect` `website` `contact` `phone` `email` `nextFollowUpDate` `category` `urgency` `notes` `hasTransacted` `lastTransactionDate` `nextFollowUpNote` `nextFollowUpTime` `companyPhone` `taxId` `address` `customerType` `level` `tags` | 新增客戶：companyName 必填；contact、phone、email、companyPhone、taxId、address、website、category（AOI同業資料 / 器材原廠 / 機構合作設備商 / 一般客戶）、customerType（設備商 / 一般使用者）、level、tags、notes、nextFollowUpDate（yyyy-MM-dd）、nextFollowUpNote 選填。新增前建議先用 prospectLookup 比對開發名單 | `{"companyName":"甲公司","contact":"陳經理","phone":"03-1234567","email":"chen@a.com","category":"一般客戶","customerType":"一般使用者","nextFollowUpDate":"2026-12-30","notes":"展覽認識"}` |
| `updateCustomer` | 客戶與行事曆・新增 / 修改 | `rowIndex` `companyName` `fields` `keepOldContact` `noLog` `logMethod` `logSummary` `caseId` | 修改客戶：rowIndex ＋ companyName（確認是同一家，對不上會拒絕）＋ fields（欄位用英文：Contact、Phone、Email、Category、CustomerType、Level、Tags、Notes、NextFollowUpDate…）。會自動記一筆修改紀錄；logSummary 可以補一句原因 | `{"rowIndex":12,"companyName":"甲公司","fields":{"Phone":"03-7654321"},"logSummary":"客戶換電話"}` |
| `saveFollowUp` | 客戶與行事曆・新增 / 修改 | `rowIndex` `companyName` `log` `fields` `keepOldContact` `caseId` | 記一次追蹤並改下次追蹤日：rowIndex、companyName（確認用）、log = { method（電話 / Email / 拜訪 / LINE…）, summary }、fields = { NextFollowUpDate, NextFollowUpNote }；caseId 選填 | `{"rowIndex":12,"companyName":"甲公司","fields":{"NextFollowUpDate":"2026-12-24","NextFollowUpNote":"寄報價"},"log":{"method":"電話","summary":"確認規格，下週寄報價"}}` |
| `deleteCustomer` | 客戶與行事曆・刪除 | `rowIndex` `companyName` `force` | 刪除客戶（刪除等級）：rowIndex、companyName（確認用）；有案件時要 force = true | `{"rowIndex":12,"companyName":"甲公司"}` |
| `customerLevel` | 客戶與行事曆・查看 | `companyName` | 查一間客戶目前的等級（1～8）與類型：companyName | `{"companyName":"甲公司"}` |
| `levelSummary` | 客戶與行事曆・查看 | — | 客戶分級統計（各等級幾家） | `{}` |
| `getCustomerContacts` | 客戶與行事曆・查看 | `companyName` | 客戶的其他聯絡窗口：companyName | `{"companyName":"甲公司"}` |
| `addCustomerContact` | 客戶與行事曆・新增 / 修改 | `companyName` `contactName` `phone` `email` `title` `notes` | 新增聯絡窗口：companyName、contactName 必填；phone、email、title（職稱）、notes | `{"companyName":"甲公司","contactName":"林工程師","phone":"0912-345678","email":"lin@a.com","title":"製程工程師"}` |
| `updateCustomerContact` | 客戶與行事曆・新增 / 修改 | `rowIndex` `expect` `fields` | 修改聯絡窗口：rowIndex ＋ fields（ContactName、Phone、Email、Title、Notes）＋ expect（原本的 { CompanyName, ContactName }，確認是同一筆） | `{"rowIndex":7,"fields":{"Phone":"0922-000111"},"expect":{"CompanyName":"甲公司","ContactName":"林工程師"}}` |
| `deleteCustomerContact` | 客戶與行事曆・刪除 | `rowIndex` `expect` | 刪除聯絡窗口（刪除等級）：rowIndex ＋ expect（同上） | `{"rowIndex":7,"expect":{"CompanyName":"甲公司","ContactName":"林工程師"}}` |
| `addContactLog` | 客戶與行事曆・新增 / 修改 | `companyName` `contact` `method` `summary` `salesperson` `caseId` | 新增聯繫紀錄（不改追蹤日；要改用 saveFollowUp）：companyName、method、summary 必填；contact、salesperson、caseId 選填 | `{"companyName":"甲公司","method":"電話","summary":"詢問交期","contact":"陳經理"}` |
| `getContactLogs` | 客戶與行事曆・查看 | `date` `companyName` | 聯繫紀錄（新的在前）：date（yyyy-MM-dd，只看這天）、companyName（只看這家）都可省略 | `{"companyName":"甲公司"}` |
| `updateContactLog` | 客戶與行事曆・新增 / 修改 | `rowIndex` `expect` `fields` | 修改聯繫紀錄：rowIndex ＋ fields（Contact、Method、Summary、CaseID）＋ expect（原本的 { CompanyName, Date }） | `{"rowIndex":30,"fields":{"Summary":"詢問交期與價格"},"expect":{"CompanyName":"甲公司","Date":"2026-12-20"}}` |
| `deleteContactLog` | 客戶與行事曆・刪除 | `rowIndex` `expect` | 刪除聯繫紀錄（刪除等級）：rowIndex ＋ expect（同上） | `{"rowIndex":30,"expect":{"CompanyName":"甲公司","Date":"2026-12-20"}}` |

## BOT 設定：客服機器人、員工助理、知識庫、名片

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `bot` | 不用登入（另有金鑰） | `secret` `op` `lineUserId` `botUrl` `code` `label` `displayName` `text` `fileBase64` `fileName` `mimeType` `title` `audience` `tags` `after` `limit` `ip` `turns` `askedContact` `gate` `images` `refs` `topic` `visitId` `page` `ref` `name` `company` `phone` `email` `note` `source` `call` `params` `data` `pictureUrl` `ops` `kind` `cards` | 機器人伺服器專用（用 Bot 金鑰，不是 API 金鑰） | — |
| `botGetSettings` | BOT 設定・查看 | — | BOT 設定全部內容（客服、一般、搜尋、小機器人、通知） | `{}` |
| `botSaveSettings` | BOT 設定・新增 / 修改 | `cs` `robot` `notify` `groundCheck` `search` `general` | 儲存 BOT 設定：cs（客服）、general、search、robot（官網小機器人）、notify、groundCheck，各是一個物件，有帶的那區整區覆蓋——一定要先 botGetSettings 讀出來、只改要改的欄位，再把整區原樣送回（欄位名稱照讀出來的） | `{"cs":"（botGetSettings 回傳的 cs 整個物件，改好後送回）"}` |
| `botSaveAi` | BOT 設定・新增 / 修改 | `models` `maxRounds` | 儲存 AI 模型清單（依順序備援，最多 8 組，整份覆蓋）：models = [{ name, provider（gemini / openai / claude…）, models（模型名稱陣列）, keys（[{ keep: 0 }] 沿用這組原本第 0 支金鑰，或 [{ key: "新金鑰" }]）, uses（用在哪些功能，["all"] = 整個系統） }]、maxRounds（1～12）。沒有金鑰的組會被略過。會影響全部 AI 功能，請先 botGetSettings 讀出來再改 | `{"models":[{"name":"主要","provider":"gemini","models":["gemini-2.5-flash"],"keys":[{"keep":0}],"uses":["all"]}],"maxRounds":6}` |
| `botTestAi` | BOT 設定・新增 / 修改 | `index` | 用目前存的第 index 組 AI（從 0 開始）測試：每個模型 × 每支金鑰各發一句話（金鑰不會出現在回傳） | `{"index":0}` |
| `botKbList` | BOT 設定・查看 | — | 知識庫全部項目：ID、Type（faq 常見問答 / doc 文件段落）、Title、Question、Content、BigCategory、Topic、Audience（cs 對外客服 / staff 員工助理）、IsActive、Source | `{}` |
| `botKbSave` | BOT 設定・新增 / 修改 | `type` `content` `question` `title` `rowIndex` `id` `tags` `source` `isActive` `bigCategory` `topic` `notes` `audience` `images` | 新增 / 修改一筆知識（直接生效，不經投稿核准；一般請用 kbSubmit 投稿）：type = faq（question ＋ content 回答）/ doc（title ＋ content）；bigCategory、topic、tags、audience（["staff"] 或 ["cs","staff"]）、isActive、images = [{ id: 上傳圖片回傳的 id, caption: 圖片說明（60 字內，機器人靠它判斷何時傳圖）}]，最多 6 張，id 不對的會被丟掉；修改時帶 id（沒帶 images 就不動原本的圖） | `{"type":"faq","question":"遠心鏡頭的工作距離多少？","content":"依型號 65～110mm…","bigCategory":"鏡頭","topic":"遠心鏡頭","audience":["staff"],"isActive":true}` |
| `botKbImport` | BOT 設定・新增 / 修改 | `rows` `bigCategory` `topic` `notes` `audience` | 一次匯入多段文件（直接生效）：rows = [{ title, content, source, tags }]，bigCategory、topic、audience 套用到全部 | `{"rows":[{"title":"倍率","content":"…","source":"遠心鏡頭手冊"}],"bigCategory":"鏡頭","topic":"遠心鏡頭","audience":["staff"]}` |
| `botKbDelete` | BOT 設定・刪除 | `ids` `source` | 刪除知識庫項目（刪除等級）：ids = ID 陣列；或 source = 整份文件（同一個來源名稱的全部段落） | `{"ids":[101,102]}` |
| `botKbSetAudience` | BOT 設定・新增 / 修改 | `ids` `audience` | 批次設定知識「誰看得到」：ids、audience（["cs"] 對外客服 / ["staff"] 員工助理 / 兩個都要）。待審核投稿的段落只有系統管理員能改 | `{"ids":[101,102],"audience":["staff"]}` |
| `botKbDocSave` | BOT 設定・新增 / 修改 | `title` `key` `chunks` `chunkSize` `tags` `isActive` `bigCategory` `topic` `notes` `audience` `images` `submitId` `uploadedBy` | 儲存一份文件（新增或整份重建，直接生效）：title、chunks = [{ title(小標), content }]；key = 既有文件代號（編輯時帶，舊段落整份換掉）；bigCategory、topic、tags、audience、isActive、images = [{ id: 上傳圖片回傳的 id, caption: 圖片說明（60 字內，機器人靠它判斷何時傳圖）}]，最多 6 張，id 不對的會被丟掉（掛在每一段上） | `{"title":"遠心鏡頭選型","chunks":[{"title":"倍率","content":"…"},{"title":"工作距離","content":"…"}],"bigCategory":"鏡頭","topic":"遠心鏡頭","audience":["staff"]}` |
| `botKbAiSplit` | BOT 設定・新增 / 修改 | `text` `target` `profile` `model` | 讓 AI 把長文切段（不改原文，不寫入）：text、target（每段大約幾字）；profile 用哪組 AI（空白 = 系統那組）、model 指定模型。回傳 chunks = [{ text, title }]，再用 botKbDocSave 或 kbSubmit 存 | `{"text":"（整份文件文字）","target":500}` |
| `botGenKey` | BOT 設定・新增 / 修改（不開放 API 金鑰） | `role` | 產生 Bot 金鑰（不開放 API 金鑰） | — |
| `botRevealKey` | BOT 設定・新增 / 修改（不開放 API 金鑰） | `role` | 看 Bot 金鑰（不開放 API 金鑰） | — |
| `botConversations` | BOT 設定・查看 | — | 客服機器人的對話列表：依客人分組，每位有 userId、來源（LINE / 網站）、最後一句、時間、是否小編接手中 | `{}` |
| `botThread` | BOT 設定・查看 | `userId` | 一位客人的完整對話：userId（botConversations 拿） | `{"userId":"（botConversations 的 userId）"}` |
| `botHumanReply` | BOT 設定・新增 / 修改 | `userId` `text` | 小編在後台回覆網站訪客（存成真人訊息，訪客視窗會看到；LINE 客人不能用，要到 LINE 官方帳號後台回）：userId、text。送出前請先讓使用者確認內容 | `{"userId":"（botConversations 的 userId）","text":"您好，我是業務小王，稍後寄型錄給您"}` |
| `botResume` | BOT 設定・新增 / 修改 | `userId` | 小編接手結束，恢復機器人回覆這位客人：userId | `{"userId":"（botConversations 的 userId）"}` |
| `botTestToken` | BOT 設定・新增 / 修改 | — | 後台「測試聊天」用的 5 分鐘權杖（網站內部用） | `{}` |
| `botCsTest` | 登入就能用（個人）・新增 / 修改 | `reset` `text` | 測試對外客服（任何登入帳號都能用，回答跟官網客人看到的一樣：只用對外〔audience 含 cs〕的知識；不通知同事、不留對話紀錄）：text = 客人會問的問題（1000 字內）；reset = true 清掉測試對話重來。回傳 reply（客服的回答）、choices（建議選項）、handoff（這句會轉給專人時有值，測試不會真的通知）。投稿要等系統管理員核准才會被用到；只給員工助理〔["staff"]〕的知識客服不會用，請改用 botAssist 測 | `{"text":"遠心鏡頭 0.5X 的工作距離是多少？"}` |
| `botClear` | BOT 設定・刪除 | `options` `dryRun` | 清除對話資料（系統管理員；刪除等級）：options = { messages（對話紀錄）, history（短期記憶）, pauses（接手中全部恢復）, memos（首頁通知）, target（只清某位客人的 userId） }；dryRun = true 只統計不刪 | `{"options":{"history":true},"dryRun":true}` |
| `botCsPreview` | BOT 設定・查看 | — | 預覽客服機器人「現在實際看得到」的資料：各來源筆數、產品範例，以及永遠看不到的內部資料 | `{}` |
| `botKbEmbed` | BOT 設定・新增 / 修改 | `force` `offset` | 為還沒有向量的知識庫項目算向量（每次最多 40 筆）：重複呼叫直到回傳 done；force = true 全部重算（照回傳的 offset 分批） | `{"force":false}` |
| `botKbImageUpload` | BOT 設定・新增 / 修改 | `mimeType` `base64` `filename` | 上傳一張知識庫圖片（先縮到 1600px 以內，上限 8MB）：filename、mimeType（image/jpeg、image/png、image/webp、image/gif）、base64（不含 data: 前綴）。存到 Google 雲端硬碟「AOI機器人圖片」資料夾，回傳 { id, name }：組成 { id, caption } 放進 botKbSave／botKbDocSave 的 images | `{"filename":"架構圖.png","mimeType":"image/png","base64":"iVBORw0…"}` |
| `botLeads` | BOT 設定・查看 | — | 客人在客服機器人留下的聯繫資料（姓名、公司、電話、Email、需求） | `{}` |
| `botLeadDelete` | BOT 設定・刪除 | `ids` | 刪除聯繫名單（刪除等級）：ids | `{"ids":[5]}` |
| `botAlerts` | BOT 設定・查看 | — | 待回覆提醒（客人要找真人、留了聯繫資料、機器人答不出來…），每筆有 type、id | `{}` |
| `botAlertAck` | BOT 設定・新增 / 修改 | `type` `id` | 標記提醒已處理：type、id（照 botAlerts 回傳的） | `{"type":"csHandoff","id":"（botConversations 的 userId）"}` |
| `botSendForm` | BOT 設定・新增 / 修改 | `userId` `kind` | 發表單給網站訪客填：userId、kind = lead（基本資料）/ camera（找相機）/ lens（找鏡頭） | `{"userId":"（botConversations 的 userId）","kind":"lead"}` |
| `botVisits` | BOT 設定・查看 | `days` | 網站流量：每天訪客數 / 瀏覽次數 / 平均停留、最常瀏覽的頁面、最近的訪問：days 看幾天 | `{"days":30}` |
| `botTakeover` | BOT 設定・新增 / 修改 | `userId` | 把某位客人轉真人（小編接手，機器人暫停回這位客人）：userId | `{"userId":"（botConversations 的 userId）"}` |
| `botNotifyTest` | BOT 設定・新增 / 修改 | — | 測試 LINE 通知系統管理員 | `{}` |
| `getNameCards` | 客戶與行事曆・查看 | — | 我的名片收件匣（LINE 傳名片辨識出來的） | `{}` |
| `cardCompanies` | 客戶與行事曆・查看 | `company` `q` | 名片依公司歸戶：company（只看這家）或 q（關鍵字），回傳每家公司名片上的寫法、是否已是客戶 / 開發名單 | `{"q":"光電"}` |
| `cardUpdate` | 客戶與行事曆・新增 / 修改 | `id` `fields` | 修正名片辨識錯的欄位（只改名片，不動客戶資料）：id、fields = { name, title, company, phone, companyPhone, fax, email, address, taxId, website, note }（小寫開頭） | `{"id":21,"fields":{"company":"甲光電股份有限公司"}}` |
| `cardToCustomer` | 客戶與行事曆・新增 / 修改 | `id` `company` `category` `customerType` `fromProspect` | 名片登入成客戶：公司還不是客戶就新增客戶，已經是客戶就新增聯絡窗口。id、company（要用的公司名稱）、category、customerType | `{"id":21,"company":"甲光電股份有限公司","category":"一般客戶","customerType":"一般使用者"}` |
| `cardToProspect` | 開發名單・新增 / 修改 | `id` `company` `customerType` `unhide` | 名片加入開發名單：id、company、customerType；公司在隱藏名單時要 unhide = true 才會恢復 | `{"id":21,"company":"甲光電股份有限公司","customerType":"設備商"}` |
| `cardDelete` | 客戶與行事曆・新增 / 修改 | `id` | 刪除一張自己的名片：id | `{"id":21}` |
| `botGetStaff` | BOT 設定・查看 | — | 員工助理設定、成員與長期記憶 | `{}` |
| `botSaveStaff` | BOT 設定・新增 / 修改 | `config` | 儲存員工助理設定：config（整份覆蓋，一定要先 botGetStaff 讀出來，只改要改的欄位再整份送回） | `{"config":"（botGetStaff 回傳的設定物件，改好後送回）"}` |
| `botMemberSave` | BOT 設定・新增 / 修改 | `lineUserId` `status` `role` `perms` `linkedUsername` `note` `pushDaily` | 儲存員工助理成員：lineUserId 必填；status、role、perms、linkedUsername（對應的網站帳號）、note、pushDaily（每天早報）；沒帶的欄位不改 | `{"lineUserId":"U1234…","linkedUsername":"amy","pushDaily":true}` |
| `botMemberRemove` | BOT 設定・刪除 | `lineUserId` | 移除員工助理成員（刪除等級）：lineUserId | `{"lineUserId":"U1234…"}` |
| `botMemorySave` | BOT 設定・新增 / 修改 | `data` | 新增 / 修改員工助理的長期記憶：data = { mode（add 新增，預設 / update 修改時帶 id）, content（300 字內）, scope（user 只有自己，預設 / all 全公司，要 BOT 設定編輯權）, category, importance（1～5） } | `{"data":{"mode":"add","content":"甲公司偏好 Email 聯絡","scope":"user","importance":3}}` |
| `botMemoryDelete` | BOT 設定・刪除 | `ids` | 刪除員工助理的長期記憶（刪除等級）：ids | `{"ids":[3]}` |
| `botPushNow` | BOT 設定・新增 / 修改 | — | 馬上請機器人伺服器推播一次早報給勾選的成員（測試用） | `{}` |
| `botAssistInfo` | 登入就能用（個人）・查看 | — | 網站智能助理的狀態 | `{}` |
| `botAssist` | 登入就能用（個人）・新增 / 修改 | `text` `confirm` `reset` | 問員工助理（用你的帳號權限、先查公司知識庫再回答，可以請它附資料來源）：text = 問題；它提議寫入時，回傳會要求確認，同意就再送一次 confirm = true；reset = true 清掉對話重來 | `{"text":"遠心鏡頭 0.5X 的工作距離是多少？請附資料來源"}` |

## 文案製作

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `copyGetData` | 文案製作・查看 | — | 文案製作全部資料（文案、素材、風格、模型） | `{}` |
| `copySavePost` | 文案製作・新增 / 修改 | `post` `id` | 儲存一篇文案：post = { platform, topic, content, tone, marketing（行銷目標）, event（活動資訊）, keywords, note, status, scheduled }；修改時帶 id | `{"post":{"platform":"FB","topic":"新品上市","content":"…","tone":"親切"}}` |
| `copySetLiked` | 文案製作・新增 / 修改 | `id` `liked` | 標記喜歡的文案（AI 會學這種風格）：id、liked | `{"id":9,"liked":true}` |
| `copyDeletePost` | 文案製作・刪除 | `id` | 刪除文案（刪除等級）：id | `{"id":9}` |
| `copyGenerate` | 文案製作・新增 / 修改 | `prompt` | 把組好的提示詞送給系統的 AI 產生文案：prompt。回傳文字與用到的模型 | `{"prompt":"幫我寫一篇 FB 貼文，主題：…"}` |
| `copySaveLib` | 文案製作・新增 / 修改 | `item` `id` | 儲存素材：item = { kind（prompt 人設 / style 風格 / ending 結尾）, name, text（內容）, platform, enabled }；修改時帶 id | `{"item":{"kind":"ending","name":"官網結尾","text":"更多資訊請洽…","enabled":true}}` |
| `copyToggleLib` | 文案製作・新增 / 修改 | `id` `enabled` | 啟用 / 停用素材：id、enabled | `{"id":4,"enabled":false}` |
| `copyDeleteLib` | 文案製作・刪除 | `id` | 刪除素材（刪除等級）：id | `{"id":4}` |
| `copyImport` | 文案製作・新增 / 修改 | `json` | 匯入發文助手的檔案：json = settings.json 或 data.json 的內容（字串） | `{"json":"{\"prompts\":[]}"}` |
| `copySaveStyle` | 文案製作・新增 / 修改 | `profile` `enabled` | AI 學習風格設定：profile（風格指南文字）、enabled | `{"profile":"口語、短句、多用條列","enabled":true}` |
| `copySaveModels` | 文案製作・新增 / 修改 | `models` | 文案專用 AI 模型清單：models（格式同 botSaveAi） | `{"models":[]}` |
| `copyTestModel` | 文案製作・新增 / 修改 | `index` | 測試文案專用的第 index 組 AI | `{"index":0}` |

## 開發名單（陌生開發、開發信）

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `prospectStatus` | 開發名單・查看 | — | 開發名單庫狀態：總筆數、開發狀態選項、產業分類、上次匯入 | `{}` |
| `prospectQuery` | 開發名單・查看 | `size` `page` `q` `has` `assigned` `site` `follow` `dueBy` `hidden` `ptypes` `tags` `imps` `sources` `cities` `cats` `stages` | 查開發名單（分頁）：q 關鍵字（空白分隔，最多 6 個）、stages（開發狀態陣列：未處理 / 開發中 / 已聯絡 / 有興趣 / 無意願 / 已轉客戶…）、sources（來源）、cities（縣市）、tags（自訂分類）、ptypes（D 設備商 / U 一般使用者 / N 未分類）、has（要有的聯絡方式：P 電話 E Email W 網站，可組合如 "EW"）、assigned（me 我負責的 / none 沒人負責）、follow（due 該追蹤了 / planned 已排定 / none 沒排）、hidden（only 只看隱藏的）、page（從 1 開始）、size（10～100，預設 30）。每筆有 Key（之後修改、寄信用）、Name、Phone、Email、Website、Stage、Type…；facets 是各篩選條件的筆數 | `{"q":"自動化","stages":["未處理"],"cities":["新竹市"],"has":"E","page":1,"size":50}` |
| `prospectExport` | 開發名單・查看 | `q` `has` `assigned` `site` `follow` `dueBy` `hidden` `ptypes` `tags` `imps` `sources` `cities` `cats` `stages` | 匯出符合篩選的開發名單（最多 5000 筆，篩選參數同 prospectQuery，不分頁） | `{"stages":["有興趣"]}` |
| `prospectUpdate` | 開發名單・新增 / 修改 | `fields` `key` `row` | 修改一筆開發名單：key（prospectQuery 的 Key）＋ fields，可改的欄位：Stage、Notes、Website、Phone、Email、Contact、Contacts、Tags、NextFollowUp（yyyy-MM-dd）、Type（設備商 / 一般使用者）、AssignedTo、Optout（拒絕聯絡） | `{"key":"（prospectQuery 的 Key）","fields":{"Stage":"已聯絡","NextFollowUp":"2026-12-28","Notes":"對方要型錄"}}` |
| `prospectBulk` | 開發名單・新增 / 修改 | `set` `keys` `filter` | 一次改很多筆：keys（Key 陣列，最多 3000）或 filter（篩選條件，同 prospectQuery，改符合的全部）；set = { Stage, AssignedTo（帳號，"me" = 自己）, Optout, Hidden, Type, TagsAdd, TagsRemove } | `{"keys":["（Key1）","（Key2）"],"set":{"Stage":"開發中","TagsAdd":["2026 展覽"]}}` |
| `prospectImport` | 開發名單・新增 / 修改 | `rows` `source` `update` `tags` | 匯入開發名單：source 必填（來源名稱，例如「2026 自動化展」）；rows = [{ Name（必填）, TaxId, Address, Phone, Email, Website, Contact, Products, Category, Type（設備商 / 一般使用者）, Notes }]，一次最多 3000 筆。只新增，已存在的只補空白欄位、不覆蓋；tags 套用到全部。匯入前請先 prospectImportCheck | `{"source":"2026 自動化展","tags":"展覽","rows":[{"Name":"甲公司","Website":"https://a.com","Phone":"02-1234-5678","Email":"info@a.com","Type":"設備商"}]}` |
| `prospectEnrichPlan` | 開發名單・新增 / 修改 | `onlyNew` `limit` `keys` `filter` | 規劃要上網補資料的公司：keys 或 filter；onlyNew（預設 true 只查還沒查過的）、limit。回傳要查的清單，再分批送 prospectEnrich | `{"filter":{"stages":["未處理"]},"onlyNew":true,"limit":30}` |
| `prospectEnrich` | 開發名單・新增 / 修改 | `items` `mail` | 實際上網查一小批公司的官網、電話、Email（每次 3 家左右）：items = prospectEnrichPlan 回傳的項目；沒處理完的在 remaining，再送一次 | `{"items":[{"key":"（Key）","row":25,"name":"甲公司"}]}` |
| `prospectLogs` | 開發名單・查看 | `key` | 一家公司的開發聯繫紀錄（新的在前）：key | `{"key":"（Key）"}` |
| `workAgenda` | 客戶與行事曆・查看 | `days` `logsOnly` `reportDate` | 今日工作：要追蹤的開發名單、客戶追蹤、聯繫紀錄。days = 0（今天與逾期，預設）/ 7（7 天內）/ "all"；reportDate（yyyy-MM-dd）看那天的工作日報 | `{"days":0}` |
| `prospectImportCheck` | 開發名單・新增 / 修改 | `rows` | 匯入前檢查，不寫入：rows（同 prospectImport）。回傳每筆是 新的 / 已在名單 / 已是客戶 / 這批重複，比對統編、名稱與官網網域 | `{"rows":[{"Name":"甲公司","Website":"https://a.com"}]}` |
| `prospectLogAdd` | 開發名單・新增 / 修改 | `key` `method` `content` `nextFollowUp` `stage` `row` | 新增一筆開發聯繫紀錄：key、method（電話 / Email / 拜訪 / LINE / 展覽 / 其他）、content 必填；nextFollowUp（yyyy-MM-dd）、stage 有給才改。還沒負責業務的話，記錄的人自動成為負責人 | `{"key":"（Key）","method":"電話","content":"總機轉採購，請寄型錄","nextFollowUp":"2026-12-30","stage":"已聯絡"}` |
| `prospectClear` | 只有系統管理員・刪除（不開放 API 金鑰） | `confirm` | 清空整個開發名單庫（系統管理員；不開放 API 金鑰） | — |
| `prospectMailCfg` | 開發名單・查看 | — | 開發信寄信設定（寄件人、簽名、附件清單、每日上限） | `{}` |
| `prospectMailCfgSave` | 只有系統管理員・新增 / 修改 | `cfg` | 修改開發信寄信設定（系統管理員）：cfg（整份，一定要先 prospectMailCfg 讀出來，只改要改的欄位再整份送回） | `{"cfg":"（prospectMailCfg 回傳的設定物件，改好後送回）"}` |
| `prospectMailPreview` | 開發名單・新增 / 修改 | `key` `row` `tpl` `regen` `prevBody` `extra` | 預覽一家的開發信（不寄）：key；regen = true 用 AI 重寫、extra 額外交代、tpl 指定款式 | `{"key":"（Key）","regen":false}` |
| `prospectMailSend` | 開發名單・新增 / 修改 | `key` `to` `subject` `body` `row` `draftOnly` `test` `attachKey` `noAttach` `tpl` `testTo` | 寄一家的開發信：key、to、subject、body；attachKey 附件（auto 依類型 / none / 附件代號）；draftOnly = true 只存 Gmail 草稿；test = true 寄測試信給自己（testTo 指定收件人）。寄信前請先讓使用者確認 | `{"key":"（Key）","to":"info@a.com","subject":"AOI 自動光學檢測方案介紹","body":"…","attachKey":"auto","draftOnly":true}` |
| `prospectMailBulk` | 開發名單・新增 / 修改 | `keys` `attachKey` `resend` `dryRun` | 批次寄開發信（每家寄自己存好的主旨與內容）：keys（最多 100 家）、attachKey（auto 依類型自動帶附件 / none / 附件代號）。一定先用 dryRun = true 統計（可寄、已寄過、拒絕聯絡、沒信箱、沒信件內容各幾家）給使用者確認，再拿掉 dryRun 寄；resend = true 才會重寄已寄過的（第二階段重寄：只寄給開發狀態還是未處理 / 開發中的，已聯絡、有興趣、無意願等已經往後走的一律略過） | `{"keys":["（Key1）","（Key2）"],"attachKey":"auto","dryRun":true}` |
| `prospectMailRewrite` | 開發名單・新增 / 修改 | `plan` `keys` `extra` `tpl` `since` `filter` | 用 AI 重寫開發信並存起來（不寄）：keys、extra（這次額外交代）、tpl（款式）；plan = true 先回傳會重寫哪些 | `{"keys":["（Key1）"],"extra":"主旨加上「AOI」","plan":true}` |
| `prospectToCustomer` | 開發名單・新增 / 修改 | `key` `row` `category` `customerType` `level` | 開發名單轉客戶：key；category、customerType、level 選填。客戶管理還沒有這家就新增，已經有就只標記已轉客戶 | `{"key":"（Key）","category":"一般客戶","customerType":"一般使用者"}` |
| `prospectDelete` | 開發名單・刪除 | `keys` `all` `filter` | 刪除開發名單（刪除等級，連同聯繫紀錄）：keys，或 all = true ＋ filter 刪除符合篩選的全部。不想再出現請改用 prospectBulk 的 Hidden | `{"keys":["（Key1）"]}` |
| `prospectLookup` | 客戶與行事曆・查看 | `name` `taxId` | 新增客戶前比對：開發名單（含隱藏）裡有沒有這家：name 或 taxId | `{"name":"甲公司"}` |
| `prospectRename` | 開發名單・新增 / 修改 | `field` `from` `to` | 改來源或分類名稱：field = Source（來源）或 Tags（自訂分類）、from → to（分類改成空白 = 移除） | `{"field":"Source","from":"展覽","to":"2026 自動化展"}` |
| `prospectMailSamples` | 開發名單・查看 | — | 業務改過的開發信範例（AI 會學） | `{}` |
| `prospectMailSampleDelete` | 開發名單・新增 / 修改 | `id` | 刪掉不想讓 AI 學的範例：id | `{"id":3}` |
| `claudeApi` | 不用登入（另有金鑰） | `secret` `op` `rows` `type` `noMail` `offset` `limit` `source` `items` `q` `jobId` `status` `message` `result` `mails` `lastRead` | 本機 / 雲端 Claude 專用（用 Claude 專用金鑰，不是 API 金鑰） | — |

## 案件進度與草稿助手

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `caseNotesGet` | 案件管理・查看 | `caseId` | 案件的進度紀錄、目前狀況、草稿：caseId | `{"caseId":"C2026-015"}` |
| `caseProgressAdd` | 案件管理・新增 / 修改 | `caseId` `equipment` `customer` `software` `summarize` | 新增案件進度：caseId；equipment（設備商那邊的進度）、customer（客戶那邊）、software（軟體）至少填一項；summarize = true 順便用 AI 更新目前狀況 | `{"caseId":"C2026-015","customer":"客戶確認樣品結果 OK","summarize":true}` |
| `caseSummaryRefresh` | 案件管理・新增 / 修改 | `caseId` | 用 AI 重新整理案件目前狀況：caseId | `{"caseId":"C2026-015"}` |
| `caseDraft` | 案件管理・新增 / 修改 | `caseId` `target` `format` `request` `options` `extra` | 依案件狀況寫訊息草稿（不會送出）：caseId、target = equipment（給設備商）/ customer（給客戶）、format = line / email、request（要寫什麼） | `{"caseId":"C2026-015","target":"customer","format":"email","request":"通知樣品測試結果並約下次會議"}` |

## 雲端工作

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `cloudJobs` | 客戶與行事曆・查看 | — | 雲端工作清單與狀態 | `{}` |
| `cloudJobStart` | 客戶與行事曆・新增 / 修改 | `kind` `params` | 送出雲端工作：kind = prospect（撈潛在客戶：params = { type 設備商 / 一般使用者, keyword, region, count 1～30, extra }）/ price（讀價格信：params = { since yyyy-MM-dd }） | `{"kind":"prospect","params":{"type":"設備商","keyword":"自動化設備","region":"桃園","count":10}}` |
| `cloudCfgSave` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `clear` `fireUrl` | 雲端觸發設定（系統管理員；不開放 API 金鑰） | — |
| `cloudPrices` | 產品與詢價・查看 | — | 雲端讀到、待確認的價格 | `{}` |
| `cloudPriceConfirm` | 產品與詢價・新增 / 修改 | `ids` `categories` | 確認寫入待確認價格：ids；categories = { id: 產品分類 } 新產品要用的分類 | `{"ids":[4,5],"categories":{"4":"鏡頭"}}` |
| `cloudPriceSkip` | 產品與詢價・新增 / 修改 | `ids` | 略過待確認價格：ids | `{"ids":[6]}` |

## 知識投稿（訓練機器人）

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `kbApi` | 不用登入（另有金鑰） | `op` `code` `label` `text` `fileBase64` `fileName` `mimeType` `title` `audience` `tags` `chunks` `bigCategory` `topic` `notes` `images` | 知識投稿專用（用投稿金鑰 kt_，只能新增） | — |
| `kbTrainInfo` | 登入就能用（個人）・查看 | — | 投稿頁資料：我的投稿（狀態：待審核 / 已生效 / 退回）、管理員預設 | `{}` |
| `kbExtract` | 登入就能用（個人）・新增 / 修改 | `fileBase64` `fileName` `mimeType` | 把檔案轉成文字（不投稿，讓你先檢查）：fileBase64、fileName、mimeType（PDF、Word、文字檔） | `{"fileBase64":"JVBERi0…","fileName":"手冊.pdf","mimeType":"application/pdf"}` |
| `kbAiSplit` | 登入就能用（個人）・新增 / 修改 | `text` `target` | 讓 AI 切段（不寫入）：text、target（每段大約幾字） | `{"text":"（整份文字）","target":500}` |
| `kbImageUpload` | 登入就能用（個人）・新增 / 修改 | `mimeType` `base64` `filename` | 投稿用圖片上傳（每張圖呼叫一次，要先於 kbSubmit）：filename、mimeType（image/jpeg、image/png、image/webp、image/gif）、base64（圖片原檔的 base64，不含 data:image/…;base64, 前綴；先縮到 1600px 以內，上限 8MB）。圖片存到公司 Google 雲端硬碟「AOI機器人圖片」資料夾（知道連結的人可檢視）。回傳 { id, name }：把 id 和圖片說明組成 { id, caption } 放進 kbSubmit 的 images。系統管理員沒開放投稿附圖時回失敗 | `{"filename":"示意圖.png","mimeType":"image/png","base64":"iVBORw0…"}` |
| `kbBindCode` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `username` | 產生投稿綁定碼（LINE／外部工具綁定投稿用；不開放 API 金鑰） | — |
| `kbUnbind` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `id` | 解除投稿綁定（不開放 API 金鑰） | — |
| `kbSubmit` | 登入就能用（個人）・新增 / 修改 | `text` `fileBase64` `fileName` `mimeType` `title` `audience` `tags` `chunks` `bigCategory` `topic` `notes` `images` | 投稿到機器人知識庫（一律等系統管理員核准才生效；成功回傳 receipt 收據碼，之後用 kbSubStatus 查審核結果）：title 必填；內容三選一：chunks = [{ title, content }]（自己切好段，最推薦）/ text（整份文字，系統切段）/ fileBase64 ＋ fileName ＋ mimeType；audience = ["staff"]（員工助理，內部資料）或 ["cs","staff"]（對外客服也能用）；bigCategory、topic（先用 botKbList 看既有名稱沿用）、tags（字串，多個用逗號分隔，200 字內）、notes（備註，300 字內）；images = [{ id: 上傳圖片回傳的 id, caption: 圖片說明（60 字內，機器人靠它判斷何時傳圖）}]，最多 6 張，id 不對的會被丟掉（圖片先用 kbImageUpload 一張一張上傳拿 id；文件型的投稿，圖片會掛在每一段上） | `{"title":"遠心鏡頭選型 FAQ","audience":["staff"],"bigCategory":"鏡頭","topic":"遠心鏡頭","tags":"遠心鏡頭,選型","chunks":[{"title":"倍率","content":"…"},{"title":"工作距離","content":"…"}],"images":[{"id":"（kbImageUpload 回傳的 id）","caption":"遠心鏡頭工作距離示意圖"}]}` |
| `kbSubChunks` | 登入就能用（個人）・查看 | `id` | 看一份投稿切成哪些段、各段被客服引用過幾次：id（kbTrainInfo 的投稿編號） | `{"id":15}` |
| `kbSubStatus` | 登入就能用（個人）・查看 | `receipts` `receipt` | 用收據碼查投稿審核結果（kbSubmit 成功時回傳 receipt，例如 KS-1A2B3C4D5E6F，請存起來）：receipt = 一組，或 receipts = 收據碼陣列（最多 50）。每組回 found、status（pending 待審核 / active 生效中 / rejected 已退回 / off 已停用 / deleted 已刪除 / error 失敗）、statusText、reviewed（系統管理員處理過了）、approved（生效中，機器人查得到）、reviewedAt、note（退回或失敗原因）。只查得到自己的投稿；查不到或不是自己的回 found = false | `{"receipts":["KS-1A2B3C4D5E6F","KS-7A8B9C0D1E2F"]}` |
| `kbSubAdmin` | BOT 設定・查看 | — | 投稿管理清單（BOT 設定權限） | `{}` |
| `kbSubReview` | BOT 設定・新增 / 修改 | `act` `id` `note` `audience` | 審核投稿：id、act = approve 通過 / on 重新啟用 / off 停用 / reject 退回（段落刪掉，note 寫原因）/ audience 改給誰用（帶 audience）。通過、啟用、改對象只有系統管理員 | `{"id":15,"act":"reject","note":"內容重複"}` |
| `kbTrainCfgSave` | BOT 設定・新增 / 修改 | `codeDays` `chunkSize` `splitMode` `bigCategory` `allowAi` `allowImages` `defaultAudience` | 投稿頁預設（BOT 設定權限）：codeDays、chunkSize、splitMode、bigCategory、allowAi、allowImages、defaultAudience（審核一律開啟，不能關） | `{"chunkSize":500,"defaultAudience":["staff"]}` |
| `kbSubDelete` | BOT 設定・刪除 | `id` | 整份刪除投稿（連段落與向量；只有系統管理員）：id | `{"id":15}` |

## API 金鑰、發文管理、案例分享

| 動作 | 權限 | 參數（body 欄位） | 說明 | 範例 |
|---|---|---|---|---|
| `apiKeyInfo` | 登入就能用（個人）・查看 | — | 我的 API 金鑰狀態（末 4 碼、範圍、最後使用時間）、API 網址、帳號的 API 權限 | `{}` |
| `apiKeyCreate` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `scope` | 產生 / 換新我的 API 金鑰（只能登入網站操作） | — |
| `apiKeyRevoke` | 登入就能用（個人）・新增 / 修改（不開放 API 金鑰） | `username` | 停用 API 金鑰（只能登入網站操作） | — |
| `apiCatalog` | 登入就能用（個人）・查看 | `onlyAllowed` | AI 第一步先呼叫：回傳呼叫說明（guide）與全部動作，每個有 desc（做什麼、參數怎麼填）、example（參數範例）、allowed（這把金鑰能不能用）、why（不能用的原因）。onlyAllowed = true 只回能用的 | `{"onlyAllowed":true}` |
| `apiAccessSave` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `username` `access` | 系統管理員設定某個帳號的 API 權限（不開放 API 金鑰） | — |
| `postGetAll` | 發文管理・查看 | — | 我的發文管理：網站按鈕、文章、共同設定 | `{}` |
| `postBrief` | 發文管理・查看 | — | 寫文章前先呼叫：回傳 prompt（完整寫作指示：共同內容、結尾詞、SEO / GEO / AEO 規則、還沒內容的預計主題清單、回傳格式） | `{}` |
| `postSave` | 發文管理・新增 / 修改 | `post` | 新增 / 修改一篇文章：post = { id（修改時帶）, topic, title, content, status（idea 主題 / draft 草稿 / scheduled 已排定，要 planAt "yyyy-MM-dd HH:mm"）, sites（網站按鈕 id 陣列）, keywords, metaTitle, metaDesc, slug, geoNotes, faq: [{ q, a }], notes }。API 不能設 posted | `{"post":{"topic":"FAU 光纖端面檢測","title":"…","content":"…","status":"draft"}}` |
| `postSaveMany` | 發文管理・新增 / 修改 | `posts` | 一次存多篇（最多 50）：posts = [post…]（格式同 postSave），每篇各自回報成功或失敗 | `{"posts":[{"id":12,"title":"…","content":"…","status":"scheduled","planAt":"2026-12-28 10:00","sites":[1]}]}` |
| `postDelete` | 發文管理・新增 / 修改 | `id` | 刪除自己的一篇：id | `{"id":12}` |
| `postSiteSave` | 發文管理・新增 / 修改 | `name` `url` `id` `sort` | 新增 / 修改發文網站按鈕：name、url、sort；修改時帶 id | `{"name":"公司部落格","url":"https://blog.example.com/new","sort":1}` |
| `postSiteDelete` | 發文管理・新增 / 修改 | `id` | 刪除發文網站按鈕：id | `{"id":2}` |
| `postCfgSave` | 發文管理・新增 / 修改 | `config` | 發文共同設定：config = { common（每篇共同內容）, ending（結尾詞）, hashtags, seo, geo, aeo, ai } | `{"config":{"ending":"更多資訊請洽鑫堡","hashtags":"#AOI #機器視覺"}}` |
| `caseShareList` | 案例分享・查看 | — | 全部案例分享 | `{}` |
| `caseShareSave` | 案例分享・新增 / 修改 | `item` `id` | 新增 / 修改案例：item = { title, caseId, industry, testObject, problem, solution, hardware, result, notes, status（ready 可整理進知識庫 / draft / skip） }；修改時帶 id | `{"item":{"title":"金屬件反光刮傷","industry":"金屬加工","problem":"…","solution":"…","hardware":"5MP 相機＋同軸光","status":"ready"}}` |
| `caseShareDelete` | 案例分享・新增 / 修改 | `id` | 刪除自己的案例（知識庫裡整理過的一起刪）：id | `{"id":7}` |
| `caseShareUpload` | 案例分享・新增 / 修改 | `id` `base64` `filename` `mimeType` | 案例附件：id、filename、mimeType、base64 | `{"id":7,"filename":"樣品.jpg","mimeType":"image/jpeg","base64":"/9j/4AAQ…"}` |
| `caseShareToRag` | BOT 設定・新增 / 修改 | `ids` | 把待整理的案例整理進知識庫（BOT 設定編輯權）：ids（空白 = 全部待整理） | `{"ids":[7]}` |
| `caseShareCfgSave` | BOT 設定・新增 / 修改 | `auto` `useAi` `audience` | 案例整理設定：auto（每天自動整理）、useAi、audience | `{"auto":true,"useAi":true,"audience":["staff"]}` |
| `getApiLogs` | 登入就能用（個人）・查看 | `from` `to` `keyword` `limit` `username` `result` `level` | API 紀錄：誰、什麼時間、用 API 做了什麼、帶了哪些資料、結果（系統管理員看全部帳號，其他人只看自己）：from / to（yyyy-MM-dd）、username、result（成功 / 失敗 / 被擋下）、level、keyword、limit | `{"from":"2026-12-01","limit":100}` |
| `clearApiLogs` | 只有系統管理員・刪除（不開放 API 金鑰） | `before` | 清除 API 紀錄（系統管理員；不開放 API 金鑰） | — |
| `setApiLogKeep` | 只有系統管理員・新增 / 修改（不開放 API 金鑰） | `keep` | API 紀錄最多保留幾筆（系統管理員；不開放 API 金鑰） | — |
