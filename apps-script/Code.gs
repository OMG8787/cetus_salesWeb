// ============================================================
// Code.gs - 單一檔案版：整個 Apps Script 後端都在這裡，貼上這一個檔案就好。
// 章節順序：【核心】→ 客服機器人（BOT 設定）→ 員工助理 → 文案製作
// 每一章開頭都有「===== 以下來自 xxx =====」的分隔線。
// ============================================================

/**
 * ============================================================
 * AOI 業務/評估/詢價/報價 系統 - 後端 (Google Apps Script)
 * ------------------------------------------------------------
 * === 檔案結構導覽 ===
 *   1. 分頁名稱常數
 *   2. 路由表 ROUTES：所有 API 動作都註冊在這裡，之後要新增功能只要：
 *        (a) 寫一個 handleXxx(body) 函式
 *        (b) 在 ROUTES 裡加一行對應
 *      不需要動 doPost 本身。
 *   3. doPost/doGet 入口
 *   ★ 初始化 setup()：新環境「貼上程式 → 執行 setup → 部署」即可，會自動建立所有分頁、欄位、
 *      預設設定、附件資料夾、管理員帳號與自動喚醒排程（可重複執行，不會刪資料）
 *   4. 共用小工具 (讀寫試算表、雜湊、驗證登入、通用的依欄位更新/刪除列...)
 *   5. 各功能模組：
 *      產品(含CRUD) / 價格紀錄(含CRUD) / 詢價信 /
 *      案件(含查詢修改刪除) / 文件產生(需求單・評估單・報價單) /
 *      客戶(含分類/急迫性+行事曆) / 客戶聯繫紀錄
 *
 * 試算表分頁與欄位(詳見 README.md)：
 *   Products      - InternalModel, SupplierModel, Supplier, SupplierContact,
 *                    SupplierContactEmail, Origin, Category, CompatibleGroup, RefPrice, Notes, LastUpdated, SourceUrl, Specs
 *                    Brand, Interface, Resolution, PixelSize, SensorSize, FPS, Mount, FocalLength, Magnification, WD, DOF, FocusWD, EffectivePixels（有效像素，例如 30萬）
 *                    （LastUpdated=上次修改日期，前端用來提醒資料多久沒更新、要不要重新詢價；
 *                    SourceUrl=資料來源網址，Specs=官網抓到的完整規格(JSON)；
 *                    後 12 欄是「選型規格」：相機/鏡頭的型號、價格、規格都放在 Products 這一張表，選型計算直接從這裡讀，
 *                    不再另外維護 GigE/USB3/FA鏡頭/遠心鏡頭 分頁（舊分頁只在 setup 時併進來一次））
 *   PriceHistory  - Date, ProductInternalModel, Supplier, Price, Currency, CaseID, Notes
 *   Cases         - CaseID, CustomerName, EndCustomerName, ProjectContact, ContactPhone,
 *                    Salesperson, FAE, ProductApplication, TestObject, SoftwareName,
 *                    SoftwareCustomization, SoftwareCustomizationNote, Status, CreatedDate,
 *                    RequirementDetails, AttachmentLinksJson,
 *                    EvaluationResult, EvaluationReportHtml, LastUpdated, Urgency（案件緊急程度：高/中/低）
 *   CCDRequirements - CaseID, CcdIndex, Description, FovLengthMm, FovWidthMm, WdMm,
 *                    AccuracyUm, FlyingSpeedMmS, InspectionSpeedPs, LightingNote
 *                    （一個案件可能對應多列，用 CaseID 關聯）
 *   CaseCompanies - CaseID, CompanyName, Role（一個案件可能牽涉多間公司，例如設備商+終端客戶+其他協力廠，
 *                    用 CaseID 關聯；CustomerName 欄位仍是這個案件的「主要客戶」，這裡是額外的相關公司）
 *   Staff         - Name, Role（業務/FAE 自動完成 + 快速新增用）
 *   Customers     - CompanyName, Contact, Phone, Email, NextFollowUpDate, Category,
 *                    Urgency, Notes, CalendarEventId, HasTransacted, LastTransactionDate,
 *                    NextFollowUpNote（下次追蹤說明：這次進度到哪、下次要做什麼）, NextFollowUpTime（預約時間 HH:mm，沒有就是整天）, CompanyPhone（公司電話；Phone 是聯繫人電話）, TaxId（統一編號）, Address（公司地址）, Tags（自訂分類，「、」分隔，最多 10 個）
 *                    （Contact/Phone/Email 是主要聯絡人，多個聯絡窗口/電話/信箱存在 CustomerContacts；
 *                    Category 固定四選一：AOI同業資料／器材原廠／機構合作設備商／一般客戶）
 *   CustomerContacts - CompanyName, ContactName, Phone, Email, Title, Notes
 *                    （一間公司可能對應多列，用 CompanyName 關聯，管理多個聯絡窗口）
 *   ContactLogs   - Date, CompanyName, Contact, Method, Summary, Salesperson, CaseID, CreatedAt, Changes
 *                    （CreatedAt = 記錄時間 yyyy-MM-dd HH:mm；Changes = 這次改了哪些客戶資料 / 追蹤日，一行一項。
 *                    Method 為「資料修改」「改期」的是系統自動記下的修改紀錄，不是實際聯繫，工作日報會略過）
 *                    （CaseID 選填，標記這筆聯繫是針對哪個案件/專案，同客戶有多案件時用來分開查）
 *   Users         - Username, PasswordHash, Role, DisplayName, Phone, Email, Birthday, Perms, ResetHash / ResetExpires / ResetRequestedAt（忘記密碼：臨時密碼的雜湊、到期時間、申請時間）, MustChange（是 = 登入後必須先改密碼）（個人資料可由本人在「個人資料」頁修改；
 *                    Role = admin 系統管理員 / editor 編輯者 / viewer 查看 / limited 特定（Perms = 各功能區塊的 view / edit JSON）；舊角色 sales / fae 可一鍵遷移）
 *   LoginLogs     - LoginTime, Username, DisplayName, Result, DeviceId, DeviceLabel, LastActive, EndTime, EndReason（登入歷程）
 *                    （Role 決定權限，見 PERMISSIONS：admin 可以做任何事／sales 業務／fae 工程）
 *   Favorites     - Username, InternalModel（每人自己的「常用型號」）
 *   Shortcuts     - Username, Title, Url, OpenOnStart, SortOrder（每人自己的首頁「常用網站」）
 *   Memos         - Owner, OwnerName, Title, Content, Shared, CreatedDate, LastUpdated, LinkType, LinkId, NeedBlock（備忘錄，預設只有自己看，Shared=是 全站可看；
 *                    機器人通知 Owner=SYSTEM、LinkType=csHandoff 等，NeedBlock=bot 表示只有有「BOT 設定」權限的人看得到，刪除通知 = 恢復機器人；
 *                    CreatedAt = 通知產生的時間（毫秒）、AckBy / AckAt = 誰、何時回覆或處理了（沒填 = 每頁右下角會一直跳提醒）
 *   GigE / USB3 / FA鏡頭 / 遠心鏡頭 - 【舊分頁，已停用】選型計算改讀 Products；setup 會把這些分頁裡的資料併進 Products（只補空欄位），之後可自行刪除
 *   Software      - Name（案件「軟體名稱」下拉選單的選項，公司準系統只有幾套；新名稱在案件頁會詢問是否新增）
 *   Config        - Key, Value
 *   Devices       - DeviceId, Username, DeviceLabel, TokenHash, CreatedDate, LastSeenDate
 *                    （「記住這台裝置」用，讓網頁關掉重開不用重新輸入密碼；管理員在「裝置管理」頁可以移除）
 * ============================================================
 */

// ------------------------------------------------------------
// 1. 分頁名稱常數
// ------------------------------------------------------------
var SHEET_PRODUCTS = 'Products';
var SHEET_PRICE_HISTORY = 'PriceHistory';
var SHEET_CASES = 'Cases';
var SHEET_CUSTOMERS = 'Customers';
var SHEET_CONTACT_LOGS = 'ContactLogs';
var SHEET_STAFF = 'Staff';
var SHEET_CCD_REQUIREMENTS = 'CCDRequirements';
var SHEET_USERS = 'Users';
var SHEET_CONFIG = 'Config';
var SHEET_DEVICES = 'Devices';
var SHEET_CUSTOMER_CONTACTS = 'CustomerContacts';
var SHEET_CASE_COMPANIES = 'CaseCompanies';
var SHEET_FAVORITES = 'Favorites';
var SHEET_SHORTCUTS = 'Shortcuts';
var SHEET_MEMOS = 'Memos';
var SHEET_CAL = 'CalEvents';
var SHEET_TODOS = 'Todos';
var SHEET_GROUPS = 'UserGroups';
var SHEET_SOFTWARE = 'Software';
var SHEET_LOGIN_LOGS = 'LoginLogs';

// ------------------------------------------------------------
// 2. 路由表
// ------------------------------------------------------------
// 之後要新增一個 API 動作：
//   1) 寫 function handleXxx(body) { ... }
//   2) 在下面加一行： xxx: { auth: true, fn: handleXxx },
var ROUTES = {
  login:                   { auth: false, fn: handleLogin },
  requestPasswordReset:    { auth: false, fn: handleRequestPasswordReset },
  resumeSession:           { auth: false, fn: handleResumeSession },
  logoutDevice:            { auth: true,  fn: handleLogoutDevice },
  getLoginOverview:        { auth: true,  fn: handleGetLoginOverview },
  getLoginLogs:            { auth: true,  fn: handleGetLoginLogs },
  forceLogout:             { auth: true,  fn: handleForceLogout },
  clearLoginLogs:          { auth: true,  fn: handleClearLoginLogs },
  setLoginKeep:            { auth: true,  fn: handleSetLoginKeep },
  getProfile:              { auth: true,  fn: handleGetProfile },
  updateProfile:           { auth: true,  fn: handleUpdateProfile },
  changePassword:          { auth: true,  fn: handleChangePassword },

  // 產品(產品搜尋表)
  searchProducts:          { auth: true, fn: handleSearchProducts },
  getProduct:              { auth: true, fn: handleGetProduct },
  addProduct:              { auth: true, fn: handleAddProduct },
  updateProduct:           { auth: true, fn: handleUpdateProduct },
  deleteProduct:           { auth: true, fn: handleDeleteProduct },
  deleteProducts:          { auth: true, fn: handleDeleteProducts },
  importCatalogProducts:   { auth: true, fn: handleImportCatalogProducts },
  importDehongProducts:    { auth: true, fn: handleImportDehongProducts },
  dedupeData:              { auth: true, fn: handleDedupeData },
  importFlirProducts:      { auth: true, fn: handleImportFlirProducts },
  importBaslerProducts:    { auth: true, fn: handleImportBaslerProducts },
  importMindvisionProducts: { auth: true, fn: handleImportMindvisionProducts },
  importMyutronProducts:   { auth: true, fn: handleImportMyutronProducts },
  importCetusProducts:     { auth: true, fn: handleImportCetusProducts },
  fillEffectivePixels:     { auth: true, fn: handleFillEffectivePixels },
  dbStatus:                { auth: true,  fn: handleDbStatus },
  dbTrim:                  { auth: true,  fn: handleDbTrim },
  getCalcCatalog:          { auth: true, fn: handleGetCalcCatalog },
  syncCalcCatalog:         { auth: true, fn: handleSyncCalcCatalog },

  // 價格紀錄
  addPriceRecord:          { auth: true, fn: handleAddPriceRecord },
  getPriceHistory:         { auth: true, fn: handleGetPriceHistory },
  updatePriceRecord:       { auth: true, fn: handleUpdatePriceRecord },
  deletePriceRecord:       { auth: true, fn: handleDeletePriceRecord },

  // 詢價信
  generateInquiryDraft:    { auth: true, fn: handleGenerateInquiryDraft },
  getProductsExport:       { auth: true, fn: handleGetProductsExport },
  writeProductCopy:        { auth: true, fn: handleWriteProductCopy },
  createGmailDraft:        { auth: true, fn: handleCreateGmailDraft },

  // 案件
  createCase:              { auth: true, fn: handleCreateCase },
  getCases:                { auth: true, fn: handleGetCases },
  getCase:                 { auth: true, fn: handleGetCase },
  getCasesPageData:        { auth: true, fn: handleGetCasesPageData },
  getSoftware:             { auth: true, fn: handleGetSoftware },
  addSoftware:             { auth: true, fn: handleAddSoftware },
  deleteSoftware:          { auth: true, fn: handleDeleteSoftware },
  updateCase:              { auth: true, fn: handleUpdateCase },
  deleteCase:              { auth: true, fn: handleDeleteCase },
  renameCase:              { auth: true, fn: handleRenameCase },
  closeCase:               { auth: true, fn: handleCloseCase },
  uploadCaseAttachment:    { auth: true, fn: handleUploadCaseAttachment },
  deleteCaseAttachment:    { auth: true, fn: handleDeleteCaseAttachment },
  getCaseImages:           { auth: true, fn: handleGetCaseImages },

  // 人員（業務/FAE 快速新增+自動完成用，含完整 CRUD）
  getStaff:                { auth: true, fn: handleGetStaff },
  addStaff:                { auth: true, fn: handleAddStaff },
  updateStaff:             { auth: true, fn: handleUpdateStaff },
  deleteStaff:             { auth: true, fn: handleDeleteStaff },

  // 帳號管理（僅 admin，見 PERMISSIONS）
  getUsers:                { auth: true, fn: handleGetUsers },
  addUser:                 { auth: true, fn: handleAddUser },
  updateUser:              { auth: true, fn: handleUpdateUser },
  deleteUser:              { auth: true, fn: handleDeleteUser },
  resetUserPassword:       { auth: true, fn: handleResetUserPassword },
  getResetSettings:        { auth: true, fn: handleGetResetSettings },
  saveResetSettings:       { auth: true, fn: handleSaveResetSettings },
  migrateRoles:            { auth: true, fn: handleMigrateRoles },

  // 個人化：常用型號 / 首頁常用網站 / 備忘錄 / 行事曆行程
  getFavorites:            { auth: true, fn: handleGetFavorites },
  toggleFavorite:          { auth: true, fn: handleToggleFavorite },
  getShortcuts:            { auth: true, fn: handleGetShortcuts },
  saveShortcuts:           { auth: true, fn: handleSaveShortcuts },
  getMemos:                { auth: true, fn: handleGetMemos },
  addMemo:                 { auth: true, fn: handleAddMemo },
  updateMemo:              { auth: true, fn: handleUpdateMemo },
  deleteMemo:              { auth: true, fn: handleDeleteMemo },
  getCalendarEvents:       { auth: true, fn: handleGetCalendarEvents },
  // 個人工作區：行事曆 / 工作清單（每個帳號獨立，可分享給別人「只能查看」）與群組
  calGetEvents:            { auth: true, fn: handleCalGetEvents },
  calSaveEvent:            { auth: true, fn: handleCalSaveEvent },
  calDeleteEvent:          { auth: true, fn: handleCalDeleteEvent },
  todoGet:                 { auth: true, fn: handleTodoGet },
  todoSave:                { auth: true, fn: handleTodoSave },
  todoSetStatus:           { auth: true, fn: handleTodoSetStatus },
  todoDelete:              { auth: true, fn: handleTodoDelete },
  getShareTargets:         { auth: true, fn: handleGetShareTargets },
  groupGetAll:             { auth: true, fn: handleGroupGetAll },
  groupSave:               { auth: true, fn: handleGroupSave },
  groupDelete:             { auth: true, fn: handleGroupDelete },
  wsGetSettings:           { auth: true, fn: handleWsGetSettings },
  wsSaveSettings:          { auth: true, fn: handleWsSaveSettings },

  // 文件產生（每種都支援 format: 'html' / 'pdf' / 'docx'）
  generateRequirementDoc:  { auth: true, fn: handleGenerateRequirementDoc },
  generateEvaluationDoc:   { auth: true, fn: handleGenerateEvaluationDoc },
  generateQuoteDoc:        { auth: true, fn: handleGenerateQuoteDoc },

  // 客戶 + 行事曆
  getCustomers:            { auth: true, fn: handleGetCustomers },
  addCustomer:             { auth: true, fn: handleAddCustomer },
  updateCustomer:          { auth: true, fn: handleUpdateCustomer },
  saveFollowUp:            { auth: true, fn: handleSaveFollowUp },
  deleteCustomer:          { auth: true, fn: handleDeleteCustomer },
  customerLevel:           { auth: true, fn: handleCustomerLevel },
  levelSummary:            { auth: true, fn: handleLevelSummary },

  // 客戶聯絡人（一間公司可以有多個聯絡窗口/電話/信箱）
  getCustomerContacts:     { auth: true, fn: handleGetCustomerContacts },
  addCustomerContact:      { auth: true, fn: handleAddCustomerContact },
  updateCustomerContact:   { auth: true, fn: handleUpdateCustomerContact },
  deleteCustomerContact:   { auth: true, fn: handleDeleteCustomerContact },

  // 客戶聯繫紀錄
  addContactLog:           { auth: true, fn: handleAddContactLog },
  getContactLogs:          { auth: true, fn: handleGetContactLogs },
  updateContactLog:        { auth: true, fn: handleUpdateContactLog },
  deleteContactLog:        { auth: true, fn: handleDeleteContactLog },

};

// ------------------------------------------------------------
// 3. 入口
// ------------------------------------------------------------
var WS_ACTOR_ = ''; // 這一次執行是誰在操作（客戶「下次追蹤」會寫進他自己的行事曆）

function doPost(e) {
  var result;
  var t0 = Date.now();
  var body = null;
  var apiVia = ''; // 用 API 金鑰呼叫才記 API 紀錄：內容 / 網址（帶登入 token 的是網站本身，不記）
  try {
    body = JSON.parse(e.postData.contents);
    // 有些 AI 工具只能把金鑰放在網址（?apiKey=…），Apps Script 又讀不到 HTTP 標頭：內容裡沒帶登入 token 或金鑰時才用網址上的金鑰
    var qKey = e.parameter && e.parameter.apiKey;
    if (!body.token && body.apiKey) apiVia = '內容';
    if (!body.token && !body.apiKey && qKey) {
      body.apiKey = String(qKey);
      apiVia = '網址';
    }
    var route = getRoute_(body.action);

    if (!route) {
      result = { success: false, message: '未知的操作: ' + body.action };
    } else {
      if (route.auth) {
        body._user = requireAuth(body); // handler 需要知道是誰在操作時用 body._user
        WS_ACTOR_ = body._user.username;
        if (body._user.viaApi && API_BLOCKED.indexOf(body.action) > -1) throw new Error('這個動作不開放用 API 金鑰呼叫（帳號、密碼、金鑰管理請本人登入網站操作）');
        // 第 1 關：網站登入照帳號權限；API 金鑰預設不綁帳號權限（只檢查帳號還在、不是臨時密碼），管理員勾了「綁定帳號權限」才照帳號權限
        if (body._user.viaApi && !apiBound_(body._user.apiAccess)) requireAccount_(body.action, body._user);
        else requirePermission_(body.action, body._user);
        if (body._user.viaApi) {
          // 第 2、3 關：這個帳號的 API 權限（系統管理員在「帳號管理」設定）、這把金鑰的範圍
          var apiWhy = apiDeny_(body.action, body._user.apiAccess, body._user.apiScope);
          if (apiWhy) throw new Error(apiWhy);
        }
        touchSession_(body._user); // 約每 5 分鐘更新一次「最後使用」
      }
      result = route.fn(body);
    }
  } catch (err) {
    result = { success: false, message: err.message };
  }
  if (apiVia) apiLogWrite_(body, result, Date.now() - t0, apiVia);
  return jsonOutput(result);
}

function doGet(e) {
  return jsonOutput({ success: true, message: 'AOI 系統 API 運作中，請用 POST 呼叫。' });
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ------------------------------------------------------------
// 初始化：新環境只要「貼上程式 → 執行 setup → 部署」
// ------------------------------------------------------------

/**
 * 每個分頁的欄位（第一列標題）。setup() 會照這份建立分頁；
 * 已經存在的分頁只會把缺少的欄位補在最後面，不會動到原本的資料與欄位順序。
 * 之後要加新欄位，改這裡再重新執行一次 setup 就好。
 */
var SCHEMA = {};
SCHEMA[SHEET_PRODUCTS] = ['InternalModel', 'SupplierModel', 'Supplier', 'SupplierContact', 'SupplierContactEmail', 'Origin', 'Category', 'CompatibleGroup', 'RefPrice', 'Notes', 'LastUpdated', 'SourceUrl', 'Specs', 'Brand', 'Interface', 'Resolution', 'PixelSize', 'SensorSize', 'FPS', 'Mount', 'FocalLength', 'Magnification', 'WD', 'DOF', 'FocusWD', 'EffectivePixels'];
SCHEMA[SHEET_PRICE_HISTORY] = ['Date', 'ProductInternalModel', 'Supplier', 'Price', 'Currency', 'CaseID', 'Notes'];
SCHEMA[SHEET_CASES] = ['CaseID', 'CustomerName', 'EndCustomerName', 'ProjectContact', 'ContactPhone', 'Salesperson', 'FAE', 'ProductApplication', 'TestObject', 'SoftwareName', 'SoftwareCustomization', 'SoftwareCustomizationNote', 'Status', 'CreatedDate', 'RequirementDetails', 'AttachmentLinksJson', 'EvaluationResult', 'EvaluationReportHtml', 'LastUpdated', 'Urgency', 'CloseResult', 'CloseDate', 'CloseAmount', 'CloseNote', 'OrderItems'];
SCHEMA[SHEET_CCD_REQUIREMENTS] = ['CaseID', 'CcdIndex', 'Description', 'FovLengthMm', 'FovWidthMm', 'WdMm', 'AccuracyUm', 'FlyingSpeedMmS', 'InspectionSpeedPs', 'LightingNote'];
SCHEMA[SHEET_STAFF] = ['Name', 'Role'];
SCHEMA[SHEET_CUSTOMERS] = ['CompanyName', 'Contact', 'Phone', 'Email', 'NextFollowUpDate', 'Category', 'Urgency', 'Notes', 'CalendarEventId', 'HasTransacted', 'LastTransactionDate', 'NextFollowUpNote', 'NextFollowUpTime', 'CompanyPhone', 'TaxId', 'Address', 'Website', 'CustomerType', 'Level', 'LevelAt', 'Tags'];
SCHEMA[SHEET_CONTACT_LOGS] = ['Date', 'CompanyName', 'Contact', 'Method', 'Summary', 'Salesperson', 'CaseID', 'CreatedAt', 'Changes'];
SCHEMA[SHEET_CUSTOMER_CONTACTS] = ['CompanyName', 'ContactName', 'Phone', 'Email', 'Title', 'Notes'];
SCHEMA[SHEET_CASE_COMPANIES] = ['CaseID', 'CompanyName', 'Role'];
SCHEMA[SHEET_USERS] = ['Username', 'PasswordHash', 'Role', 'DisplayName', 'Phone', 'Email', 'Birthday', 'Perms', 'ResetHash', 'ResetExpires', 'ResetRequestedAt', 'MustChange', 'KbUpload', 'ApiKeyHash', 'ApiKeyHint', 'ApiKeyAt', 'ApiLastAt', 'ApiAccess', 'ApiKeyScope'];
SCHEMA[SHEET_LOGIN_LOGS] = ['LoginTime', 'Username', 'DisplayName', 'Result', 'DeviceId', 'DeviceLabel', 'LastActive', 'EndTime', 'EndReason'];
/** 公司分類固定選項（客戶管理頁下拉選單用，"AOI同業資料" 目前沒有既有資料，先開放選項給之後手動建立）。 */
var CUSTOMER_CATEGORIES = ['AOI同業資料', '器材原廠', '機構合作設備商', '一般客戶'];
SCHEMA[SHEET_CONFIG] = ['Key', 'Value'];
SCHEMA[SHEET_SOFTWARE] = ['Name'];
SCHEMA[SHEET_FAVORITES] = ['Username', 'InternalModel'];
SCHEMA[SHEET_SHORTCUTS] = ['Username', 'Title', 'Url', 'OpenOnStart', 'SortOrder'];
SCHEMA[SHEET_MEMOS] = ['Owner', 'OwnerName', 'Title', 'Content', 'Shared', 'CreatedDate', 'LastUpdated', 'LinkType', 'LinkId', 'NeedBlock', 'ShareMode', 'ShareWith', 'CreatedAt', 'AckBy', 'AckAt'];
SCHEMA[SHEET_CAL] = ['ID', 'Owner', 'Title', 'StartDate', 'StartTime', 'EndDate', 'EndTime', 'AllDay', 'Location', 'Notes', 'ShareMode', 'ShareWith', 'Source', 'RefKey', 'CreatedAt', 'UpdatedAt'];
SCHEMA[SHEET_TODOS] = ['ID', 'Owner', 'Title', 'Notes', 'DueDate', 'Priority', 'Status', 'ShareMode', 'ShareWith', 'CreatedAt', 'UpdatedAt', 'DoneAt'];
SCHEMA[SHEET_GROUPS] = ['ID', 'Name', 'Members', 'CreatedBy'];
SCHEMA[SHEET_DEVICES] = ['DeviceId', 'Username', 'DeviceLabel', 'TokenHash', 'CreatedDate', 'LastSeenDate', 'LoginTime', 'LastSeenTime'];

/**
 * 這些欄位強制設成「純文字」，避免試算表自動轉型：
 * 電話 0912… 會掉開頭的 0、精度 "-2"（只能少）會變成負數、帳號 0001 會變成 1。
 */
var TEXT_COLUMNS = {};
TEXT_COLUMNS[SHEET_CASES] = ['ContactPhone', 'CaseID'];
TEXT_COLUMNS[SHEET_CCD_REQUIREMENTS] = ['CaseID', 'AccuracyUm'];
TEXT_COLUMNS[SHEET_CONTACT_LOGS] = ['CaseID', 'CreatedAt'];
TEXT_COLUMNS[SHEET_CASE_COMPANIES] = ['CaseID'];
TEXT_COLUMNS[SHEET_CUSTOMERS] = ['Phone', 'NextFollowUpTime', 'CompanyPhone', 'TaxId', 'Level']; // 預約時間 HH:mm 一定要純文字，不然 Sheets 會轉成時間值
TEXT_COLUMNS[SHEET_CUSTOMER_CONTACTS] = ['Phone'];
TEXT_COLUMNS['BotLeads'] =['UserId', 'Name', 'Company', 'Phone', 'Email', 'Note']; // 客人填的內容：存成純文字，開頭是 = + - @ 也不會被當成公式執行
TEXT_COLUMNS[SHEET_USERS] =['Username', 'PasswordHash', 'Phone', 'Birthday', 'ResetHash', 'ApiKeyHash'];
TEXT_COLUMNS[SHEET_LOGIN_LOGS] = ['LoginTime', 'Username', 'DeviceId', 'LastActive', 'EndTime'];
TEXT_COLUMNS[SHEET_DEVICES] = ['DeviceId', 'Username', 'TokenHash', 'LoginTime', 'LastSeenTime'];
TEXT_COLUMNS[SHEET_PRICE_HISTORY] = ['ProductInternalModel', 'CaseID'];
TEXT_COLUMNS[SHEET_PRODUCTS] = ['InternalModel', 'SupplierModel', 'Brand', 'Interface', 'Resolution', 'PixelSize', 'SensorSize', 'FPS', 'Mount', 'FocalLength', 'Magnification', 'WD', 'DOF', 'FocusWD', 'EffectivePixels'];
TEXT_COLUMNS[SHEET_FAVORITES] = ['Username', 'InternalModel'];
TEXT_COLUMNS[SHEET_SHORTCUTS] = ['Username'];
TEXT_COLUMNS[SHEET_MEMOS] = ['Owner', 'ShareWith'];
TEXT_COLUMNS[SHEET_CAL] = ['Owner', 'StartDate', 'StartTime', 'EndDate', 'EndTime', 'ShareWith', 'RefKey'];
TEXT_COLUMNS[SHEET_TODOS] = ['Owner', 'DueDate', 'ShareWith'];
TEXT_COLUMNS[SHEET_GROUPS] = ['Members'];

/** Config 分頁預設要有的設定（值留空，之後自己填）。 */
var CONFIG_KEYS = [
  ['TemplateDocId_Requirement', '需求單 Google 文件範本 ID（選填，只用 HTML 格式可不填）'],
  ['TemplateDocId_Evaluation', '評估單 Google 文件範本 ID（選填）'],
  ['TemplateDocId_Quote', '報價單 Google 文件範本 ID（選填）'],
];

var WARM_TRIGGER_MINUTES = 10;

// ------------------------------------------------------------
// 權限：四種角色 + 功能區塊
//   admin   系統管理員：全部功能，可刪除，管理帳號與系統設定（至少保留一位）
//   editor  編輯者：全部業務功能可新增 / 修改，不能刪除、不能管理帳號
//   viewer  查看：全部業務功能唯讀
//   limited 特定：只開放被勾選的功能區塊，每個區塊各自選「查看」或「編輯」，不能刪除
//   sales / fae  舊角色（還沒執行「遷移舊角色」前維持原本的權限；sales 可刪除客戶 / 案件 / 產品等，fae 不行；不能用 BOT 設定與文案製作）
// 每個後端動作都在 ACTION_PERM 登記「屬於哪個功能區塊、需要什麼等級」，伺服器端一律檢查，不能只靠畫面隱藏按鈕。
// ------------------------------------------------------------
var ROLES = ['admin', 'editor', 'viewer', 'limited'];
var ROLE_LABELS = { admin: '系統管理員', editor: '編輯者', viewer: '查看', limited: '特定', sales: '業務（舊角色）', fae: '工程（舊角色）' };
/** 「特定」角色可以個別開放的功能區塊。 */
var PERM_BLOCKS = [
  { key: 'products', label: '產品與詢價（產品搜尋、選型計算、報價系統）' },
  { key: 'cases', label: '案件管理' },
  { key: 'customers', label: '客戶與行事曆（客戶、聯絡人、聯繫紀錄）' },
  { key: 'files', label: '檔案製作（評估報告、行銷宣傳）' },
  { key: 'copy', label: '文案製作' },
  { key: 'bot', label: 'BOT 設定（客服機器人、員工助理）' },
  // 2026-12-17 細分（使用者要求：權限分流到頁面）：沒設定過的帳號沿用 parent 區塊的等級，舊帳號行為不變
  { key: 'prospects', label: '開發名單（陌生開發、寄開發信）', parent: 'customers' },
  { key: 'casebank', label: '案例分享（解決方案收集 → 知識庫）', parent: 'cases' },
  { key: 'posts', label: '發文管理（各平台發文、SEO / GEO / AEO）', parent: 'copy' },
];

/** 「特定」角色某個區塊的等級：有設定（含明確設成 none）用設定的；沒設定過的新區塊沿用 parent 區塊。 */
function permOfBlock_(perms, key) {
  var v = perms[key];
  if (v === undefined) {
    var b = PERM_BLOCKS.filter(function (x) { return x.key === key; })[0];
    if (b && b.parent) v = perms[b.parent];
  }
  return v === 'edit' || v === 'view' ? v : 'none';
}

/** 舊角色 sales / fae 不開放的區塊（BOT 設定、文案製作，以及從文案製作拆出來的發文管理）。 */
function legacyBlocked_(key) {
  return key === 'bot' || key === 'copy' || key === 'posts';
}
var PERM_LEVELS = ['view', 'edit'];
/** 必須先改密碼的帳號，改好之前只能做這幾件事。 */
var MUST_CHANGE_ALLOWED = ['changePassword', 'logoutDevice', 'getProfile'];

/**
 * action → [區塊, 等級]。等級：r 查看 / w 新增修改 / d 刪除（只有系統管理員）。
 * 區塊：'*' = 任何登入帳號（個人資料、常用型號…）；'admin' = 只有系統管理員。
 * 沒登記的動作一律當成「只有系統管理員」，避免漏列變成大家都能用。
 * 新模組（Bot.gs、Copy.gs）的動作在它們自己的 botPerms_() / copyPerms_() 登記。
 */
var ACTION_PERM = {
  // 個人
  logoutDevice: ['*', 'r'], getProfile: ['*', 'r'], updateProfile: ['*', 'w'], changePassword: ['*', 'w'],
  getFavorites: ['*', 'r'], toggleFavorite: ['*', 'w'], getShortcuts: ['*', 'r'], saveShortcuts: ['*', 'w'],
  getMemos: ['*', 'r'], addMemo: ['*', 'w'], updateMemo: ['*', 'w'], deleteMemo: ['*', 'w'],
  getCalendarEvents: ['*', 'r'], getStaff: ['*', 'r'], getSoftware: ['*', 'r'],
  // 個人工作區：登入就能用自己的；分享給別人的只能看，改 / 刪只有擁有者（管理員可處理他人的）
  calGetEvents: ['*', 'r'], calSaveEvent: ['*', 'w'], calDeleteEvent: ['*', 'w'],
  todoGet: ['*', 'r'], todoSave: ['*', 'w'], todoSetStatus: ['*', 'w'], todoDelete: ['*', 'w'], getShareTargets: ['*', 'r'],
  groupGetAll: ['admin', 'r'], groupSave: ['admin', 'w'], groupDelete: ['admin', 'd'], wsGetSettings: ['admin', 'r'], wsSaveSettings: ['admin', 'w'],
  // 只有系統管理員
  getResetSettings: ['admin', 'r'], saveResetSettings: ['admin', 'w'],
  getUsers: ['admin', 'r'], addUser: ['admin', 'w'], updateUser: ['admin', 'w'], deleteUser: ['admin', 'd'], resetUserPassword: ['admin', 'w'], migrateRoles: ['admin', 'w'],
  getLoginOverview: ['admin', 'r'], getLoginLogs: ['admin', 'r'], forceLogout: ['admin', 'w'], clearLoginLogs: ['admin', 'd'], setLoginKeep: ['admin', 'w'],
  addStaff: ['admin', 'w'], updateStaff: ['admin', 'w'], deleteStaff: ['admin', 'd'], deleteSoftware: ['admin', 'd'],
  dbStatus: ['admin', 'r'], dbTrim: ['admin', 'w'], dedupeData: ['admin', 'w'],
  // 產品與詢價
  getProductsExport: ['products', 'r'], writeProductCopy: ['products', 'r'],
  searchProducts: ['products', 'r'], getProduct: ['products', 'r'], getCalcCatalog: ['products', 'r'], getPriceHistory: ['products', 'r'], generateQuoteDoc: ['products', 'r'],
  addProduct: ['products', 'w'], updateProduct: ['products', 'w'], deleteProduct: ['products', 'd'], deleteProducts: ['products', 'd'],
  importCatalogProducts: ['products', 'w'], importDehongProducts: ['products', 'w'], importFlirProducts: ['products', 'w'], importBaslerProducts: ['products', 'w'],
  importMindvisionProducts: ['products', 'w'], importMyutronProducts: ['products', 'w'], importCetusProducts: ['products', 'w'], fillEffectivePixels: ['products', 'w'], syncCalcCatalog: ['products', 'w'],
  addPriceRecord: ['products', 'w'], updatePriceRecord: ['products', 'w'], deletePriceRecord: ['products', 'd'],
  generateInquiryDraft: ['products', 'w'], createGmailDraft: ['products', 'w'],
  // 案件
  getCases: ['cases', 'r'], getCase: ['cases', 'r'], getCasesPageData: ['cases', 'r'], getCaseImages: ['cases', 'r'], generateRequirementDoc: ['cases', 'r'],
  createCase: ['cases', 'w'], updateCase: ['cases', 'w'], renameCase: ['cases', 'w'], closeCase: ['cases', 'w'], uploadCaseAttachment: ['cases', 'w'], addSoftware: ['cases', 'w'], generateEvaluationDoc: ['cases', 'w'],
  deleteCase: ['cases', 'd'], deleteCaseAttachment: ['cases', 'd'],
  // 客戶與行事曆
  getCustomers: ['customers', 'r'], getCustomerContacts: ['customers', 'r'], getContactLogs: ['customers', 'r'],
  addCustomer: ['customers', 'w'], updateCustomer: ['customers', 'w'], saveFollowUp: ['customers', 'w'], addCustomerContact: ['customers', 'w'], updateCustomerContact: ['customers', 'w'],
  addContactLog: ['customers', 'w'], updateContactLog: ['customers', 'w'],
  deleteCustomer: ['customers', 'd'], deleteCustomerContact: ['customers', 'd'], deleteContactLog: ['customers', 'd'],
  customerLevel: ['customers', 'r'], levelSummary: ['customers', 'r'],
};

/** 舊版「只有這些角色能做」的限制（舊角色 sales / fae 還沒遷移前沿用，行為跟以前一模一樣）。 */
var LEGACY_PERMISSIONS = {
  deleteProduct: ['sales'], deleteProducts: ['sales'], importCatalogProducts: ['sales'], importDehongProducts: ['sales'], importFlirProducts: ['sales'],
  importBaslerProducts: ['sales'], importMindvisionProducts: ['sales'], importMyutronProducts: ['sales'], importCetusProducts: ['sales'], fillEffectivePixels: ['sales'], syncCalcCatalog: ['sales'],
  deleteCustomer: ['sales'], deleteCase: ['sales'], renameCase: ['sales'], deletePriceRecord: ['sales'], deleteContactLog: ['sales'],
  deleteCustomerContact: ['sales'], deleteCaseAttachment: ['sales'],
};

/** 某個動作要的權限；核心表找不到再問新模組。找不到回傳 null。 */
function permFor_(action) {
  if (ACTION_PERM[action]) return ACTION_PERM[action];
  try {
    if (typeof botPerms_ === 'function') {
      var t1 = botPerms_();
      if (t1 && t1[action]) return t1[action];
    }
    if (typeof copyPerms_ === 'function') {
      var t2 = copyPerms_();
      if (t2 && t2[action]) return t2[action];
    }
    if (typeof prospectPerms_ === 'function') {
      var t3 = prospectPerms_();
      if (t3 && t3[action]) return t3[action];
    }
    if (typeof caseNotesPerms_ === 'function') {
      var t4 = caseNotesPerms_();
      if (t4 && t4[action]) return t4[action];
    }
    if (typeof cloudPerms_ === 'function') {
      var t5 = cloudPerms_();
      if (t5 && t5[action]) return t5[action];
    }
    if (typeof trainPerms_ === 'function') {
      var t6 = trainPerms_();
      if (t6 && t6[action]) return t6[action];
    }
    if (typeof extPerms_ === 'function') {
      var t7 = extPerms_();
      if (t7 && t7[action]) return t7[action];
    }
  } catch (e) {
    // 模組出錯不影響其他動作的權限判斷
  }
  return null;
}

/** 這個帳號各功能區塊的等級：{ products: 'edit'|'view'|'none', ... }，以及能不能刪除、可不可以投稿（kbUpload）、有沒有開放 API（api）。給畫面隱藏選單 / 按鈕用（真正的檢查在伺服器）。 */
function accessOf_(dbUser) {
  var role = (dbUser && dbUser['Role']) || '';
  var blocks = {};
  var canDelete = false;
  PERM_BLOCKS.forEach(function (b) {
    var lv = 'none';
    if (role === 'admin' || role === 'editor') lv = 'edit';
    else if (role === 'viewer') lv = 'view';
    else if (role === 'limited') {
      lv = permOfBlock_(parsePerms_(dbUser['Perms']), b.key);
    } else if (role === 'sales' || role === 'fae') {
      lv = legacyBlocked_(b.key) ? 'none' : 'edit';
    }
    blocks[b.key] = lv;
  });
  if (role === 'admin' || role === 'sales') canDelete = true; // 舊角色 sales 沿用原本的刪除權限
  var kbUpload = role === 'admin' || String((dbUser && dbUser['KbUpload']) || '') === '是';
  var api = !!(dbUser && dbUser['Username'] && apiAccessOf_(dbUser).on);
  return { role: role, roleLabel: ROLE_LABELS[role] || role, blocks: blocks, canDelete: canDelete, isAdmin: role === 'admin', kbUpload: kbUpload, api: api };
}

function parsePerms_(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    var o = JSON.parse(String(raw));
    return o && typeof o === 'object' ? o : {};
  } catch (e) {
    return {};
  }
}

/** 不管哪種權限都要先過的：帳號還在、不是臨時密碼（改好密碼之前伺服器端擋掉其他所有動作，不只是畫面導向）。回傳帳號資料列。 */
function requireAccount_(action, user) {
  var dbUser = findUserRow_(user.username);
  var why = accountDenyReason_(action, dbUser);
  if (why) throw new Error(why);
  return dbUser;
}

/** requireAccount_ 的判斷本體（不讀試算表）：回傳擋下的原因，可以用就回空字串。apiCatalog 一次判斷很多動作時用。 */
function accountDenyReason_(action, dbUser) {
  if (!dbUser) return '帳號已不存在，請重新登入';
  if (String(dbUser['MustChange']) === '是' && MUST_CHANGE_ALLOWED.indexOf(action) < 0) {
    return '請先更新密碼：你目前使用的是臨時密碼，到「個人資料」設定新密碼後才能繼續使用';
  }
  return '';
}

/** 檢查目前使用者能不能做這個動作：即時查 Users 分頁目前的角色與權限（不是登入當下快取的），改權限、改角色下一次操作就生效。 */
function requirePermission_(action, user) {
  var dbUser = requireAccount_(action, user);
  var why = permDenyReason_(action, dbUser);
  if (why) throw new Error(why);
}

/** requirePermission_ 的判斷本體（不讀試算表、帳號已經過 requireAccount_）：回傳「權限不足：…」原因，可以用就回空字串。 */
function permDenyReason_(action, dbUser) {
  try {
    permCheck_(action, dbUser);
    return '';
  } catch (e) {
    return e.message;
  }
}

function permCheck_(action, dbUser) {
  var role = dbUser['Role'] || '';
  var perm = permFor_(action);
  var denied = function (why) {
    throw new Error('權限不足：' + (why || '你的角色（' + (ROLE_LABELS[role] || role || '未設定') + '）不能執行這個操作'));
  };

  if (role === 'admin') return;
  if (!perm) return denied('這個動作只有系統管理員可以執行');
  var block = perm[0];
  var level = perm[1];
  if (block === '*') return;
  if (block === 'admin') return denied('只有系統管理員可以執行這個操作');

  // 舊角色：維持原本的限制，新功能（BOT 設定、文案製作）不開放
  if (role === 'sales' || role === 'fae') {
    if (legacyBlocked_(block)) return denied('舊角色不能使用這個功能，請系統管理員到「帳號管理」遷移成新角色');
    var allowed = LEGACY_PERMISSIONS[action];
    if (allowed && allowed.indexOf(role) === -1) return denied('需要 ' + allowed.join(' 或 ') + ' 身份才能操作');
    return;
  }

  if (level === 'd') return denied('刪除只有系統管理員可以執行');
  if (role === 'editor') return;
  if (role === 'viewer') {
    if (level === 'r') return;
    return denied('你的角色是「查看」，只能查看資料，不能新增或修改');
  }
  if (role === 'limited') {
    var lv = permOfBlock_(parsePerms_(dbUser['Perms']), block);
    var label = (PERM_BLOCKS.filter(function (b) { return b.key === block; })[0] || {}).label || block;
    if (lv === 'edit') return;
    if (lv === 'view' && level === 'r') return;
    if (lv === 'view') return denied('「' + label + '」你只有查看權限，不能新增或修改');
    return denied('你沒有「' + label + '」的權限');
  }
  return denied();
}

/** 路由查詢：核心 ROUTES 找不到再問選用的新模組（Bot.gs / Copy.gs，沒貼上這些檔案就略過）。 */
function getRoute_(action) {
  if (ROUTES[action]) return ROUTES[action];
  if (typeof botRoutes_ === 'function') {
    var t1 = botRoutes_();
    if (t1 && t1[action]) return t1[action];
  }
  if (typeof copyRoutes_ === 'function') {
    var t2 = copyRoutes_();
    if (t2 && t2[action]) return t2[action];
  }
  if (typeof prospectRoutes_ === 'function') {
    var t3 = prospectRoutes_();
    if (t3 && t3[action]) return t3[action];
  }
  if (typeof caseNotesRoutes_ === 'function') {
    var t4 = caseNotesRoutes_();
    if (t4 && t4[action]) return t4[action];
  }
  if (typeof cloudRoutes_ === 'function') {
    var t5 = cloudRoutes_();
    if (t5 && t5[action]) return t5[action];
  }
  if (typeof trainRoutes_ === 'function') {
    var t6 = trainRoutes_();
    if (t6 && t6[action]) return t6[action];
  }
  if (typeof extRoutes_ === 'function') {
    var t7 = extRoutes_();
    if (t7 && t7[action]) return t7[action];
  }
  return null;
}

// ------------------------------------------------------------
// 舊資料匯入（data.xlsx）：業務手上舊的 Excel 聯繫紀錄整理進客戶資料表用。
// IMPORT_CUSTOMERS_DATA 是離線用 openpyxl 解析 data.xlsx 產生的結果（55 間公司），
// 放在 ImportData.gs，setup() 一次到位，不用另外上傳檔案。
// importLegacyCustomers_() 是「補洞式」匯入：只新增 Customers 裡還沒有的公司名稱，
// 已存在的公司只更新「資料表裡仍是上次匯入舊值」的欄位（資料裡的 Prev），所以重複執行 setup 不會產生重複資料或覆蓋手動編輯的內容。
// ------------------------------------------------------------
// IMPORT_CUSTOMERS_DATA 定義在另一個檔案 ImportData.gs（含客戶個資，不放進公開的 GitHub，只在本機保存）。
// Apps Script 專案裡的多個 .gs 檔案共用同一個全域範圍，把 ImportData.gs 也貼進去就會被讀到；沒貼的話會略過匯入。

/** 把 IMPORT_CUSTOMERS_DATA 寫進 Customers（+ 附加聯絡人寫進 CustomerContacts），只補缺的公司，不覆蓋既有資料。 */
function importLegacyCustomers_(log) {
  if (typeof IMPORT_CUSTOMERS_DATA === 'undefined' || !IMPORT_CUSTOMERS_DATA.length) return;

  var existing = {};
  sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (r, i) {
    existing[r['CompanyName']] = { row: i + 2, data: r };
  });

  var added = 0;
  var updated = 0;
  var kept = 0;
  IMPORT_CUSTOMERS_DATA.forEach(function (c) {
    if (!c.CompanyName) return;
    var ex = existing[c.CompanyName];
    if (ex) {
      // 已存在的公司：只有「資料表裡還是上次匯入的舊值（或空白）」的欄位才更新，手動改過的絕不覆蓋
      var prev = c.Prev || {};
      var fields = {};
      Object.keys(prev).forEach(function (f) {
        var cur = String(ex.data[f] || '');
        if (cur === '' || cur === String(prev[f])) fields[f] = c[f] || '';
        else kept++;
      });
      if (Object.keys(fields).length) {
        updateRowFields(SHEET_CUSTOMERS, ex.row, fields);
        updated++;
      }
      return;
    }
    appendObjectRow(SHEET_CUSTOMERS, {
      CompanyName: c.CompanyName,
      Contact: c.Contact || '',
      Phone: c.Phone || '',
      Email: c.Email || '',
      NextFollowUpDate: '',
      Category: c.Category || '一般客戶',
      Urgency: '中',
      Notes: c.Notes || '',
      CalendarEventId: '',
      HasTransacted: '',
      LastTransactionDate: '',
    });
    existing[c.CompanyName] = { row: 0, data: {} };
    added++;
    (c.ExtraContacts || []).forEach(function (ec) {
      if (!ec.name) return;
      appendObjectRow(SHEET_CUSTOMER_CONTACTS, {
        CompanyName: c.CompanyName,
        ContactName: ec.name,
        Phone: ec.phone || '',
        Email: ec.email || '',
        Title: '',
        Notes: '（從 data.xlsx 匯入的其他聯絡窗口）',
      });
    });
  });

  if (log && (added || updated || kept)) {
    log.push('匯入舊資料：新增 ' + added + ' 間客戶、更新 ' + updated + ' 間（來源 data.xlsx / 客戶.xlsx；已存在的公司只更新沒被手動改過的欄位）' + (kept ? '，' + kept + ' 個欄位因為已被手動修改而保留不動' : ''));
  }
}

/**
 * 修復電話欄位：整欄設成純文字；已經被 Sheets 當成數字吃掉開頭 0 的補回來。
 *  - 數字格式的 8～9 位數（例如 987496694、47631366）一定是掉了 0 → 補 0；
 *  - 文字格式但剛好是 9 位數且 9 開頭（例如 932680670）一定是手機掉了 0 → 補 0；
 *  其他（已經有 0、括號、加號、分機等）不動。
 */
function repairPhoneColumns_(log) {
  var targets = [[SHEET_CUSTOMERS, 'Phone'], [SHEET_CUSTOMERS, 'CompanyPhone'], [SHEET_CUSTOMER_CONTACTS, 'Phone'], [SHEET_CASES, 'ContactPhone'], [SHEET_USERS, 'Phone']];
  var fixed = 0;
  targets.forEach(function (t) {
    var sheet = getDb_(false).getSheetByName(t[0]);
    if (!sheet || sheet.getLastRow() < 2) return;
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    var idx = header.indexOf(t[1]);
    if (idx < 0) return;
    var n = sheet.getLastRow() - 1;
    var range = sheet.getRange(2, idx + 1, n, 1);
    var vals = range.getValues();
    var out = vals.map(function (r) {
      var v = r[0];
      if (v === '' || v == null) return [''];
      var str = typeof v === 'number' ? String(Math.round(v)) : String(v).trim();
      var fix = false;
      if (typeof v === 'number' && /^[1-9]\d{7,8}$/.test(str)) fix = true;
      else if (typeof v !== 'number' && /^9\d{8}$/.test(str)) fix = true;
      if (fix) {
        str = '0' + str;
        fixed++;
      }
      return [str];
    });
    sheet.getRange(2, idx + 1, sheet.getMaxRows() - 1, 1).setNumberFormat('@');
    range.setValues(out);
  });
  if (fixed && log) log.push('修復電話欄位：補回 ' + fixed + ' 筆被吃掉的開頭 0');
}

/**
 * 【新環境第一次使用】在 Apps Script 編輯器上方選「setup」→ 按「執行」。
 * 第一次會跳出授權視窗，全部同意即可。可以重複執行，不會刪資料，只會補缺的東西。
 * 完成後看下方「執行紀錄」，會列出做了什麼，以及第一次建立的管理員帳號密碼。
 */
/** 核心資料表 + 選用模組（Bot.gs、Copy.gs，沒貼上就略過）的資料表欄位。 */
function allSchemas_() {
  var schema = Object.assign({}, SCHEMA);
  var text = Object.assign({}, TEXT_COLUMNS);
  var mods = [];
  if (typeof botSchema_ === 'function') mods.push(botSchema_());
  if (typeof copySchema_ === 'function') mods.push(copySchema_());
  if (typeof caseNotesSchema_ === 'function') mods.push(caseNotesSchema_());
  if (typeof cloudSchema_ === 'function') mods.push(cloudSchema_());
  if (typeof trainSchema_ === 'function') mods.push(trainSchema_());
  if (typeof extSchema_ === 'function') mods.push(extSchema_());
  mods.forEach(function (m) {
    Object.assign(schema, m.schema || {});
    Object.keys(m.text || {}).forEach(function (k) {
      text[k] = m.text[k];
    });
  });
  return { schema: schema, text: text };
}

function setup() {
  var log = [];
  var ss = getDb_(true, log);

  var all = allSchemas_();
  Object.keys(all.schema).forEach(function (name) {
    ensureSheet_(ss, name, all.schema[name], all.text[name] || [], log);
  });
  if (typeof botSetup_ === 'function') {
    try {
      botSetup_(log);
    } catch (e) {
      log.push('BOT 設定初始化失敗：' + e.message);
    }
  }

  try {
    repairPhoneColumns_(log);
  } catch (e) {
    log.push('修復電話開頭 0 失敗：' + e.message);
  }
  try {
    wsMigrateFollowUps_(log);
  } catch (e) {
    log.push('遷移客戶追蹤到內建行事曆失敗：' + e.message);
  }
  importLegacyCustomers_(log);
  seedSoftwareFromCases_(log);
  try {
    repairDehongCloak(log);
  } catch (e) {
    log.push('修復備註混淆碼失敗：' + e.message);
  }
  try {
    normalizeSupplierNames(log);
  } catch (e) {
    log.push('統一供應商名稱失敗：' + e.message);
  }
  try {
    migrateLegacyCalcSheets_(log);
  } catch (e) {
    log.push('舊型錄分頁整併失敗（之後可在選型計算頁按「同步型錄」重試）：' + e.message);
  }
  try {
    importCatalogProducts_(log);
  } catch (e) {
    log.push('型錄匯入失敗（可以之後在「產品搜尋」頁按「匯入型錄產品」重試）：' + e.message);
  }

  // 試算表新建時附的空白「工作表1 / Sheet1」，沒有資料就刪掉
  ['工作表1', 'Sheet1'].forEach(function (n) {
    var s = ss.getSheetByName(n);
    if (s && ss.getSheets().length > 1 && s.getLastRow() === 0) {
      ss.deleteSheet(s);
      log.push('移除空白分頁「' + n + '」');
    }
  });

  CONFIG_KEYS.forEach(function (kv) {
    if (getConfig(kv[0]) === null) {
      getSheet(SHEET_CONFIG).appendRow([kv[0], '']);
      log.push('Config 新增設定「' + kv[0] + '」：' + kv[1]);
    }
  });

  var folderId = getOrCreateAttachmentsFolderId();
  log.push('案件附件資料夾：https://drive.google.com/drive/folders/' + folderId);

  var usersSheet = getSheet(SHEET_USERS);
  if (usersSheet.getLastRow() < 2) {
    var password = randomPassword_(10);
    appendObjectRow(SHEET_USERS, { Username: 'admin', PasswordHash: sha256(password), Role: 'admin', DisplayName: '管理員' });
    log.push('★ 已建立管理員帳號 ── 帳號：admin\u3000密碼：' + password + '（請記下來，登入後可到 Users 分頁新增其他人）');
  }

  installWarmTrigger_();
  log.push('已設定每 ' + WARM_TRIGGER_MINUTES + ' 分鐘自動喚醒一次（keepWarm），減少第一次操作的等待時間');

  log.push('資料庫試算表：' + ss.getUrl());
  log.push('✔ 初始化完成。下一步：右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」→ 存取權選「所有人」→ 部署，把網址貼到前端 config.js 的 API_URL');
  log.forEach(function (line) {
    Logger.log(line);
  });
  return log.join('\n');
}

// ------------------------------------------------------------
// 資料庫管理：容量檢視 + 釋放空白儲存格（僅 admin）
// Google 試算表上限是「每個檔案 1,000 萬個儲存格」（列 × 欄，空白的也算）。新增工作表預設 1000 列 × 26 欄 = 26,000 格，
// 所以沒資料的工作表也佔空間。dbTrim 把每個工作表最後一筆資料後面多出來的空白列刪掉（保留 20 列緩衝、至少 21 列），不動資料與欄位。
// ------------------------------------------------------------
var DB_CELL_LIMIT = 10000000;
var DB_KEEP_SPARE_ROWS = 20;

/** 這個工作表「資料最後一列 + 緩衝」要保留的列數（至少 21 列）。 */
function dbKeepRows_(sheet) {
  return Math.max(sheet.getLastRow() + DB_KEEP_SPARE_ROWS, DB_KEEP_SPARE_ROWS + 1);
}

function dbSheetInfo_(sheet) {
  var maxRows = sheet.getMaxRows();
  var maxCols = sheet.getMaxColumns();
  var keep = dbKeepRows_(sheet);
  return {
    name: sheet.getName(),
    dataRows: Math.max(0, sheet.getLastRow() - 1),
    maxRows: maxRows,
    maxCols: maxCols,
    cells: maxRows * maxCols,
    releasable: maxRows > keep ? (maxRows - keep) * maxCols : 0,
  };
}

function handleDbStatus(body) {
  var sheets = getDb_(false).getSheets().map(dbSheetInfo_);
  var total = 0;
  var releasable = 0;
  sheets.forEach(function (s) {
    total += s.cells;
    releasable += s.releasable;
  });
  sheets.sort(function (a, b) {
    return b.cells - a.cells;
  });
  return { success: true, sheets: sheets, totalCells: total, limit: DB_CELL_LIMIT, percent: Math.round((total / DB_CELL_LIMIT) * 10000) / 100, releasable: releasable };
}

function handleDbTrim(body) {
  return withLock_(function () {
    var released = 0;
    var trimmed = 0;
    getDb_(false).getSheets().forEach(function (sheet) {
      var keep = dbKeepRows_(sheet);
      var max = sheet.getMaxRows();
      if (max > keep) {
        released += (max - keep) * sheet.getMaxColumns();
        sheet.deleteRows(keep + 1, max - keep);
        trimmed++;
      }
    });
    SpreadsheetApp.flush();
    var st = handleDbStatus(body);
    st.released = released;
    st.trimmedSheets = trimmed;
    return st;
  });
}

/** 定時觸發用：碰一下試算表跟快取，讓 Apps Script 保持「熱」的狀態，網頁操作比較不會卡好幾秒。 */
function keepWarm() {
  getDb_(false).getSheets().length;
  CacheService.getScriptCache().get('warm');
}

/** 綁在試算表時，打開試算表會多一個「AOI 系統」選單，可以直接在試算表裡執行初始化。 */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('AOI 系統').addItem('初始化 / 檢查分頁（setup）', 'setup').addToUi();
  } catch (e) {
    // 不是從試算表開啟（例如獨立的 Apps Script 專案）就略過
  }
}

/**
 * 取得資料庫試算表：
 *   - 程式綁在試算表上（從試算表「擴充功能 → Apps Script」建立）→ 用那份試算表
 *   - 獨立的 Apps Script 專案 → 用 setup 建立的試算表（ID 存在指令碼屬性 SPREADSHEET_ID）
 * createIfMissing = true 時（setup 用），找不到就自動新建一份。
 */
function getDb_(createIfMissing, log) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) {
      if (!createIfMissing) throw new Error('資料庫試算表打不開（可能被刪除或沒有權限），請重新執行 setup');
    }
  }
  if (!createIfMissing) throw new Error('找不到資料庫試算表，請先在 Apps Script 編輯器執行 setup');
  var created = SpreadsheetApp.create('AOI系統資料庫');
  props.setProperty('SPREADSHEET_ID', created.getId());
  if (log) log.push('已建立新的資料庫試算表「AOI系統資料庫」');
  return created;
}

/** 建立分頁或補齊欄位，並把標題列加粗、凍結、指定純文字欄位。 */
function ensureSheet_(ss, name, columns, textColumns, log) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    log.push('建立分頁「' + name + '」');
  }
  var lastCol = sheet.getLastColumn();
  var header = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  var missing = columns.filter(function (c) {
    return header.indexOf(c) === -1;
  });
  if (missing.length) {
    // 標題列全空（新分頁）就從第 1 欄開始寫，否則接在最後一欄後面
    var startCol = header.join('') === '' ? 1 : lastCol + 1;
    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
    if (header.join('') !== '') log.push('分頁「' + name + '」補上欄位：' + missing.join('、'));
    header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  }

  var headerRange = sheet.getRange(1, 1, 1, header.length);
  headerRange.setFontWeight('bold').setBackground('#eef2f7');
  if (sheet.getFrozenRows() < 1) sheet.setFrozenRows(1);

  var dataRows = sheet.getMaxRows() - 1;
  textColumns.forEach(function (c) {
    var idx = header.indexOf(c);
    if (idx > -1 && dataRows > 0) sheet.getRange(2, idx + 1, dataRows, 1).setNumberFormat('@');
  });
  return sheet;
}

function installWarmTrigger_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'keepWarm') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('keepWarm').timeBased().everyMinutes(WARM_TRIGGER_MINUTES).create();
}

/** 產生隨機密碼（用 UUID 的亂數，去掉容易看錯的 0/O、1/l/I）。 */
function randomPassword_(len) {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  var out = '';
  for (var i = 0; i < len; i++) out += chars.charAt((bytes[i] + 256) % chars.length);
  return out;
}

// ------------------------------------------------------------
// 4. 共用小工具
// ------------------------------------------------------------

function getSheet(name) {
  var sheet = getDb_(false).getSheetByName(name);
  if (!sheet) throw new Error('找不到分頁: ' + name + '，請在 Apps Script 編輯器執行一次 setup 自動建立。');
  return sheet;
}

function rowToObject(header, row) {
  var obj = {};
  header.forEach(function (h, i) {
    obj[h] = normalizeCellValue(row[i]);
  });
  return obj;
}

/**
 * 試算表會把寫進去的 "2026-09-23" 文字自動轉成日期格式，讀出來變成 Date 物件，
 * 跟字串比對永遠不相等，傳到前端也會變成 ISO 時間字串。
 * 這裡統一把日期儲存格轉回 yyyy-MM-dd 字串。
 */
function normalizeCellValue(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'GMT+8', 'yyyy-MM-dd');
  return v;
}

/** 今天日期字串 yyyy-MM-dd（台灣時間）。 */
function todayStr() {
  return Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd');
}

/** yyyy-MM-dd 字串加減天數（台灣沒有日光節約時間，直接加毫秒即可）。 */
function addDaysStr(dateStr, n) {
  var d = new Date(dateStr + 'T00:00:00+08:00');
  return Utilities.formatDate(new Date(d.getTime() + n * 86400000), 'GMT+8', 'yyyy-MM-dd');
}

function isDateStr(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
}

function sheetToObjects(sheetName) {
  var sheet = getSheet(sheetName);
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return { header: data[0] || [], rows: [] };
  var header = data[0];
  var rows = data.slice(1).map(function (r) {
    return rowToObject(header, r);
  });
  return { header: header, rows: rows };
}

/**
 * 寫入鎖：同一時間只讓一個請求寫資料，避免兩個人同時新增時算到同一列（後寫的蓋掉先寫的）。
 * 可以巢狀呼叫（外層已經拿到鎖時直接執行），等太久（30 秒）會丟出錯誤請使用者稍後再試。
 */
var LOCK_DEPTH_ = 0;
function withLock_(fn) {
  if (LOCK_DEPTH_ > 0) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('系統忙碌中（其他人正在寫入資料），請稍後再試一次');
  LOCK_DEPTH_++;
  try {
    return fn();
  } finally {
    LOCK_DEPTH_--;
    lock.releaseLock();
  }
}

/** 列數不夠就自動補列（釋放空白儲存格 dbTrim 之後，工作表可能剛好只剩幾列空白）。lastNeededRow = 這次寫入要用到的最後一列。 */
function ensureRows_(sheet, lastNeededRow) {
  var max = sheet.getMaxRows();
  if (lastNeededRow > max) sheet.insertRowsAfter(max, Math.max(100, lastNeededRow - max));
}

/** 這個分頁要強制純文字的欄位（核心分頁 + 選用模組的分頁）。 */
function textColsFor_(sheetName) {
  if (TEXT_COLUMNS[sheetName]) return TEXT_COLUMNS[sheetName];
  return allSchemas_().text[sheetName] || [];
}

function appendObjectRow(sheetName, obj) {
  return withLock_(function () {
    var sheet = getSheet(sheetName);
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var row = header.map(function (h) {
      return obj.hasOwnProperty(h) ? obj[h] : '';
    });
    // 電話、編號這類文字欄位要先把儲存格設成「純文字」再寫入，不然 0912... 會被 Sheets 當數字吃掉開頭的 0
    var target = sheet.getLastRow() + 1;
    ensureRows_(sheet, target);
    textColsFor_(sheetName).forEach(function (c) {
      var i = header.indexOf(c);
      if (i > -1) sheet.getRange(target, i + 1).setNumberFormat('@');
    });
    sheet.getRange(target, 1, 1, row.length).setValues([row]);
    return target;
  });
}

/** 依欄位名稱更新某一列的部分欄位。fields = {欄位名: 新值}。 */
function updateRowFields(sheetName, rowNum, fields) {
  var sheet = getSheet(sheetName);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var textCols = textColsFor_(sheetName);
  Object.keys(fields || {}).forEach(function (key) {
    var col = header.indexOf(key);
    if (col < 0) return;
    var cell = sheet.getRange(rowNum, col + 1);
    if (textCols.indexOf(key) > -1) cell.setNumberFormat('@'); // 電話等文字欄位：先設純文字再寫，避免開頭的 0 消失
    cell.setValue(fields[key]);
  });
  return header;
}

/** 讀取某一列目前完整內容，組成物件。 */
function readRowAsObject(sheetName, rowNum) {
  var sheet = getSheet(sheetName);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var values = sheet.getRange(rowNum, 1, 1, sheet.getLastColumn()).getValues()[0];
  return rowToObject(header, values);
}

function getConfig(key) {
  var sheet = getSheet(SHEET_CONFIG);
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === key) return data[i][1];
  }
  return null;
}

/** 寫入/更新 Config 分頁的一筆設定，key 不存在就新增一列。 */
function setConfig(key, value) {
  var sheet = getSheet(SHEET_CONFIG);
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === key) {
      sheet.getRange(i + 1, 2).setValue(value);
      return;
    }
  }
  sheet.appendRow([key, value]);
}

/** 取得(或第一次自動建立)附件存放用的雲端硬碟資料夾，資料夾ID存在 Config 的 AttachmentsFolderId。 */
function getOrCreateAttachmentsFolderId() {
  var id = getConfig('AttachmentsFolderId');
  if (id) {
    try {
      DriveApp.getFolderById(id);
      return id;
    } catch (e) {
      // 資料夾被刪掉或ID失效，往下重新建立一個
    }
  }
  var folder = DriveApp.createFolder('AOI系統附件');
  setConfig('AttachmentsFolderId', folder.getId());
  return folder.getId();
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sha256(text) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return raw
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

/** 手動在 Apps Script 編輯器執行這個函式來產生密碼雜湊值，用法見 README。 */
function generatePasswordHash() {
  Logger.log(sha256('changeme'));
}

// ------------------------------------------------------------
// 登入 / 驗證
// ------------------------------------------------------------
/** 台灣時間 yyyy-MM-dd HH:mm。 */
function nowStr() {
  return Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd HH:mm');
}

/**
 * 發一個一般工作階段 token（快取最多 6 小時，這是 Apps Script 快取的上限）。
 * 真正「不用一直登入」靠的是 Devices 分頁記住的裝置：token 過期時前端會自動用裝置權杖換新的，使用者看不到。
 * token 裡記下 deviceId，才能知道這是哪一台裝置、被強制登出時馬上失效。
 */
function issueSessionToken_(username, displayName, deviceId) {
  var token = Utilities.getUuid();
  CacheService.getScriptCache().put('token_' + token, JSON.stringify({ username: username, displayName: displayName, deviceId: deviceId || '' }), 21600);
  if (deviceId) CacheService.getScriptCache().remove('revoked_' + deviceId);
  return token;
}

function findUserRow_(username) {
  var sheet = getSheet(SHEET_USERS);
  var data = sheet.getDataRange().getValues();
  var header = data[0];
  var uCol = header.indexOf('Username');
  for (var i = 1; i < data.length; i++) {
    if (data[i][uCol] === username) return rowToObject(header, data[i]);
  }
  return null;
}

// ---- 登入歷程（LoginLogs）----
var DEFAULT_LOGIN_KEEP = 20;

function getLoginKeep_() {
  var v = Number(getConfig('LoginLogKeep'));
  return v >= 1 ? v : DEFAULT_LOGIN_KEEP;
}

/** 這台裝置、這個帳號目前「還沒結束」的那一筆登入紀錄（列號），沒有回傳 -1。 */
function findOpenLogRow_(deviceId, username) {
  var data = getSheet(SHEET_LOGIN_LOGS).getDataRange().getValues();
  var h = data[0];
  var dCol = h.indexOf('DeviceId');
  var uCol = h.indexOf('Username');
  var eCol = h.indexOf('EndTime');
  var rCol = h.indexOf('Result');
  for (var i = data.length - 1; i >= 1; i--) {
    if (data[i][dCol] === deviceId && data[i][uCol] === username && !data[i][eCol] && data[i][rCol] === '成功') return i + 1;
  }
  return -1;
}

function closeOpenLogs_(deviceId, username, reason) {
  var row;
  var guard = 0;
  while ((row = findOpenLogRow_(deviceId, username)) > -1 && guard++ < 20) {
    updateRowFields(SHEET_LOGIN_LOGS, row, { EndTime: nowStr(), EndReason: reason });
  }
}

function appendLoginLog_(username, displayName, result, deviceId, deviceLabel) {
  var now = nowStr();
  appendObjectRow(SHEET_LOGIN_LOGS, {
    LoginTime: now,
    Username: username || '',
    DisplayName: displayName || '',
    Result: result,
    DeviceId: deviceId || '',
    DeviceLabel: deviceLabel || '',
    LastActive: result === '成功' ? now : '',
    EndTime: result === '成功' ? '' : now,
    EndReason: result === '成功' ? '' : '密碼錯誤',
  });
}

/** 每個帳號只保留最近 keep 筆歷程，超過的最舊紀錄刪掉（還在登入中的那筆一定保留）。 */
function trimLoginLogs_(username) {
  var keep = getLoginKeep_();
  var sheet = getSheet(SHEET_LOGIN_LOGS);
  var data = sheet.getDataRange().getValues();
  var h = data[0];
  var uCol = h.indexOf('Username');
  var eCol = h.indexOf('EndTime');
  var rows = [];
  for (var i = 1; i < data.length; i++) {
    if (data[i][uCol] === username) rows.push({ row: i + 1, open: !data[i][eCol] });
  }
  var excess = rows.length - keep;
  if (excess <= 0) return 0;
  var toDelete = [];
  for (var k = 0; k < rows.length && toDelete.length < excess; k++) {
    if (!rows[k].open) toDelete.push(rows[k].row);
  }
  toDelete.sort(function (a, b) {
    return b - a;
  });
  toDelete.forEach(function (r) {
    sheet.deleteRow(r);
  });
  return toDelete.length;
}

// 防猜密碼：同一帳號連續打錯 LOGIN_FAIL_MAX 次，暫停登入 LOGIN_FAIL_SEC 秒（期間打對也不放行；每錯一次重新計時）
var LOGIN_FAIL_MAX = 10;
var LOGIN_FAIL_SEC = 900;

function handleLogin(body) {
  var username = body.username;
  var password = body.password;
  var cache = CacheService.getScriptCache();
  var failKey = 'loginfail_' + String(username || '').slice(0, 80);
  var fails = Number(cache.get(failKey) || 0);
  if (fails >= LOGIN_FAIL_MAX) return { success: false, message: '密碼錯誤太多次，這個帳號暫停登入 15 分鐘。忘記密碼請按「忘記密碼」或聯絡管理員。' };
  var user = findUserRow_(username);
  var pwOk = !!user && user['PasswordHash'] === sha256(password);
  var viaReset = !pwOk && !!user && resetPasswordValid_(user, password);
  if (!pwOk && !viaReset) {
    if (username) {
      cache.put(failKey, String(fails + 1), LOGIN_FAIL_SEC);
      appendLoginLog_(String(username), '', '失敗', body.deviceId, body.deviceLabel);
    }
    return { success: false, message: '帳號或密碼錯誤' };
  }
  cache.remove(failKey);
  var userRow = findUserRowIndex_(username);
  if (viaReset) {
    // 用忘記密碼的臨時密碼登入：臨時密碼正式取代舊密碼（只能用一次），而且必須馬上改成自己的密碼
    updateRowFields(SHEET_USERS, userRow, { PasswordHash: sha256(password), ResetHash: '', ResetExpires: '', ResetRequestedAt: '', MustChange: '是' });
    user['MustChange'] = '是';
  } else if (user['ResetHash'] || user['ResetRequestedAt']) {
    updateRowFields(SHEET_USERS, userRow, { ResetHash: '', ResetExpires: '', ResetRequestedAt: '' }); // 想起密碼了：作廢還沒用的臨時密碼
  }

  var displayName = user['DisplayName'] || username;
  var token = issueSessionToken_(username, displayName, body.deviceId);
  var result = { success: true, token: token, username: username, displayName: displayName, role: user['Role'] || '', access: accessOf_(user), mustChange: String(user['MustChange']) === '是' };

  // 前端有傳裝置 ID 的話（「記住這台裝置」），額外發一組長效裝置權杖，讓下次自動登入不用再打密碼
  if (body.deviceId) {
    closeOpenLogs_(body.deviceId, username, '重新登入');
    result.deviceToken = rememberDevice_(body.deviceId, username, body.deviceLabel);
  }
  appendLoginLog_(username, displayName, '成功', body.deviceId, body.deviceLabel);
  trimLoginLogs_(username);
  return result;
}

/**
 * 記住裝置：產生一組長效權杖，雜湊後存進 Devices 分頁（同一裝置同一帳號重複登入會更新同一列，不會一直增加）。
 * 回傳明文權杖給前端存進瀏覽器 cookie，伺服器只留雜湊值，跟密碼的存法一樣。
 */
function rememberDevice_(deviceId, username, deviceLabel) {
  var deviceToken = Utilities.getUuid() + Utilities.getUuid();
  var today = todayStr();
  var now = nowStr();
  var sheet = getSheet(SHEET_DEVICES);
  var data = sheet.getDataRange().getValues();
  var header = data[0];
  var idCol = header.indexOf('DeviceId');
  var userCol = header.indexOf('Username');

  for (var i = 1; i < data.length; i++) {
    if (data[i][idCol] === deviceId && data[i][userCol] === username) {
      updateRowFields(SHEET_DEVICES, i + 1, { TokenHash: sha256(deviceToken), DeviceLabel: deviceLabel || data[i][header.indexOf('DeviceLabel')], LastSeenDate: today, LoginTime: now, LastSeenTime: now });
      return deviceToken;
    }
  }
  appendObjectRow(SHEET_DEVICES, { DeviceId: deviceId, Username: username, DeviceLabel: deviceLabel || '', TokenHash: sha256(deviceToken), CreatedDate: today, LastSeenDate: today, LoginTime: now, LastSeenTime: now });
  return deviceToken;
}

/** 前端帶著瀏覽器 cookie 存的 deviceId + deviceToken 來，不用打密碼就換一個新的工作階段 token（使用者完全無感）。 */
function handleResumeSession(body) {
  if (!body.deviceId || !body.deviceToken) return { success: false, message: '缺少裝置資訊' };

  var sheet = getSheet(SHEET_DEVICES);
  var data = sheet.getDataRange().getValues();
  var header = data[0];
  var idCol = header.indexOf('DeviceId');
  var hashCol = header.indexOf('TokenHash');
  var userCol = header.indexOf('Username');
  var tokenHash = sha256(body.deviceToken);

  for (var i = 1; i < data.length; i++) {
    if (data[i][idCol] === body.deviceId && data[i][hashCol] === tokenHash) {
      var username = data[i][userCol];
      var user = findUserRow_(username);
      if (!user) return { success: false, message: '帳號不存在，請重新登入' }; // 帳號被刪除
      updateRowFields(SHEET_DEVICES, i + 1, { LastSeenDate: todayStr(), LastSeenTime: nowStr() });
      var logRow = findOpenLogRow_(body.deviceId, username);
      if (logRow > -1) updateRowFields(SHEET_LOGIN_LOGS, logRow, { LastActive: nowStr() });
      var displayName = user['DisplayName'] || username;
      return { success: true, token: issueSessionToken_(username, displayName, body.deviceId), username: username, displayName: displayName, role: user['Role'] || '', access: accessOf_(user), mustChange: String(user['MustChange']) === '是' };
    }
  }
  return { success: false, message: '這台裝置的登入紀錄已被移除，請重新輸入帳密登入' };
}

/** 結束一台裝置的登入：關掉歷程、讓這台裝置還在用的 token 馬上失效、刪掉記住的裝置。 */
function endDeviceRow_(sheet, rowNum, reason) {
  var obj = readRowAsObject(SHEET_DEVICES, rowNum);
  closeOpenLogs_(obj['DeviceId'], obj['Username'], reason);
  CacheService.getScriptCache().put('revoked_' + obj['DeviceId'], '1', 21600);
  sheet.deleteRow(rowNum);
}

/** 按「登出」：把這台裝置結束掉，下次要重新輸入帳密。 */
function handleLogoutDevice(body) {
  if (!body.deviceId) return { success: true };
  var sheet = getSheet(SHEET_DEVICES);
  var data = sheet.getDataRange().getValues();
  var header = data[0];
  var idCol = header.indexOf('DeviceId');
  var userCol = header.indexOf('Username');
  for (var i = data.length - 1; i >= 1; i--) {
    if (data[i][idCol] === body.deviceId && data[i][userCol] === body._user.username) endDeviceRow_(sheet, i + 1, '本人登出');
  }
  closeOpenLogs_(body.deviceId, body._user.username, '本人登出');
  return { success: true };
}

/** 只有 admin 角色能用的管理功能。 */
function requireAdmin_(body) {
  var user = findUserRow_(body._user.username);
  if (!user || user['Role'] !== 'admin') throw new Error('權限不足，只有管理員可以使用這個功能');
}

/** 驗證 token，回傳 { username, displayName, deviceId }；這台裝置被強制登出的話直接擋掉。 */
function requireAuth(body) {
  var token = body.token;
  if (!token && body.apiKey) return apiKeyAuth_(body.apiKey); // 個人 API 金鑰（給其他 AI／程式用，權限＝本人）
  if (!token) throw new Error('尚未登入');
  var cache = CacheService.getScriptCache();
  var cached = cache.get('token_' + token);
  if (!cached) throw new Error('登入已逾期，請重新登入');
  var user;
  try {
    user = JSON.parse(cached);
  } catch (e) {
    // 舊版登入時快取裡只存帳號字串
    user = { username: cached, displayName: cached };
  }
  if (user.deviceId && cache.get('revoked_' + user.deviceId)) throw new Error('這台裝置已被登出，請重新登入');
  return user;
}

/** 約每 5 分鐘（有操作時）更新這台裝置的「最後使用」，避免每個動作都寫試算表。 */
function touchSession_(user) {
  if (!user || !user.deviceId) return;
  var cache = CacheService.getScriptCache();
  var key = 'touch_' + user.deviceId;
  if (cache.get(key)) return;
  cache.put(key, '1', 300);
  try {
    var now = nowStr();
    var sheet = getSheet(SHEET_DEVICES);
    var data = sheet.getDataRange().getValues();
    var h = data[0];
    for (var i = 1; i < data.length; i++) {
      if (data[i][h.indexOf('DeviceId')] === user.deviceId && data[i][h.indexOf('Username')] === user.username) {
        updateRowFields(SHEET_DEVICES, i + 1, { LastSeenDate: todayStr(), LastSeenTime: now });
        break;
      }
    }
    var logRow = findOpenLogRow_(user.deviceId, user.username);
    if (logRow > -1) updateRowFields(SHEET_LOGIN_LOGS, logRow, { LastActive: now });
  } catch (e) {
    // 更新「最後使用」失敗不影響正常操作
  }
}

// ---- 登入紀錄管理頁（僅 admin）----
function parseTime_(str) {
  var t = String(str || '');
  if (t.length < 16) return null;
  var d = new Date(t.slice(0, 10) + 'T' + t.slice(11, 16) + ':00+08:00');
  return isNaN(d.getTime()) ? null : d;
}

function minutesBetween_(a, b) {
  var x = parseTime_(a);
  var y = parseTime_(b);
  if (!x || !y) return 0;
  return Math.max(0, Math.round((y.getTime() - x.getTime()) / 60000));
}

function handleGetLoginOverview(body) {
  var names = {};
  sheetToObjects(SHEET_USERS).rows.forEach(function (u) {
    names[u['Username']] = u['DisplayName'] || u['Username'];
  });
  var data = sheetToObjects(SHEET_DEVICES);
  var devices = data.rows.map(function (r, i) {
    return {
      RowIndex: i + 2,
      Username: r['Username'],
      DisplayName: names[r['Username']] || r['Username'],
      DeviceLabel: r['DeviceLabel'],
      LoginTime: r['LoginTime'] || r['CreatedDate'],
      LastSeenTime: r['LastSeenTime'] || r['LastSeenDate'],
      IsCurrent: r['DeviceId'] === body._user.deviceId,
    };
  });
  devices.sort(function (a, b) {
    return String(b.LastSeenTime).localeCompare(String(a.LastSeenTime));
  });
  return { success: true, devices: devices, keep: getLoginKeep_(), logCount: sheetToObjects(SHEET_LOGIN_LOGS).rows.length };
}

function handleGetLoginLogs(body) {
  var from = body.from || '0000-00-00';
  var to = body.to || '9999-99-99';
  var kw = String(body.keyword || '').toLowerCase();
  var logs = [];
  sheetToObjects(SHEET_LOGIN_LOGS).rows.forEach(function (r, i) {
    var day = String(r['LoginTime']).slice(0, 10);
    if (day < from || day > to) return;
    if (body.result && r['Result'] !== body.result) return;
    if (kw && [r['Username'], r['DisplayName'], r['DeviceLabel']].join(' ').toLowerCase().indexOf(kw) === -1) return;
    var end = r['EndTime'] || r['LastActive'];
    logs.push({
      RowIndex: i + 2,
      LoginTime: r['LoginTime'],
      Username: r['Username'],
      DisplayName: r['DisplayName'],
      Result: r['Result'],
      DeviceLabel: r['DeviceLabel'],
      LastActive: r['LastActive'],
      EndTime: r['EndTime'],
      EndReason: r['EndReason'],
      Minutes: r['Result'] === '成功' ? minutesBetween_(r['LoginTime'], r['LastActive'] || end) : 0,
      Active: r['Result'] === '成功' && !r['EndTime'],
    });
  });
  logs.sort(function (a, b) {
    return String(b.LoginTime).localeCompare(String(a.LoginTime));
  });

  var summary = {};
  logs.forEach(function (l) {
    var u = summary[l.Username] || (summary[l.Username] = { Username: l.Username, DisplayName: l.DisplayName, Logins: 0, Fails: 0, Minutes: 0, LastLogin: '', LastDevice: '' });
    if (l.DisplayName) u.DisplayName = l.DisplayName;
    if (l.Result === '成功') {
      u.Logins++;
      u.Minutes += l.Minutes;
      if (!u.LastLogin || l.LoginTime > u.LastLogin) {
        u.LastLogin = l.LoginTime;
        u.LastDevice = l.DeviceLabel;
      }
    } else {
      u.Fails++;
    }
  });
  var summaryList = Object.keys(summary).map(function (k) {
    return summary[k];
  });
  summaryList.sort(function (a, b) {
    return b.Minutes - a.Minutes;
  });
  return { success: true, logs: logs, summary: summaryList };
}

/** scope: device(rowIndex) / user(username) / all。永遠不會把「目前正在操作的這台裝置」登出，避免把自己鎖在外面。 */
function handleForceLogout(body) {
  var sheet = getSheet(SHEET_DEVICES);
  var data = sheet.getDataRange().getValues();
  var h = data[0];
  var count = 0;
  for (var i = data.length - 1; i >= 1; i--) {
    var isSelf = data[i][h.indexOf('DeviceId')] === body._user.deviceId;
    var match = body.scope === 'all' || (body.scope === 'user' && data[i][h.indexOf('Username')] === body.username) || (body.scope === 'device' && i + 1 === Number(body.rowIndex));
    if (match && !isSelf) {
      endDeviceRow_(sheet, i + 1, '管理員強制登出');
      count++;
    }
  }
  return { success: true, count: count };
}

/** 一鍵清除歷程：刪掉已結束的紀錄與失敗紀錄，還在登入中的保留。 */
function handleClearLoginLogs(body) {
  var sheet = getSheet(SHEET_LOGIN_LOGS);
  var data = sheet.getDataRange().getValues();
  var eCol = data[0].indexOf('EndTime');
  var n = 0;
  for (var i = data.length - 1; i >= 1; i--) {
    if (data[i][eCol]) {
      sheet.deleteRow(i + 1);
      n++;
    }
  }
  return { success: true, deleted: n };
}

function handleSetLoginKeep(body) {
  var keep = Math.min(Math.max(Math.floor(Number(body.keep)) || DEFAULT_LOGIN_KEEP, 1), 500);
  setConfig('LoginLogKeep', keep);
  var seen = {};
  sheetToObjects(SHEET_LOGIN_LOGS).rows.forEach(function (r) {
    seen[r['Username']] = true;
  });
  Object.keys(seen).forEach(function (u) {
    trimLoginLogs_(u);
  });
  return { success: true, keep: keep, logCount: sheetToObjects(SHEET_LOGIN_LOGS).rows.length };
}

// ---- 個人資料（只能改自己的）----
function handleGetProfile(body) {
  var u = findUserRow_(body._user.username);
  if (!u) return { success: false, message: '帳號不存在' };
  return { success: true, profile: { Username: u['Username'], DisplayName: u['DisplayName'] || u['Username'], Role: u['Role'], RoleLabel: ROLE_LABELS[u['Role']] || u['Role'], Phone: u['Phone'] || '', Email: u['Email'] || '', Birthday: u['Birthday'] || '' }, access: accessOf_(u), mustChange: String(u['MustChange']) === '是' };
}

function handleUpdateProfile(body) {
  var name = String(body.displayName || '').trim();
  if (!name) return { success: false, message: '姓名不能空白' };
  var email = String(body.email || '').trim();
  if (email && (email.indexOf('@') < 1 || email.indexOf('.', email.indexOf('@')) < 0 || email.indexOf(' ') > -1)) return { success: false, message: 'Email 格式不正確' };
  var birthday = String(body.birthday || '').trim();
  if (birthday && !isDateStr(birthday)) return { success: false, message: '生日格式要是 YYYY-MM-DD' };
  var row = findUserRowIndex_(body._user.username);
  if (row === -1) return { success: false, message: '帳號不存在' };
  updateRowFields(SHEET_USERS, row, { DisplayName: name, Phone: String(body.phone || '').trim(), Email: email, Birthday: birthday });
  // 登入中的 token 也換成新姓名，畫面與之後新增的資料才會用新名字
  var cache = CacheService.getScriptCache();
  if (body.token && !body._user.viaApi) cache.put('token_' + body.token, JSON.stringify({ username: body._user.username, displayName: name, deviceId: body._user.deviceId || '' }), 21600);
  return { success: true, displayName: name };
}

function handleChangePassword(body) {
  var u = findUserRow_(body._user.username);
  if (!u || u['PasswordHash'] !== sha256(String(body.oldPassword || ''))) return { success: false, message: '目前的密碼不正確' };
  var np = String(body.newPassword || '');
  if (np.length < 6) return { success: false, message: '新密碼至少要 6 個字' };
  if (np === String(body.oldPassword || '')) return { success: false, message: '新密碼不能和目前的密碼一樣' };
  updateRowFields(SHEET_USERS, findUserRowIndex_(body._user.username), { PasswordHash: sha256(np), MustChange: '', ResetHash: '', ResetExpires: '', ResetRequestedAt: '' });
  return { success: true };
}

// ------------------------------------------------------------
// 忘記密碼
//  ・登入頁輸入帳號 → 帳號有登記 Email：產生臨時密碼（30 分鐘內有效、只能用一次）寄到該 Email；原本的密碼在臨時密碼被使用之前仍然有效
//  ・帳號沒登記 Email：不寄密碼，只寄通知給管理員（Config 的 ResetNotifyUsers 指定，沒設定 = 所有有 Email 的管理員）；
//    管理員驗證本人身分後，到「帳號管理」按「重設密碼」，親自把新密碼告訴本人
//  ・用臨時密碼 / 管理員重設的密碼登入後（MustChange），伺服器擋掉其他所有動作，一定要先改成自己的密碼
//  ・不論帳號存在與否、有沒有 Email，回應都一樣（不讓人猜帳號）；每個帳號每分鐘 1 次、每小時 3 次，全系統每小時 30 次
// ------------------------------------------------------------
var RESET_TEMP_MINUTES = 30;

function resetPasswordValid_(user, password) {
  var hash = String(user['ResetHash'] || '');
  var exp = Number(user['ResetExpires']) || 0;
  return !!hash && !!password && exp > Date.now() && hash === sha256(password);
}

function validEmail_(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim());
}

/** 忘記密碼通知要寄給哪些管理員（有 Email 的才寄）：Config ResetNotifyUsers（逗號分隔帳號）；沒設定 = 全部管理員。 */
function resetNotifyAdmins_() {
  var picked = String(getConfig('ResetNotifyUsers') || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  return sheetToObjects(SHEET_USERS).rows.filter(function (u) {
    return u['Role'] === 'admin' && (!picked.length || picked.indexOf(String(u['Username'])) > -1);
  });
}

function sendResetMail_(to, subject, text) {
  GmailApp.sendEmail(to, subject, text, { name: 'AOI 系統' });
}

function handleRequestPasswordReset(body) {
  var generic = { success: true, message: '已受理。若帳號存在：有登記 Email 的，臨時密碼會寄到該 Email（30 分鐘內有效，也請看垃圾信件匣）；沒有登記 Email 的，已通知管理員，驗證身分後會親自告知新密碼。' };
  var username = String(body.username || '').trim();
  if (!username || username.length > 60) return { success: false, message: '請輸入帳號' };
  var cache = CacheService.getScriptCache();
  if (cache.get('pwr_cool_' + username)) return { success: false, message: '剛剛已經申請過了，請等 1 分鐘再試（也請檢查垃圾信件匣）' };
  var hourKey = 'pwr_hr_' + username;
  if (Number(cache.get(hourKey) || 0) >= 3) return { success: false, message: '申請次數太多了（每小時最多 3 次），請稍後再試，或直接聯絡管理員' };
  var allKey = 'pwr_all';
  if (Number(cache.get(allKey) || 0) >= 30) return { success: false, message: '系統忙碌中，請稍後再試，或直接聯絡管理員' };
  cache.put('pwr_cool_' + username, '1', 60);
  cache.put(hourKey, String(Number(cache.get(hourKey) || 0) + 1), 3600);
  cache.put(allKey, String(Number(cache.get(allKey) || 0) + 1), 3600);

  var user = findUserRow_(username);
  if (!user) return generic;
  var row = findUserRowIndex_(username);
  var email = String(user['Email'] || '').trim();
  var name = user['DisplayName'] || username;

  if (validEmail_(email)) {
    var temp = randomPassword_(10);
    updateRowFields(SHEET_USERS, row, { ResetHash: sha256(temp), ResetExpires: Date.now() + RESET_TEMP_MINUTES * 60000, ResetRequestedAt: nowStr() });
    try {
      sendResetMail_(
        email,
        '【AOI 系統】臨時密碼',
        name + ' 您好，\n\n' +
          '有人（應該是您）在 AOI 系統申請忘記密碼。您的臨時密碼是：\n\n    ' + temp + '\n\n' +
          '・臨時密碼 ' + RESET_TEMP_MINUTES + ' 分鐘內有效，只能使用一次。\n' +
          '・用帳號「' + username + '」加這組臨時密碼登入後，系統會要求您立刻設定新密碼。\n' +
          '・如果不是您申請的，請忽略這封信；您原本的密碼不受影響，臨時密碼過期後自動失效。'
      );
      return generic;
    } catch (e) {
      updateRowFields(SHEET_USERS, row, { ResetHash: '', ResetExpires: '' }); // 寄不出去的臨時密碼不留著，改走管理員處理
    }
  }
  // 沒有 Email（或寄信失敗）：通知管理員，由管理員驗證後親自告知新密碼
  updateRowFields(SHEET_USERS, row, { ResetRequestedAt: nowStr() });
  resetNotifyAdmins_().forEach(function (a) {
    if (!validEmail_(a['Email'])) return;
    try {
      sendResetMail_(
        String(a['Email']).trim(),
        '【AOI 系統】' + name + ' 申請忘記密碼',
        (a['DisplayName'] || a['Username']) + ' 您好，\n\n' +
          '帳號「' + username + '」（' + name + '）剛剛在登入頁申請忘記密碼，但這個帳號' + (validEmail_(email) ? '的 Email 寄信失敗' : '沒有登記 Email') + '。\n\n' +
          '請先用電話或當面確認是本人，再到「帳號管理」按該帳號的「重設密碼」取得新密碼，親自告訴本人。\n' +
          '本人用新密碼登入後，系統會強制他立刻改成自己的密碼。\n\n' +
          '如果不是本人申請，可以不用處理。'
      );
    } catch (e2) {
      Logger.log('忘記密碼通知寄給管理員失敗：' + e2.message);
    }
  });
  return generic;
}

function handleGetResetSettings(body) {
  var picked = String(getConfig('ResetNotifyUsers') || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var admins = sheetToObjects(SHEET_USERS).rows.filter(function (u) { return u['Role'] === 'admin'; }).map(function (u) {
    return { username: String(u['Username']), name: String(u['DisplayName'] || u['Username']), hasEmail: validEmail_(u['Email']) };
  });
  return { success: true, admins: admins, selected: picked.filter(function (u) { return admins.some(function (a) { return a.username === u; }); }) };
}

function handleSaveResetSettings(body) {
  var admins = sheetToObjects(SHEET_USERS).rows.filter(function (u) { return u['Role'] === 'admin'; }).map(function (u) { return String(u['Username']); });
  var list = (Array.isArray(body.usernames) ? body.usernames : []).map(String).filter(function (u, i, a) { return admins.indexOf(u) > -1 && a.indexOf(u) === i; });
  setConfig('ResetNotifyUsers', list.join(','));
  return { success: true, selected: list };
}

// ------------------------------------------------------------
// 帳號管理（僅 admin，見 PERMISSIONS：新增/修改/刪除帳號、重設密碼）
// 不回傳 PasswordHash 給前端，避免外洩雜湊值。
// ------------------------------------------------------------
function stripPasswordHash_(row) {
  var copy = Object.assign({}, row);
  delete copy.PasswordHash;
  delete copy.ResetHash; // 臨時密碼的雜湊也不給前端
  delete copy.ResetExpires;
  copy.HasApiKey = !!copy.ApiKeyHash;
  delete copy.ApiKeyHash;
  return copy;
}

/** 整理「特定」角色的權限：只留已知的功能區塊，值只能是 view / edit。 */
function cleanPerms_(raw) {
  var src = parsePerms_(raw);
  var out = {};
  PERM_BLOCKS.forEach(function (b) {
    if (src[b.key] === 'view' || src[b.key] === 'edit' || src[b.key] === 'none') out[b.key] = src[b.key];
  });
  return out;
}


function handleGetUsers(body) {
  var data = sheetToObjects(SHEET_USERS);
  var users = data.rows.map(function (r, i) {
    var u = stripPasswordHash_(Object.assign({ RowIndex: i + 2 }, r));
    u.RoleLabel = ROLE_LABELS[u.Role] || u.Role;
    var stored = cleanPerms_(u.Perms);
    u.PermsObj = {};
    PERM_BLOCKS.forEach(function (b) { u.PermsObj[b.key] = permOfBlock_(stored, b.key); }); // 實際等級（新區塊沿用 parent）
    u.IsSelf = u.Username === body._user.username;
    u.ResetPending = !!String(r['ResetRequestedAt'] || ''); // 有人申請了忘記密碼、還沒處理（沒登記 Email 的要管理員重設）
    u.MustChange = String(r['MustChange']) === '是';
    u.ApiAccessObj = apiAccessOf_(r);
    u.ApiKeyScope = apiScopeOf_(r);
    return u;
  });
  return { success: true, users: users, roles: ROLES, roleLabels: ROLE_LABELS, blocks: PERM_BLOCKS, apiBlocks: apiBlockList_(), apiLevels: API_LEVELS, legacyCount: users.filter(function (u) { return u.Role === 'sales' || u.Role === 'fae'; }).length };
}

function handleAddUser(body) {
  if (!body.username) return { success: false, message: '帳號為必填' };
  if (findUserRow_(body.username)) return { success: false, message: '此帳號已存在' };
  var role = body.role || 'limited'; // 2026-12-17：新帳號預設「特定」且什麼都不開放，管理員勾了才看得到（原本預設編輯者＝全部開放）
  if (ROLES.indexOf(role) === -1) return { success: false, message: '角色不正確（要是 ' + ROLES.join(' / ') + '）' };
  var perms = role === 'limited' ? cleanPerms_(body.perms) : {};
  var email = String(body.email || '').trim();
  if (email && !validEmail_(email)) return { success: false, message: 'Email 格式不正確（忘記密碼時臨時密碼會寄到這裡）' };
  var password = body.password || randomPassword_(10);
  appendObjectRow(SHEET_USERS, {
    Username: body.username,
    PasswordHash: sha256(password),
    Role: role,
    DisplayName: body.displayName || body.username,
    Email: email,
    Perms: role === 'limited' ? JSON.stringify(perms) : '',
  });
  return { success: true, password: body.password ? undefined : password };
}

function findUserRowIndex_(username) {
  var sheet = getSheet(SHEET_USERS);
  var data = sheet.getDataRange().getValues();
  var idCol = data[0].indexOf('Username');
  for (var i = 1; i < data.length; i++) {
    if (data[i][idCol] === username) return i + 1;
  }
  return -1;
}

/** 修改角色/顯示名稱/權限，不能改帳號本身(Username)，避免跟裝置/工作階段的對應關係亂掉。 */
function countAdmins_() {
  return sheetToObjects(SHEET_USERS).rows.filter(function (r) {
    return r['Role'] === 'admin';
  }).length;
}

function handleUpdateUser(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  return withLock_(function () {
    var target = readRowAsObject(SHEET_USERS, body.rowIndex);
    var fields = Object.assign({}, body.fields);
    delete fields.Username;
    delete fields.PasswordHash;
    var isSelf = target['Username'] === body._user.username;
    if (fields.Role !== undefined) {
      if (ROLES.indexOf(fields.Role) === -1 && fields.Role !== target['Role']) return { success: false, message: '角色不正確（要是 ' + ROLES.join(' / ') + '）' };
      if (fields.Role !== 'admin' && target['Role'] === 'admin') {
        if (isSelf) return { success: false, message: '不能把自己降級，以免沒人能管理系統。請先指定另一位系統管理員，再由他來調整你的角色。' };
        if (countAdmins_() <= 1) return { success: false, message: '這是唯一的系統管理員，不能降級，請先指定另一位系統管理員' };
      }
    }
    var newRole = fields.Role !== undefined ? fields.Role : target['Role'];
    if (fields.Perms !== undefined || fields.Role !== undefined) {
      var perms = newRole === 'limited' ? cleanPerms_(fields.Perms !== undefined ? fields.Perms : target['Perms']) : {};
      fields.Perms = newRole === 'limited' ? JSON.stringify(perms) : '';
    }
    updateRowFields(SHEET_USERS, body.rowIndex, fields);
    return { success: true };
  });
}

function handleDeleteUser(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  var sheet = getSheet(SHEET_USERS);
  if (sheet.getLastRow() - 1 <= 1) return { success: false, message: '至少要保留一個帳號，無法刪除' };
  var target = readRowAsObject(SHEET_USERS, body.rowIndex);
  if (target['Username'] === body._user.username) return { success: false, message: '不能刪除自己的帳號' };
  if (target['Role'] === 'admin' && countAdmins_() <= 1) return { success: false, message: '這是唯一的系統管理員，不能刪除' };
  sheet.deleteRow(body.rowIndex);
  return { success: true };
}

/** 一次把舊角色遷移成新角色：業務 sales、工程 fae → 編輯者（可新增修改、不能刪除；sales 原本能刪除客戶 / 案件 / 產品等，遷移後不能）。 */
function handleMigrateRoles(body) {
  return withLock_(function () {
    var sheet = getSheet(SHEET_USERS);
    var data = sheet.getDataRange().getValues();
    var col = data[0].indexOf('Role');
    var changed = { sales: 0, fae: 0 };
    for (var i = 1; i < data.length; i++) {
      var r = String(data[i][col]);
      if (r === 'sales' || r === 'fae') {
        sheet.getRange(i + 1, col + 1).setValue('editor');
        changed[r]++;
      }
    }
    return { success: true, changed: changed };
  });
}

function handleResetUserPassword(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  var password = body.password || randomPassword_(10);
  var target = readRowAsObject(SHEET_USERS, body.rowIndex);
  var isSelf = target['Username'] === body._user.username;
  // 管理員重設：本人用新密碼登入後必須馬上改成自己的（重設自己的不用）；也順便作廢還沒用的臨時密碼與申請
  updateRowFields(SHEET_USERS, body.rowIndex, { PasswordHash: sha256(password), MustChange: isSelf ? '' : '是', ResetHash: '', ResetExpires: '', ResetRequestedAt: '', ApiKeyHash: '', ApiKeyHint: '', ApiKeyAt: '' }); // 重設密碼 = 帳號可能外洩，API 金鑰一起停用
  return { success: true, password: password, mustChange: !isSelf };
}

// ------------------------------------------------------------
// 產品搜尋表 (CRUD)
// ------------------------------------------------------------
/** 讀 Products 全部欄位，但跳過 Specs（官網完整規格 JSON，很大，列表用不到，讀它會讓搜尋變很慢）。 */
function readProductsLite_() {
  var sheet = getSheet(SHEET_PRODUCTS);
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var header = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  if (lastRow < 2) return { header: header, rows: [] };
  var sc = header.indexOf('Specs');
  var n = lastRow - 1;
  var left = sc > -1 ? sheet.getRange(2, 1, n, sc).getValues() : sheet.getRange(2, 1, n, lastCol).getValues();
  var right = sc > -1 && sc + 1 < lastCol ? sheet.getRange(2, sc + 2, n, lastCol - sc - 1).getValues() : null;
  var cols = sc > -1 ? header.filter(function (h, i) { return i !== sc; }) : header;
  var rows = left.map(function (r, i) {
    return rowToObject(cols, right ? r.concat(right[i]) : r);
  });
  return { header: cols, rows: rows };
}

function handleSearchProducts(body) {
  var keyword = String(body.keyword || '').toLowerCase();
  var data = readProductsLite_();
  data.rows.forEach(function (r, i) {
    r.RowIndex = i + 2;
  });
  var results = data.rows.filter(function (r) {
    if (!keyword) return true;
    return data.header.some(function (h) {
      return String(r[h] || '').toLowerCase().indexOf(keyword) > -1;
    });
  });

  // 每個產品的詢價次數(= 價格紀錄筆數)，前端可以拿來排序看哪些是熱門產品
  var counts = {};
  var lastDates = {};
  sheetToObjects(SHEET_PRICE_HISTORY).rows.forEach(function (h) {
    var key = h['ProductInternalModel'];
    counts[key] = (counts[key] || 0) + 1;
    if (!lastDates[key] || String(h['Date']) > lastDates[key]) lastDates[key] = String(h['Date']);
  });
  results.forEach(function (r) {
    r.InquiryCount = counts[r['InternalModel']] || 0;
    r.LastInquiryDate = lastDates[r['InternalModel']] || '';
  });
  return { success: true, products: results };
}

/** 匯出用：依列號取產品完整資料（含官網完整規格 Specs，已展開成物件）。一次最多 500 筆。 */
function handleGetProductsExport(body) {
  var want = {};
  var rows = (Array.isArray(body.rowIndexes) ? body.rowIndexes : []).map(Number).filter(function (n) { return n >= 2; });
  if (!rows.length) return { success: false, message: '沒有選取任何產品' };
  if (rows.length > 500) return { success: false, message: '一次最多匯出 500 筆，請分批勾選' };
  rows.forEach(function (n) { want[n] = true; });
  var sheet = getSheet(SHEET_PRODUCTS);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { success: true, products: [] };
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  var all = sheet.getRange(2, 1, lastRow - 1, header.length).getValues();
  var out = [];
  all.forEach(function (r, i) {
    if (!want[i + 2]) return;
    var o = rowToObject(header, r);
    o.RowIndex = i + 2;
    var specs = {};
    try { specs = o.Specs ? JSON.parse(o.Specs) : {}; } catch (e) { specs = {}; }
    o.Specs = specs && typeof specs === 'object' ? specs : {};
    out.push(o);
  });
  return { success: true, products: out };
}

/**
 * AI 幫產品寫上架文案。只把「要上架對客人公開的資料」送給 AI：底價、供應商、供應商窗口絕不會送出；
 * 售價由前端算好（底價 × 倍率）傳進來，使用者沒勾「售價」就不會帶。
 * body.products：[{ name, category, brand, price, specs: { 欄位: 值 } }]；body.mode：each = 每個產品各一篇 / one = 整組寫成一篇。
 */
function handleWriteProductCopy(body) {
  var items = (Array.isArray(body.products) ? body.products : []).slice(0, 30);
  if (!items.length) return { success: false, message: '沒有選取任何產品' };
  var user = String((body._user && body._user.username) || '');
  var cache = CacheService.getScriptCache();
  var key = 'pcopy:' + user + ':' + Math.floor(Date.now() / 3600000);
  var used = Number(cache.get(key) || 0);
  if (used >= 20) return { success: false, message: '這個小時已經產生太多次了（每人每小時最多 20 次），請稍後再試' };
  cache.put(key, String(used + 1), 7200);

  var tone = { pro: '專業、可信賴，用詞精準', friendly: '親切好懂，像業務在介紹', concise: '精簡有力，少形容詞' }[body.tone] || '專業、可信賴，用詞精準';
  var platform = { site: '公司官網商品頁（可以較完整）', market: '電商平台商品頁（標題要含關鍵字，賣點條列清楚）', seo: '官網文章，兼顧搜尋引擎關鍵字（自然帶入型號與用途）' }[body.platform] || '公司官網商品頁（可以較完整）';
  var length = { short: '每個產品約 100–150 字', mid: '每個產品約 250–350 字', long: '每個產品約 500–700 字' }[body.length] || '每個產品約 250–350 字';
  var one = body.mode === 'one';
  var extra = botClip_(body.extra, 400);

  var system = [
    '你是工業視覺（AOI、工業相機、鏡頭、光源等）產品的電商文案撰寫助理，為台灣公司撰寫產品上架文案，使用繁體中文。',
    '【鐵則】只能使用使用者提供的資料。沒有提供的規格、價格、認證、保固、庫存、交期、應用案例，一律不要寫、不要推測、不要編造；資料不足就少寫，不要湊字數。',
    '型號、數字、單位照原樣抄寫，不要改寫或換算。不要提到成本、底價、供應商、進貨管道。',
    '輸出格式：每個產品包含「標題」「賣點（3–5 點條列）」「規格摘要（條列）」「適用情境」；結尾一句行動呼籲（例如歡迎洽詢）。' + (one ? '' : '多個產品時，每個產品之間用單獨一行 --- 分隔。'),
    one ? '使用者選的是同一系列的多個產品：寫成「一篇」介紹文，先寫系列共通的賣點，再用條列或表格比較各型號差異。' : '',
    '風格：' + tone + '。平台：' + platform + '。長度：' + length + '。',
    extra ? '額外要求：' + extra : '',
  ].filter(Boolean).join('\n');

  var listing = items.map(function (p, i) {
    var lines = ['【產品 ' + (i + 1) + '】', '名稱／型號：' + botClip_(p.name, 120)];
    if (p.category) lines.push('類別：' + botClip_(p.category, 40));
    if (p.brand) lines.push('品牌：' + botClip_(p.brand, 60));
    if (p.price) lines.push('售價：' + botClip_(p.price, 40));
    var specs = p.specs && typeof p.specs === 'object' ? p.specs : {};
    Object.keys(specs).slice(0, 60).forEach(function (k) {
      var v = botClip_(specs[k], 200);
      if (v) lines.push(botClip_(k, 40) + '：' + v);
    });
    return lines.join('\n');
  }).join('\n\n');

  try {
    var text = botGenerate_(system, [{ role: 'user', text: listing }]);
    return { success: true, text: text };
  } catch (e) {
    return { success: false, message: String(e && e.message ? e.message : e) };
  }
}

function handleGetProduct(body) {
  var internalModel = body.internalModel;
  var data = sheetToObjects(SHEET_PRODUCTS);
  var product = null;
  data.rows.forEach(function (r, i) {
    r.RowIndex = i + 2;
    // 內部型號還沒填的產品(例如從型錄匯入的)用 rowIndex 找
    if (body.rowIndex ? r.RowIndex === Number(body.rowIndex) : String(r['InternalModel']) === String(internalModel)) product = r;
  });
  if (!product) return { success: false, message: '查無此產品' };
  internalModel = product['InternalModel'];

  var group = product['CompatibleGroup'];
  var compatibleProducts = data.rows.filter(function (r) {
    return group && r['CompatibleGroup'] === group && r['InternalModel'] !== internalModel;
  });

  var priceHistory = internalModel ? handleGetPriceHistory({ internalModel: internalModel }).history : [];

  return {
    success: true,
    product: product,
    compatibleProducts: compatibleProducts,
    priceHistory: priceHistory,
    lastPrice: priceHistory.length ? priceHistory[0] : null,
  };
}

function findProductRowIndex(header, internalModel) {
  var sheet = getSheet(SHEET_PRODUCTS);
  var data = sheet.getDataRange().getValues();
  var idCol = header.indexOf('InternalModel');
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idCol]) === String(internalModel)) return i + 1;
  }
  return -1;
}

function handleAddProduct(body) {
  var sheet = getSheet(SHEET_PRODUCTS);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (!body.internalModel) return { success: false, message: '內部型號為必填' };
  if (findProductRowIndex(header, body.internalModel) > -1) {
    return { success: false, message: '此內部型號已存在，如要修改請用「修改」功能' };
  }
  appendObjectRow(SHEET_PRODUCTS, {
    InternalModel: body.internalModel,
    SupplierModel: body.supplierModel || '',
    Supplier: body.supplier || '',
    SupplierContact: body.supplierContact || '',
    SupplierContactEmail: body.supplierContactEmail || '',
    Origin: body.origin || '',
    Category: body.category || '',
    CompatibleGroup: body.compatibleGroup || '',
    RefPrice: body.refPrice || '',
    Notes: body.notes || '',
    LastUpdated: todayStr(),
    Brand: body.brand || '',
    Interface: body.interface || '',
    Resolution: body.resolution || '',
    PixelSize: body.pixelSize || '',
    SensorSize: body.sensorSize || '',
    FPS: body.fps || '',
    Mount: body.mount || '',
    FocalLength: body.focalLength || '',
    Magnification: body.magnification || '',
    WD: body.wd || '',
    DOF: body.dof || '',
    FocusWD: body.focusWd || '',
    EffectivePixels: body.effectivePixels || '',
  });
  return { success: true };
}

function handleUpdateProduct(body) {
  var sheet = getSheet(SHEET_PRODUCTS);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowNum = body.rowIndex ? Number(body.rowIndex) : findProductRowIndex(header, body.internalModel);
  if (rowNum === -1 || rowNum < 2 || rowNum > sheet.getLastRow()) return { success: false, message: '查無此產品' };
  var fields = Object.assign({}, body.fields);
  if (fields.InternalModel !== undefined) {
    fields.InternalModel = String(fields.InternalModel).trim();
    var dup = findProductRowIndex(header, fields.InternalModel);
    if (fields.InternalModel && dup > -1 && dup !== rowNum) return { success: false, message: '此內部型號已被其他產品使用' };
  }
  fields.LastUpdated = todayStr();
  updateRowFields(SHEET_PRODUCTS, rowNum, fields);
  return { success: true };
}

function handleDeleteProduct(body) {
  var sheet = getSheet(SHEET_PRODUCTS);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowNum = body.rowIndex ? Number(body.rowIndex) : findProductRowIndex(header, body.internalModel);
  if (rowNum > sheet.getLastRow()) rowNum = -1;
  if (rowNum === -1) return { success: false, message: '查無此產品' };
  sheet.deleteRow(rowNum);
  return { success: true };
}

/** 批次刪除產品：rowIndexes = 要刪的列號陣列。連續的列合併成一次刪除，幾千筆也很快。 */
function handleDeleteProducts(body) {
  var sheet = getSheet(SHEET_PRODUCTS);
  var last = sheet.getLastRow();
  var seen = {};
  var rows = (body.rowIndexes || [])
    .map(Number)
    .filter(function (n) {
      if (!(n >= 2 && n <= last) || seen[n]) return false;
      seen[n] = true;
      return true;
    })
    .sort(function (a, b) {
      return b - a;
    });
  if (!rows.length) return { success: false, message: '沒有可刪除的列（可能已經被刪除，請重新載入產品資料）' };
  var i = 0;
  while (i < rows.length) {
    var start = rows[i];
    var count = 1;
    while (i + count < rows.length && rows[i + count] === start - count) count++;
    sheet.deleteRows(start - count + 1, count);
    i += count;
  }
  return { success: true, deleted: rows.length };
}

// ------------------------------------------------------------
// 從「選型計算」型錄(公開 Google 試算表)匯入產品：分頁 GigE / USB3 / FA鏡頭 / 遠心鏡頭
// 只補缺的：已存在(內部型號相同，或 原廠+原廠型號 相同)的不動。價格型錄裡沒有，匯入後 RefPrice 為空，
// 產品頁會提醒補價格、補內部型號，並顯示上次修改日期。型錄 ID 存在 Config 的 CatalogSheetId（沒設就用預設那份）。
// ------------------------------------------------------------
var DEFAULT_CATALOG_SHEET_ID = '1Enn6Yr6bOtlpWUSoy_Hd00VKWQh-0m4x';
var CATALOG_TABS = [
  { tab: 'GigE', category: '相機', kind: 'camera', label: 'GigE', iface: 'GigE' },
  { tab: 'USB3', category: '相機', kind: 'camera', label: 'USB3.0', iface: 'USB3.0' },
  { tab: 'FA鏡頭', category: '鏡頭', kind: 'fa', label: 'FA鏡頭', iface: '' },
  { tab: '遠心鏡頭', category: '鏡頭', kind: 'tele', label: '遠心鏡頭', iface: '' },
];

function fetchCatalogTab_(sheetId, tab) {
  var url = 'https://docs.google.com/spreadsheets/d/' + sheetId + '/gviz/tq?tqx=out:csv&sheet=' + encodeURIComponent(tab);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('讀取型錄分頁「' + tab + '」失敗(HTTP ' + res.getResponseCode() + ')，確認型錄試算表是「知道連結的人可檢視」');
  return Utilities.parseCsv(res.getContentText('UTF-8'));
}

/** 用欄名關鍵字找欄位（型錄欄名是「中文+英文」連在一起，例如「畫素Pixels」）。 */
function catalogCol_(header, keyword) {
  for (var i = 0; i < header.length; i++) {
    if (String(header[i]).replace(/\s+/g, '').indexOf(keyword) > -1) return i;
  }
  return -1;
}

function catalogSpec_(kind, header, row) {
  function v(keyword) {
    var i = catalogCol_(header, keyword);
    return i > -1 ? String(row[i] || '').trim() : '';
  }
  var parts = [];
  if (kind === 'camera') {
    if (v('畫素')) parts.push(v('畫素') + '萬畫素');
    ['黑白/彩色', 'SensorType', 'PixelSize', 'DataInterface'].forEach(function (k) {
      if (v(k)) parts.push(v(k));
    });
    if (v('FPS')) parts.push(v('FPS') + 'fps');
  } else if (kind === 'fa') {
    if (v('解析度')) parts.push(v('解析度') + 'MP');
    if (v('焦距')) parts.push('焦距' + v('焦距') + 'mm');
    if (v('SensorSize')) parts.push('靶面' + v('SensorSize'));
    if (v('LensType')) parts.push(v('LensType') + '接口');
    if (v('FocusWD')) parts.push('最近對焦' + v('FocusWD') + 'mm');
  } else {
    if (v('MAG')) parts.push('倍率' + v('MAG') + 'x');
    if (v('WD')) parts.push('WD' + v('WD') + 'mm');
    if (v('解析度')) parts.push('解析度' + v('解析度'));
    if (v('DOF')) parts.push('景深' + v('DOF'));
    if (v('Coaxial')) parts.push(v('Coaxial'));
    if (v('SensorSize')) parts.push('靶面' + v('SensorSize'));
  }
  return parts.join('，');
}

/** 欄名關鍵字（依序嘗試）找欄位，找不到回傳 -1。 */
function catalogColAny_(header, keywords) {
  for (var k = 0; k < keywords.length; k++) {
    var i = catalogCol_(header, keywords[k]);
    if (i > -1) return i;
  }
  return -1;
}

/** 「1920X1200」「1920*1200」之類 → 「1920X1200」；解析不出來回傳空字串。 */
function hwResolution_(v) {
  var m = String(v == null ? '' : v).match(/(\d{3,5})\s*[xX*×]\s*(\d{3,5})/);
  return m ? m[1] + 'X' + m[2] : '';
}

/** 把一張型錄表格（標題列 + 資料列，欄名中英文連在一起）轉成硬體紀錄，之後寫進 Products。 */
function hwRecordsFromTable_(tab, header, rows) {
  header = header.map(String);
  var iBrand = catalogCol_(header, '原廠名稱');
  var iOrig = catalogCol_(header, '原廠型號');
  var iName = catalogCol_(header, '公司型號');
  var iRes = catalogColAny_(header, ['解析度', 'Resolution']);
  var iSize = catalogColAny_(header, ['感測器尺寸', '靶面', 'SensorSize']);
  var iPix = catalogColAny_(header, ['像元尺寸', 'PixelSize']);
  var iFps = catalogColAny_(header, ['偵率', '幀率', 'FPS']);
  var iGain = catalogCol_(header, '最大增益');
  var iFocal = catalogColAny_(header, ['焦距', 'FocusLength']);
  var iFocusWd = catalogColAny_(header, ['最低對焦距離', '最近對焦', 'FocusWD']);
  var iMount = catalogColAny_(header, ['LensType', '鏡頭類型']);
  var iMag = catalogColAny_(header, ['放大倍率', 'MAG']);
  var iWd = catalogColAny_(header, ['工作距離']);
  var iDof = catalogColAny_(header, ['景深', 'DOF']);
  function cell(row, i) {
    return i > -1 ? String(row[i] == null ? '' : row[i]).trim() : '';
  }
  var out = [];
  rows.forEach(function (row) {
    var name = cell(row, iName);
    var orig = cell(row, iOrig);
    var brand = cell(row, iBrand);
    if (!name && !orig) return; // 空白列
    var rec = {
      model: name || orig,
      brand: brand,
      note: '',
      base: {
        InternalModel: name,
        SupplierModel: orig,
        Supplier: brand,
        Category: tab.category,
        Notes: tab.label + '；' + catalogSpec_(tab.kind, header, row),
      },
    };
    if (tab.kind === 'camera') {
      rec.interface = tab.iface;
      rec.resolution = hwResolution_(cell(row, iRes));
      rec.pixel = cell(row, iPix);
      rec.fps = cell(row, iFps);
      var size = cell(row, iSize);
      if (tab.tab === 'USB3') {
        // USB3 分頁的靶面尺寸欄位有位移，會落在「最大增益」欄
        var alt = cell(row, iGain);
        if (alt.indexOf('"') > -1) size = alt;
      }
      rec.sensorSize = size;
    } else if (tab.kind === 'fa') {
      rec.resolution = cell(row, iRes);
      rec.sensorSize = cell(row, iSize);
      rec.focal = cell(row, iFocal);
      rec.focusWd = cell(row, iFocusWd);
      rec.mount = cell(row, iMount);
    } else {
      rec.resolution = cell(row, iRes);
      rec.sensorSize = cell(row, iSize);
      rec.mag = cell(row, iMag);
      rec.wd = cell(row, iWd);
      rec.dof = cell(row, iDof);
    }
    out.push(rec);
  });
  return out;
}

/** 從公開型錄把相機/鏡頭型號與規格寫進 Products：沒有的新增，已有的只補空白的選型規格欄，不動你填過的資料。 */
function importCatalogProducts_(log) {
  var sheetId = getConfig('CatalogSheetId') || DEFAULT_CATALOG_SHEET_ID;
  var records = [];
  var skippedTabs = [];
  CATALOG_TABS.forEach(function (t) {
    var rows;
    try {
      rows = fetchCatalogTab_(sheetId, t.tab);
    } catch (e) {
      skippedTabs.push(t.tab + '（' + e.message + '）');
      return;
    }
    if (rows.length < 2) return;
    records = records.concat(hwRecordsFromTable_(t, rows[0], rows.slice(1)));
  });
  var missingInternal = records.filter(function (r) {
    return !r.base.InternalModel;
  }).length;
  var r = upsertHardware_(records);
  var msg = '型錄匯入：新增 ' + r.created + ' 筆產品、補上 ' + r.updated + ' 筆選型規格（型錄沒有價格與供應商聯絡資料；其中 ' + missingInternal + ' 筆缺內部型號，產品頁會提醒補資料）';
  if (skippedTabs.length) msg += '；略過：' + skippedTabs.join('、');
  if (log) log.push(msg);
  return { added: r.created, updated: r.updated, missingInternal: missingInternal, skipped: skippedTabs, message: msg };
}

function handleImportCatalogProducts(body) {
  var r = importCatalogProducts_(null);
  return { success: true, added: r.added, missingInternal: r.missingInternal, message: r.message };
}

// ------------------------------------------------------------
// 硬體資料單一來源 = Products
// 相機/鏡頭的型號、價格、供應商、規格都在 Products 同一張表：詢價、查產品直接找它，
// 選型計算也直接讀它的「選型規格」欄位（Brand / Interface / Resolution / PixelSize / SensorSize / FPS /
// FocalLength / Magnification / WD / DOF / FocusWD …）。這樣不會發生「產品資料庫有、選型卻永遠推薦不到」。
// 規格欄位沒填完整的相機/鏡頭，選型計算頁與產品頁都會提醒。
// 舊的 GigE / USB3 / FA鏡頭 / 遠心鏡頭 分頁只在 setup 時併進來一次（只補空欄位），之後不再使用。
// ------------------------------------------------------------
var CALC_SHEETS = [
  { name: 'GigE', kind: 'camera' },
  { name: 'USB3', kind: 'camera' },
  { name: 'FA鏡頭', kind: 'fa' },
  { name: '遠心鏡頭', kind: 'tele' },
];
var HW_NO_SELECT = '不納入選型';

function hwNum_(v) {
  var m = String(v == null ? '' : v).match(/\d+(?:\.\d+)?/);
  return m ? m[0] : '';
}

function hwKey_(v) {
  return String(v == null ? '' : v).trim().toUpperCase();
}

/**
 * 把硬體紀錄寫進 Products（以內部型號或供應商型號對應）：
 *  - 已有這個型號：只補「還是空白」的選型規格欄，你填過的不會被覆蓋；
 *  - 沒有：新增一列（rec.base 放要一起寫的欄位，例如 Supplier / Category / Notes / SourceUrl）。
 * rec = { model, brand, interface, resolution, pixel, sensorSize, fps, mount, focal, mag, wd, dof, focusWd, note, base }
 * 回傳 { updated, created }。
 */
function upsertHardware_(records) {
  var fieldMap = { Brand: 'brand', Interface: 'interface', Resolution: 'resolution', PixelSize: 'pixel', SensorSize: 'sensorSize', FPS: 'fps', Mount: 'mount', FocalLength: 'focal', Magnification: 'mag', WD: 'wd', DOF: 'dof', FocusWD: 'focusWd', EffectivePixels: 'effPx' };
  var numeric = { PixelSize: 1, FPS: 1, FocalLength: 1, Magnification: 1, FocusWD: 1 };
  var sheet = getSheet(SHEET_PRODUCTS);
  var fullHeader = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  // 讀資料時跳過 Specs（官網完整規格 JSON，很大、這裡用不到），col 是「去掉 Specs 後」的欄位位置，寫回時用 realCol 換回真正的欄位
  var sc = fullHeader.indexOf('Specs');
  var header = sc > -1 ? fullHeader.filter(function (h, i) { return i !== sc; }) : fullHeader;
  var realCol = function (i) {
    return sc > -1 && i >= sc ? i + 1 : i;
  };
  var col = {};
  header.forEach(function (h, i) {
    col[h] = i;
  });
  var lastRow = sheet.getLastRow();
  var data = [];
  if (lastRow > 1) {
    var nRows = lastRow - 1;
    var left = sheet.getRange(2, 1, nRows, sc > -1 ? sc : fullHeader.length).getValues();
    var right = sc > -1 && sc + 1 < fullHeader.length ? sheet.getRange(2, sc + 2, nRows, fullHeader.length - sc - 1).getValues() : null;
    data = left.map(function (r, i) {
      return right ? r.concat(right[i]) : r;
    });
  }
  var rowByKey = {};
  data.forEach(function (r, i) {
    [r[col['InternalModel']], r[col['SupplierModel']]].forEach(function (x) {
      if (x !== '' && x != null) rowByKey[hwKey_(x)] = i;
    });
  });

  var updated = 0;
  var changed = false;
  var notesChanged = false;
  var pending = {};
  var newRows = [];
  records.forEach(function (rec) {
    var key = hwKey_(rec.model);
    if (!key) return;
    var vals = {};
    Object.keys(fieldMap).forEach(function (c) {
      var v = rec[fieldMap[c]];
      v = numeric[c] ? hwNum_(v) : String(v == null ? '' : v).trim();
      if (v) vals[c] = v;
    });
    var idx = rowByKey[key];
    if (idx !== undefined) {
      var row = data[idx];
      var did = false;
      Object.keys(vals).forEach(function (c) {
        if (col[c] !== undefined && String(row[col[c]]).trim() === '') {
          row[col[c]] = vals[c];
          did = true;
        }
      });
      if (did) {
        updated++;
        changed = true;
        if (rec.note && col['Notes'] !== undefined) {
          var cur = String(row[col['Notes']] || '');
          row[col['Notes']] = cur + (cur ? '；' : '') + rec.note;
          notesChanged = true;
        }
      }
      return;
    }
    if (pending[key]) {
      Object.keys(vals).forEach(function (c) {
        if (!pending[key][c]) pending[key][c] = vals[c];
      });
      return;
    }
    var obj = Object.assign({ InternalModel: rec.model, SupplierModel: rec.model, LastUpdated: todayStr() }, rec.base || {}, vals);
    if (rec.note) obj.Notes = (obj.Notes ? obj.Notes + '；' : '') + rec.note;
    pending[key] = obj;
    newRows.push(obj);
  });

  if (changed) {
    var idxs = Object.keys(fieldMap)
      .map(function (c) {
        return col[c];
      })
      .filter(function (i) {
        return i !== undefined;
      });
    var first = Math.min.apply(null, idxs);
    var last = Math.max.apply(null, idxs);
    var block = sheet.getRange(2, realCol(first) + 1, data.length, last - first + 1);
    block.setNumberFormat('@');
    block.setValues(
      data.map(function (r) {
        return r.slice(first, last + 1).map(function (v) {
          return v === '' || v == null ? '' : String(v);
        });
      })
    );
    if (notesChanged) {
      sheet.getRange(2, realCol(col['Notes']) + 1, data.length, 1).setValues(
        data.map(function (r) {
          return [r[col['Notes']]];
        })
      );
    }
  }
  var created = writeProductRows_(newRows);
  return { updated: updated, created: created };
}

/** 官網沒有規格、本來就不適合選型的相機/鏡頭（熱像、讀碼器、液態鏡頭、FA 系列頁）標上「不納入選型」，才不會被當成資料漏填。 */
function markExcludedHardware_() {
  var sheet = getSheet(SHEET_PRODUCTS);
  if (sheet.getLastRow() < 2) return 0;
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  var iCat = header.indexOf('Category');
  var iInt = header.indexOf('Interface');
  var iNotes = header.indexOf('Notes');
  if (iInt < 0 || iCat < 0 || iNotes < 0) return 0;
  var n0 = sheet.getLastRow() - 1;
  var cats = sheet.getRange(2, iCat + 1, n0, 1).getValues();
  var notesCol = sheet.getRange(2, iNotes + 1, n0, 1).getValues();
  var ints = sheet.getRange(2, iInt + 1, n0, 1).getValues();
  var n = 0;
  var out = ints.map(function (r, i) {
    var v = r[0];
    if ((cats[i][0] === '相機' || cats[i][0] === '鏡頭') && String(v).trim() === '') {
      var notes = String(notesCol[i][0] || '');
      if (/^德鴻官網 海康讀碼器/.test(notes)) v = '讀碼器（' + HW_NO_SELECT + '）';
      else if (/^FLIR 官網/.test(notes)) v = HW_NO_SELECT + '（熱像）';
      else if (/液態鏡頭|DHC FA 鏡頭系列|LED额定功率|LED額定功率|官網只有型號與圖片/.test(notes)) v = HW_NO_SELECT;
      if (v !== '') n++;
    }
    return [v];
  });
  if (n) sheet.getRange(2, iInt + 1, n0, 1).setNumberFormat('@').setValues(out);
  return n;
}

/** 舊的 4 個選型分頁（GigE / USB3 / FA鏡頭 / 遠心鏡頭）裡的資料併進 Products（只補空欄位）；分頁不存在就略過。 */
function migrateLegacyCalcSheets_(log) {
  var ss = getDb_(false);
  var records = [];
  CATALOG_TABS.forEach(function (t) {
    var sh = ss.getSheetByName(t.tab);
    if (!sh || sh.getLastRow() < 2) return;
    var data = sh.getDataRange().getValues();
    records = records.concat(hwRecordsFromTable_(t, data[0].map(String), data.slice(1)));
  });
  var r = records.length ? upsertHardware_(records) : { updated: 0, created: 0 };
  var marked = markExcludedHardware_();
  if (log && (records.length || marked)) log.push('硬體資料整併：舊型錄分頁併進 Products（新增 ' + r.created + ' 筆、補上 ' + r.updated + ' 筆選型規格）；標記 ' + marked + ' 筆不納入選型的相機/鏡頭');
  return r;
}

function handleSyncCalcCatalog(body) {
  var m = migrateLegacyCalcSheets_(null);
  var c = importCatalogProducts_(null);
  return { success: true, message: '已整併硬體資料：舊分頁 +' + m.created + '/補 ' + m.updated + '；公開型錄 +' + c.added + '/補 ' + c.updated };
}

/**
 * 選型計算頁用：從 Products 組出跟舊分頁同格式的 4 張表（標題列 + 資料列），前端解析程式不用改。
 * 同時回傳 incomplete：相機/鏡頭產品但選型規格沒填完整（永遠不會被推薦）的數量與前幾個型號。
 */
function handleGetCalcCatalog(body) {
  var tables = {
    GigE: { header: ['原廠名稱', '公司型號', '解析度', '像元尺寸', '感測器尺寸', '偵率'], rows: [] },
    USB3: { header: ['原廠名稱', '公司型號', '解析度', '像元尺寸', '感測器尺寸', '偵率'], rows: [] },
    'FA鏡頭': { header: ['原廠名稱', '公司型號', '解析度', '感測器尺寸', '焦距', '最低對焦距離'], rows: [] },
    '遠心鏡頭': { header: ['原廠名稱', '公司型號', '解析度', '感測器尺寸', '放大倍率', '工作距離', '景深'], rows: [] },
  };
  var incomplete = [];
  readProductsLite_().rows.forEach(function (r) {
    var cat = r['Category'];
    if (cat !== '相機' && cat !== '鏡頭') return;
    var name = String(r['InternalModel'] || r['SupplierModel'] || '').trim();
    if (!name) return;
    var iface = String(r['Interface'] || '');
    var brand = String(r['Brand'] || '');
    if (cat === '相機') {
      if (!iface) return incomplete.push(name);
      var tab = /usb/i.test(iface) ? (/usb\s*2/i.test(iface) && !/3/.test(iface) ? '' : 'USB3') : /gige/i.test(iface) ? 'GigE' : '';
      if (!tab) return; // Camera Link / 熱像 / 讀碼器等，本來就不在選型範圍
      if (!r['Resolution']) return incomplete.push(name);
      tables[tab].rows.push([brand, name, r['Resolution'], r['PixelSize'], r['SensorSize'], r['FPS']].map(String));
      return;
    }
    if (hwNum_(r['Magnification']) && Number(hwNum_(r['Magnification'])) > 0) {
      tables['遠心鏡頭'].rows.push([brand, name, r['Resolution'], r['SensorSize'], r['Magnification'], r['WD'], r['DOF']].map(String));
    } else if (Number(hwNum_(r['FocalLength'])) > 0) {
      tables['FA鏡頭'].rows.push([brand, name, r['Resolution'], r['SensorSize'], r['FocalLength'], r['FocusWD']].map(String));
    } else if (!iface) {
      incomplete.push(name);
    }
  });
  return { success: true, catalog: tables, incomplete: incomplete.length, incompleteNames: incomplete.slice(0, 8) };
}

/** 德鴻官網欄位 → 遠心鏡頭分頁的一列。解析度欄位官網沒有 MP 值，依支援的最大靶面估算（1.1"→20、1"→12、其他→5）。 */
function dehongToTeleRecord_(it) {
  var f = it.fields;
  var best = null;
  var bestSize = 0;
  Object.keys(f).forEach(function (k) {
    if (dehongIsEmptyValue_(f[k])) return;
    var m = k.match(/(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?"/);
    if (!m) return;
    var size = m[2] ? Number(m[1]) / Number(m[2]) : Number(m[1]);
    if (size > bestSize) {
      bestSize = size;
      best = m[0];
    }
  });
  function pick(prefix) {
    var found = '';
    Object.keys(f).forEach(function (k) {
      if (k.indexOf(prefix) === 0 && !dehongIsEmptyValue_(f[k])) found = f[k];
    });
    return found;
  }
  var mp = bestSize >= 1.05 ? '20' : bestSize >= 0.95 ? '12' : '5';
  return {
    '原廠名稱': '德鴻',
    '原廠型號': it.title,
    '鏡頭系列': f['解析度'] || '',
    '公司型號': it.title,
    '解析度': best ? mp : '',
    '放大倍率': f['放大倍數'] || '',
    '工作距離': f['物距'] || '',
    '景深': f['景深'] || '',
    '軸': f['軸'] || '',
    '感測器尺寸': best || '',
    '購物連結': DEHONG_BASE + it.url,
    '遠心度': f['遠心度'] || '',
    '光學畸變': f['光學畸變'] || '',
    '光圈': f['光圈'] || '',
    'MTF>0.3 (LP/MM)': f['MTF>0.3 (LP/MM)'] || '',
    '相機接口': f['相機接口'] || '',
    '分辨率(um)': f['分辨率'] || '',
    '視野 2/3"': pick('2/3"'),
    '視野 1"': pick('1" '),
    '視野 1.1"': pick('1.1"'),
    '視野 1/2"': pick('1/2"'),
    '視野 1/3"': pick('1/3"'),
    '資料來源': '德鴻官網',
  };
}

/** 把德鴻遠心鏡頭規格寫進 Products 的選型規格欄（沒有倍率的沒辦法選型，略過）。 */
function appendDehongToTeleSheet_(items) {
  var recs = [];
  items.forEach(function (it) {
    var rec = dehongToTeleRecord_(it);
    if (!(Number(hwNum_(rec['放大倍率'])) > 0)) return;
    recs.push({
      model: it.title,
      brand: '德鴻',
      resolution: rec['解析度'],
      sensorSize: rec['感測器尺寸'],
      mag: rec['放大倍率'],
      wd: rec['工作距離'],
      dof: rec['景深'],
      mount: rec['相機接口'],
      base: { Category: '鏡頭', Supplier: DEHONG_SUPPLIER },
    });
  });
  var r = upsertHardware_(recs);
  return r.created + r.updated;
}

// ------------------------------------------------------------
// 從德鴻視覺官網（twdehong.com）抓產品規格：遠心鏡頭 / 機器視覺鏡頭 / 光源 / 光源控制器
// 官網是 Joomla + K2，分類列表頁(每頁 50 筆)已經直接列出每個產品的規格欄位，不用逐筆進內頁。
// 只抓公開的型號與規格，不抓價格（官網沒有，價格要自己詢價）。重複執行安全：已存在的型號不會新增，
// 只會幫已存在、但還沒有規格的產品補上 Specs / SourceUrl。
// 還沒抓的：相機（要逐系列進內頁）、FA 鏡頭（系列頁）、光學棱鏡。
// ------------------------------------------------------------
var DEHONG_BASE = 'https://twdehong.com';
/** 德鴻在供應商欄統一使用的名稱（舊資料裡的「德鴻 / 台灣德鴻 / 臺灣德鴻」會被統一成這個）。 */
var DEHONG_SUPPLIER = '台灣德鴻視覺有限公司';
var DEHONG_SUPPLIER_ALIASES = ['德鴻', '台灣德鴻', '臺灣德鴻', '臺灣德鴻視覺有限公司', '台灣德鴻視覺', '臺灣德鴻視覺', '德鴻視覺', '德鴻視覺有限公司'];

/** 把某分頁「Supplier」欄裡屬於 aliases 的名稱統一改成 target，回傳改了幾筆。 */
function normalizeSupplierColumn_(sheetName, aliases, target) {
  var sheet = getSheet(sheetName);
  if (sheet.getLastRow() < 2) return 0;
  var col = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('Supplier');
  if (col < 0) return 0;
  var range = sheet.getRange(2, col + 1, sheet.getLastRow() - 1, 1);
  var n = 0;
  var out = range.getValues().map(function (r) {
    var v = String(r[0]).trim();
    if (v !== target && aliases.indexOf(v) > -1) {
      n++;
      return [target];
    }
    return [r[0]];
  });
  if (n) range.setValues(out);
  return n;
}

/** 各家供應商名稱的統一規則：[目標名稱, [舊寫法...]]。之後要統一別家，在這裡加一行再執行 normalizeSupplierNames 即可。 */
function supplierNameRules_() {
  return [
    [DEHONG_SUPPLIER, DEHONG_SUPPLIER_ALIASES],
    [MV_BRAND, ['邁德威視', '迈德威视', '邁德威視 MindVision', 'MindVision', 'Mindvision', 'MINDVISION', '邁德威視科技', '迈德威视科技']],
  ];
}

/** 統一所有已知供應商的名稱（德鴻、邁德威視…），產品資料與價格紀錄一起改。可重複執行；在 Apps Script 編輯器選這個函式按執行。 */
function normalizeSupplierNames(log) {
  var lines = [];
  supplierNameRules_().forEach(function (rule) {
    var p = normalizeSupplierColumn_(SHEET_PRODUCTS, rule[1], rule[0]);
    var h = normalizeSupplierColumn_(SHEET_PRICE_HISTORY, rule[1], rule[0]);
    lines.push('「' + rule[0] + '」：產品 ' + p + ' 筆、價格紀錄 ' + h + ' 筆');
  });
  var msg = '供應商名稱統一：' + lines.join('；');
  if (log) log.push(msg);
  Logger.log(msg);
  return msg;
}

/** 統一德鴻的供應商名稱（產品資料與價格紀錄）。可重複執行；可直接在 Apps Script 編輯器選這個函式按執行。 */
function normalizeDehongSupplier(log) {
  var p = normalizeSupplierColumn_(SHEET_PRODUCTS, DEHONG_SUPPLIER_ALIASES, DEHONG_SUPPLIER);
  var h = normalizeSupplierColumn_(SHEET_PRICE_HISTORY, DEHONG_SUPPLIER_ALIASES, DEHONG_SUPPLIER);
  var msg = '供應商名稱統一為「' + DEHONG_SUPPLIER + '」：產品 ' + p + ' 筆、價格紀錄 ' + h + ' 筆';
  if (log) log.push(msg);
  Logger.log(msg);
  return { products: p, history: h };
}
var DEHONG_RUN_LIMIT_MS = 5 * 60 * 1000;

/** 網址路徑第 3 段（/index.php/<區>/...）決定分類。 */
function dehongKind_(url) {
  var seg = decodeURIComponent(String(url).split('/')[2] || '');
  if (seg === 'light-source') return { category: '光源', label: '光源' };
  if (seg === 'control-products') return { category: '調光器', label: '光源控制器' };
  if (['wtl', 'wtl-x', 'special-lens', '機器視覺鏡頭', '高分辨率遠心鏡頭'].indexOf(seg) > -1) return { category: '鏡頭', label: '遠心鏡頭' };
  if (seg === '光學棱鏡') return { category: '其他', label: '光學棱鏡' };
  if (seg === 'optical-products') return { category: '鏡頭', label: '遠心鏡頭' };
  return null;
}

function htmlDecode_(str) {
  return String(str || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, function (m, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(Number(d)); })
    .replace(/&amp;/g, '&')
    .trim();
}

/** 解析 K2 分類列表頁：回傳 [{url, title, fields:{標籤:值}}]。 */
function parseDehongItems_(html) {
  var items = [];
  var blocks = html.split(/<div[^>]*class="catItemView/);
  for (var i = 1; i < blocks.length; i++) {
    var blk = blocks[i];
    var m = blk.match(/<h3 class="catItemTitle">\s*<a href="([^"]+)">([\s\S]*?)<\/a>/);
    if (!m) continue;
    var fields = {};
    var re = /catItemExtraFieldsLabel">([\s\S]*?)<\/span>\s*<span class="catItemExtraFieldsValue">([\s\S]*?)<\/span>/g;
    var f;
    while ((f = re.exec(blk)) !== null) fields[htmlDecode_(f[1])] = htmlDecode_(f[2]);
    items.push({ url: m[1], title: htmlDecode_(m[2]), fields: fields });
  }
  return items;
}

/** K2 商品內頁 → {url, title, fields}（欄位來自「附加資訊」；沒有的話改用規格表）。分類列表沒列出的商品用這個補抓。 */
function parseDehongItemPage_(html, url) {
  var t = html.match(/<h2 class="itemTitle">\s*([\s\S]*?)\s*<\/h2>/);
  var title = t ? htmlDecode_(t[1]) : '';
  if (!title) {
    var pt = html.match(/<title>([\s\S]*?)<\/title>/);
    title = pt ? htmlDecode_(pt[1]).replace(/^.*?\s-\s/, '').trim() : '';
  }
  var fields = {};
  var re = /itemExtraFieldsLabel">([\s\S]*?)<\/span>\s*<span class="itemExtraFieldsValue">([\s\S]*?)<\/span>/g;
  var f;
  while ((f = re.exec(html)) !== null) fields[htmlDecode_(f[1]).replace(/[:：]\s*$/, '')] = htmlDecode_(f[2]);
  if (!Object.keys(fields).length) fields = parseDehongSpecPairs_(html);
  return { url: url, title: title, fields: fields };
}

function fetchDehongPage_(path) {
  var url = path.indexOf('http') === 0 ? path : DEHONG_BASE + encodeURI(decodeURI(path));
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode() + ' ' + path);
  return dehongUncloakHtml_(res.getContentText('UTF-8'));
}

/** 解開 expression：'4000X3000' + '&#64;' + '9' ... → 4000X3000@9...（把 &#NN; 轉成字元）。 */
function dehongUncloakExpr_(expr) {
  return String(expr)
    .split('+')
    .map(function (x) {
      return x.trim().replace(/^['"]|['"]$/g, '');
    })
    .join('')
    .replace(/&#(\d+);/g, function (m, d) {
      return String.fromCharCode(Number(d));
    });
}

/**
 * 德鴻官網是 Joomla，凡是含「@」的文字（例如規格「4000X3000@9.86FPS」）都會被當成 Email 用 JavaScript 混淆，
 * 抓到的 HTML 變成「Email住址會使用灌水程式保護機制…」加一大段程式碼。這裡把它還原成原本的文字。
 */
function dehongUncloakHtml_(html) {
  return String(html).replace(/<span id=['"]cloak[0-9a-f]+['"]>[\s\S]*?<\/span>\s*<script[^>]*>([\s\S]*?)<\/script>/g, function (m, js) {
    var a = js.match(/var\s+addy_text[0-9a-f]+\s*=\s*([\s\S]*?);\s*document\.getElementById/);
    return a ? dehongUncloakExpr_(a[1]) : '';
  });
}

/** 修復已經存進試算表的混淆文字（Notes / Specs 裡的 Email 住址會使用灌水程式…）。 */
function dehongUncloakStored_(text) {
  var re = /此?Email[^；;]{0,60}?(?:保護機制|保护机制)[，,]?\s*你需要啟動\s*Javascript\s*才能觀看它\s*document\.getElementById\([^)]*\)\.innerHTML\s*=\s*['"]{2}\s*;[\s\S]*?var\s+addy_text[0-9a-f]+\s*=\s*([\s\S]*?);\s*document\.getElementById\([^)]*\)\.innerHTML\s*\+?=\s*['"]?\s*\+\s*addy_text[0-9a-f]+\s*\+\s*['"]?/g;
  return String(text).replace(re, function (m, expr) {
    return dehongUncloakExpr_(expr);
  });
}

/**
 * 修復產品備註 / 規格裡殘留的混淆程式碼（把「Email住址會使用灌水程式…」換回原本的「4000X3000@9.86FPS」）。
 * 可重複執行；在 Apps Script 編輯器選這個函式按執行（setup 也會順便執行）。
 */
function repairDehongCloak(log) {
  var sheet = getSheet(SHEET_PRODUCTS);
  if (sheet.getLastRow() < 2) return 0;
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  var iNotes = header.indexOf('Notes');
  var iSpecs = header.indexOf('Specs');
  if (iNotes < 0) return 0;
  var n = sheet.getLastRow() - 1;
  var notes = sheet.getRange(2, iNotes + 1, n, 1).getValues();
  var fixedRows = [];
  var out = notes.map(function (r, i) {
    var v = String(r[0]);
    if (v.indexOf('addy_text') > -1 || v.indexOf('灌水程式') > -1) {
      var nv = dehongUncloakStored_(v);
      if (nv !== v) {
        fixedRows.push(i);
        return [nv];
      }
    }
    return [r[0]];
  });
  if (fixedRows.length) {
    sheet.getRange(2, iNotes + 1, n, 1).setValues(out);
    if (iSpecs > -1) {
      var specs = sheet.getRange(2, iSpecs + 1, n, 1).getValues();
      fixedRows.forEach(function (i) {
        var v = String(specs[i][0]);
        if (v.indexOf('addy_text') > -1 || v.indexOf('灌水程式') > -1) {
          var nv = dehongUncloakStored_(v);
          if (nv === v) {
            // Specs 是 JSON，引號被跳脫成 \"，先解析再逐欄修復
            try {
              var obj = JSON.parse(v);
              Object.keys(obj).forEach(function (k) {
                obj[k] = dehongUncloakStored_(obj[k]);
              });
              nv = JSON.stringify(obj);
            } catch (e) {
              nv = v;
            }
          }
          if (nv !== v) sheet.getRange(i + 2, iSpecs + 1).setValue(nv);
        }
      });
    }
  }
  var msg = '修復德鴻備註裡的混淆程式碼：' + fixedRows.length + ' 筆';
  if (log) log.push(msg);
  Logger.log(msg);
  return fixedRows.length;
}

function dehongIsEmptyValue_(v) {
  return !v || /^(NA|N\/A|--+|-|無)$/i.test(v);
}

function dehongSpecSummary_(fields) {
  var parts = [];
  Object.keys(fields).forEach(function (k) {
    var v = fields[k];
    if (dehongIsEmptyValue_(v)) return;
    if (k === '解析度' && v === 'WTL') return; // 型號系列代碼，不是解析度
    parts.push(k + ' ' + v);
  });
  return parts.join('，');
}


// ---- 第二階段：相機（表格）、FA 鏡頭系列頁、液態鏡頭、重複資料檢查 ----

/** 解析頁面裡所有 <table>：回傳 [ [ [儲存格文字...] ...列 ] ...表格 ]。 */
function parseHtmlTables_(html) {
  var tables = [];
  var tre = /<table[\s\S]*?<\/table>/gi;
  var m;
  while ((m = tre.exec(html)) !== null) {
    var rows = [];
    var rre = /<tr[\s\S]*?<\/tr>/gi;
    var r;
    while ((r = rre.exec(m[0])) !== null) {
      var cells = [];
      var cre = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi;
      var c;
      while ((c = cre.exec(r[0])) !== null) cells.push(htmlDecode_(c[1]).replace(/\s+/g, ' '));
      if (cells.join('')) rows.push(cells);
    }
    if (rows.length) tables.push(rows);
  }
  return tables;
}

function headerCol_(header, keywords) {
  for (var i = 0; i < header.length; i++) {
    for (var k = 0; k < keywords.length; k++) {
      if (String(header[i]).toLowerCase().indexOf(keywords[k].toLowerCase()) > -1) return i;
    }
  }
  return -1;
}

/** 相機規格表 → [{model, w, h, fps, sensor, iface, color, shutter, pixel, size, type}]；不是相機表就回傳空陣列。 */
function parseDehongCameraRows_(rows) {
  var h = rows[0];
  var iModel = headerCol_(h, ['型號', '型号']);
  var iRes = headerCol_(h, ['分辨率', '解析度']);
  if (iModel < 0 || iRes < 0) return [];
  var iFps = headerCol_(h, ['幀', '帧']);
  var iSensor = headerCol_(h, ['傳感器', '感光', '感測器', '感测器']);
  var iIface = headerCol_(h, ['接口', '介面']);
  var iColor = headerCol_(h, ['黑白', 'Mono']);
  var iShutter = headerCol_(h, ['快門', '快门']);
  var iPixel = headerCol_(h, ['Pixel']);
  var iSize = headerCol_(h, ['規格']);
  var iType = headerCol_(h, ['類型']);
  var out = [];
  rows.slice(1).forEach(function (r) {
    var model = String(r[iModel] || '').trim();
    var res = String(r[iRes] || '').match(/(\d{3,5})\D+?(\d{3,5})/);
    if (!model || !res) return;
    var colorText = iColor > -1 ? r[iColor] : '';
    var base = model.replace(/\(.*?\)/g, '');
    var color = /彩色|Color/i.test(colorText) ? '彩色' : /黑白|Mono/i.test(colorText) ? '黑白' : /M$/i.test(base) ? '黑白' : /C$/i.test(base) ? '彩色' : '';
    out.push({
      model: model,
      w: Number(res[1]),
      h: Number(res[2]),
      fps: iFps > -1 ? parseFloat(String(r[iFps]).replace(/[^0-9.]/g, '')) || '' : '',
      sensor: iSensor > -1 ? String(r[iSensor] || '').trim() : '',
      iface: iIface > -1 ? String(r[iIface] || '').trim() : '',
      color: color,
      shutter: iShutter > -1 ? String(r[iShutter] || '').trim() : '',
      pixel: iPixel > -1 ? String(r[iPixel] || '').trim() : '',
      size: iSize > -1 ? String(r[iSize] || '').trim() : '',
      type: iType > -1 ? String(r[iType] || '').trim() : '',
    });
  });
  return out;
}

function cameraBrand_(model) {
  if (/^MV-(CA|CE|CS|CU|CH|CL|CB|CC|ID|SC)/i.test(model)) return 'Hikrobot 海康威視';
  if (/^BFS-/i.test(model)) return 'FLIR';
  if (/^(ala|aca|a2a|boa)/i.test(model)) return 'Basler';
  if (/^(MV-)?(G|U|SU|EM)[A-Z]*\d/i.test(model)) return 'MindVision 邁德威視';
  return '德鴻代理品牌';
}

function hwIsSelectIface_(v) {
  v = String(v || '');
  return /gige/i.test(v) || (/usb/i.test(v) && !(/usb\s*2/i.test(v) && !/3/.test(v)));
}

function normSensor_(name) {
  return String(name || '').toUpperCase().replace(/SONY|ON\s*SEMI|ONSEMI|CMOSIS|TELEDYNE|\s|-/g, '');
}

/** 找出相機頁面：從官網首頁出發，收集 industrial-camera / hk 底下的分類頁（海康、FLIR、Basler…）。 */
function discoverDehongCameraCats_(indexHtml, itemLinks) {
  var found = {};
  var queued = {};
  var queue = ['/index.php/hk', '/index.php/industrial-camera'];
  queue.forEach(function (q) {
    queued[q] = true;
  });
  var re = /href="(\/index\.php\/(?:industrial-camera|hk)\/itemlist\/category\/[^"#]+)"/g;
  var m;
  while ((m = re.exec(indexHtml)) !== null) {
    if (!queued[m[1]]) {
      queued[m[1]] = true;
      queue.push(m[1]);
    }
  }
  var guard = 0;
  while (queue.length && guard++ < 80) {
    var path = queue.shift();
    if (found[path]) continue;
    found[path] = true;
    try {
      var html = fetchDehongPage_(path);
      var sub = /href="(\/index\.php\/(?:industrial-camera|hk)\/itemlist\/category\/[^"#]+)"/g;
      var x;
      while ((x = sub.exec(html)) !== null) {
        if (!found[x[1]] && !queued[x[1]]) {
          queued[x[1]] = true;
          queue.push(x[1]);
        }
      }
      var itemRe = /href="(\/index\.php\/(?:industrial-camera|hk)\/item\/[^"#]+)"/g;
      var y;
      while ((y = itemRe.exec(html)) !== null) if (itemLinks) itemLinks[y[1]] = true;
    } catch (e) {
      // 單一分類抓不到就略過
    }
  }
  return Object.keys(found);
}

/** 讀自己的相機分頁，建立「感測器型號 → 像元尺寸/感測器尺寸」對照，沒給像元尺寸的相機可以借用同一顆感測器的資料。 */
function buildSensorLookup_() {
  var lookup = {};
  ['GigE', 'USB3'].forEach(function (name) {
    var sheet = getDb_(false).getSheetByName(name);
    if (!sheet || sheet.getLastRow() < 2) return;
    var data = sheet.getDataRange().getValues();
    var h = data[0];
    var iName = catalogCol_(h, '感測器型號');
    var iPix = catalogCol_(h, '像元尺寸');
    var iSize = catalogCol_(h, '感測器尺寸');
    if (iName < 0 || iPix < 0) return;
    data.slice(1).forEach(function (r) {
      var key = normSensor_(r[iName]);
      if (key && String(r[iPix]).trim() && !lookup[key]) lookup[key] = { pixel: String(r[iPix]).trim(), size: iSize > -1 ? String(r[iSize]).trim() : '' };
    });
  });
  return lookup;
}

/**
 * 常見感測器的像元尺寸（µm）。官網沒有給、自己的型錄也查不到時才用，寫入時會在「資料來源」標註「依感測器型號推定，請核對」，
 * 方便你對照原廠規格書確認。不在這張表裡的感測器就留空，選型計算會略過（填上像元尺寸後自動加入）。
 */
var SENSOR_PIXEL_UM = {
  IMX250: 3.45, IMX252: 3.45, IMX253: 3.45, IMX255: 3.45, IMX264: 3.45, IMX265: 3.45, IMX267: 3.45, IMX273: 3.45, IMX296: 3.45, IMX297: 3.45, IMX304: 3.45, IMX342: 3.45,
  IMX287: 6.9, IMX425: 9, IMX428: 9, IMX429: 4.5, IMX392: 3.45, IMX291: 2.9, IMX307: 2.9, IMX335: 2, IMX174: 5.86, IMX249: 5.86, IMX178: 2.4, IMX183: 2.4, IMX226: 1.85, IMX290: 2.9, IMX430: 9, IMX432: 9, IMX411: 3.76, IMX455: 3.76, IMX540: 2.74, IMX545: 2.74,
  PYTHON300: 4.8, PYTHON500: 4.8, PYTHON1300: 4.8, PYTHON2000: 4.8, PYTHON5000: 4.8,
  CMV2000: 5.5, CMV4000: 5.5, MT9P031: 2.2, EV76C560: 5.3, EV76C661: 5.3, EV76C570: 5.3, ICX274: 4.4, ICX618: 5.6,
  XGS5000: 3.2, XGS12000: 3.2, GMAX0505: 2.5, GMAX2505: 2.5,
};

function inferPixelSize_(sensor) {
  var key = normSensor_(sensor);
  var names = Object.keys(SENSOR_PIXEL_UM).sort(function (a, b) {
    return b.length - a.length;
  });
  for (var i = 0; i < names.length; i++) if (key.indexOf(names[i]) === 0) return SENSOR_PIXEL_UM[names[i]];
  return '';
}

/** 把相機的選型規格寫進 Products。像元尺寸依序：官網表格 → 自己資料裡同款感測器 → 常見感測器對照（備註標註請核對）→ 留空（選型會略過並提醒補上）。 */
function appendDehongCamerasToSheets_(cams) {
  var lookup = buildSensorLookup_();
  var records = [];
  var skippedNoPixel = [];
  cams.forEach(function (c) {
    if (!c.iface) c.iface = /^BFS-U3/i.test(c.model) ? 'USB3.0' : /^BFS-(PGE|GE)/i.test(c.model) ? 'GigE' : ''; // FLIR 的表格沒有介面欄，從型號判斷
    var pixel = c.pixel;
    var size = c.size;
    var note = '';
    var hit = lookup[normSensor_(c.sensor)];
    if (!hwNum_(pixel) && hit) {
      pixel = hit.pixel;
      if (!size) size = hit.size;
    }
    if (!hwNum_(pixel)) {
      var guess = inferPixelSize_(c.sensor);
      if (guess) {
        pixel = String(guess);
        note = '像元尺寸依感測器型號推定，請核對原廠規格書';
      }
    }
    var iface = /USB/i.test(c.iface) ? (/USB\s*2/i.test(c.iface) && !/3/.test(c.iface) ? 'USB2.0' : 'USB3.0') : /GigE/i.test(c.iface) ? 'GigE' : c.iface || '其他';
    if (hwIsSelectIface_(iface) && !hwNum_(pixel)) skippedNoPixel.push(c.model);
    records.push({
      model: c.model,
      brand: c.brand || cameraBrand_(c.model),
      interface: iface,
      resolution: c.w + 'X' + c.h,
      pixel: pixel,
      sensorSize: size,
      fps: c.fps,
      note: note,
      base: { Category: '相機', SourceUrl: c.link || '' },
    });
  });
  var r = upsertHardware_(records);
  return { added: r.updated + r.created, skippedNoPixel: skippedNoPixel };
}

/** K2 商品內頁的規格表（兩欄「欄位 / 值」，有時是三欄「分類 / 欄位 / 值」）→ {欄位: 值}。 */
function parseDehongSpecPairs_(html) {
  var out = {};
  parseHtmlTables_(html).forEach(function (rows) {
    var hasModel = rows.some(function (r) {
      return r.length >= 2 && r[r.length - 2] === '型號';
    });
    if (!hasModel) return;
    rows.forEach(function (r) {
      if (r.length < 2) return;
      var k = String(r[r.length - 2]).trim();
      var v = String(r[r.length - 1]).trim();
      if (k && v && !out.hasOwnProperty(k)) out[k] = v;
    });
  });
  return out;
}

/** 抓相機、FA 鏡頭系列、液態鏡頭，回傳要放進 Products 的資料列與選型相機清單。 */
function crawlDehongExtras_(indexHtml, errors, pagesRef) {
  var products = [];
  var cams = [];
  var seenCam = {};

  var camItemLinks = {};
  discoverDehongCameraCats_(indexHtml, camItemLinks).forEach(function (path) {
    var html;
    try {
      html = fetchDehongPage_(path);
    } catch (e) {
      errors.push(path + '（' + e.message + '）');
      return;
    }
    pagesRef.n++;
    parseHtmlTables_(html).forEach(function (rows) {
      parseDehongCameraRows_(rows).forEach(function (c) {
        if (seenCam[c.model.toUpperCase()]) return;
        seenCam[c.model.toUpperCase()] = true;
        cams.push(c);
        var spec = [c.color, c.shutter && c.shutter + '快門', c.iface, c.w + '×' + c.h, c.fps && c.fps + 'fps', c.sensor && '感測器 ' + c.sensor, c.pixel && '像元 ' + c.pixel + 'μm', c.size && '靶面 ' + c.size].filter(Boolean).join('，');
        products.push({
          InternalModel: c.model,
          SupplierModel: c.model,
          Category: '相機',
          Notes: '德鴻官網 相機（' + cameraBrand_(c.model) + '）；' + spec,
          SourceUrl: DEHONG_BASE + path,
          Specs: JSON.stringify({ 品牌: cameraBrand_(c.model), 解析度: c.w + 'x' + c.h, 幀率: c.fps, 感測器: c.sensor, 介面: c.iface, 黑白彩色: c.color, 快門: c.shutter, 像元尺寸: c.pixel, 靶面: c.size }),
        });
      });
    });
  });


  // 相機內頁（K2 商品頁）：海康讀碼器/智慧相機與舊款 MV-GE 系列，規格是「欄位 / 值」的兩欄表格
  Object.keys(camItemLinks).forEach(function (link) {
    var html;
    try {
      html = fetchDehongPage_(link);
    } catch (e) {
      errors.push(link + '（' + e.message + '）');
      return;
    }
    pagesRef.n++;
    var f = parseDehongSpecPairs_(html);
    var model = String(f['型號'] || parseDehongItemPage_(html, link).title || '').trim();
    if (!model || seenCam[model.toUpperCase()]) return;
    seenCam[model.toUpperCase()] = true;
    var isReader = /^MV-(ID|SC)/i.test(model);
    var res = String(f['解析度@幀率'] || f['解析度'] || '').match(/(\d{3,5})\D+?(\d{3,5})/);
    var fpsM = String(f['解析度@幀率'] || '').match(/@\s*([0-9.]+)/) || String(f['**處理幀率'] || '').match(/([0-9.]+)/);
    var nums = String(f['像元尺寸'] || '').match(/[0-9.]+/g);
    var pixel = nums && nums.length ? nums[0] + '*' + (nums[1] || nums[0]) + 'μm' : '';
    var sensorText = String(f['感測器'] || f['感測器類型'] || '').replace(/[”″]/g, '"');
    var sizeM = String(f['靶面尺寸'] || sensorText).match(/\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?"/);
    var colorText = String(f['相機類型'] || f['黑白/彩色'] || '');
    var color = /彩色|Color/i.test(colorText) ? '彩色' : /黑白|Mono/i.test(colorText) ? '黑白' : '';
    var iface = String(f['資料介面'] || '') || (!isReader && /^(MV-)?G[EM]/i.test(model) ? 'GigE' : '');
    products.push({
      InternalModel: model,
      SupplierModel: model,
      Category: '相機',
      Interface: isReader ? '讀碼器（' + HW_NO_SELECT + '）' : '',
      Notes: '德鴻官網 ' + (isReader ? '海康讀碼器/智慧相機' : '相機（' + cameraBrand_(model) + '）') + '；' + dehongSpecSummary_(f),
      SourceUrl: DEHONG_BASE + link,
      Specs: JSON.stringify(f),
    });
    if (!isReader && res && iface) {
      cams.push({
        model: model,
        w: Number(res[1]),
        h: Number(res[2]),
        fps: fpsM ? parseFloat(fpsM[1]) : '',
        sensor: '',
        iface: iface,
        color: color,
        shutter: String(f['快門類型'] || '').replace(/全域/, '全局'),
        pixel: pixel ? pixel.replace(/μm$/, '') : '',
        size: sizeM ? sizeM[0] : '',
        type: /CMOS/i.test(sensorText) ? 'CMOS' : /CCD/i.test(sensorText) ? 'CCD' : '',
      });
    }
  });

  // FA 鏡頭：官網只有系列頁（例如 1" 5MP），沒有單一型號，內部型號留空請自己補
  try {
    var faHtml = fetchDehongPage_('/index.php/fa-cctv-lens');
    pagesRef.n++;
    var faLinks = {};
    var lr = /href="(\/index\.php\/fa-cctv-lens\/item\/[^"#]+)"/g;
    var lm;
    while ((lm = lr.exec(faHtml)) !== null) faLinks[lm[1]] = true;
    Object.keys(faLinks).forEach(function (link) {
      var html;
      try {
        html = fetchDehongPage_(link);
      } catch (e) {
        errors.push(link + '（' + e.message + '）');
        return;
      }
      pagesRef.n++;
      var title = htmlDecode_((html.match(/<h2 class="itemTitle">([\s\S]*?)<\/h2>/) || html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').replace(/\s*-.*$/, '').trim();
      var specRow = null;
      parseHtmlTables_(html).forEach(function (rows) {
        if (!specRow && rows.length > 1 && headerCol_(rows[0], ['焦距']) > -1 && headerCol_(rows[0], ['F/NO']) > -1) specRow = { h: rows[0], r: rows[1] };
      });
      if (!title) return;
      var fields = {};
      if (specRow) specRow.h.forEach(function (name, i) {
        fields[name] = specRow.r[i];
      });
      products.push({
        InternalModel: '',
        SupplierModel: 'DHC FA ' + title,
        Category: '鏡頭',
        Interface: HW_NO_SELECT,
        Notes: '德鴻官網 DHC FA 鏡頭系列（官網沒有單一型號，請補內部型號）；' + dehongSpecSummary_(fields),
        SourceUrl: DEHONG_BASE + link,
        Specs: JSON.stringify(fields),
      });
    });
  } catch (e) {
    errors.push('FA 鏡頭（' + e.message + '）');
  }

  // 液態鏡頭：頁面直接列出兩張型號表（FA 型 / 遠心型）
  try {
    var liquidHtml = fetchDehongPage_('/index.php/liquid-lens');
    pagesRef.n++;
    parseHtmlTables_(liquidHtml).forEach(function (rows) {
      if (rows.length < 2 || headerCol_(rows[0], ['型號']) !== 0 || headerCol_(rows[0], ['推薦使用工作距離']) < 0) return;
      rows.slice(1).forEach(function (r) {
        var model = String(r[0] || '').trim();
        if (!model) return;
        var fields = {};
        rows[0].forEach(function (name, i) {
          if (name !== '查看詳情') fields[name] = r[i];
        });
        products.push({
          InternalModel: model,
          SupplierModel: model,
          Category: '鏡頭',
          Interface: HW_NO_SELECT,
          Notes: '德鴻官網 液態鏡頭；' + dehongSpecSummary_(fields),
          SourceUrl: DEHONG_BASE + '/index.php/liquid-lens',
          Specs: JSON.stringify(fields),
        });
      });
    });
  } catch (e) {
    errors.push('液態鏡頭（' + e.message + '）');
  }
  return { products: products, cams: cams };
}

// ---- 重複資料檢查 / 排除 ----
function normKey_(v) {
  return String(v == null ? '' : v).toUpperCase().replace(/\s+/g, '');
}

/** 同一張表裡依 keyFn 分組，找出重複的列。回傳 [{key, rows:[列號...]}]（列號由小到大）。 */
function findDuplicateGroups_(data, keyFn) {
  var groups = {};
  for (var i = 1; i < data.length; i++) {
    var k = keyFn(data[i]);
    if (!k) continue;
    (groups[k] = groups[k] || []).push(i + 1);
  }
  return Object.keys(groups)
    .filter(function (k) {
      return groups[k].length > 1;
    })
    .map(function (k) {
      return { key: k, rows: groups[k] };
    });
}

/** 保留資料最完整的那一列，把其他重複列有填、保留列空白的欄位補進去，再刪掉多的列。回傳刪除筆數。 */
function mergeDuplicateGroups_(sheet, data, groups) {
  var toDelete = [];
  groups.forEach(function (g) {
    var best = g.rows[0];
    var bestScore = -1;
    g.rows.forEach(function (rn) {
      var row = data[rn - 1];
      var score = row.filter(function (v) {
        return String(v).trim() !== '';
      }).length;
      if (score > bestScore) {
        bestScore = score;
        best = rn;
      }
    });
    var keeper = data[best - 1].slice();
    g.rows.forEach(function (rn) {
      if (rn === best) return;
      data[rn - 1].forEach(function (v, c) {
        if (String(keeper[c]).trim() === '' && String(v).trim() !== '') keeper[c] = v;
      });
      toDelete.push(rn);
    });
    sheet.getRange(best, 1, 1, keeper.length).setValues([keeper]);
  });
  toDelete.sort(function (a, b) {
    return b - a;
  });
  toDelete.forEach(function (rn) {
    sheet.deleteRow(rn);
  });
  return toDelete.length;
}

/** apply=false 只檢查回報；apply=true 才真的合併刪除。產品與選型計算 4 個分頁自動處理，客戶只回報（因為案件用公司名稱關聯）。 */
function handleDedupeData(body) {
  var apply = !!body.apply;
  var ss = getDb_(false);
  var report = [];
  var removed = 0;

  var targets = [{ name: SHEET_PRODUCTS, keyOf: function (h) {
    var iM = h.indexOf('InternalModel');
    var iS = h.indexOf('SupplierModel');
    return function (r) {
      return normKey_(r[iM]) || normKey_(r[iS]);
    };
  } }];

  targets.forEach(function (t) {
    var sheet = ss.getSheetByName(t.name);
    if (!sheet || sheet.getLastRow() < 3) return;
    var data = sheet.getDataRange().getValues();
    var groups = findDuplicateGroups_(data, t.keyOf(data[0].map(String)));
    if (!groups.length) return;
    var extra = groups.reduce(function (n, g) {
      return n + g.rows.length - 1;
    }, 0);
    report.push({ sheet: t.name, groups: groups.length, extra: extra, examples: groups.slice(0, 5).map(function (g) {
      return g.key + '（' + g.rows.length + ' 筆）';
    }) });
    if (apply) removed += mergeDuplicateGroups_(sheet, data, groups);
  });

  var cust = [];
  var cs = ss.getSheetByName(SHEET_CUSTOMERS);
  if (cs && cs.getLastRow() > 2) {
    var cdata = cs.getDataRange().getValues();
    var ci = cdata[0].indexOf('CompanyName');
    var cg = findDuplicateGroups_(cdata, function (r) {
      return String(r[ci]).replace(/[\s()（）]|股份有限公司|有限公司|\(股\)|公司$/g, '').toUpperCase();
    });
    cust = cg.map(function (g) {
      return g.rows.map(function (rn) {
        return cdata[rn - 1][ci];
      }).join(' / ');
    });
  }
  return { success: true, apply: apply, report: report, removed: removed, customerSuspects: cust };
}

/**
 * opts.stage：'lists'（K2 分類列表，每次最多讀 DEHONG_CHUNK_MS 毫秒，回傳 nextOffset 讓前端接著呼叫）
 *           或 'extras'（相機表格、FA 系列、液態鏡頭）。分段執行才不會因為單次執行太久被 Apps Script 中斷。
 */
var DEHONG_CHUNK_MS = 150 * 1000;

function importDehongProducts_(log, opts) {
  opts = opts || { stage: 'lists', offset: 0 };
  var stage = opts.stage || 'lists';
  var offset = Number(opts.offset) || 0;
  var started = new Date().getTime();
  var indexHtml = fetchDehongPage_('/index.php');
  var catSet = {};
  var re = /href="(\/index\.php\/[^"#]*itemlist\/category\/[^"#]+)"/g;
  var m;
  while ((m = re.exec(indexHtml)) !== null) {
    if (dehongKind_(m[1])) catSet[m[1]] = true;
  }
  // 首頁選單沒有列出全部分類（例如光學產品底下的 CHL 鏡頭），再從各大類的首頁補抓
  ['/index.php/optical-products', '/index.php/special-lens', '/index.php/wtl', '/index.php/wtl-x', '/index.php/light-source', '/index.php/control-products', '/index.php/機器視覺鏡頭', '/index.php/高分辨率遠心鏡頭', '/index.php/光學棱鏡'].forEach(function (top) {
    try {
      var topHtml = fetchDehongPage_(top);
      var tm;
      var tre = /href="(\/index\.php\/[^"#]*itemlist\/category\/[^"#]+)"/g;
      while ((tm = tre.exec(topHtml)) !== null) if (dehongKind_(tm[1])) catSet[tm[1]] = true;
    } catch (e) {
      // 單一大類頁面抓不到就略過，其餘照常
    }
  });
  var cats = Object.keys(catSet).sort();
  var totalCats = cats.length;
  var nextOffset = totalCats;
  var doneLists = true;

  var existing = readProductsLite_().rows; // 不讀 Specs 大欄位，用 SourceUrl 判斷「已經抓過規格」
  var byModel = {};
  existing.forEach(function (r, i) {
    [r['InternalModel'], r['SupplierModel']].forEach(function (x) {
      if (x) byModel[String(x).toUpperCase()] = { row: i + 2, specs: r['SourceUrl'] };
    });
  });

  var seen = {};
  var itemLinks = {};
  var teleItems = [];
  var newRows = [];
  var added = 0;
  var enriched = 0;
  var pages = 0;
  var incomplete = false;
  var errors = [];

  for (var c = offset; stage === 'lists' && c < cats.length; c++) {
    if (c > offset && new Date().getTime() - started > DEHONG_CHUNK_MS) {
      nextOffset = c;
      doneLists = false;
      break;
    }
    var start = 0;
    while (true) {
      var items;
      var lastListHtml = '';
      try {
        lastListHtml = fetchDehongPage_(cats[c] + (start ? '?start=' + start : ''));
        items = parseDehongItems_(lastListHtml);
      } catch (e) {
        errors.push(cats[c] + '（' + e.message + '）');
        break;
      }
      pages++;
      var listHtml = lastListHtml;
      var ir = /href="(\/index\.php\/[^"#]*\/item\/[^"#]+)"/g;
      var im;
      while ((im = ir.exec(listHtml)) !== null) itemLinks[decodeURIComponent(im[1])] = im[1];
      items.forEach(function (it) {
        var kind = dehongKind_(it.url);
        if (!kind || !it.title || seen[it.url]) return;
        seen[it.url] = true;
        var key = it.title.toUpperCase();
        if (kind.label === '遠心鏡頭') teleItems.push(it);
        var specsJson = JSON.stringify(it.fields);
        var hit = byModel[key];
        if (hit) {
          if (!hit.specs) {
            updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: specsJson, SourceUrl: DEHONG_BASE + it.url });
            hit.specs = specsJson;
            enriched++;
          }
          return;
        }
        newRows.push({
          InternalModel: it.title,
          SupplierModel: it.title,
          Supplier: DEHONG_SUPPLIER,
          SupplierContact: '陳小姐',
          SupplierContactEmail: 'TWDH@twdehong.com',
          Origin: '台灣',
          Category: kind.category,
          Notes: '德鴻官網 ' + kind.label + '；' + dehongSpecSummary_(it.fields),
          LastUpdated: todayStr(),
          SourceUrl: DEHONG_BASE + it.url,
          Specs: specsJson,
        });
        byModel[key] = { row: -1, specs: specsJson };
        added++;
      });
      if (items.length < 50) break;
      start += 50;
    }
  }

  // 分類列表沒有直接列出、只出現在連結裡的商品：逐一進內頁補抓
  if (stage === 'lists') {
    var seenDecoded = {};
    Object.keys(seen).forEach(function (u) {
      seenDecoded[decodeURIComponent(u)] = true;
    });
    Object.keys(itemLinks).forEach(function (dec) {
      if (seenDecoded[dec] || !dehongKind_(dec) || dec.indexOf('/fa-cctv-lens/') > -1) return;
      if (new Date().getTime() - started > DEHONG_CHUNK_MS + 60000) return;
      try {
        var it2 = parseDehongItemPage_(fetchDehongPage_(itemLinks[dec]), itemLinks[dec]);
        pages++;
        if (!it2.title) return;
        var kind2 = dehongKind_(it2.url);
        seen[it2.url] = true;
        var key2 = it2.title.toUpperCase();
        if (kind2.label === '遠心鏡頭') teleItems.push(it2);
        if (byModel[key2]) return;
        newRows.push({
          InternalModel: it2.title,
          SupplierModel: it2.title,
          Supplier: DEHONG_SUPPLIER,
          SupplierContact: '陳小姐',
          SupplierContactEmail: 'TWDH@twdehong.com',
          Origin: '台灣',
          Category: kind2.category,
          Notes: '德鴻官網 ' + kind2.label + '；' + (Object.keys(it2.fields).length ? dehongSpecSummary_(it2.fields) : '官網只有型號與圖片，沒有規格表'),
          LastUpdated: todayStr(),
          SourceUrl: DEHONG_BASE + it2.url,
          Specs: JSON.stringify(it2.fields),
        });
        byModel[key2] = { row: -1, specs: '1' };
        added++;
      } catch (e) {
        errors.push(dec + '（' + e.message + '）');
      }
    });
  }

  // 第二階段：相機表格、FA 鏡頭系列、液態鏡頭（頁面內容是表格，不是 K2 商品列表）
  var camAdded = { added: 0, skippedNoPixel: [] };
  var camsToWrite = [];
  var extraCount = 0;
  if (stage === 'extras') {
    var pagesRef = { n: 0 };
    var extra = crawlDehongExtras_(indexHtml, errors, pagesRef);
    pages += pagesRef.n;
    extra.products.forEach(function (rec) {
      var key = (rec.InternalModel || rec.SupplierModel).toUpperCase();
      var hit = byModel[key];
      if (hit) {
        if (!hit.specs && hit.row > 0) {
          updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: rec.Specs, SourceUrl: rec.SourceUrl });
          hit.specs = rec.Specs;
          enriched++;
        }
        return;
      }
      rec.Supplier = DEHONG_SUPPLIER;
      rec.SupplierContact = '陳小姐';
      rec.SupplierContactEmail = 'TWDH@twdehong.com';
      rec.Origin = rec.Category === '相機' ? '' : '台灣';
      rec.LastUpdated = todayStr();
      newRows.push(rec);
      byModel[key] = { row: -1, specs: rec.Specs };
      added++;
      extraCount++;
    });
    camsToWrite = extra.cams;
  }

  // 一次寫入全部新產品（逐筆 appendRow 一千多筆會超過執行時間上限）
  if (newRows.length) {
    var sheet = getSheet(SHEET_PRODUCTS);
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var values = newRows.map(function (obj) {
      return header.map(function (h) {
        return obj.hasOwnProperty(h) ? obj[h] : '';
      });
    });
    var startRow = sheet.getLastRow() + 1;
    ensureRows_(sheet, startRow + values.length - 1);
    var range = sheet.getRange(startRow, 1, values.length, header.length);
    range.setNumberFormat('@');
    range.setValues(values);
  }

  var teleAdded = appendDehongToTeleSheet_(teleItems);
  if (camsToWrite.length) camAdded = appendDehongCamerasToSheets_(camsToWrite);
  markExcludedHardware_();
  var msg = '德鴻官網匯入：新增 ' + added + ' 筆產品（含相機/FA 鏡頭系列/液態鏡頭 ' + extraCount + ' 筆）、替 ' + enriched + ' 筆既有產品補上規格；選型計算分頁：遠心鏡頭 +' + teleAdded + '、相機 +' + camAdded.added + '（共讀取 ' + pages + ' 頁；官網沒有價格，底價請自己詢價後填入）';
  if (camAdded.skippedNoPixel.length) msg += '；' + camAdded.skippedNoPixel.length + ' 款相機官網沒有像元尺寸、也查不到同款感測器，已寫進相機分頁但像元尺寸留空，選型計算會略過，請補上像元尺寸後才會納入';
  if (errors.length) msg += '；失敗：' + errors.slice(0, 3).join('、');
  if (log) log.push(msg);
  return { added: added, enriched: enriched, teleAdded: teleAdded, camAdded: camAdded.added, incomplete: !doneLists, done: doneLists, nextOffset: nextOffset, totalCats: totalCats, pages: pages, skippedNoPixel: camAdded.skippedNoPixel.length, errors: errors.slice(0, 3), message: msg };
}

function handleImportDehongProducts(body) {
  var r = importDehongProducts_(null, { stage: body.stage === 'extras' ? 'extras' : 'lists', offset: body.offset });
  return { success: true, added: r.added, enriched: r.enriched, teleAdded: r.teleAdded, camAdded: r.camAdded, done: r.done, nextOffset: r.nextOffset, totalCats: r.totalCats, pages: r.pages, skippedNoPixel: r.skippedNoPixel, errors: r.errors, message: r.message };
}

// ------------------------------------------------------------
// FLIR 官網爬蟲
//  ① www.flir.com/en-asia：熱像機器視覺相機、研發/科學相機、研發鏡頭、多相機視覺系統（規格表在商品頁的 <table>）
//  ② FLIR 的可見光工業相機（Blackfly S、Oryx、Chameleon3、Grasshopper3、Firefly、Flea3、Dragonfly S、Forge…）
//     已經轉由 Teledyne Vision Solutions 銷售，flir.com 上已經沒有這些商品頁，改讀
//     www.teledynevisionsolutions.com 每個型號頁內嵌的規格資料（JSON-LD：解析度、像元尺寸、靶面、介面…），
//     可以直接進選型計算的 GigE / USB3 分頁。
// 只抓公開規格，不抓價格。FLIR 官網沒有光源類產品。
// ------------------------------------------------------------
var FLIR_BASE = 'https://www.flir.com';
var TELEDYNE_BASE = 'https://www.teledynevisionsolutions.com';
var FLIR_THERMAL_CATS = [
  { path: '/en-asia/browse/thermal-machine-vision/thermal-machine-vision-cameras/', category: '相機', label: '熱像機器視覺相機' },
  { path: '/en-asia/browse/research--science/research--science-cameras/', category: '相機', label: '研發/科學相機' },
  { path: '/en-asia/browse/research--science/rd-lenses/', category: '鏡頭', label: '研發鏡頭' },
  { path: '/en-asia/browse/continuous-monitoring/multicamera-vision-systems/', category: '相機', label: '多相機視覺系統' },
];
var FLIR_SKIP_PRODUCT = /housing|warranty|cable|power-supply|charger|battery|filter-holder|software|image-streaming|transport-case|\bcase\b|mount|bracket|window/i;
var TELEDYNE_FAMILIES = [
  'blackfly-s-usb3', 'blackfly-s-gige', 'blackfly-s-board-level', 'blackfly-usb3', 'blackfly-gige', 'oryx-10gige',
  'chameleon3-usb3', 'firefly-dl', 'flea3-usb3', 'grasshopper3-usb3', 'grasshopper3-gige', 'dragonfly-s-usb3', 'forge-5gige',
];
var FLIR_CHUNK_MS = 150 * 1000;

function fetchUrl_(url) {
  var headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7',
    'Accept-Language': 'en-US,en;q=0.9,zh-TW;q=0.8',
    'Referer': url.split('/').slice(0, 3).join('/') + '/',
  };
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: headers });
  if (res.getResponseCode() === 403 || res.getResponseCode() === 429) {
    Utilities.sleep(1500);
    res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: headers });
  }
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode() + ' ' + url);
  return res.getContentText('UTF-8');
}

/** FLIR 商品頁的規格表：群組標題列(1 欄) + 「欄位 / 值」(2 欄) → {欄位: 值}。服務據點電話表會被略過。 */
function parseFlirSpecs_(html) {
  var out = {};
  parseHtmlTables_(html).forEach(function (rows) {
    if (!rows.length || /Service Center/i.test(rows[0].join(' '))) return;
    rows.forEach(function (r) {
      if (r.length !== 2) return;
      var k = String(r[0]).trim();
      var v = String(r[1]).trim();
      if (k && v && !out.hasOwnProperty(k)) out[k] = v;
    });
  });
  return out;
}

function flirSpecSummary_(fields) {
  var parts = [];
  Object.keys(fields).forEach(function (k) {
    var v = fields[k];
    if (parts.length >= 10 || !v || v.length > 70) return;
    if (/^(Contents|Packaging|EMC|Humidity|Encapsulation|Housing)/i.test(k)) return;
    parts.push(k + ' ' + v);
  });
  return parts.join('，');
}

function flirModelFromUrl_(path, title) {
  var slug = decodeURIComponent(path.replace(/\/+$/, '').split('/').pop()).replace(/\?.*$/, '');
  if (/^[a-z0-9_.-]{2,14}$/i.test(slug)) return 'FLIR ' + slug.toUpperCase();
  return htmlDecode_(String(title || slug)).replace(/\s*\|\s*Flir\s*$/i, '').trim();
}

/** 熱像相機 / 研發鏡頭等：flir.com/en-asia 的分類頁 → 商品頁 → 規格表 → Products（不進選型計算，熱像機的像元尺寸與可見光相機不同）。 */
function importFlirThermal_() {
  var existing = readProductsLite_().rows; // 不讀 Specs 大欄位，用 SourceUrl 判斷「已經抓過規格」
  var byModel = {};
  existing.forEach(function (r, i) {
    [r['InternalModel'], r['SupplierModel']].forEach(function (x) {
      if (x) byModel[String(x).toUpperCase()] = { row: i + 2, specs: r['SourceUrl'] };
    });
  });
  var newRows = [];
  var enriched = 0;
  var errors = [];
  var pages = 0;
  var seen = {};
  FLIR_THERMAL_CATS.forEach(function (cat) {
    var html;
    try {
      html = fetchUrl_(FLIR_BASE + cat.path);
      pages++;
    } catch (e) {
      errors.push(cat.path + '（' + e.message + '）');
      return;
    }
    var links = {};
    var re = /href="(\/en-asia\/products\/[^"#?]+)"/g;
    var m;
    while ((m = re.exec(html)) !== null) {
      var slug = m[1].split('/').filter(Boolean).pop();
      if (cat.category === '相機' && FLIR_SKIP_PRODUCT.test(slug)) continue;
      if (/^(t\d{6}|\d{7})/i.test(slug) && cat.category === '相機') continue; // 配件料號
      links[m[1]] = true;
    }
    Object.keys(links).forEach(function (link) {
      if (seen[link]) return;
      seen[link] = true;
      var pageHtml;
      try {
        pageHtml = fetchUrl_(FLIR_BASE + link);
        pages++;
      } catch (e) {
        errors.push(link + '（' + e.message + '）');
        return;
      }
      var tm = pageHtml.match(/<title>([\s\S]*?)<\/title>/);
      var title = tm ? htmlDecode_(tm[1]) : '';
      var fields = parseFlirSpecs_(pageHtml);
      var model = flirModelFromUrl_(link, title);
      var key = model.toUpperCase();
      var specsJson = JSON.stringify(fields);
      var hit = byModel[key];
      if (hit) {
        if (!hit.specs && hit.row > 0 && Object.keys(fields).length) {
          updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: specsJson, SourceUrl: FLIR_BASE + link });
          hit.specs = specsJson;
          enriched++;
        }
        return;
      }
      newRows.push({
        InternalModel: model,
        SupplierModel: model,
        Supplier: 'FLIR (Teledyne FLIR)',
        Origin: '美國',
        Category: cat.category,
        Interface: HW_NO_SELECT + '（熱像）',
        Notes: 'FLIR 官網 ' + cat.label + '；' + (title ? title.replace(/\s*\|\s*Flir\s*$/i, '') + '；' : '') + flirSpecSummary_(fields),
        LastUpdated: todayStr(),
        SourceUrl: FLIR_BASE + link,
        Specs: specsJson,
      });
      byModel[key] = { row: -1, specs: specsJson };
    });
  });
  var added = writeProductRows_(newRows);
  return { added: added, enriched: enriched, pages: pages, errors: errors };
}

/** 一次把整批新產品寫進 Products（文字格式，避免型號被轉成日期或數字）。 */
function writeProductRows_(newRows) {
  if (!newRows.length) return 0;
  return withLock_(function () {
    return writeProductRowsUnlocked_(newRows);
  });
}

function writeProductRowsUnlocked_(newRows) {
  var sheet = getSheet(SHEET_PRODUCTS);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var values = newRows.map(function (obj) {
    return header.map(function (h) {
      return obj.hasOwnProperty(h) ? obj[h] : '';
    });
  });
  ensureRows_(sheet, sheet.getLastRow() + values.length);
  var range = sheet.getRange(sheet.getLastRow() + 1, 1, values.length, header.length);
  range.setNumberFormat('@');
  range.setValues(values);
  return values.length;
}

/** Teledyne 型號頁內嵌的 JSON-LD → {規格名: 值}。 */
function parseTeledyneProps_(html) {
  var out = {};
  var re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var data;
    try {
      data = JSON.parse(m[1]);
    } catch (e) {
      continue;
    }
    var nodes = Array.isArray(data) ? data : [data];
    nodes.forEach(function (n) {
      (n && n.additionalProperty ? n.additionalProperty : []).forEach(function (pv) {
        if (pv && pv.name && pv.value != null && !out.hasOwnProperty(pv.name)) out[pv.name] = String(pv.value);
      });
    });
  }
  return out;
}

function teledyneInterface_(dataInterface, family) {
  var t = String(dataInterface || '') + ' ' + family;
  if (/usb/i.test(t)) return 'USB3.0';
  if (/gig|ethernet|base-?t|poe/i.test(t)) return 'GigE';
  return String(dataInterface || '');
}

/**
 * FLIR 可見光工業相機（Teledyne Vision Solutions）。每次最多處理 FLIR_CHUNK_MS，回傳 nextOffset，前端接著呼叫到 done。
 * 同時寫進 Products 與選型計算的 GigE / USB3 分頁（有像元尺寸才會被選型使用）。
 */
function importFlirVisible_(offset) {
  var started = new Date().getTime();
  var tasks = [];
  var errors = [];
  TELEDYNE_FAMILIES.forEach(function (slug) {
    try {
      var html = fetchUrl_(TELEDYNE_BASE + '/products/' + slug + '/');
      var seen = {};
      var re = /\?model=([^&"#]+)/g;
      var m;
      while ((m = re.exec(html)) !== null) {
        var model = decodeURIComponent(m[1]);
        if (!seen[model]) {
          seen[model] = true;
          tasks.push({ family: slug, model: model });
        }
      }
    } catch (e) {
      errors.push(slug + '（' + e.message + '）');
    }
  });

  var existing = readProductsLite_().rows; // 不讀 Specs 大欄位，用 SourceUrl 判斷「已經抓過規格」
  var byModel = {};
  existing.forEach(function (r, i) {
    [r['InternalModel'], r['SupplierModel']].forEach(function (x) {
      if (x) byModel[String(x).toUpperCase()] = { row: i + 2, specs: r['SourceUrl'] };
    });
  });

  var newRows = [];
  var cams = [];
  var enriched = 0;
  var pages = tasks.length ? TELEDYNE_FAMILIES.length : 0;
  var i = offset;
  for (; i < tasks.length; i++) {
    if (i > offset && new Date().getTime() - started > FLIR_CHUNK_MS) break;
    var t = tasks[i];
    var props;
    try {
      props = parseTeledyneProps_(fetchUrl_(TELEDYNE_BASE + '/products/' + t.family + '/?model=' + encodeURIComponent(t.model)));
      pages++;
    } catch (e) {
      errors.push(t.model + '（' + e.message + '）');
      continue;
    }
    var link = TELEDYNE_BASE + '/products/' + t.family + '/?model=' + encodeURIComponent(t.model);
    var key = t.model.toUpperCase();
    var specsJson = JSON.stringify(props);
    var res = String(props['Resolution'] || '').match(/(\d{3,5})\D+?(\d{3,5})/);
    var iface = teledyneInterface_(props['Data Interface'], t.family);
    var fmt = String(props['Sensor Format'] || '').replace(/["”]/g, '');
    var spec = [props['Spectrum'], props['Shutter type'], iface, res ? res[1] + '×' + res[2] : '', props['Max Frame Rate Standard'] && props['Max Frame Rate Standard'] + 'fps', props['Sensor Model'] && '感測器 ' + props['Sensor Model'], props['Pixel Size'] && '像元 ' + props['Pixel Size'] + 'μm', fmt && '靶面 ' + fmt + '"', props['Lens Mount']].filter(Boolean).join('，');
    var hit = byModel[key];
    if (hit) {
      if (!hit.specs && hit.row > 0) {
        updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: specsJson, SourceUrl: link });
        hit.specs = specsJson;
        enriched++;
      }
    } else {
      newRows.push({
        InternalModel: t.model,
        SupplierModel: t.model,
        Supplier: 'FLIR (Teledyne Vision Solutions)',
        Origin: '美國',
        Category: '相機',
        Notes: 'FLIR 工業相機（' + t.family + '）；' + spec,
        LastUpdated: todayStr(),
        SourceUrl: link,
        Specs: specsJson,
      });
      byModel[key] = { row: -1, specs: specsJson };
    }
    if (res && iface) {
      cams.push({
        model: t.model,
        brand: 'FLIR',
        sourceName: 'FLIR/Teledyne 官網',
        link: link,
        w: Number(res[1]),
        h: Number(res[2]),
        fps: parseFloat(props['Max Frame Rate Standard']) || '',
        sensor: String(props['Sensor Model'] || ''),
        iface: iface,
        color: /color/i.test(props['Spectrum'] || '') ? '彩色' : /mono/i.test(props['Spectrum'] || '') ? '黑白' : '',
        shutter: /global/i.test(props['Shutter type'] || '') ? '全局' : /rolling/i.test(props['Shutter type'] || '') ? '卷簾' : '',
        pixel: String(props['Pixel Size'] || ''),
        size: fmt ? fmt + '"' : '',
        type: String(props['Sensor Type'] || ''),
      });
    }
  }
  var added = writeProductRows_(newRows);
  var camRes = appendDehongCamerasToSheets_(cams);
  var done = i >= tasks.length;
  return { added: added, enriched: enriched, camAdded: camRes.added, skippedNoPixel: camRes.skippedNoPixel.length, done: done, nextOffset: i, total: tasks.length, pages: pages, errors: errors.slice(0, 3) };
}

function handleImportFlirProducts(body) {
  var r = body.stage === 'visible' ? importFlirVisible_(Number(body.offset) || 0) : importFlirThermal_();
  r.success = true;
  if (r.done === undefined) r.done = true;
  return r;
}

// ------------------------------------------------------------
// Basler 相機規格匯入
// baslerweb.com 主站有防爬蟲機制（程式請求一律回 403），所以改讀 Basler 官方的產品文件站
// docs.baslerweb.com：sitemap 列出所有相機型號頁，每頁第一個表格就是完整規格（解析度、感測器、像元尺寸、介面…）。
// 文件站只有相機（ace / ace 2 / dart / boost / pulse 等），沒有鏡頭、光源、價格，這些請到主站手動查。
// ------------------------------------------------------------
var BASLER_DOCS = 'https://docs.baslerweb.com';
var BASLER_MODEL_SLUG = /^(a2a|aca|boa|daa|dma|pua|ral|rac|ela|elb|pia|sca)\d/i;
var BASLER_CHUNK_MS = 150 * 1000;

function baslerCellText_(raw) {
  var t = String(raw).replace(/<\/(p|li|div|tr)>|<br\s*\/?>/gi, ' ; ');
  return htmlDecode_(t).replace(/\s+/g, ' ').replace(/(\s*;\s*)+/g, '; ').replace(/^;\s*|;\s*$/g, '').trim();
}

/** 型號頁的規格表 → {欄位: 值}。 */
function parseBaslerSpecs_(html) {
  var out = {};
  var tm = html.match(/<table[\s\S]*?<\/table>/i);
  if (!tm) return out;
  var rre = /<tr[\s\S]*?<\/tr>/gi;
  var r;
  while ((r = rre.exec(tm[0])) !== null) {
    var cells = [];
    var cre = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi;
    var c;
    while ((c = cre.exec(r[0])) !== null) cells.push(baslerCellText_(c[1]));
    if (cells.length === 2 && cells[0] && cells[1] && !out.hasOwnProperty(cells[0])) out[cells[0]] = cells[1];
  }
  return out;
}

function baslerInterface_(text) {
  var t = String(text || '');
  if (/usb/i.test(t)) return /usb\s*2/i.test(t) && !/3/.test(t) ? 'USB2.0' : 'USB3.0';
  if (/gigabit ethernet|gige|ethernet/i.test(t)) return 'GigE';
  if (/coaxpress|cxp/i.test(t)) return 'CoaXPress';
  if (/camera\s*link/i.test(t)) return 'Camera Link';
  if (/mipi/i.test(t)) return 'MIPI';
  return '其他';
}

function importBaslerProducts_(offset) {
  var started = new Date().getTime();
  var errors = [];
  var tasks = [];
  var sm = fetchUrl_(BASLER_DOCS + '/sitemap.xml');
  var re = /<loc>([^<]+)<\/loc>/g;
  var m;
  while ((m = re.exec(sm)) !== null) {
    var slug = m[1].replace(BASLER_DOCS + '/', '');
    if (BASLER_MODEL_SLUG.test(slug)) tasks.push(slug);
  }
  var existing = readProductsLite_().rows; // 不讀 Specs 大欄位，用 SourceUrl 判斷「已經抓過規格」
  var byModel = {};
  existing.forEach(function (r, i) {
    [r['InternalModel'], r['SupplierModel']].forEach(function (x) {
      if (x) byModel[String(x).toUpperCase()] = { row: i + 2, specs: r['SourceUrl'] };
    });
  });
  var newRows = [];
  var cams = [];
  var enriched = 0;
  var pages = 1;
  var i = offset;
  for (; i < tasks.length; i++) {
    if (i > offset && new Date().getTime() - started > BASLER_CHUNK_MS) break;
    var link = BASLER_DOCS + '/' + tasks[i];
    var html;
    try {
      html = fetchUrl_(link);
      pages++;
    } catch (e) {
      errors.push(tasks[i] + '（' + e.message + '）');
      continue;
    }
    var specs = parseBaslerSpecs_(html);
    var tm = html.match(/<title>([\s\S]*?)<\/title>/);
    var model = tm ? htmlDecode_(tm[1]).replace(/\s*\|.*$/, '').trim() : tasks[i];
    var resMatch = String(specs['Resolution (H x V Pixels)'] || '').match(/(\d{3,5})\s*x\s*(\d{3,5})/i);
    if (!resMatch || !specs['Pixel Size (H x V)']) continue; // 不是相機規格頁
    var key = model.toUpperCase();
    var specsJson = JSON.stringify(specs);
    var iface = baslerInterface_(specs['Image Data Interface']);
    var pixel = (String(specs['Pixel Size (H x V)']).match(/[\d.]+/) || [''])[0];
    var sensorType = String(specs['Sensor Type'] || '');
    var sensorModel = sensorType.split(';')[0].trim();
    var spec = [specs['Product Family'], specs['Mono / Color'], specs['Image Data Interface'], resMatch[1] + '×' + resMatch[2], specs['Resolution'], specs['Frame Rate (at Default Settings)'] && String(specs['Frame Rate (at Default Settings)']).split(';')[0], sensorModel && '感測器 ' + sensorModel, pixel && '像元 ' + pixel + 'μm', specs['Sensor Format'] && '靶面 ' + specs['Sensor Format'], specs['Lens Mount']].filter(Boolean).join('，');
    var hit = byModel[key];
    if (hit) {
      if (!hit.specs && hit.row > 0) {
        updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: specsJson, SourceUrl: link });
        hit.specs = specsJson;
        enriched++;
      }
    } else {
      newRows.push({
        InternalModel: model,
        SupplierModel: model,
        Supplier: 'Basler',
        Origin: '德國',
        Category: '相機',
        Notes: 'Basler 官方文件站；' + spec,
        LastUpdated: todayStr(),
        SourceUrl: link,
        Specs: specsJson,
      });
      byModel[key] = { row: -1, specs: specsJson };
    }
    if (iface) {
      cams.push({
        model: model,
        brand: 'Basler',
        sourceName: 'Basler 官網文件',
        link: link,
        w: Number(resMatch[1]),
        h: Number(resMatch[2]),
        fps: parseFloat(specs['Frame Rate (at Default Settings)']) || '',
        sensor: sensorModel,
        iface: iface,
        color: /color/i.test(specs['Mono / Color'] || '') ? '彩色' : /mono/i.test(specs['Mono / Color'] || '') ? '黑白' : '',
        shutter: /global/i.test(sensorType) ? '全局' : /rolling/i.test(sensorType) ? '卷簾' : '',
        pixel: pixel,
        size: String(specs['Sensor Format'] || ''),
        type: /CCD/.test(sensorType) ? 'CCD' : 'CMOS',
      });
    }
  }
  var added = writeProductRows_(newRows);
  var camRes = appendDehongCamerasToSheets_(cams);
  return { added: added, enriched: enriched, camAdded: camRes.added, skippedNoPixel: camRes.skippedNoPixel.length, done: i >= tasks.length, nextOffset: i, total: tasks.length, pages: pages, errors: errors.slice(0, 3) };
}

function handleImportBaslerProducts(body) {
  var r = importBaslerProducts_(Number(body.offset) || 0);
  r.success = true;
  return r;
}

// ------------------------------------------------------------
// 邁德威視 MindVision（www.mindvision.com.cn）全系列產品匯入
// 官網是 WordPress：先用公開的 wp-json 介面列出「产品中心」全部商品（約 665 筆），再逐頁讀規格
// （頁面上方的簡表 + 詳細規格 .item 區塊）。相機（面陣 / 90 度 / 單板模組）會寫進選型規格；
// 線陣、智能相機、特殊相機、3D、雙目等不適合面陣選型的，只放進 Products 並標「不納入選型」。
// 光源、光源控制器、鏡頭、圖像採集卡一樣放進 Products（官網光源頁沒有規格，只有型號）。不含價格。
// ------------------------------------------------------------
var MV_BASE = 'https://www.mindvision.com.cn';
var MV_BRAND = 'MindVision 邁德威視';
var MV_CHUNK_MS = 90 * 1000; // 邁德威視每頁較大、寫入前還要讀寫 Products，單段抓短一點避免超過 6 分鐘

var MV_NON_PRODUCT = /尺寸图|尺寸圖|图纸|圖紙|手册|手冊|说明书|說明書|驱动|驅動|SDK|软件|軟件|教程|培训|彩页|样本|选型表|常见问题|下载|案例/;

function mvJson_(path) {
  return JSON.parse(fetchUrl_(MV_BASE + path));
}

/** 產品中心全部商品清單 [{id, link, title, groups:[根分類id...], leaf:[全部分類id]}]。 */
function mvListProducts_() {
  var cats = {};
  [1, 2].forEach(function (pg) {
    try {
      mvJson_('/wp-json/wp/v2/categories?per_page=100&page=' + pg + '&_fields=id,parent').forEach(function (c) {
        cats[c.id] = c.parent;
      });
    } catch (e) {
      // 第 2 頁沒有資料時網站會回 400，忽略
    }
  });
  function root(id) {
    var guard = 0;
    while (cats[id] && cats[id] !== 0 && cats[id] !== 23 && guard++ < 10) id = cats[id];
    return id;
  }
  var out = [];
  for (var pg = 1; pg <= 12; pg++) {
    var list;
    try {
      list = mvJson_('/wp-json/wp/v2/posts?categories=23&per_page=100&page=' + pg + '&_fields=id,link,title,categories');
    } catch (e) {
      break;
    }
    if (!list.length) break;
    list.forEach(function (x) {
      var ids = (x.categories || []).filter(function (i) {
        return i !== 23;
      });
      out.push({ id: x.id, link: x.link, title: htmlDecode_(x.title && x.title.rendered), roots: ids.map(root), cats: ids });
    });
    if (list.length < 100) break;
  }
  out.sort(function (a, b) {
    return a.id - b.id;
  });
  return out;
}

/** 邁德威視商品頁 → {欄位: 值}：簡表（「型號：」這種有冒號的）+ 詳細規格區塊（<div class="item"><p>名稱</p><p>值</p></div>）。 */
function parseMvPage_(html) {
  var f = {};
  parseHtmlTables_(html).forEach(function (rows) {
    rows.forEach(function (r) {
      if (r.length === 2) {
        var k = String(r[0]).replace(/[：:\s]+$/g, '').replace(/\s+/g, '');
        if (k && r[1] && !f.hasOwnProperty(k)) f[k] = String(r[1]).trim();
      }
    });
  });
  var re = /<div class="item[^"]*">\s*<p>((?:(?!<\/p>)[\s\S])*)<\/p>\s*<p>((?:(?!<\/p>)[\s\S])*)<\/p>\s*<\/div>/g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var k2 = htmlDecode_(m[1]).replace(/\s+/g, '');
    var v2 = htmlDecode_(m[2]).replace(/\s+/g, ' ').trim();
    if (k2 && v2 && v2 !== '/' && !f.hasOwnProperty(k2)) f[k2] = v2;
  }
  return f;
}

function mvInch_(v) {
  var t = String(v || '').replace(/[″”“]|&#8243;/g, '"').trim();
  if (/^\d+(\.\d+)?(\/\d+(\.\d+)?)?$/.test(t)) t += '"';
  return t;
}

function mvInterface_(v) {
  var t = String(v || '');
  if (/千兆|万兆|GigE|2\.5G|10G|以太/i.test(t)) return 'GigE';
  if (/USB\s*3/i.test(t)) return 'USB3.0';
  if (/USB\s*2|USB2/i.test(t)) return 'USB2.0';
  return t.trim();
}

/** 這個商品屬於哪一類：group = 相機(面陣可選型) / 其他相機(不納入選型) / 光源 / 調光器 / 鏡頭 / 採集卡。 */
function mvClassify_(task) {
  var roots = task.roots;
  var has = function (id) {
    return roots.indexOf(id) > -1;
  };
  if (task.cats.indexOf(96) > -1) return { category: '調光器', label: '光源控制器', kind: 'ctl' };
  if (has(45)) return { category: '光源', label: '工業光源', kind: 'light' };
  if (has(35)) return { category: '鏡頭', label: '工業鏡頭', kind: 'lens' };
  if (has(43)) return { category: '其他', label: '圖像採集卡', kind: 'card' };
  if (has(24) || has(134) || has(39)) return { category: '相機', label: has(134) ? '90度直角相機' : has(39) ? '單板相機模組' : '面陣工業相機', kind: 'cam' };
  if (has(25)) return { category: '相機', label: '線陣工業相機', kind: 'other-cam', marker: '線陣' };
  if (has(26)) return { category: '相機', label: '智能相機', kind: 'other-cam', marker: '智能相機' };
  if (has(27)) return { category: '相機', label: '特殊相機', kind: 'other-cam', marker: '特殊相機' };
  if (has(41)) return { category: '相機', label: '3D 相機', kind: 'other-cam', marker: '3D 相機' };
  if (has(40)) return { category: '相機', label: '雙目相機模組', kind: 'other-cam', marker: '雙目模組' };
  return { category: '相機', label: '其他相機', kind: 'other-cam', marker: '其他相機' };
}

function mvModel_(f, title) {
  var m = f['型号'] || f['产品型号'];
  if (m) return String(m).trim();
  var t = String(title || '').match(/MV-[A-Za-z0-9\-\/]+/);
  if (t) return t[0];
  return String(title || '').replace(/工业(线阵)?相机|\s*\|\s*/g, ' ').trim();
}

function importMindvisionProducts_(offset) {
  var started = new Date().getTime();
  var errors = [];
  var tasks = mvListProducts_();
  var existing = readProductsLite_().rows; // 不讀 Specs 大欄位，用 SourceUrl 判斷「已經抓過規格」
  var byModel = {};
  existing.forEach(function (r, i) {
    [r['InternalModel'], r['SupplierModel']].forEach(function (x) {
      if (x) byModel[String(x).toUpperCase()] = { row: i + 2, specs: r['SourceUrl'] };
    });
  });
  var newRows = [];
  var cams = [];
  var lensRecs = [];
  var enriched = 0;
  var pages = 0;
  var i = offset;
  for (; i < tasks.length; i++) {
    if (i > offset && new Date().getTime() - started > MV_CHUNK_MS) break;
    var t = tasks[i];
    var html;
    try {
      html = fetchUrl_(t.link);
      pages++;
    } catch (e) {
      errors.push(t.title + '（' + e.message + '）');
      continue;
    }
    var f = parseMvPage_(html);
    var kind = mvClassify_(t);
    if (MV_NON_PRODUCT.test(t.title)) continue; // 尺寸圖、手冊、驅動、軟體等不是產品
    var model = mvModel_(f, t.title);
    if (!model) continue;
    // 相機 / 鏡頭 / 採集卡一定要有型號欄位或標題裡的 MV- 型號，否則是說明頁
    if (kind.kind !== 'light' && kind.kind !== 'ctl' && !f['型号'] && !f['产品型号'] && !/MV-[A-Za-z0-9]/.test(t.title)) continue;
    var key = model.toUpperCase();
    var specsJson = JSON.stringify(f);
    var resText = f['分辨率'] || f['分辨率@帧率'] || f['分辩率@帧率'] || '';
    var rm = String(resText).match(/(\d{3,5})\s*[xX*×]\s*(\d{3,5})/);
    var fpsM = String(f['分辩率@帧率'] || f['分辨率@帧率'] || '').match(/(\d+(?:\.\d+)?)\s*fps/i);
    var iface = mvInterface_(f['数据接口'] || f['传输接口']);
    var sensorSize = mvInch_(f['光学尺寸'] || (/[\/"″]/.test(f['传感器'] || '') ? f['传感器'] : ''));
    var colorText = String(f['彩色/黑白'] || f['相机类型'] || '');
    var marker = '';
    if (kind.kind === 'other-cam') marker = kind.marker + '（' + HW_NO_SELECT + '）';
    else if (kind.kind === 'cam' && !iface) marker = '';
    var spec;
    if (kind.kind === 'cam' || kind.kind === 'other-cam') {
      spec = [colorText, iface, rm ? rm[1] + '×' + rm[2] : '', fpsM && fpsM[1] + 'fps', f['传感器型号'] && '感測器 ' + f['传感器型号'], f['像元尺寸'] && '像元 ' + f['像元尺寸'], sensorSize && '靶面 ' + sensorSize, f['镜头接口']].filter(Boolean).join('，');
    } else if (kind.kind === 'lens') {
      spec = ['焦距', '靶面', '像素', '物距', '光圈', '接口'].map(function (k) {
        return f[k] ? k + ' ' + f[k] : '';
      }).filter(Boolean).join('，');
    } else {
      spec = Object.keys(f).slice(0, 8).map(function (k) {
        return k + ' ' + f[k];
      }).join('，');
    }
    var hit = byModel[key];
    if (hit) {
      if (!hit.specs && hit.row > 0 && Object.keys(f).length) {
        updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: specsJson, SourceUrl: t.link });
        hit.specs = specsJson;
        enriched++;
      }
    } else {
      newRows.push({
        InternalModel: model,
        SupplierModel: model,
        Supplier: MV_BRAND,
        Origin: '中國',
        Category: kind.category,
        Interface: marker,
        Notes: '邁德威視官網 ' + kind.label + '；' + (spec || t.title),
        LastUpdated: todayStr(),
        SourceUrl: t.link,
        Specs: specsJson,
      });
      byModel[key] = { row: -1, specs: specsJson };
    }
    if (kind.kind === 'cam' && rm && iface) {
      cams.push({
        model: model,
        brand: MV_BRAND,
        link: t.link,
        w: Number(rm[1]),
        h: Number(rm[2]),
        fps: fpsM ? parseFloat(fpsM[1]) : '',
        sensor: String(f['传感器型号'] || ''),
        iface: iface,
        color: /彩色|color/i.test(colorText) ? '彩色' : /黑白|mono/i.test(colorText) ? '黑白' : '',
        shutter: /行/.test(f['曝光方式'] || '') ? '卷簾' : /帧|幀|全局/.test(f['曝光方式'] || '') ? '全局' : '',
        pixel: String(f['像元尺寸'] || ''),
        size: sensorSize,
        type: /CCD/i.test(f['传感器类型'] || '') ? 'CCD' : 'CMOS',
      });
    } else if (kind.kind === 'other-cam') {
      lensRecs.push({ model: model, brand: MV_BRAND, interface: marker, resolution: rm ? rm[1] + 'X' + rm[2] : '', sensorSize: sensorSize });
    } else if (kind.kind === 'lens') {
      lensRecs.push({ model: model, brand: MV_BRAND, resolution: hwNum_(f['像素']), sensorSize: mvInch_(f['靶面'] || f['靶面尺寸']), focal: f['焦距'], wd: f['物距'], mount: f['接口'] });
    }
  }
  var added = writeProductRows_(newRows);
  var camRes = cams.length ? appendDehongCamerasToSheets_(cams) : { added: 0, skippedNoPixel: [] };
  if (lensRecs.length) upsertHardware_(lensRecs);
  return { added: added, enriched: enriched, camAdded: camRes.added, skippedNoPixel: camRes.skippedNoPixel.length, done: i >= tasks.length, nextOffset: i, total: tasks.length, pages: pages, errors: errors.slice(0, 3) };
}

function handleImportMindvisionProducts(body) {
  var r = importMindvisionProducts_(Number(body.offset) || 0);
  r.success = true;
  return r;
}

// ------------------------------------------------------------
// Myutron（日本 MYUTRON INC.，www.myutron.com/ch/）鏡頭與光源匯入
// 官網是一個系列一頁、頁內一張規格表（型號 / 倍率 / 焦距 / 工作距離 / 最大對應傳感器尺寸…）。
// 機器視覺鏡頭（遠心、定焦、變倍、線掃描）、光源、調光電源/控制器會寫進 Products；
// 遠心鏡頭（有「倍率」）與 FA 定焦鏡頭（有「焦距」）同時寫進選型規格。
// 監控(CCTV)鏡頭、線材、擴散板、固定座、濾鏡等配件不屬於 AOI 選型，不匯入。不含價格。
// ------------------------------------------------------------
var MYUTRON_BASE = 'https://www.myutron.com/ch/';
var MYUTRON_SUPPLIER = 'Myutron';
var MYUTRON_CHUNK_MS = 150 * 1000;
// 這些系列頁只有線材、擴散板、固定座、濾鏡、光學零件等配件，不用抓
var MYUTRON_SKIP_SLUG = /^(lens\/fa\/(mount|filter|opticallens-parts|prism|rear-converter|btl-tele|fg-l)|illumination\/(mkba|mkba_mkr|mkr_mkr-f|mc-mcs2|mc-mcs4|mc-mil-20|mc-mil-26|robot|option|led|branch))$/;
var MYUTRON_CONTROLLER_SLUG = /^illumination\/(mdgc|mlc|mlp|mjs)$/;
// 表頭有這些字樣的是配件表（對應哪個光源/鏡頭、線材長度、濾鏡螺孔…），整張略過
var MYUTRON_ACCESSORY_HEADER = /尺寸\s*[\(（]m[\)）]|對應光源|對應鏡頭|所屬鏡頭|濾鏡螺孔|推薦鏡頭|控制器$|^配件|MHV用|電纜/;

/** 首頁連結 → 要抓的系列頁 slug 清單（lens/fa/xxx、illumination/xxx）。 */
function myutronListSeries_() {
  var html = fetchUrl_(MYUTRON_BASE);
  var seen = {};
  var out = [];
  var re = /href="https:\/\/www\.myutron\.com\/ch\/((?:lens\/fa|illumination)\/[^"#\/]+)\/?"/g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var slug = m[1];
    if (seen[slug] || slug.indexOf('/type/') > -1 || /\/type$/.test(slug) || MYUTRON_SKIP_SLUG.test(slug)) continue;
    seen[slug] = true;
    out.push(slug);
  }
  return out;
}

function myutronText_(raw) {
  return htmlDecode_(String(raw || '').replace(/<br\s*\/?>/gi, ' '))
    .replace(/[″”“]/g, '"')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** <table> → 二維陣列，rowspan / colspan 都展開（官網大量用 rowspan，不展開欄位會對不上）。 */
function myutronTableGrid_(tableHtml) {
  var grid = [];
  var spans = [];
  (tableHtml.match(/<tr[\s\S]*?<\/tr>/gi) || []).forEach(function (rowHtml) {
    var row = [];
    var col = 0;
    var fill = function () {
      while (spans[col] && spans[col].left > 0) {
        row[col] = spans[col].text;
        spans[col].left--;
        col++;
      }
    };
    var cre = /<t[hd]([^>]*)>([\s\S]*?)<\/t[hd]>/gi;
    var c;
    while ((c = cre.exec(rowHtml)) !== null) {
      fill();
      var text = myutronText_(c[2]);
      var rs = Number((c[1].match(/rowspan="?(\d+)/i) || [0, 1])[1]) || 1;
      var cs = Number((c[1].match(/colspan="?(\d+)/i) || [0, 1])[1]) || 1;
      for (var k = 0; k < cs; k++) {
        row[col] = text;
        if (rs > 1) spans[col] = { left: rs - 1, text: text };
        col++;
      }
    }
    fill();
    if (row.length) grid.push(row);
  });
  return grid;
}

function myutronModel_(s) {
  var t = String(s || '').replace(/[\(（][^\)）]*[\)）]/g, '').trim().replace(/[\s\-−–]*[□＊*]+$/, '').trim(); // 「HMZ0745（手動變倍）」去掉括號說明
  if (!/^[A-Za-z][A-Za-z0-9\-\/\.\+×x□＊*·・ ]{1,40}$/.test(t) || !/\d/.test(t)) return '';
  return t;
}

/**
 * 一頁系列頁 → { title, items:[{ model, cells:{表頭:值} }] }。
 * 橫向表（第一欄「型號」往下一列一型號）與直向表（表頭列第 2 欄起就是型號，例如 MLC / MLP 控制器）都支援；
 * 型號帶 □ 且後面接著一串顏色代碼（DW、B、G…）的，展開成每個顏色一個型號。
 */
function myutronParsePage_(html) {
  var tm = html.match(/<title>([\s\S]*?)<\/title>/);
  var title = tm ? htmlDecode_(tm[1]).replace(/\s*\|\s*myutron.*$/i, '').replace(/\s+/g, ' ').trim() : '';
  var items = [];
  (html.match(/<table[\s\S]*?<\/table>/gi) || []).forEach(function (t) {
    var grid = myutronTableGrid_(t);
    // 有些表第一列是「鏡頭」「專用前變倍鏡」這種標題，真正的表頭在後面
    var h0 = 0;
    while (h0 < grid.length && grid[h0][0] !== '型號') h0++;
    if (h0 >= grid.length - 1) return;
    grid = grid.slice(h0);
    var head = grid[0];
    if (MYUTRON_ACCESSORY_HEADER.test(head.join(' '))) return;
    var vertical = head.length > 1 && myutronModel_(head[1]) && !/^(倍率|焦距|發光色|顏色|波段|類型)/.test(head[1]);
    if (vertical) {
      for (var c = 1; c < head.length; c++) {
        var vm = myutronModel_(head[c]);
        if (!vm) continue;
        var cells = {};
        for (var r = 1; r < grid.length; r++) {
          if (grid[r][0] && grid[r][c] != null && grid[r][c] !== '' && grid[r][c] !== '－') cells[grid[r][0]] = grid[r][c];
        }
        items.push({ model: vm, cells: cells });
      }
      return;
    }
    var keys = head.filter(function (h, i) {
      return i > 0 && h !== '外觀圖' && h !== '外觀圖(寬/長/厚)';
    });
    if (!keys.length) return;
    // 「型號」底下分「Coaxial / Non Coaxial」兩欄（FTV 系列）：每列有兩個型號，其餘欄位往後多一格
    var twin = !!grid[1] && /^coaxial$/i.test(grid[1][0]);
    if (twin) head = [head[0]].concat(head.slice(2)); // 表頭的「型號」橫跨兩欄，展開後重複了一格
    for (var i = twin ? 2 : 1; i < grid.length; i++) {
      var row = grid[i];
      var raw = row[0];
      var variants = [];
      var rest = row.slice(twin ? 2 : 1);
      if (/□/.test(raw)) {
        while (rest.length && /^[A-Z]{1,3}$/.test(rest[0])) variants.push(rest.shift());
      }
      var cellsObj = {};
      head.slice(1).forEach(function (h, k) {
        if (h && h !== '外觀圖' && h !== '外觀圖(寬/長/厚)' && rest[k] != null && rest[k] !== '' && rest[k] !== '–' && rest[k] !== '－') cellsObj[h] = rest[k];
      });
      if (variants.length) {
        variants.forEach(function (v) {
          var vmodel = myutronModel_(raw.replace(/□/g, v));
          if (vmodel) items.push({ model: vmodel, cells: Object.assign({ 發光色: v }, cellsObj) });
        });
      } else {
        var model = myutronModel_(raw);
        if (model) items.push({ model: model, cells: cellsObj });
        var model2 = twin ? myutronModel_(row[1]) : '';
        if (model2) items.push({ model: model2, cells: cellsObj });
      }
    }
  });
  return { title: title, items: items };
}

function myutronFirstNum_(v) {
  var m = String(v == null ? '' : v).match(/\d+(?:\.\d+)?/);
  return m ? m[0] : '';
}

/** 一個型號 → Products 欄位 + 選型規格。 */
function myutronBuildItem_(slug, title, it) {
  var f = it.cells;
  var isLens = slug.indexOf('lens/') === 0;
  var isCtl = MYUTRON_CONTROLLER_SLUG.test(slug);
  var category = isLens ? '鏡頭' : isCtl ? '調光器' : '光源';
  var label = isLens ? '機器視覺鏡頭' : isCtl ? '光源控制器' : '工業光源';
  var sensor = mvInch_(f['最大對應傳感器尺寸'] || f['Image sensor'] || '');
  var summary = Object.keys(f).slice(0, 8).map(function (k) {
    return k + ' ' + f[k];
  }).join('，');
  var rec = null;
  if (isLens) {
    var focal = f['焦距'] ? myutronFirstNum_(f['焦距']) : '';
    var magText = String(f['倍率'] || f['最大攝像倍率'] || '');
    var mag = !focal && !/[〜~]|\d\s*x?\s*[-–]\s*\d/.test(magText) ? myutronFirstNum_(magText) : ''; // 變倍鏡頭（0.7x〜4.5x）沒有單一倍率，不寫進選型 // 定焦鏡頭的「最大使用倍率」不是遠心倍率，不能寫進放大倍率，不然選型會被當成遠心鏡頭
    rec = {
      model: it.model,
      brand: MYUTRON_SUPPLIER,
      sensorSize: sensor,
      focal: focal,
      mag: mag,
      wd: mag ? myutronFirstNum_(f['工作距離'] || f['WD']) : '',
      focusWd: focal ? myutronFirstNum_(f['工作距離'] || f['最短物距']) : '',
      dof: mag ? myutronFirstNum_(f['景深']) : '',
      mount: String(f['接口'] || '').trim(),
    };
  }
  return {
    category: category,
    label: label,
    row: {
      InternalModel: it.model,
      SupplierModel: it.model,
      Supplier: MYUTRON_SUPPLIER,
      Origin: '日本',
      Category: category,
      Notes: 'Myutron 官網 ' + label + '；' + title + (summary ? '；' + summary : ''),
      LastUpdated: todayStr(),
      SourceUrl: MYUTRON_BASE + slug + '/',
      Specs: JSON.stringify(Object.assign({ 系列: title }, f)),
    },
    rec: rec,
  };
}

function importMyutronProducts_(offset) {
  var started = new Date().getTime();
  var errors = [];
  var tasks = myutronListSeries_();
  var existing = readProductsLite_().rows;
  var byModel = {};
  existing.forEach(function (r, i) {
    [r['InternalModel'], r['SupplierModel']].forEach(function (x) {
      if (x) byModel[String(x).toUpperCase()] = { row: i + 2, specs: r['SourceUrl'] };
    });
  });
  var newRows = [];
  var recs = [];
  var enriched = 0;
  var pages = 0;
  var i = offset;
  for (; i < tasks.length; i++) {
    if (i > offset && new Date().getTime() - started > MYUTRON_CHUNK_MS) break;
    var html;
    try {
      html = fetchUrl_(MYUTRON_BASE + tasks[i] + '/');
      pages++;
    } catch (e) {
      errors.push(tasks[i] + '（' + e.message + '）');
      continue;
    }
    var page = myutronParsePage_(html);
    page.items.forEach(function (it) {
      var built = myutronBuildItem_(tasks[i], page.title, it);
      var key = it.model.toUpperCase();
      var hit = byModel[key];
      if (hit) {
        if (!hit.specs && hit.row > 0) {
          updateRowFields(SHEET_PRODUCTS, hit.row, { Specs: built.row.Specs, SourceUrl: built.row.SourceUrl });
          hit.specs = built.row.Specs;
          enriched++;
        }
      } else {
        newRows.push(built.row);
        byModel[key] = { row: -1, specs: built.row.Specs };
      }
      if (built.rec) recs.push(built.rec);
    });
  }
  var added = writeProductRows_(newRows);
  if (recs.length) upsertHardware_(recs);
  return { added: added, enriched: enriched, camAdded: 0, done: i >= tasks.length, nextOffset: i, total: tasks.length, pages: pages, errors: errors.slice(0, 3) };
}

function handleImportMyutronProducts(body) {
  var r = importMyutronProducts_(Number(body.offset) || 0);
  r.success = true;
  return r;
}

// ------------------------------------------------------------
// Cetus 官網工業相機（www.cetus.tw 產品頁的六個分頁）＋「有效像素」
// ------------------------------------------------------------
var CETUS_BRAND = 'Cetus';
var CETUS_TABS = [
  { tab: 1458, iface: 'GigE', color: '黑白' },
  { tab: 1488, iface: 'GigE', color: '彩色' },
  { tab: 1500, iface: 'USB3.0', color: '彩色' },
  { tab: 1512, iface: 'USB3.0', color: '黑白' },
  { tab: 1530, iface: 'USB2.0', color: '彩色' },
  { tab: 1560, iface: 'USB2.0', color: '黑白' },
];

function cetusTabUrl_(tab) {
  return 'https://www.cetus.tw/product_d.php?lang=tw&tb=1&id=287&tab=' + tab;
}

/** 取出某個分頁（id="tab-xxxx"）裡的規格表（第一個表頭同時有「型號」「畫素」的表格）→ 二維陣列，第一列是表頭；找不到回傳空陣列。 */
function cetusParsePane_(html, tab) {
  var start = html.indexOf('id="tab-' + tab + '"');
  if (start < 0) return [];
  var next = html.indexOf('<li class="tab-con"', start + 10);
  var tables = parseHtmlTables_(html.substring(start, next > -1 ? next : html.length));
  for (var i = 0; i < tables.length; i++) {
    var head = tables[i][0].join('|');
    if (head.indexOf('型號') > -1 && head.indexOf('畫素') > -1) return tables[i];
  }
  return [];
}

/** 官網規格表的一列 → 產品紀錄（給 upsertHardware_）。型號裡的空白拿掉（官網偶爾寫成 "CV3-2000 M -19RT"）。 */
function cetusBuildRec_(head, cells, def) {
  var at = function (kw) {
    var i = headerCol_(head, [kw]);
    return i > -1 && cells[i] !== undefined ? String(cells[i]).trim() : '';
  };
  var model = at('型號').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9]/.test(model)) return null;
  var res = parseResolution_(at('分辨率'));
  var effPx = at('畫素').replace(/\s+/g, '');
  var specs = {};
  head.forEach(function (h, i) {
    if (cells[i] !== undefined && String(cells[i]).trim()) specs[h] = String(cells[i]).trim();
  });
  specs['色彩'] = def.color;
  specs['介面'] = def.iface;
  var resText = res ? res.w + 'x' + res.h : '';
  return {
    model: model,
    brand: CETUS_BRAND,
    interface: def.iface,
    resolution: resText,
    pixel: at('像素尺寸'),
    sensorSize: at('Sensor Size').replace(/\s+/g, ''),
    fps: at('FPS'),
    effPx: effPx,
    base: {
      Supplier: CETUS_BRAND,
      Category: '相機',
      Notes: 'Cetus 官網 ' + def.iface + def.color + '工業相機；' + [effPx, resText, at('Sensor型號')].filter(Boolean).join(' '),
      SourceUrl: cetusTabUrl_(def.tab),
      Specs: JSON.stringify(specs),
    },
  };
}

/** 匯入 Cetus 官網六個分頁（GigE / USB3.0 / USB2.0 × 黑白 / 彩色）的相機型號：新增還沒有的型號，已有的只補空白欄位（含有效像素）。不含價格。 */
function handleImportCetusProducts() {
  var recs = [];
  var errors = [];
  var pages = 0;
  CETUS_TABS.forEach(function (def) {
    try {
      var html = fetchUrl_(cetusTabUrl_(def.tab));
      pages++;
      var rows = cetusParsePane_(html, def.tab);
      if (!rows.length) {
        errors.push('分頁 ' + def.tab + ' 找不到規格表（官網改版？）');
        return;
      }
      for (var i = 1; i < rows.length; i++) {
        var rec = cetusBuildRec_(rows[0], rows[i], def);
        if (rec) recs.push(rec);
      }
    } catch (e) {
      errors.push('分頁 ' + def.tab + '（' + e.message + '）');
    }
  });
  var r = recs.length ? upsertHardware_(recs) : { updated: 0, created: 0 };
  return { success: true, added: r.created, enriched: r.updated, camAdded: r.created, done: true, total: recs.length, pages: pages, errors: errors.slice(0, 6) };
}

/** 解析度文字 → {w, h}（長邊在前）；看不出來回傳 null。 */
function parseResolution_(s) {
  var m = String(s == null ? '' : s).match(/(\d{3,5})\s*[xX*×]\s*(\d{3,5})/);
  if (!m) return null;
  var a = Number(m[1]);
  var b = Number(m[2]);
  return { w: Math.max(a, b), h: Math.min(a, b) };
}

/** 解析度 → 有效像素文字：640x480 = 307,200 → '30萬'（取整數萬、無條件捨去，跟官網寫法一致）。 */
function effPixFromRes_(w, h) {
  var n = Math.floor((w * h) / 10000);
  return n > 0 ? n + '萬' : '';
}

/** 有效像素文字 → 數字（單位：萬）。'30萬' → 30、'5MP' → 500、'2.3 百萬像素' → 230、'307200' → 30.72；看不懂回傳 0。 */
function effPixToWan_(s) {
  var t = String(s == null ? '' : s).replace(/,/g, '');
  var m = t.match(/(\d+(?:\.\d+)?)\s*(萬|万|MP|百萬|百万|M\b)?/i);
  if (!m) return 0;
  var n = parseFloat(m[1]);
  var u = (m[2] || '').toLowerCase();
  if (u === '萬' || u === '万') return n;
  if (u === 'mp' || u === 'm' || u === '百萬' || u === '百万') return Math.round(n * 100 * 1000) / 1000;
  return n >= 10000 ? n / 10000 : 0; // 沒單位：>= 1 萬才當作像素總數
}

/** 從 Specs（JSON）或備註文字裡找解析度、有效像素。找不到就是空字串 / null。 */
function findPixelInfo_(specsText, notesText) {
  var out = { res: null, eff: '' };
  var specs = {};
  try {
    specs = specsText ? JSON.parse(specsText) : {};
  } catch (e) {
    specs = {};
  }
  Object.keys(specs).forEach(function (k) {
    var v = String(specs[k]);
    if (!out.res && /分辨率|分辩率|解析度|resolution/i.test(k)) out.res = parseResolution_(v);
    if (!out.eff && /畫素|画素|像素數|有效像素|effective/i.test(k) && !/尺寸|大小|size/i.test(k)) {
      var w = effPixToWan_(v);
      if (w) out.eff = Math.round(w) + '萬';
    }
  });
  var blob = String(notesText || '');
  if (!out.res) out.res = parseResolution_(blob);
  if (!out.eff) {
    var m = blob.match(/(\d+(?:\.\d+)?)\s*[萬万]\s*(?:畫素|画素|像素)?/);
    if (m) out.eff = Math.round(parseFloat(m[1])) + '萬';
  }
  return out;
}

/**
 * 推算相機畫素：逐台相機，缺「解析度」就從規格 / 備註找，缺「有效像素」就用規格寫的萬畫素，沒有再用解析度算（長 × 寬 ÷ 1 萬，捨去）。
 * 只補空白，你填過的不會被覆蓋。
 */
function handleFillEffectivePixels() {
  return withLock_(function () {
    var sheet = getSheet(SHEET_PRODUCTS);
    var last = sheet.getLastRow();
    if (last < 2) return { success: true, checked: 0, effFilled: 0, resFilled: 0, unresolved: 0 };
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    var col = {};
    header.forEach(function (h, i) {
      col[h] = i;
    });
    if (col['EffectivePixels'] === undefined || col['Resolution'] === undefined || col['Category'] === undefined) {
      return { success: false, message: '產品表還沒有「有效像素」欄位，請先到 Apps Script 執行一次 setup' };
    }
    var n = last - 1;
    var read = function (name) {
      return col[name] === undefined ? null : sheet.getRange(2, col[name] + 1, n, 1).getValues();
    };
    var cat = read('Category');
    var res = read('Resolution');
    var eff = read('EffectivePixels');
    var notes = read('Notes');
    var specs = read('Specs');
    var checked = 0;
    var effFilled = 0;
    var resFilled = 0;
    var unresolved = 0;
    for (var i = 0; i < n; i++) {
      if (String(cat[i][0]).trim() !== '相機') continue;
      checked++;
      var curRes = String(res[i][0] == null ? '' : res[i][0]).trim();
      var curEff = String(eff[i][0] == null ? '' : eff[i][0]).trim();
      if (curRes && curEff) continue;
      var pr = parseResolution_(curRes);
      var info = null;
      var lazy = function () {
        if (!info) info = findPixelInfo_(specs ? specs[i][0] : '', notes ? notes[i][0] : '');
        return info;
      };
      if (!pr && !curRes) {
        pr = lazy().res;
        if (pr) {
          res[i][0] = pr.w + 'x' + pr.h;
          resFilled++;
        }
      }
      if (!curEff) {
        var e = lazy().eff || (pr ? effPixFromRes_(pr.w, pr.h) : '');
        if (e) {
          eff[i][0] = e;
          effFilled++;
        } else {
          unresolved++;
        }
      }
    }
    var put = function (name, values) {
      var range = sheet.getRange(2, col[name] + 1, n, 1);
      range.setNumberFormat('@');
      range.setValues(
        values.map(function (r) {
          return [r[0] === '' || r[0] == null ? '' : String(r[0])];
        })
      );
    };
    if (resFilled) put('Resolution', res);
    if (effFilled) put('EffectivePixels', eff);
    return { success: true, checked: checked, effFilled: effFilled, resFilled: resFilled, unresolved: unresolved };
  });
}

// ------------------------------------------------------------
// 價格紀錄表 (CRUD)
// ------------------------------------------------------------
function handleGetPriceHistory(body) {
  var sheet = getSheet(SHEET_PRICE_HISTORY);
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return { success: true, history: [] };
  var header = data[0];
  var history = [];
  for (var i = 1; i < data.length; i++) {
    var obj = rowToObject(header, data[i]);
    if (String(obj['ProductInternalModel']) === String(body.internalModel)) {
      obj.RowIndex = i + 1;
      history.push(obj);
    }
  }
  history.sort(function (a, b) {
    return new Date(b['Date']) - new Date(a['Date']);
  });
  return { success: true, history: history };
}

function handleAddPriceRecord(body) {
  appendObjectRow(SHEET_PRICE_HISTORY, {
    Date: Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'),
    ProductInternalModel: body.internalModel,
    Supplier: body.supplier || '',
    Price: body.price || '',
    Currency: body.currency || 'TWD',
    CaseID: body.caseId || '',
    Notes: body.notes || '',
  });
  return { success: true };
}

function handleUpdatePriceRecord(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  updateRowFields(SHEET_PRICE_HISTORY, body.rowIndex, body.fields);
  return { success: true };
}

function handleDeletePriceRecord(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  getSheet(SHEET_PRICE_HISTORY).deleteRow(body.rowIndex);
  return { success: true };
}

// ------------------------------------------------------------
// 詢價信件
// ------------------------------------------------------------
/** 詢價信的標題與內文（網站與助理共用）。 */
function inquiryText_(p, lastPrice, quantity) {
  return {
    subject: '詢價 - ' + p['InternalModel'] + ' / ' + p['SupplierModel'],
    body:
      (p['SupplierContact'] ? p['SupplierContact'] + ' 您好，\n\n' : '您好，\n\n') +
      '想請教以下產品報價：\n' +
      '供應商型號: ' + p['SupplierModel'] + '\n' +
      '對應內部型號: ' + p['InternalModel'] + '\n' +
      (lastPrice ? '上次報價紀錄: ' + lastPrice['Price'] + ' ' + (lastPrice['Currency'] || '') + '（' + lastPrice['Date'] + '）\n' : '') +
      '需求數量: ' + (quantity || '請提供') + '\n\n' +
      '麻煩協助報價，謝謝！',
  };
}

function handleGenerateInquiryDraft(body) {
  var productResult = handleGetProduct({ internalModel: body.internalModel });
  if (!productResult.success) return productResult;
  var p = productResult.product;
  var lastPrice = productResult.lastPrice;

  var text = inquiryText_(p, lastPrice, body.quantity);
  var subject = text.subject;
  var bodyText = text.body;

  var draftUrl = null;
  try {
    if (p['SupplierContactEmail']) {
      var draft = GmailApp.createDraft(p['SupplierContactEmail'], subject, bodyText);
      draftUrl = 'https://mail.google.com/mail/u/0/#drafts?compose=' + draft.getId();
    }
  } catch (mailErr) {
    // 沒有 Gmail 權限或帳號沒有信箱時，不中斷流程
  }

  return { success: true, subject: subject, body: bodyText, draftUrl: draftUrl };
}

/** 通用建立 Gmail 草稿：合併詢價信(多品項一次詢價)用這個，也可以給其他功能重複使用。 */
function handleCreateGmailDraft(body) {
  if (!body.to) return { success: false, message: '缺少收件人 Email' };
  try {
    var draft = GmailApp.createDraft(body.to, body.subject || '詢價', body.body || '');
    return { success: true, draftUrl: 'https://mail.google.com/mail/u/0/#drafts?compose=' + draft.getId() };
  } catch (err) {
    return { success: false, message: '建立草稿失敗: ' + err.message };
  }
}

// ------------------------------------------------------------
// 案件管理 (建立 / 查詢 / 修改 / 刪除)
// ------------------------------------------------------------
/** 把字串處理成適合放進案件編號的片段：去除空白/特殊符號，過長截斷，空值給預設字。 */
function sanitizeForId(str) {
  var s = String(str || '').trim().replace(/[^\w\u4e00-\u9fa5]+/g, '');
  s = s.slice(0, 20);
  return s || 'NA';
}

/** 案件編號 = 軟體名稱-待測物件-產品應用-客戶名稱，重複的話自動加流水號避免撞號。 */
function generateCaseId(fields) {
  var base = [
    sanitizeForId(fields.softwareName),
    sanitizeForId(fields.testObject),
    sanitizeForId(fields.productApplication),
    sanitizeForId(fields.customerName),
  ].join('-');

  var sheet = getSheet(SHEET_CASES);
  var data = sheet.getDataRange().getValues();
  var existing = {};
  for (var i = 1; i < data.length; i++) existing[data[i][0]] = true;

  var candidate = base;
  var n = 2;
  while (existing[candidate]) {
    candidate = base + '-' + n;
    n++;
  }
  return candidate;
}

/** 客戶是不是已經存在（精確比對公司名稱），案件一定要掛在一個已存在的客戶底下。 */
function customerExists_(companyName) {
  if (!companyName) return false;
  var data = sheetToObjects(SHEET_CUSTOMERS);
  return data.rows.some(function (r) {
    return r['CompanyName'] === companyName;
  });
}

function handleCreateCase(body) {
  if (!body.customerName) return { success: false, message: '請先選擇客戶（客戶名稱為必填）' };
  if (!customerExists_(body.customerName)) {
    return { success: false, message: '「' + body.customerName + '」不在客戶資料表中，請先在「客戶管理」建立這間客戶，或用畫面上的建議清單挑選' };
  }

  // 案件編號（專案名稱）由「軟體名稱-待測物件-產品應用-客戶名稱」組成，這三項空白會變成 NA，所以一定要填
  var missingParts = [];
  if (!String(body.softwareName || '').trim()) missingParts.push('使用軟體名稱');
  if (!String(body.testObject || '').trim()) missingParts.push('待測物件');
  if (!String(body.productApplication || '').trim()) missingParts.push('產品應用');
  if (missingParts.length) return { success: false, message: '以下欄位會組成案件編號（專案名稱），請先填寫：' + missingParts.join('、') };

  var caseId = generateCaseId(body);
  appendObjectRow(SHEET_CASES, {
    CaseID: caseId,
    CustomerName: body.customerName || '',
    EndCustomerName: body.endCustomerName || '',
    ProjectContact: body.projectContact || '',
    ContactPhone: body.contactPhone || '',
    Salesperson: body.salesperson || '',
    FAE: body.fae || '',
    ProductApplication: body.productApplication || '',
    TestObject: body.testObject || '',
    SoftwareName: body.softwareName || '',
    SoftwareCustomization: body.softwareCustomization || '',
    SoftwareCustomizationNote: body.softwareCustomizationNote || '',
    Status: body.status || '需求單已發出',
    CreatedDate: Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'),
    RequirementDetails: body.requirementDetails || '',
    AttachmentLinksJson: '[]',
    EvaluationResult: '',
    EvaluationReportHtml: '',
    LastUpdated: Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'),
    Urgency: ['高', '中', '低'].indexOf(body.urgency) > -1 ? body.urgency : '中',
  });
  saveCcdRequirementsForCase(caseId, body.ccdRequirements || []);
  saveCaseCompaniesForCase(caseId, body.relatedCompanies || []);
  return { success: true, caseId: caseId };
}

/**
 * 查詢案件清單：可用 status 篩選、keyword 模糊搜尋(案件編號/客戶/業務/FAE)、
 * 或 companyName 精確篩選「這間公司相關的案件」(是主要客戶，或是 CaseCompanies 裡的相關公司)——
 * 客戶管理頁「新增聯繫紀錄」選案件、或同客戶有多個案件時用這個。
 */
function handleGetCases(body) {
  var data = sheetToObjects(SHEET_CASES);
  var rows = data.rows;

  if (body.status) {
    rows = rows.filter(function (r) {
      return r['Status'] === body.status;
    });
  }
  if (body.keyword) {
    var kw = String(body.keyword).toLowerCase();
    rows = rows.filter(function (r) {
      return ['CaseID', 'CustomerName', 'Salesperson', 'FAE'].some(function (f) {
        return String(r[f] || '').toLowerCase().indexOf(kw) > -1;
      });
    });
  }
  if (body.companyName) {
    var relatedCaseIds = {};
    sheetToObjects(SHEET_CASE_COMPANIES).rows.forEach(function (r) {
      if (r['CompanyName'] === body.companyName) relatedCaseIds[r['CaseID']] = true;
    });
    rows = rows.filter(function (r) {
      return r['CustomerName'] === body.companyName || relatedCaseIds[r['CaseID']];
    });
  }

  rows.sort(function (a, b) {
    return new Date(b['CreatedDate']) - new Date(a['CreatedDate']);
  });
  return { success: true, cases: rows };
}

/** 案件管理頁一進來要的資料(案件+客戶+人員)一次打包，省掉三次 Apps Script 啟動延遲。 */
function handleGetCasesPageData(body) {
  return {
    success: true,
    cases: handleGetCases({}).cases,
    customers: handleGetCustomers({}).customers,
    staff: handleGetStaff({}).staff,
    software: handleGetSoftware({}).software.map(function (s) {
      return s.Name;
    }),
  };
}

// ------------------------------------------------------------
// 軟體名稱清單（案件的「軟體名稱」用下拉選單，避免同一套軟體被打成好幾種寫法）
// ------------------------------------------------------------
function handleGetSoftware(body) {
  var rows = sheetToObjects(SHEET_SOFTWARE).rows.map(function (r, i) {
    return { RowIndex: i + 2, Name: String(r['Name']) };
  });
  return { success: true, software: rows };
}

function handleAddSoftware(body) {
  var name = String(body.name || '').trim();
  if (!name) return { success: false, message: '軟體名稱不能空白' };
  var exists = sheetToObjects(SHEET_SOFTWARE).rows.some(function (r) {
    return String(r['Name']).toLowerCase() === name.toLowerCase();
  });
  if (!exists) appendObjectRow(SHEET_SOFTWARE, { Name: name });
  return { success: true, added: !exists };
}

function handleDeleteSoftware(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  getSheet(SHEET_SOFTWARE).deleteRow(body.rowIndex);
  return { success: true };
}

/** setup 時把既有案件裡用過的軟體名稱補進清單（只補沒有的），舊資料不用重打。 */
function seedSoftwareFromCases_(log) {
  var have = {};
  sheetToObjects(SHEET_SOFTWARE).rows.forEach(function (r) {
    have[String(r['Name']).toLowerCase()] = true;
  });
  var added = 0;
  sheetToObjects(SHEET_CASES).rows.forEach(function (r) {
    var n = String(r['SoftwareName'] || '').trim();
    if (n && !have[n.toLowerCase()]) {
      appendObjectRow(SHEET_SOFTWARE, { Name: n });
      have[n.toLowerCase()] = true;
      added++;
    }
  });
  if (added && log) log.push('軟體名稱清單：從既有案件補進 ' + added + ' 個名稱');
}

function handleGetCase(body) {
  var caseObj = findCase(body.caseId);
  if (!caseObj) return { success: false, message: '查無此案件' };
  caseObj = Object.assign({}, caseObj, {
    CcdRequirements: getCcdRequirementsForCase(body.caseId),
    RelatedCompanies: getCaseCompaniesForCase(body.caseId),
  });
  return { success: true, caseData: caseObj };
}

function findCaseRowIndex(header, caseId) {
  var sheet = getSheet(SHEET_CASES);
  var data = sheet.getDataRange().getValues();
  var idCol = header.indexOf('CaseID');
  for (var i = 1; i < data.length; i++) {
    if (data[i][idCol] === caseId) return i + 1;
  }
  return -1;
}

function handleUpdateCase(body) {
  var sheet = getSheet(SHEET_CASES);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowNum = findCaseRowIndex(header, body.caseId);
  if (rowNum === -1) return { success: false, message: '查無此案件' };

  if (body.fields) {
    // 客戶名稱有改的話，一樣要是已存在的客戶，不能改成一個不存在的名字
    if (body.fields.CustomerName && !customerExists_(body.fields.CustomerName)) {
      return { success: false, message: '「' + body.fields.CustomerName + '」不在客戶資料表中，請先在「客戶管理」建立這間客戶，或用畫面上的建議清單挑選' };
    }
    updateRowFields(SHEET_CASES, rowNum, body.fields);
  }
  var luCol = header.indexOf('LastUpdated');
  if (luCol > -1) sheet.getRange(rowNum, luCol + 1).setValue(Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'));

  // body.ccdRequirements / body.relatedCompanies 有給的話（例如案件編輯畫面按儲存修改）就整批覆蓋掉
  if (body.ccdRequirements) saveCcdRequirementsForCase(body.caseId, body.ccdRequirements);
  if (body.relatedCompanies) saveCaseCompaniesForCase(body.caseId, body.relatedCompanies);

  return { success: true };
}

/** 把某分頁 columnName 欄裡等於 oldId 的儲存格改成 newId（文字格式），回傳改了幾格。 */
function renameCaseIdInSheet_(sheetName, columnName, oldId, newId) {
  var sheet = getSheet(sheetName);
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var col = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf(columnName);
  if (col < 0) return 0;
  var range = sheet.getRange(2, col + 1, last - 1, 1);
  var n = 0;
  var out = range.getValues().map(function (r) {
    if (String(r[0]) === oldId) {
      n++;
      return [newId];
    }
    return [r[0]];
  });
  if (n) {
    range.setNumberFormat('@');
    range.setValues(out);
  }
  return n;
}

/**
 * 修改案件編號（專案名稱）。案件編號是各分頁互相對應的鍵，所以一併更新：
 * Cases、CCDRequirements、CaseCompanies、ContactLogs、PriceHistory。附件在案件資料裡，跟著走。
 */
function handleRenameCase(body) {
  var oldId = String(body.caseId || '').trim();
  var newId = String(body.newCaseId || '').trim();
  if (!oldId || !newId) return { success: false, message: '缺少案件編號或新的專案名稱' };
  if (newId === oldId) return { success: false, message: '新的專案名稱和目前一樣，沒有修改' };
  if (newId.length > 100) return { success: false, message: '專案名稱太長（最多 100 字）' };
  if (/['"<>\\\/?#%]/.test(newId)) return { success: false, message: "專案名稱不能包含 ' \" < > \\ / ? # % 這些符號" };
  var sheet = getSheet(SHEET_CASES);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowNum = findCaseRowIndex(header, oldId);
  if (rowNum === -1) return { success: false, message: '查無此案件' };
  if (findCaseRowIndex(header, newId) > -1) return { success: false, message: '已經有一個案件叫「' + newId + '」，請換一個名稱' };

  var counts = {
    cases: renameCaseIdInSheet_(SHEET_CASES, 'CaseID', oldId, newId),
    ccd: renameCaseIdInSheet_(SHEET_CCD_REQUIREMENTS, 'CaseID', oldId, newId),
    companies: renameCaseIdInSheet_(SHEET_CASE_COMPANIES, 'CaseID', oldId, newId),
    contactLogs: renameCaseIdInSheet_(SHEET_CONTACT_LOGS, 'CaseID', oldId, newId),
    priceHistory: renameCaseIdInSheet_(SHEET_PRICE_HISTORY, 'CaseID', oldId, newId),
  };
  updateRowFields(SHEET_CASES, rowNum, { LastUpdated: todayStr() });
  return { success: true, caseId: newId, oldCaseId: oldId, counts: counts };
}

/** 整理訂購品項：最多 50 項，名稱 / 數量 / 單價都過濾。 */
function cleanOrderItems_(raw) {
  return (Array.isArray(raw) ? raw : []).slice(0, 50).map(function (it) {
    var qty = Number(it && it.quantity);
    var price = Number(it && it.unitPrice);
    return { name: String((it && it.name) || '').trim().slice(0, 80), quantity: qty > 0 && qty <= 1000000 ? qty : 1, unitPrice: price >= 0 && price < 1e10 ? Math.round(price * 100) / 100 : 0 };
  }).filter(function (it) { return it.name; });
}

/**
 * 結案：result = 'cancelled' 取消 / 'won' 完成訂單。
 * 完成訂單要填成交金額（有訂購品項的話，沒填金額就用 數量 × 單價 加總）；案件狀態改成「已結案」並記下結果、金額、日期、品項；
 * 客戶的「交易狀態」自動標成已交易、最近交易日 = 結案日，並留一筆聯繫紀錄。
 */
function handleCloseCase(body) {
  return withLock_(function () {
    var caseObj = findCase(body.caseId);
    if (!caseObj) return { success: false, message: '查無此案件' };
    var won = body.result === 'won';
    if (!won && body.result !== 'cancelled') return { success: false, message: '請選擇「取消」或「完成訂單」' };
    var items = won ? cleanOrderItems_(body.items) : [];
    var amount = won ? Number(String(body.amount == null ? '' : body.amount).replace(/,/g, '')) : 0;
    if (won && !(amount > 0) && items.length) {
      amount = items.reduce(function (sum, it) { return sum + it.quantity * it.unitPrice; }, 0);
      amount = Math.round(amount * 100) / 100;
    }
    if (won && !(amount > 0)) return { success: false, message: '完成訂單請填成交金額（大於 0）' };
    if (amount >= 1e12) return { success: false, message: '金額太大，請確認' };
    var note = String(body.note || '').trim().slice(0, 500);
    var today = todayStr();
    var sheet = getSheet(SHEET_CASES);
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var rowNum = findCaseRowIndex(header, caseObj['CaseID']);
    updateRowFields(SHEET_CASES, rowNum, {
      Status: '已結案',
      CloseResult: won ? '完成訂單' : '取消',
      CloseDate: today,
      CloseAmount: won ? amount : '',
      CloseNote: note,
      OrderItems: won && items.length ? JSON.stringify(items) : '',
      LastUpdated: today,
    });
    var customerName = String(caseObj['CustomerName'] || '');
    var customerRow = customerName ? findDuplicateCustomerRow_(customerName, 0) : 0;
    var markedTransacted = false;
    if (won && customerRow) {
      var res = applyCustomerUpdate_(customerRow, { HasTransacted: '是', LastTransactionDate: today }, {});
      markedTransacted = !res.error;
    }
    var summary = '案件結案：' + (won ? '完成訂單，成交金額 ' + amount : '取消') + (items.length ? '（' + items.map(function (it) { return it.name + '×' + it.quantity; }).join('、') + '）' : '') + (note ? '；' + note : '');
    var user = body._user || {};
    if (customerName) {
      appendContactLog_({ companyName: customerName, method: '資料修改', summary: summary, caseId: caseObj['CaseID'], changes: '案件狀態：' + (caseObj['Status'] || '') + ' → 已結案' + (won ? '\n交易狀態：已交易（' + today + '）' : '') }, user);
    }
    return { success: true, status: '已結案', result: won ? '完成訂單' : '取消', amount: won ? amount : 0, closeDate: today, markedTransacted: markedTransacted };
  });
}

function handleDeleteCase(body) {
  var sheet = getSheet(SHEET_CASES);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowNum = findCaseRowIndex(header, body.caseId);
  if (rowNum === -1) return { success: false, message: '查無此案件' };
  sheet.deleteRow(rowNum);
  deleteCcdRowsForCase(body.caseId);
  deleteCaseCompanyRowsForCase(body.caseId);
  return { success: true };
}

// ------------------------------------------------------------
// 案件相關公司（一個案件可能牽涉多間公司，例如設備商 + 終端客戶 + 其他協力廠一起做同一台機台）
// 存法跟 CCDRequirements 同一套：獨立分頁、CaseID 關聯，一個案件對應多列。
// CustomerName 欄位仍是這個案件的「主要客戶」，這裡存的是除了主要客戶以外的相關公司。
// ------------------------------------------------------------
function deleteCaseCompanyRowsForCase(caseId) {
  var sheet = getSheet(SHEET_CASE_COMPANIES);
  var data = sheet.getDataRange().getValues();
  var idCol = data[0].indexOf('CaseID');
  for (var i = data.length - 1; i >= 1; i--) {
    if (data[i][idCol] === caseId) sheet.deleteRow(i + 1);
  }
}

function saveCaseCompaniesForCase(caseId, companies) {
  deleteCaseCompanyRowsForCase(caseId);
  (companies || []).forEach(function (c) {
    if (!c.CompanyName) return;
    appendObjectRow(SHEET_CASE_COMPANIES, { CaseID: caseId, CompanyName: c.CompanyName, Role: c.Role || '' });
  });
}

function getCaseCompaniesForCase(caseId) {
  return sheetToObjects(SHEET_CASE_COMPANIES).rows.filter(function (r) {
    return r['CaseID'] === caseId;
  });
}

function findCase(caseId) {
  var data = sheetToObjects(SHEET_CASES);
  var found = null;
  data.rows.forEach(function (r) {
    if (r['CaseID'] === caseId) found = r;
  });
  return found;
}

// ------------------------------------------------------------
// CCD 檢測需求（存在獨立分頁 CCDRequirements，一個案件可以對應多列，
// 這樣直接在試算表打開 Cases 也好搭配 CCDRequirements 用 CaseID 查閱，
// 不用像以前塞一大包 JSON 字串在一個儲存格裡看不出內容）
// ------------------------------------------------------------

/** 刪掉某案件目前所有的 CCD 列（從後面往前刪，避免刪除時列號位移出錯）。 */
function deleteCcdRowsForCase(caseId) {
  var sheet = getSheet(SHEET_CCD_REQUIREMENTS);
  var data = sheet.getDataRange().getValues();
  var idCol = data[0].indexOf('CaseID');
  for (var i = data.length - 1; i >= 1; i--) {
    if (data[i][idCol] === caseId) sheet.deleteRow(i + 1);
  }
}

/** 整批覆蓋某案件的 CCD 需求：先刪掉舊的，再依序把新的每一組 CCD 各存成一列。 */
function saveCcdRequirementsForCase(caseId, ccdList) {
  deleteCcdRowsForCase(caseId);
  (ccdList || []).forEach(function (ccd, idx) {
    appendObjectRow(SHEET_CCD_REQUIREMENTS, {
      CaseID: caseId,
      CcdIndex: idx + 1,
      Description: ccd.Description || '',
      FovLengthMm: ccd.FovLengthMm || '',
      FovWidthMm: ccd.FovWidthMm || '',
      WdMm: ccd.WdMm || '',
      AccuracyUm: ccd.AccuracyUm || '',
      FlyingSpeedMmS: ccd.FlyingSpeedMmS || '',
      InspectionSpeedPs: ccd.InspectionSpeedPs || '',
      LightingNote: ccd.LightingNote || '',
    });
  });
}

/** 取得某案件的所有 CCD 需求，依 CcdIndex 排序。 */
function getCcdRequirementsForCase(caseId) {
  var data = sheetToObjects(SHEET_CCD_REQUIREMENTS);
  return data.rows
    .filter(function (r) {
      return r['CaseID'] === caseId;
    })
    .sort(function (a, b) {
      return Number(a['CcdIndex']) - Number(b['CcdIndex']);
    });
}

// ------------------------------------------------------------
// 人員 (業務/FAE 自動完成建議 + 快速新增，找不到符合的人時前端會跳出小表單新增)
// ------------------------------------------------------------
function handleGetStaff(body) {
  var data = sheetToObjects(SHEET_STAFF);
  var rows = data.rows.map(function (r, i) {
    return Object.assign({ RowIndex: i + 2 }, r);
  });
  if (body.role) {
    rows = rows.filter(function (r) {
      return r['Role'] === body.role;
    });
  }
  return { success: true, staff: rows };
}

function handleAddStaff(body) {
  if (!body.name) return { success: false, message: '姓名為必填' };
  appendObjectRow(SHEET_STAFF, { Name: body.name, Role: body.role || '' });
  return { success: true };
}

function handleUpdateStaff(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  updateRowFields(SHEET_STAFF, body.rowIndex, body.fields);
  return { success: true };
}

function handleDeleteStaff(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  getSheet(SHEET_STAFF).deleteRow(body.rowIndex);
  return { success: true };
}

// ------------------------------------------------------------
// 案件附件 (檢測規章及其他附件)：上傳到 Google 雲端硬碟，連結存在案件的 AttachmentLinksJson 欄位
// ------------------------------------------------------------
function handleUploadCaseAttachment(body) {
  var caseObj = findCase(body.caseId);
  if (!caseObj) return { success: false, message: '查無此案件' };

  var folder = DriveApp.getFolderById(getOrCreateAttachmentsFolderId());
  var bytes = Utilities.base64Decode(body.base64);
  var blob = Utilities.newBlob(bytes, body.mimeType || 'application/octet-stream', body.filename || 'attachment');
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // 如果組織政策不允許改分享設定，檔案還是會存在資料夾裡，只是連結可能需要額外權限才能打開
  }

  var attachments = [];
  try {
    attachments = JSON.parse(caseObj['AttachmentLinksJson'] || '[]');
  } catch (e) {
    attachments = [];
  }
  attachments.push({ name: body.filename || file.getName(), url: file.getUrl(), fileId: file.getId() });

  handleUpdateCase({ caseId: body.caseId, fields: { AttachmentLinksJson: JSON.stringify(attachments) } });

  return { success: true, attachments: attachments };
}

/**
 * 評估報告「帶入案件圖片」用：把案件附件中的圖片（依副檔名判斷）讀出來轉 base64 回傳。
 * 單次回傳總量限制約 20MB，超過的圖片列在 skipped，前端會提示。
 */
function handleGetCaseImages(body) {
  var caseObj = findCase(body.caseId);
  if (!caseObj) return { success: false, message: '查無此案件' };

  var attachments = [];
  try {
    attachments = JSON.parse(caseObj['AttachmentLinksJson'] || '[]');
  } catch (e) {
    attachments = [];
  }

  var LIMIT = 20 * 1024 * 1024;
  var total = 0;
  var images = [];
  var skipped = [];
  attachments.forEach(function (a) {
    if (!/\.(jpe?g|png|gif|bmp|webp)$/i.test(a.name || '')) return;
    try {
      var blob = DriveApp.getFileById(a.fileId).getBlob();
      var bytes = blob.getBytes();
      if (total + bytes.length > LIMIT) {
        skipped.push(a.name);
        return;
      }
      total += bytes.length;
      images.push({ name: a.name, fileId: a.fileId, mimeType: blob.getContentType(), base64: Utilities.base64Encode(bytes) });
    } catch (err) {
      skipped.push(a.name);
    }
  });
  return { success: true, images: images, skipped: skipped };
}

function handleDeleteCaseAttachment(body) {
  var caseObj = findCase(body.caseId);
  if (!caseObj) return { success: false, message: '查無此案件' };

  var attachments = [];
  try {
    attachments = JSON.parse(caseObj['AttachmentLinksJson'] || '[]');
  } catch (e) {
    attachments = [];
  }

  var target = attachments.filter(function (a) {
    return a.fileId === body.fileId;
  })[0];
  if (target) {
    try {
      DriveApp.getFileById(target.fileId).setTrashed(true);
    } catch (delErr) {
      // 檔案可能已經被手動刪除，忽略即可
    }
  }

  attachments = attachments.filter(function (a) {
    return a.fileId !== body.fileId;
  });
  handleUpdateCase({ caseId: body.caseId, fields: { AttachmentLinksJson: JSON.stringify(attachments) } });

  return { success: true, attachments: attachments };
}

// ------------------------------------------------------------
// 個人化功能：常用型號、首頁常用網站、備忘錄、行事曆行程
// 資料都用 Username 綁在個人身上（備忘錄勾「分享」才讓全站看到），一律用登入者本人，不接受前端指定別人。
// ------------------------------------------------------------
function deleteRowsWhere_(sheetName, colName, value) {
  var sheet = getSheet(sheetName);
  var data = sheet.getDataRange().getValues();
  var col = data[0].indexOf(colName);
  for (var i = data.length - 1; i >= 1; i--) {
    if (String(data[i][col]) === String(value)) sheet.deleteRow(i + 1);
  }
}

function handleGetFavorites(body) {
  var me = body._user.username;
  var favorites = sheetToObjects(SHEET_FAVORITES).rows
    .filter(function (r) {
      return r['Username'] === me;
    })
    .map(function (r) {
      return String(r['InternalModel']);
    });
  return { success: true, favorites: favorites };
}

function handleToggleFavorite(body) {
  if (!body.internalModel) return { success: false, message: '缺少內部型號（沒有內部型號的產品請先補上再加常用）' };
  var me = body._user.username;
  var sheet = getSheet(SHEET_FAVORITES);
  var data = sheet.getDataRange().getValues();
  var uCol = data[0].indexOf('Username');
  var mCol = data[0].indexOf('InternalModel');
  for (var i = data.length - 1; i >= 1; i--) {
    if (data[i][uCol] === me && String(data[i][mCol]) === String(body.internalModel)) {
      sheet.deleteRow(i + 1);
      return { success: true, favorite: false };
    }
  }
  appendObjectRow(SHEET_FAVORITES, { Username: me, InternalModel: String(body.internalModel) });
  return { success: true, favorite: true };
}

function handleGetShortcuts(body) {
  var me = body._user.username;
  var rows = sheetToObjects(SHEET_SHORTCUTS).rows.filter(function (r) {
    return r['Username'] === me;
  });
  rows.sort(function (a, b) {
    return Number(a['SortOrder']) - Number(b['SortOrder']);
  });
  return {
    success: true,
    shortcuts: rows.map(function (r) {
      return { Title: r['Title'], Url: r['Url'], OpenOnStart: r['OpenOnStart'] === '是' };
    }),
  };
}

/** 整批覆蓋自己的常用網站清單。只接受 http/https 網址（沒寫開頭就補 https://），避免存進 javascript: 之類的連結。 */
function handleSaveShortcuts(body) {
  var me = body._user.username;
  var list = body.shortcuts || [];
  var cleaned = [];
  for (var i = 0; i < list.length; i++) {
    var url = String(list[i].Url || '').trim();
    if (!url) continue;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
    if (!/^https?:\/\//i.test(url)) return { success: false, message: '只能加入 http / https 網址：' + url };
    cleaned.push({ Title: String(list[i].Title || '').trim() || url, Url: url, OpenOnStart: list[i].OpenOnStart ? '是' : '' });
  }
  deleteRowsWhere_(SHEET_SHORTCUTS, 'Username', me);
  cleaned.forEach(function (c, idx) {
    appendObjectRow(SHEET_SHORTCUTS, { Username: me, Title: c.Title, Url: c.Url, OpenOnStart: c.OpenOnStart, SortOrder: idx + 1 });
  });
  return { success: true, count: cleaned.length };
}

/** 自己的備忘錄 + 別人勾了「分享」的備忘錄。 */
function handleGetMemos(body) {
  var me = body._user.username;
  var rows = [];
  var access = accessFor_(body);
  var ctx = wsShareCtx_(me);
  sheetToObjects(SHEET_MEMOS).rows.forEach(function (r, i) {
    var mine = r['Owner'] === me;
    if (!mine && !wsVisible_(r, me, ctx.myGroups)) return;
    var need = String(r['NeedBlock'] || '');
    if (need && !mine && access.blocks[need] === 'none') return; // 機器人通知只有有「BOT 設定」權限的人看得到
    var mode = wsMode_(r);
    rows.push({
      RowIndex: i + 2,
      Title: r['Title'],
      Content: r['Content'],
      Shared: mode === 'all',
      ShareMode: mode,
      ShareWith: mine || access.isAdmin ? wsParseList_(r['ShareWith']) : [],
      ShareLabel: wsShareLabel_(mode, r['ShareWith'], ctx),
      LinkType: r['LinkType'] || '',
      CanManage: mine || access.isAdmin || (!!need && access.blocks[need] === 'edit'),
      OwnerName: r['OwnerName'] || r['Owner'],
      IsMine: mine,
      CreatedDate: r['CreatedDate'],
      LastUpdated: r['LastUpdated'],
    });
  });
  rows.sort(function (a, b) {
    return String(b.LastUpdated).localeCompare(String(a.LastUpdated));
  });
  return { success: true, memos: rows };
}

function handleAddMemo(body) {
  if (!String(body.title || '').trim() && !String(body.content || '').trim()) return { success: false, message: '標題或內容至少要填一個' };
  var today = todayStr();
  var share = wsCleanShare_(body.shareMode !== undefined ? body.shareMode : body.shared ? 'all' : 'self', body.shareWith, body._user.username);
  appendObjectRow(SHEET_MEMOS, {
    Owner: body._user.username,
    OwnerName: body._user.displayName || body._user.username,
    Title: body.title || '',
    Content: body.content || '',
    Shared: share.mode === 'all' ? '是' : '',
    ShareMode: share.mode,
    ShareWith: share.withJson,
    CreatedDate: today,
    LastUpdated: today,
  });
  return { success: true };
}

/** 備忘錄只有建立者（或 admin）能改、刪；別人分享給大家的只能看。 */
function checkMemoOwner_(body) {
  var rowNum = Number(body.rowIndex);
  var sheet = getSheet(SHEET_MEMOS);
  if (!rowNum || rowNum < 2 || rowNum > sheet.getLastRow()) throw new Error('查無此備忘錄');
  var memo = readRowAsObject(SHEET_MEMOS, rowNum);
  var user = findUserRow_(body._user.username);
  var isAdmin = user && user['Role'] === 'admin';
  var need = String(memo['NeedBlock'] || '');
  var canManageSystem = !!need && accessFor_(body).blocks[need] === 'edit'; // 機器人通知：有「BOT 設定」編輯權限的人可以處理
  if (memo['LinkType'] === 'staffAudit' && !isAdmin) throw new Error('助理紀錄是稽核用的，只有系統管理員可以修改或刪除');
  if (memo['Owner'] !== body._user.username && !isAdmin && !canManageSystem) throw new Error('只有備忘錄的建立者可以修改或刪除');
  return rowNum;
}

function handleUpdateMemo(body) {
  var rowNum = checkMemoOwner_(body);
  var f = body.fields || {};
  var fields = { LastUpdated: todayStr() };
  if (f.Title !== undefined) fields.Title = f.Title;
  if (f.Content !== undefined) fields.Content = f.Content;
  if (f.Shared !== undefined && f.ShareMode === undefined) f.ShareMode = f.Shared ? 'all' : 'self';
  if (f.ShareMode !== undefined) {
    var owner = String(readRowAsObject(SHEET_MEMOS, rowNum)['Owner'] || body._user.username);
    var sh = wsCleanShare_(f.ShareMode, f.ShareWith, owner);
    fields.ShareMode = sh.mode;
    fields.ShareWith = sh.withJson;
    fields.Shared = sh.mode === 'all' ? '是' : '';
  }
  updateRowFields(SHEET_MEMOS, rowNum, fields);
  return { success: true };
}

function handleDeleteMemo(body) {
  var rowNum = checkMemoOwner_(body);
  var memo = readRowAsObject(SHEET_MEMOS, rowNum);
  getSheet(SHEET_MEMOS).deleteRow(rowNum);
  if (typeof botAlertsBust_ === 'function') botAlertsBust_(); // 通知被刪掉 → 右下角提醒也跟著消失
  // 「客人找真人」通知被處理掉 = 小編處理完了，機器人恢復回覆這位客人
  if (memo['LinkType'] === 'csHandoff' && memo['LinkId'] && typeof csResume_ === 'function') {
    try {
      csResume_(String(memo['LinkId']));
    } catch (e) {
      // 恢復失敗不影響刪除
    }
  }
  return { success: true };
}

// ============================================================
// 個人工作區：行事曆 / 工作清單 / 備忘錄（每個帳號各自獨立）與群組
//   ・分享對象 ShareMode：self 只有自己（預設）/ users 指定帳號 / groups 自訂群組 / all 全部同事
//   ・被分享的人「只能查看」；修改、刪除只有擁有者（系統管理員可處理他人分享出來的）
//   ・個人資料不走功能區塊權限，登入就能用自己的；分享也不會放寬任何人的編輯權限
//   ・客戶的「下次追蹤」會自動寫進操作者自己的行事曆（Source = followup）
// ============================================================
var WS_SHARE_MODES = ['self', 'users', 'groups', 'all'];
var WS_PRIORITIES = ['高', '中', '低'];
var WS_TODO_STATUS = ['todo', 'doing', 'done'];
var WS_MAX_RANGE_DAYS = 400;

function wsParseList_(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw === '' || raw == null) return [];
  try {
    var v = JSON.parse(String(raw));
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}

/** 分享對象的模式；舊的備忘錄只有「Shared = 是」視為分享給全部。 */
function wsMode_(row) {
  var m = String(row['ShareMode'] || '');
  if (!m && String(row['Shared']) === '是') return 'all';
  return m === 'users' || m === 'groups' || m === 'all' ? m : 'self';
}

function wsUserRows_() {
  return sheetToObjects(SHEET_USERS).rows;
}

function wsGroupRows_() {
  return sheetToObjects(SHEET_GROUPS).rows.map(function (r, i) {
    return { RowIndex: i + 2, id: Number(r['ID']) || 0, name: String(r['Name'] || ''), members: wsParseList_(r['Members']).map(String), createdBy: String(r['CreatedBy'] || '') };
  });
}

/** 讀分享用的對照表（帳號顯示名稱、群組、我所屬的群組）。 */
function wsShareCtx_(me) {
  var names = {};
  wsUserRows_().forEach(function (u) { names[String(u['Username'])] = String(u['DisplayName'] || u['Username']); });
  var groups = wsGroupRows_();
  var byId = {};
  var mine = [];
  groups.forEach(function (g) {
    byId[g.id] = g;
    if (g.members.indexOf(me) > -1) mine.push(g.id);
  });
  return { names: names, groups: byId, myGroups: mine };
}

/** 這筆資料我看不看得到（自己的、指定我的、我所屬群組的、全部）。 */
function wsVisible_(row, me, myGroups) {
  if (String(row['Owner']) === me) return true;
  var mode = wsMode_(row);
  if (mode === 'all') return true;
  var w = wsParseList_(row['ShareWith']);
  if (mode === 'users') return w.map(String).indexOf(me) > -1;
  if (mode === 'groups') return w.some(function (g) { return myGroups.indexOf(Number(g)) > -1; });
  return false;
}

/** 整理分享設定：帳號 / 群組都要真的存在；選了對象卻是空的，退回「只有自己」。 */
function wsCleanShare_(mode, withList, owner) {
  mode = WS_SHARE_MODES.indexOf(mode) > -1 ? mode : 'self';
  var list = wsParseList_(withList);
  if (mode === 'users') {
    var have = {};
    wsUserRows_().forEach(function (u) { have[String(u['Username'])] = true; });
    var seen = {};
    list = list.map(String).filter(function (u) {
      if (!have[u] || u === owner || seen[u]) return false;
      seen[u] = true;
      return true;
    }).slice(0, 100);
    if (!list.length) mode = 'self';
  } else if (mode === 'groups') {
    var gs = {};
    wsGroupRows_().forEach(function (g) { gs[g.id] = true; });
    var seenG = {};
    list = list.map(Number).filter(function (g) {
      if (!gs[g] || seenG[g]) return false;
      seenG[g] = true;
      return true;
    }).slice(0, 50);
    if (!list.length) mode = 'self';
  } else {
    list = [];
  }
  return { mode: mode, with: list, withJson: JSON.stringify(list) };
}

function wsShareLabel_(mode, withRaw, ctx) {
  if (mode === 'all') return '全部同事（只能看）';
  var w = wsParseList_(withRaw);
  if (mode === 'users') return '指定 ' + w.length + ' 人：' + w.slice(0, 3).map(function (u) { return ctx.names[String(u)] || u; }).join('、') + (w.length > 3 ? '…' : '');
  if (mode === 'groups') return '群組：' + w.map(function (g) { return ctx.groups[Number(g)] ? ctx.groups[Number(g)].name : '（已刪除的群組）'; }).join('、');
  return '只有自己';
}

function wsIsAdmin_(username) {
  return !!(username && accessOf_(findUserRow_(username)).isAdmin);
}

function wsNextId_(sheetName) {
  var max = 0;
  sheetToObjects(sheetName).rows.forEach(function (r) { max = Math.max(max, Number(r['ID']) || 0); });
  return max + 1;
}

function wsFindById_(sheetName, id) {
  var rows = sheetToObjects(sheetName).rows;
  for (var i = 0; i < rows.length; i++) if (Number(rows[i]['ID']) === Number(id)) return { rowIndex: i + 2, row: rows[i] };
  return null;
}

function wsClip_(v, n) {
  return String(v == null ? '' : v).trim().slice(0, n);
}

function wsTimeAdd_(time, minutes) {
  var m = time.match(/^(\d{2}):(\d{2})$/);
  var total = Math.min(23 * 60 + 59, Number(m[1]) * 60 + Number(m[2]) + minutes);
  return ('0' + Math.floor(total / 60)).slice(-2) + ':' + ('0' + (total % 60)).slice(-2);
}

// ------------------------------------------------------------
// 行事曆
// ------------------------------------------------------------
/** 整理一筆行程的輸入；不合法就丟錯誤（訊息給使用者看）。 */
function wsCleanEvent_(b) {
  var title = wsClip_(b.title, 200);
  if (!title) throw new Error('行程標題不能空白');
  var startDate = dateKey_(b.startDate);
  if (!startDate || !isDateStr(startDate)) throw new Error('日期要是 YYYY-MM-DD');
  var startTime = normTimeStr_(b.startTime);
  if (String(b.startTime || '').trim() && !startTime) throw new Error('開始時間要是 HH:mm');
  var allDay = b.allDay === true || b.allDay === 'true' || !startTime;
  var endDate = b.endDate ? dateKey_(b.endDate) : startDate;
  if (!endDate || !isDateStr(endDate)) throw new Error('結束日期要是 YYYY-MM-DD');
  if (endDate < startDate) throw new Error('結束日期不能早於開始日期');
  if (Math.round((new Date(endDate + 'T00:00:00Z') - new Date(startDate + 'T00:00:00Z')) / 86400000) > 60) throw new Error('單一行程最多跨 60 天');
  var endTime = '';
  if (!allDay) {
    endTime = normTimeStr_(b.endTime);
    if (String(b.endTime || '').trim() && !endTime) throw new Error('結束時間要是 HH:mm');
    if (!endTime) endTime = wsTimeAdd_(startTime, 60);
    if (endDate === startDate && endTime < startTime) throw new Error('結束時間不能早於開始時間');
  } else {
    startTime = '';
  }
  return { title: title, startDate: startDate, startTime: startTime, endDate: endDate, endTime: endTime, allDay: allDay, location: wsClip_(b.location, 200), notes: wsClip_(b.notes, 2000) };
}

function wsEventOut_(r, me, ctx, isAdmin) {
  var mode = wsMode_(r);
  var mine = String(r['Owner']) === me;
  return {
    id: Number(r['ID']) || 0,
    title: String(r['Title'] || ''),
    startDate: dateKey_(r['StartDate']),
    startTime: normTimeStr_(r['StartTime']),
    endDate: dateKey_(r['EndDate']) || dateKey_(r['StartDate']),
    endTime: normTimeStr_(r['EndTime']),
    allDay: !(r['AllDay'] === false || String(r['AllDay']).toUpperCase() === 'FALSE'),
    location: String(r['Location'] || ''),
    notes: String(r['Notes'] || ''),
    shareMode: mode,
    shareWith: mine || isAdmin ? wsParseList_(r['ShareWith']) : [],
    shareLabel: wsShareLabel_(mode, r['ShareWith'], ctx),
    source: String(r['Source'] || 'manual'),
    refKey: String(r['RefKey'] || ''),
    owner: String(r['Owner'] || ''),
    ownerName: ctx.names[String(r['Owner'])] || String(r['Owner'] || ''),
    isMine: mine,
    canEdit: mine || isAdmin,
  };
}

/** 某人看得到的行程（日期區間內有重疊的）。scope：mine / shared（別人分享給我的）/ all。 */
function wsEventsFor_(me, from, to, scope) {
  var ctx = wsShareCtx_(me);
  var isAdmin = wsIsAdmin_(me);
  var out = [];
  sheetToObjects(SHEET_CAL).rows.forEach(function (r) {
    var mine = String(r['Owner']) === me;
    if (scope === 'mine' && !mine) return;
    if (scope === 'shared' && mine) return;
    if (!wsVisible_(r, me, ctx.myGroups)) return;
    var sd = dateKey_(r['StartDate']);
    var ed = dateKey_(r['EndDate']) || sd;
    if (!sd || sd > to || ed < from) return;
    out.push(wsEventOut_(r, me, ctx, isAdmin));
  });
  out.sort(function (a, b) {
    return a.startDate.localeCompare(b.startDate) || (a.allDay === b.allDay ? 0 : a.allDay ? -1 : 1) || a.startTime.localeCompare(b.startTime) || a.id - b.id;
  });
  return out;
}

function wsEventBrief_(e) {
  return { id: e.isMine ? e.id : undefined, date: e.startDate, endDate: e.endDate !== e.startDate ? e.endDate : undefined, time: e.allDay ? '全天' : e.startTime + '–' + e.endTime, title: e.title, location: e.location || undefined, from: e.isMine ? undefined : e.ownerName, followup: e.source === 'followup' ? true : undefined };
}

function wsRangeFrom_(body) {
  var from = body.from ? dateKey_(body.from) : todayStr();
  if (!isDateStr(from)) throw new Error('起始日期要是 YYYY-MM-DD');
  var to = body.to ? dateKey_(body.to) : addDaysStr(from, 30);
  if (!isDateStr(to)) throw new Error('結束日期要是 YYYY-MM-DD');
  if (to < from) throw new Error('結束日期不能早於起始日期');
  if (Math.round((new Date(to + 'T00:00:00Z') - new Date(from + 'T00:00:00Z')) / 86400000) > WS_MAX_RANGE_DAYS) throw new Error('一次最多查 ' + WS_MAX_RANGE_DAYS + ' 天');
  return { from: from, to: to };
}

function handleCalGetEvents(body) {
  var r;
  try {
    r = wsRangeFrom_(body);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var scope = body.scope === 'mine' || body.scope === 'shared' ? body.scope : 'all';
  return { success: true, from: r.from, to: r.to, today: todayStr(), events: wsEventsFor_(body._user.username, r.from, r.to, scope) };
}

function handleCalSaveEvent(body) {
  var me = body._user.username;
  return withLock_(function () {
    var c;
    try {
      c = wsCleanEvent_(body);
    } catch (e) {
      return { success: false, message: e.message };
    }
    var id = Number(body.id) || 0;
    var now = nowStr();
    if (id) {
      var found = wsFindById_(SHEET_CAL, id);
      if (!found) return { success: false, message: '找不到這個行程（可能已被刪除）' };
      var owner = String(found.row['Owner']);
      if (owner !== me && !wsIsAdmin_(me)) return { success: false, message: '這是別人的行程，只有擁有者可以修改' };
      var fields = { Title: c.title, StartDate: c.startDate, StartTime: c.startTime, EndDate: c.endDate, EndTime: c.endTime, AllDay: c.allDay, Location: c.location, Notes: c.notes, UpdatedAt: now };
      // 客戶追蹤提醒的標題 / 時間 / 內容由客戶資料自動同步，這裡只能改「誰看得到」
      if (String(found.row['Source']) === 'followup') fields = { UpdatedAt: now };
      if (body.shareMode !== undefined) {
        var sh = wsCleanShare_(body.shareMode, body.shareWith, owner);
        fields.ShareMode = sh.mode;
        fields.ShareWith = sh.withJson;
      }
      updateRowFields(SHEET_CAL, found.rowIndex, fields);
      return { success: true, id: id };
    }
    var share = wsCleanShare_(body.shareMode, body.shareWith, me);
    id = wsNextId_(SHEET_CAL);
    appendObjectRow(SHEET_CAL, { ID: id, Owner: me, Title: c.title, StartDate: c.startDate, StartTime: c.startTime, EndDate: c.endDate, EndTime: c.endTime, AllDay: c.allDay, Location: c.location, Notes: c.notes, ShareMode: share.mode, ShareWith: share.withJson, Source: 'manual', RefKey: '', CreatedAt: now, UpdatedAt: now });
    return { success: true, id: id };
  });
}

function handleCalDeleteEvent(body) {
  var me = body._user.username;
  return withLock_(function () {
    var found = wsFindById_(SHEET_CAL, body.id);
    if (!found) return { success: false, message: '找不到這個行程（可能已被刪除）' };
    if (String(found.row['Owner']) !== me && !wsIsAdmin_(me)) return { success: false, message: '這是別人的行程，只有擁有者可以刪除' };
    getSheet(SHEET_CAL).deleteRow(found.rowIndex);
    return { success: true };
  });
}

// ------------------------------------------------------------
// 客戶「下次追蹤」→ 操作者自己的行事曆
// ------------------------------------------------------------
function wsActorOk_() {
  return !!(WS_ACTOR_ && findUserRow_(WS_ACTOR_));
}

/** 新增 / 改期 / 不再追蹤時同步（公司改名時 oldName 是舊名稱）。追蹤事件永遠只有自己看得到，只放在「現在負責的人」的行事曆。 */
function wsSyncFollowUp_(customer, oldName) {
  var name = String(customer['CompanyName'] || '');
  var keys = [name];
  if (oldName && oldName !== name) keys.push(String(oldName));
  var rows = sheetToObjects(SHEET_CAL).rows;
  var hits = [];
  rows.forEach(function (r, i) {
    if (String(r['Source']) === 'followup' && keys.indexOf(String(r['RefKey'])) > -1) hits.push({ rowIndex: i + 2, row: r });
  });
  var ds = dateKey_(customer['NextFollowUpDate']);
  if (!ds) {
    hits.slice().sort(function (a, b) { return b.rowIndex - a.rowIndex; }).forEach(function (h) { getSheet(SHEET_CAL).deleteRow(h.rowIndex); });
    return;
  }
  if (!wsActorOk_()) return; // 沒辦法確定是誰在操作（例如沒綁定帳號的 LINE），就不動行事曆
  var time = normTimeStr_(customer['NextFollowUpTime']);
  var f = {
    Owner: WS_ACTOR_,
    Title: '客戶追蹤：' + name + (customer['Contact'] ? '（' + customer['Contact'] + '）' : ''),
    StartDate: ds,
    StartTime: time,
    EndDate: ds,
    EndTime: time ? wsTimeAdd_(time, 60) : '',
    AllDay: !time,
    Notes: String(customer['NextFollowUpNote'] || ''),
    ShareMode: 'self',
    ShareWith: '[]',
    Source: 'followup',
    RefKey: name,
    UpdatedAt: nowStr(),
  };
  if (hits.length) {
    // 同一位負責人改期 / 改內容時，保留他已經設定的「誰看得到」；換了負責人就回到只有新負責人自己看得到
    if (String(hits[0].row['Owner']) === WS_ACTOR_) {
      delete f.ShareMode;
      delete f.ShareWith;
    }
    updateRowFields(SHEET_CAL, hits[0].rowIndex, f);
    hits.slice(1).sort(function (a, b) { return b.rowIndex - a.rowIndex; }).forEach(function (h) { getSheet(SHEET_CAL).deleteRow(h.rowIndex); });
    return;
  }
  f.ID = wsNextId_(SHEET_CAL);
  f.CreatedAt = nowStr();
  appendObjectRow(SHEET_CAL, f);
}

function wsRemoveFollowUp_(name) {
  var rows = sheetToObjects(SHEET_CAL).rows;
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i]['Source']) === 'followup' && String(rows[i]['RefKey']) === String(name)) getSheet(SHEET_CAL).deleteRow(i + 2);
  }
}

/** setup 時把既有客戶的下次追蹤放進內建行事曆（只做一次）：負責人 = 該客戶進行中案件的業務（對得到帳號），否則第一位管理員。 */
function wsMigrateFollowUps_(log) {
  if (getConfig('WsFollowUpMigrated') === 'yes') return;
  var users = wsUserRows_();
  var byKey = {};
  var firstAdmin = '';
  users.forEach(function (u) {
    var un = String(u['Username']);
    byKey[un.toLowerCase()] = un;
    if (u['DisplayName']) byKey[String(u['DisplayName']).toLowerCase()] = un;
    if (!firstAdmin && u['Role'] === 'admin') firstAdmin = un;
  });
  if (!firstAdmin) return;
  var owners = {};
  sheetToObjects(SHEET_CASES).rows.forEach(function (c) {
    if (c['Status'] === '已結案') return;
    var u = byKey[String(c['Salesperson'] || '').trim().toLowerCase()];
    if (u && !owners[c['CustomerName']]) owners[c['CustomerName']] = u;
  });
  var have = {};
  sheetToObjects(SHEET_CAL).rows.forEach(function (r) { if (String(r['Source']) === 'followup') have[String(r['RefKey'])] = true; });
  var made = 0;
  var saved = WS_ACTOR_;
  sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (c) {
    var name = String(c['CompanyName'] || '');
    if (!name || have[name] || !dateKey_(c['NextFollowUpDate'])) return;
    WS_ACTOR_ = owners[name] || firstAdmin;
    wsSyncFollowUp_(c, '');
    made++;
  });
  WS_ACTOR_ = saved;
  setConfig('WsFollowUpMigrated', 'yes');
  if (log) log.push('客戶追蹤日放進內建行事曆：' + made + ' 筆（負責人依進行中案件的業務，找不到就放第一位管理員）');
}

// ------------------------------------------------------------
// 工作清單
// ------------------------------------------------------------
function wsCleanTodo_(b) {
  var title = wsClip_(b.title, 200);
  if (!title) throw new Error('工作標題不能空白');
  var due = b.dueDate ? dateKey_(b.dueDate) : '';
  if (b.dueDate && (!due || !isDateStr(due))) throw new Error('期限要是 YYYY-MM-DD');
  var priority = WS_PRIORITIES.indexOf(b.priority) > -1 ? b.priority : '中';
  return { title: title, notes: wsClip_(b.notes, 2000), dueDate: due || '', priority: priority };
}

function wsTodoOut_(r, me, ctx, isAdmin) {
  var mode = wsMode_(r);
  var mine = String(r['Owner']) === me;
  var st = WS_TODO_STATUS.indexOf(r['Status']) > -1 ? r['Status'] : 'todo';
  return {
    id: Number(r['ID']) || 0,
    title: String(r['Title'] || ''),
    notes: String(r['Notes'] || ''),
    dueDate: dateKey_(r['DueDate']),
    priority: WS_PRIORITIES.indexOf(r['Priority']) > -1 ? r['Priority'] : '中',
    status: st,
    shareMode: mode,
    shareWith: mine || isAdmin ? wsParseList_(r['ShareWith']) : [],
    shareLabel: wsShareLabel_(mode, r['ShareWith'], ctx),
    owner: String(r['Owner'] || ''),
    ownerName: ctx.names[String(r['Owner'])] || String(r['Owner'] || ''),
    isMine: mine,
    canEdit: mine || isAdmin,
    createdAt: String(r['CreatedAt'] || ''),
    doneAt: String(r['DoneAt'] || ''),
  };
}

/** status：open（未完成）/ done / all；scope：mine / shared / all。排序：未完成在前 → 期限（沒期限最後）→ 優先度。 */
function wsTodosFor_(me, scope, status) {
  var ctx = wsShareCtx_(me);
  var isAdmin = wsIsAdmin_(me);
  var rank = { 高: 0, 中: 1, 低: 2 };
  var out = [];
  sheetToObjects(SHEET_TODOS).rows.forEach(function (r) {
    var mine = String(r['Owner']) === me;
    if (scope === 'mine' && !mine) return;
    if (scope === 'shared' && mine) return;
    if (!wsVisible_(r, me, ctx.myGroups)) return;
    var t = wsTodoOut_(r, me, ctx, isAdmin);
    if (status === 'open' && t.status === 'done') return;
    if (status === 'done' && t.status !== 'done') return;
    out.push(t);
  });
  out.sort(function (a, b) {
    return (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || rank[a.priority] - rank[b.priority] || a.id - b.id;
  });
  return out;
}

function wsTodoBrief_(t) {
  return { id: t.id, title: t.title, dueDate: t.dueDate || undefined, priority: t.priority, status: t.status, notes: t.notes ? t.notes.slice(0, 100) : undefined, from: t.isMine ? undefined : t.ownerName };
}

function handleTodoGet(body) {
  var scope = body.scope === 'mine' || body.scope === 'shared' ? body.scope : 'all';
  var status = body.status === 'done' || body.status === 'all' ? body.status : 'open';
  return { success: true, today: todayStr(), todos: wsTodosFor_(body._user.username, scope, status) };
}

function handleTodoSave(body) {
  var me = body._user.username;
  return withLock_(function () {
    var c;
    try {
      c = wsCleanTodo_(body);
    } catch (e) {
      return { success: false, message: e.message };
    }
    var id = Number(body.id) || 0;
    var now = nowStr();
    if (id) {
      var found = wsFindById_(SHEET_TODOS, id);
      if (!found) return { success: false, message: '找不到這個工作（可能已被刪除）' };
      var owner = String(found.row['Owner']);
      if (owner !== me && !wsIsAdmin_(me)) return { success: false, message: '這是別人的工作，只有擁有者可以修改' };
      var fields = { Title: c.title, Notes: c.notes, DueDate: c.dueDate, Priority: c.priority, UpdatedAt: now };
      if (body.shareMode !== undefined) {
        var sh = wsCleanShare_(body.shareMode, body.shareWith, owner);
        fields.ShareMode = sh.mode;
        fields.ShareWith = sh.withJson;
      }
      updateRowFields(SHEET_TODOS, found.rowIndex, fields);
      return { success: true, id: id };
    }
    var share = wsCleanShare_(body.shareMode, body.shareWith, me);
    id = wsNextId_(SHEET_TODOS);
    appendObjectRow(SHEET_TODOS, { ID: id, Owner: me, Title: c.title, Notes: c.notes, DueDate: c.dueDate, Priority: c.priority, Status: 'todo', ShareMode: share.mode, ShareWith: share.withJson, CreatedAt: now, UpdatedAt: now, DoneAt: '' });
    return { success: true, id: id };
  });
}

function handleTodoSetStatus(body) {
  var me = body._user.username;
  return withLock_(function () {
    var found = wsFindById_(SHEET_TODOS, body.id);
    if (!found) return { success: false, message: '找不到這個工作（可能已被刪除）' };
    if (String(found.row['Owner']) !== me && !wsIsAdmin_(me)) return { success: false, message: '這是別人的工作，只有擁有者可以更改狀態' };
    if (WS_TODO_STATUS.indexOf(body.status) < 0) return { success: false, message: '狀態只能是 todo / doing / done' };
    updateRowFields(SHEET_TODOS, found.rowIndex, { Status: body.status, DoneAt: body.status === 'done' ? nowStr() : '', UpdatedAt: nowStr() });
    return { success: true };
  });
}

function handleTodoDelete(body) {
  var me = body._user.username;
  return withLock_(function () {
    var found = wsFindById_(SHEET_TODOS, body.id);
    if (!found) return { success: false, message: '找不到這個工作（可能已被刪除）' };
    if (String(found.row['Owner']) !== me && !wsIsAdmin_(me)) return { success: false, message: '這是別人的工作，只有擁有者可以刪除' };
    getSheet(SHEET_TODOS).deleteRow(found.rowIndex);
    return { success: true };
  });
}

// ------------------------------------------------------------
// 群組（系統管理員在「帳號管理」建立）與分享對象清單
// ------------------------------------------------------------
/** 選分享對象用：所有帳號（顯示名稱）與群組；群組成員只給管理員看。 */
function handleGetShareTargets(body) {
  var me = body._user.username;
  var isAdmin = wsIsAdmin_(me);
  return {
    success: true,
    me: me,
    users: wsUserRows_().map(function (u) { return { username: String(u['Username']), name: String(u['DisplayName'] || u['Username']) }; }),
    groups: wsGroupRows_().map(function (g) { return { id: g.id, name: g.name, count: g.members.length, isMember: g.members.indexOf(me) > -1, members: isAdmin ? g.members : undefined }; }),
  };
}

function handleGroupGetAll(body) {
  return { success: true, groups: wsGroupRows_(), users: wsUserRows_().map(function (u) { return { username: String(u['Username']), name: String(u['DisplayName'] || u['Username']) }; }) };
}

function handleGroupSave(body) {
  return withLock_(function () {
    var name = wsClip_(body.name, 40);
    if (!name) return { success: false, message: '群組名稱不能空白' };
    var groups = wsGroupRows_();
    var id = Number(body.id) || 0;
    if (groups.some(function (g) { return g.id !== id && g.name.toLowerCase() === name.toLowerCase(); })) return { success: false, message: '已經有叫「' + name + '」的群組了' };
    var have = {};
    wsUserRows_().forEach(function (u) { have[String(u['Username'])] = true; });
    var seen = {};
    var members = wsParseList_(body.members).map(String).filter(function (u) {
      if (!have[u] || seen[u]) return false;
      seen[u] = true;
      return true;
    });
    if (id) {
      var found = groups.filter(function (g) { return g.id === id; })[0];
      if (!found) return { success: false, message: '找不到這個群組' };
      updateRowFields(SHEET_GROUPS, found.RowIndex, { Name: name, Members: JSON.stringify(members) });
      return { success: true, id: id };
    }
    id = wsNextId_(SHEET_GROUPS);
    appendObjectRow(SHEET_GROUPS, { ID: id, Name: name, Members: JSON.stringify(members), CreatedBy: body._user.username });
    return { success: true, id: id };
  });
}

/** 刪除群組：已經分享給這個群組的資料不會被刪，但沒有人再看得到（改分享對象即可恢復）。 */
function handleGroupDelete(body) {
  return withLock_(function () {
    var found = wsGroupRows_().filter(function (g) { return g.id === Number(body.id); })[0];
    if (!found) return { success: false, message: '找不到這個群組' };
    getSheet(SHEET_GROUPS).deleteRow(found.RowIndex);
    return { success: true };
  });
}

function handleWsGetSettings(body) {
  return { success: true, googleCalSync: getConfig('GoogleCalSync') === 'on' };
}

function handleWsSaveSettings(body) {
  setConfig('GoogleCalSync', body.googleCalSync === true ? 'on' : '');
  return { success: true, googleCalSync: body.googleCalSync === true };
}

/** （選用）讀取執行者(部署網頁應用程式的那個 Google 帳號)預設行事曆，從今天起 days 天內的行程。 */
function handleGetCalendarEvents(body) {
  var days = Math.min(Math.max(Number(body.days) || 7, 1), 60);
  try {
    var start = new Date(todayStr() + 'T00:00:00+08:00');
    var end = new Date(start.getTime() + days * 86400000);
    var events = CalendarApp.getDefaultCalendar().getEvents(start, end).map(function (ev) {
      return {
        Id: ev.getId(),
        Title: ev.getTitle(),
        Start: Utilities.formatDate(ev.getStartTime(), 'GMT+8', ev.isAllDayEvent() ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm"),
        End: Utilities.formatDate(ev.getEndTime(), 'GMT+8', ev.isAllDayEvent() ? 'yyyy-MM-dd' : "yyyy-MM-dd'T'HH:mm"),
        AllDay: ev.isAllDayEvent(),
        Location: ev.getLocation() || '',
      };
    });
    return { success: true, events: events };
  } catch (err) {
    return { success: false, message: '讀取行事曆失敗：' + err.message + '（需要授權日曆權限，請在 Apps Script 重新執行一次 setup 並同意授權）' };
  }
}

// ------------------------------------------------------------
// 文件產生：需求單 / 評估單(自動生成版) / 報價單
// 每一種都可以選輸出格式：html（純網頁，免範本，直接組資料）/ pdf / docx（Word，這兩種要用 Google 文件範本轉出）
// 手動撰寫的評估報告是前端用 html2pdf.js 直接轉，不經過這裡。
// ------------------------------------------------------------

/** 把文字裡的 HTML 特殊字元跳脫，避免資料裡剛好有 < > & 之類的字元把版面弄壞。 */
function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 通用的簡單 HTML 文件外框，body裡放實際內容，方便使用者自己另存/列印轉PDF。 */
function wrapHtmlDocument(title, bodyHtml) {
  return (
    '<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="UTF-8"><title>' +
    escapeHtml(title) +
    '</title><style>' +
    'body{font-family:"Microsoft JhengHei","PingFang TC",sans-serif;padding:32px;color:#222;}' +
    'h1{font-size:22px;border-bottom:2px solid #2c5aa0;padding-bottom:8px;}' +
    'table{width:100%;border-collapse:collapse;margin:12px 0;}' +
    'th,td{border:1px solid #ccc;padding:8px;text-align:left;font-size:14px;}' +
    'th{background:#eef2f7;}' +
    '.section-title{margin-top:24px;font-size:16px;font-weight:bold;}' +
    '</style></head><body>' +
    bodyHtml +
    '</body></html>'
  );
}

function htmlBlobResult(filenamePrefix, title, bodyHtml) {
  var html = wrapHtmlDocument(title, bodyHtml);
  var blob = Utilities.newBlob(html, 'text/html', filenamePrefix + '.html');
  return {
    success: true,
    filename: filenamePrefix + '.html',
    mimeType: 'text/html',
    base64: Utilities.base64Encode(blob.getBytes()),
  };
}

function fillTemplateAndGetBlob(templateId, filenamePrefix, fieldMap, exportMimeType) {
  var copy = DriveApp.getFileById(templateId).makeCopy(filenamePrefix + '_' + new Date().getTime());
  var doc = DocumentApp.openById(copy.getId());
  var body = doc.getBody();
  Object.keys(fieldMap).forEach(function (key) {
    body.replaceText(escapeRegex('{{' + key + '}}'), String(fieldMap[key] == null ? '' : fieldMap[key]));
  });
  doc.saveAndClose();

  var blob = DriveApp.getFileById(copy.getId()).getAs(exportMimeType);
  DriveApp.getFileById(copy.getId()).setTrashed(true);
  return blob;
}

/** format: 'pdf'(預設) 或 'docx'，回傳對應的匯出 MIME type 跟副檔名。 */
function resolveExportFormat(format) {
  if (format === 'docx') {
    return { mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: '.docx' };
  }
  return { mimeType: 'application/pdf', ext: '.pdf' };
}

function handleGenerateRequirementDoc(body) {
  var caseObj = findCase(body.caseId);
  if (!caseObj) return { success: false, message: '查無此案件' };
  var format = body.format || 'pdf';
  var filenamePrefix = '需求單_' + caseObj['CaseID'];

  if (format === 'html') {
    var html =
      '<h1>需求單</h1>' +
      '<table>' +
      '<tr><th>案件編號</th><td>' + escapeHtml(caseObj['CaseID']) + '</td></tr>' +
      '<tr><th>客戶</th><td>' + escapeHtml(caseObj['CustomerName']) + '</td></tr>' +
      '<tr><th>終端客戶</th><td>' + escapeHtml(caseObj['EndCustomerName']) + '</td></tr>' +
      '<tr><th>專案聯絡人</th><td>' + escapeHtml(caseObj['ProjectContact']) + '\u3000' + escapeHtml(caseObj['ContactPhone']) + '</td></tr>' +
      '<tr><th>業務</th><td>' + escapeHtml(caseObj['Salesperson']) + '</td></tr>' +
      '<tr><th>FAE</th><td>' + escapeHtml(caseObj['FAE']) + '</td></tr>' +
      '<tr><th>產品應用</th><td>' + escapeHtml(caseObj['ProductApplication']) + '</td></tr>' +
      '<tr><th>待測物件</th><td>' + escapeHtml(caseObj['TestObject']) + '</td></tr>' +
      '<tr><th>使用軟體</th><td>' + escapeHtml(caseObj['SoftwareName']) + '</td></tr>' +
      '<tr><th>日期</th><td>' + Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd') + '</td></tr>' +
      '</table>' +
      '<div class="section-title">需求細節</div><p>' + escapeHtml(caseObj['RequirementDetails']).replace(/\n/g, '<br>') + '</p>' +
      buildCcdHtmlSection(getCcdRequirementsForCase(caseObj['CaseID']));
    return htmlBlobResult(filenamePrefix, filenamePrefix, html);
  }

  var templateId = getConfig('TemplateDocId_Requirement');
  if (!templateId) return { success: false, message: '尚未設定需求單範本 (Config: TemplateDocId_Requirement)' };

  var exportFormat = resolveExportFormat(format);
  var blob = fillTemplateAndGetBlob(
    templateId,
    filenamePrefix,
    {
      CaseID: caseObj['CaseID'],
      CustomerName: caseObj['CustomerName'],
      Salesperson: caseObj['Salesperson'],
      FAE: caseObj['FAE'],
      RequirementDetails: caseObj['RequirementDetails'],
      Date: Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'),
    },
    exportFormat.mimeType
  );

  return {
    success: true,
    filename: filenamePrefix + exportFormat.ext,
    mimeType: exportFormat.mimeType,
    base64: Utilities.base64Encode(blob.getBytes()),
  };
}

/** 把 CCD 檢測需求陣列轉成一段 HTML（給需求單/評估單 HTML 輸出共用）。ccdList 直接傳 getCcdRequirementsForCase() 的結果。 */
function buildCcdHtmlSection(ccdList) {
  ccdList = ccdList || [];
  if (!ccdList.length) return '';

  var html = '<div class="section-title">檢測需求</div>';
  ccdList.forEach(function (ccd, idx) {
    html +=
      '<table><tr><th colspan="2">CCD ' + (idx + 1) + '</th></tr>' +
      '<tr><th>檢測需求說明</th><td>' + escapeHtml(ccd.Description) + '</td></tr>' +
      '<tr><th>FOV長(mm)</th><td>' + escapeHtml(ccd.FovLengthMm) + '</td></tr>' +
      '<tr><th>FOV寬(mm)</th><td>' + escapeHtml(ccd.FovWidthMm) + '</td></tr>' +
      '<tr><th>WD(mm)</th><td>' + escapeHtml(ccd.WdMm) + '</td></tr>' +
      '<tr><th>要求檢測精度(µm)</th><td>' + escapeHtml(ccd.AccuracyUm) + '</td></tr>' +
      '<tr><th>飛拍速度(mm/s)</th><td>' + escapeHtml(ccd.FlyingSpeedMmS) + '</td></tr>' +
      '<tr><th>檢測速度(p/s)</th><td>' + escapeHtml(ccd.InspectionSpeedPs) + '</td></tr>' +
      '<tr><th>打光限制說明</th><td>' + escapeHtml(ccd.LightingNote) + '</td></tr>' +
      '</table>';
  });
  return html;
}

function handleGenerateEvaluationDoc(body) {
  var caseObj = findCase(body.caseId);
  if (!caseObj) return { success: false, message: '查無此案件' };

  var ev = body.evaluationData || {};
  var format = body.format || 'docx';
  var filenamePrefix = '評估單_' + caseObj['CaseID'];

  handleUpdateCase({
    caseId: body.caseId,
    fields: {
      EvaluationResult: ev.TestResult || caseObj['EvaluationResult'],
      Status: '評估單已發出',
    },
  });

  if (format === 'html') {
    var html =
      '<h1>評估單</h1>' +
      '<table>' +
      '<tr><th>案件編號</th><td>' + escapeHtml(caseObj['CaseID']) + '</td></tr>' +
      '<tr><th>客戶</th><td>' + escapeHtml(caseObj['CustomerName']) + '</td></tr>' +
      '<tr><th>FAE</th><td>' + escapeHtml(caseObj['FAE']) + '</td></tr>' +
      '<tr><th>測試人員</th><td>' + escapeHtml(ev.Tester) + '</td></tr>' +
      '<tr><th>建議搭配產品</th><td>' + escapeHtml(ev.RecommendedProduct) + '</td></tr>' +
      '<tr><th>測試日期</th><td>' + escapeHtml(ev.TestDate || Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd')) + '</td></tr>' +
      '</table>' +
      '<div class="section-title">測試結果/評估結論</div><p>' + escapeHtml(ev.TestResult).replace(/\n/g, '<br>') + '</p>' +
      '<div class="section-title">備註</div><p>' + escapeHtml(ev.Notes).replace(/\n/g, '<br>') + '</p>';
    return htmlBlobResult(filenamePrefix, filenamePrefix, html);
  }

  var templateId = getConfig('TemplateDocId_Evaluation');
  if (!templateId) return { success: false, message: '尚未設定評估單範本 (Config: TemplateDocId_Evaluation)' };

  var exportFormat = resolveExportFormat(format === 'html' ? 'docx' : format || 'docx');
  var blob = fillTemplateAndGetBlob(
    templateId,
    filenamePrefix,
    {
      CaseID: caseObj['CaseID'],
      CustomerName: caseObj['CustomerName'],
      FAE: caseObj['FAE'],
      TestResult: ev.TestResult || '',
      RecommendedProduct: ev.RecommendedProduct || '',
      Tester: ev.Tester || '',
      TestDate: ev.TestDate || Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'),
      Notes: ev.Notes || '',
    },
    exportFormat.mimeType
  );

  return {
    success: true,
    filename: filenamePrefix + exportFormat.ext,
    mimeType: exportFormat.mimeType,
    base64: Utilities.base64Encode(blob.getBytes()),
  };
}

function handleGenerateQuoteDoc(body) {
  var format = body.format || 'pdf';
  var filenamePrefix = '報價單_' + (body.customerName || 'quote');

  if (format === 'html') {
    var rowsHtml = (body.items || [])
      .map(function (item) {
        return (
          '<tr><td>' + escapeHtml(item.name) + '</td><td>' + escapeHtml(item.basePrice) + '</td><td>' + escapeHtml(item.listPrice) +
          '</td><td>' + escapeHtml(item.unitPrice) + '</td><td>' + escapeHtml(item.quantity) + '</td><td>' + escapeHtml(item.subtotal) + '</td></tr>'
        );
      })
      .join('');

    var html =
      '<h1>報價單</h1>' +
      '<table>' +
      '<tr><th>客戶</th><td>' + escapeHtml(body.customerName) + '</td></tr>' +
      '<tr><th>客戶類型</th><td>' + escapeHtml(body.quoteType) + '</td></tr>' +
      '<tr><th>日期</th><td>' + Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd') + '</td></tr>' +
      '</table>' +
      '<table><tr><th>品名</th><th>底價</th><th>牌價</th><th>報價</th><th>數量</th><th>小計</th></tr>' +
      rowsHtml +
      '</table>' +
      '<p style="text-align:right;font-size:16px;font-weight:bold;">總計：' + escapeHtml(body.total) + '</p>';
    return htmlBlobResult(filenamePrefix, filenamePrefix, html);
  }

  var templateId = getConfig('TemplateDocId_Quote');
  if (!templateId) return { success: false, message: '尚未設定報價單範本 (Config: TemplateDocId_Quote)' };

  var copy = DriveApp.getFileById(templateId).makeCopy(filenamePrefix + '_' + new Date().getTime());
  var doc = DocumentApp.openById(copy.getId());
  var docBody = doc.getBody();

  docBody.replaceText(escapeRegex('{{CustomerName}}'), body.customerName || '');
  docBody.replaceText(escapeRegex('{{QuoteDate}}'), Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd'));
  docBody.replaceText(escapeRegex('{{QuoteType}}'), body.quoteType || '');
  docBody.replaceText(escapeRegex('{{Total}}'), String(body.total || 0));

  var tables = docBody.getTables();
  if (tables.length > 0) {
    var table = tables[0];
    var templateRow = table.getRow(table.getNumRows() - 1);
    (body.items || []).forEach(function (item) {
      var newRow = table.appendTableRow(templateRow.copy());
      newRow.getCell(0).setText(item.name || '');
      newRow.getCell(1).setText(String(item.quantity || ''));
      newRow.getCell(2).setText(String(item.unitPrice || ''));
      newRow.getCell(3).setText(String(item.subtotal || ''));
    });
    table.removeRow(table.getChildIndex(templateRow));
  }

  doc.saveAndClose();
  var exportFormat = resolveExportFormat(format);
  var outBlob = DriveApp.getFileById(copy.getId()).getAs(exportFormat.mimeType);
  var base64 = Utilities.base64Encode(outBlob.getBytes());
  DriveApp.getFileById(copy.getId()).setTrashed(true);

  return {
    success: true,
    filename: filenamePrefix + exportFormat.ext,
    mimeType: exportFormat.mimeType,
    base64: base64,
  };
}

// ------------------------------------------------------------
// 客戶管理 (含分類/急迫性) + 行事曆同步
// ------------------------------------------------------------
/** 預約時間統一成 HH:mm 字串（儲存格如果被轉成時間值也還原）；空值回傳空字串。 */
function normTimeStr_(v) {
  if (v === '' || v == null) return '';
  if (v instanceof Date) return Utilities.formatDate(v, 'GMT+8', 'HH:mm');
  var m = String(v).trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}

function handleGetCustomers(body) {
  custLevelEnsure_();
  custTagsEnsure_();
  var sheet = getSheet(SHEET_CUSTOMERS);
  var data = sheet.getDataRange().getValues();
  if (data.length < 2) return { success: true, customers: [] };
  var header = data[0];
  var customers = data.slice(1).map(function (r, i) {
    var obj = rowToObject(header, r);
    obj.RowIndex = i + 2;
    var ti = header.indexOf('NextFollowUpTime');
    if (ti > -1) obj.NextFollowUpTime = normTimeStr_(r[ti]);
    return obj;
  });
  return { success: true, customers: customers };
}

/** 日期統一成 yyyy-MM-dd（Date 物件、2026/9/3 這類手打的也可以）；不是日期回傳空字串。 */
function dateKey_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'GMT+8', 'yyyy-MM-dd');
  var m = String(v == null ? '' : v).match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}

/**
 * 客戶的下次追蹤同步到執行者的 Google 日曆：
 *  - 有預約時間 → 有時間的行程（預設 1 小時）；沒有 → 整天行程；
 *  - 下次追蹤日清空（不再追蹤）→ 把之前建立的行程刪掉。
 */
function syncCustomerFollowUpToCalendar(rowNum, header, sheet, customer, oldName) {
  wsSyncFollowUp_(customer, oldName); // 內建行事曆：寫進操作者自己的（一定做）
  if (getConfig('GoogleCalSync') !== 'on') return; // Google 日曆同步是選用功能，預設關閉（管理員在「帳號管理 → 群組與行事曆」開啟）
  var eventIdCol = header.indexOf('CalendarEventId');
  var existingId = eventIdCol > -1 ? String(customer['CalendarEventId'] || '') : '';
  var ds = dateKey_(customer['NextFollowUpDate']);
  try {
    var calendar = CalendarApp.getDefaultCalendar();
    if (!ds) {
      if (existingId) {
        var oldEvent = calendar.getEventById(existingId);
        if (oldEvent) oldEvent.deleteEvent();
        sheet.getRange(rowNum, eventIdCol + 1).setValue('');
      }
      return;
    }
    var title = '[AOI客戶追蹤] ' + customer['CompanyName'] + (customer['Contact'] ? '（' + customer['Contact'] + '）' : '');
    var day = new Date(ds + 'T12:00:00+08:00'); // 用台灣當天中午代表「這一天」，不管專案時區設定都不會差一天
    var time = normTimeStr_(customer['NextFollowUpTime']);
    var desc = (time ? '預約時間：' + time + '\n' : '') + (customer['NextFollowUpNote'] ? '下次洽談內容：\n' + customer['NextFollowUpNote'] : '');
    var start = null;
    var end = null;
    if (time) {
      start = new Date(ds + 'T' + time + ':00+08:00');
      end = new Date(start.getTime() + 60 * 60 * 1000);
    }

    if (existingId) {
      var existingEvent = calendar.getEventById(existingId);
      if (existingEvent) {
        // 整天 ↔ 有時間 互相切換時沒辦法直接改，刪掉重建
        if (existingEvent.isAllDayEvent() === !!time) {
          existingEvent.deleteEvent();
        } else {
          existingEvent.setTitle(title);
          if (time) existingEvent.setTime(start, end);
          else existingEvent.setAllDayDate(day);
          existingEvent.setDescription(desc);
          return;
        }
      }
    }

    var newEvent = time ? calendar.createEvent(title, start, end, { description: desc }) : calendar.createAllDayEvent(title, day, { description: desc });
    if (eventIdCol > -1) sheet.getRange(rowNum, eventIdCol + 1).setValue(newEvent.getId());
  } catch (calErr) {
    Logger.log('日曆同步失敗: ' + calErr.message);
  }
}

/** 公司名稱比對用：去頭尾空白與中間空白、全形轉半形、不分大小寫，「ＡＢＣ 公司」和「abc公司」視為同一間。 */
function normCompanyName_(s) {
  return String(s || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

/** 回傳 Customers 裡已有同名公司的列號（excludeRow 這一列不算，改名時用）；沒有重複回傳 0。 */
function findDuplicateCustomerRow_(name, excludeRow) {
  var key = normCompanyName_(name);
  if (!key) return 0;
  var rows = sheetToObjects(SHEET_CUSTOMERS).rows;
  for (var i = 0; i < rows.length; i++) {
    if (i + 2 !== excludeRow && normCompanyName_(rows[i]['CompanyName']) === key) return i + 2;
  }
  return 0;
}

/** 公司網址整理：沒寫 http 開頭就補 https://；只接受 http / https（避免存進 javascript: 之類的連結）。不合法回傳 null。 */
function cleanWebsite_(v) {
  var u = String(v == null ? '' : v).trim();
  if (!u) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\/[^\s\/]+\.[^\s]{2,}/i.test(u) || u.length > 300) return null;
  return u;
}

function handleAddCustomer(body) {
  if (!String(body.companyName || '').trim()) return { success: false, message: '公司名稱不能空白' };
  custLevelEnsure_();
  var dup = findDuplicateCustomerRow_(body.companyName, 0);
  if (dup) return { success: false, message: '已經有「' + String(body.companyName).trim() + '」這間客戶了（第 ' + dup + ' 列），不能重複新增。要補資料請直接編輯那一筆。' };
  var fromP = body.fromProspect ? psConvertSource_(body.fromProspect) : null;
  if (fromP) body = psFillFromProspect_(body, fromP.found.obj);
  var website = cleanWebsite_(body.website);
  if (website === null) return { success: false, message: '公司網址格式不正確（例如 www.example.com 或 https://www.example.com）' };
  var sheet = getSheet(SHEET_CUSTOMERS);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

  var customer = {
    CompanyName: body.companyName || '',
    Contact: body.contact || '',
    Phone: body.phone || '',
    Email: body.email || '',
    NextFollowUpDate: body.nextFollowUpDate || '',
    Category: body.category || '',
    Urgency: body.urgency || '',
    Notes: body.notes || '',
    HasTransacted: body.hasTransacted ? '是' : '',
    LastTransactionDate: body.lastTransactionDate || '',
    NextFollowUpNote: body.nextFollowUpNote || '',
    NextFollowUpTime: normTimeStr_(body.nextFollowUpTime),
    CompanyPhone: body.companyPhone || '',
    TaxId: body.taxId || '',
    Address: body.address || '',
    Website: website,
    CustomerType: CUST_TYPES.indexOf(String(body.customerType || '')) > -1 ? String(body.customerType) : '',
    Level: String(custLevelNum_(body.level) >= 2 ? custLevelNum_(body.level) : 2),
    LevelAt: nowStr(),
    Tags: psTags_(body.tags),
  };

  custTagsEnsure_();
  appendObjectRow(SHEET_CUSTOMERS, customer);
  var rowNum = sheet.getLastRow();
  syncCustomerFollowUpToCalendar(rowNum, header, sheet, customer);
  var conv = fromP ? psFinishConvert_(fromP, customer.CompanyName, body._user) : null;
  return conv ? { success: true, fromProspect: true, logsCopied: conv.logsCopied } : { success: true };
}

// ---- 客戶資料修改：比對差異、記下修改紀錄、公司改名連動 ----
/** 會記進「修改紀錄」的客戶欄位與中文名稱。 */
var CUSTOMER_FIELD_LABELS = {
  CompanyName: '公司名稱',
  Contact: '聯絡人',
  Phone: '聯繫人電話',
  Email: 'Email',
  CompanyPhone: '公司電話',
  TaxId: '統一編號',
  Address: '地址',
  Website: '公司網址',
  Category: '分類',
  Urgency: '急迫性',
  Notes: '客戶備註',
  HasTransacted: '交易狀態',
  LastTransactionDate: '最近交易日',
  NextFollowUpDate: '下次追蹤日',
  NextFollowUpTime: '預約時間',
  NextFollowUpNote: '下次洽談內容',
  CustomerType: '類型',
  Tags: '自訂分類',
  Level: '等級',
};
var CUSTOMER_FOLLOW_FIELDS = ['NextFollowUpDate', 'NextFollowUpTime', 'NextFollowUpNote'];

/** 比對用的值：日期轉 yyyy-MM-dd、時間轉 HH:mm、其他轉字串去頭尾空白。 */
function custVal_(field, v) {
  if (v == null) return '';
  if (field === 'NextFollowUpTime') return normTimeStr_(v);
  if (field === 'NextFollowUpDate' || field === 'LastTransactionDate') return dateKey_(v) || String(v).trim();
  if (v instanceof Date) return Utilities.formatDate(v, 'GMT+8', 'yyyy-MM-dd');
  return String(v).replace(/\r\n/g, '\n').trim();
}

function clip_(v, n) {
  var t = String(v == null ? '' : v).replace(/\s*\n\s*/g, ' / ');
  return t.length > n ? t.slice(0, n) + '…' : t;
}

/** 這次修改的中文說明，一項一行，例如「聯絡人：王先生 → 李小姐」。 */
function describeCustomerChanges_(oldObj, newObj, changed) {
  var has = function (f) {
    return changed.indexOf(f) > -1;
  };
  var show = function (v) {
    return v === '' ? '（空白）' : v;
  };
  var lines = [];
  ['CompanyName', 'Contact', 'Phone', 'Email', 'CompanyPhone', 'TaxId', 'Address', 'Website', 'Category', 'Tags', 'Urgency', 'CustomerType'].forEach(function (f) {
    if (has(f)) lines.push(CUSTOMER_FIELD_LABELS[f] + '：' + show(clip_(custVal_(f, oldObj[f]), 60)) + ' → ' + show(clip_(custVal_(f, newObj[f]), 60)));
  });
  if (has('Level')) lines.push('等級：' + custLevelLabel_(oldObj.Level) + ' → ' + custLevelLabel_(newObj.Level));
  if (has('HasTransacted') || has('LastTransactionDate')) {
    var tx = function (o) {
      var d = custVal_('LastTransactionDate', o.LastTransactionDate);
      return custVal_('HasTransacted', o.HasTransacted) === '是' || d ? '已交易' + (d ? '（' + d + '）' : '') : '未交易';
    };
    lines.push('交易狀態：' + tx(oldObj) + ' → ' + tx(newObj));
  }
  if (has('NextFollowUpDate') || has('NextFollowUpTime')) {
    var when = function (o, emptyText) {
      var d = custVal_('NextFollowUpDate', o.NextFollowUpDate);
      var t = custVal_('NextFollowUpTime', o.NextFollowUpTime);
      return d ? d + (t ? ' ' + t : '') : emptyText;
    };
    lines.push('下次追蹤：' + when(oldObj, '未設定') + ' → ' + when(newObj, '不再追蹤'));
  }
  if (has('NextFollowUpNote')) {
    lines.push('下次洽談內容：' + show(clip_(custVal_('NextFollowUpNote', oldObj.NextFollowUpNote), 80)) + ' → ' + show(clip_(custVal_('NextFollowUpNote', newObj.NextFollowUpNote), 80)));
  }
  if (has('Notes')) {
    var o = custVal_('Notes', oldObj.Notes);
    var n = custVal_('Notes', newObj.Notes);
    if (o && n.indexOf(o) === 0) lines.push('客戶備註：新增「' + clip_(n.slice(o.length).trim(), 80) + '」');
    else lines.push('客戶備註：' + (n ? '已修改（現在：' + clip_(n, 60) + '）' : '已清空'));
  }
  return lines;
}

/**
 * 找到要改的客戶列：前端給的列號，再用公司名稱確認是同一間（列號可能因為別人刪了資料而位移）；
 * 對不上就用公司名稱重新找。沒給公司名稱時（舊版前端）只看列號。找不到回傳 0。
 */
function resolveCustomerRow_(rowIndex, companyName) {
  var sheet = getSheet(SHEET_CUSTOMERS);
  var data = sheet.getDataRange().getValues();
  var col = data[0].map(String).indexOf('CompanyName');
  var r = Number(rowIndex);
  var want = companyName != null && String(companyName).trim() !== '' ? normCompanyName_(companyName) : null;
  if (r >= 2 && r <= data.length && (want === null || normCompanyName_(data[r - 1][col]) === want)) return r;
  if (want === null) return 0;
  for (var i = 1; i < data.length; i++) {
    if (normCompanyName_(data[i][col]) === want) return i + 1;
  }
  return 0;
}

/** 某分頁某欄等於 oldVal 的儲存格全部改成 newVal，回傳改了幾格。 */
function replaceColumnValue_(sheetName, columnName, oldVal, newVal) {
  var sheet = getDb_(false).getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return 0;
  var col = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String).indexOf(columnName);
  if (col < 0) return 0;
  var range = sheet.getRange(2, col + 1, sheet.getLastRow() - 1, 1);
  var want = String(oldVal).trim();
  var n = 0;
  var out = range.getValues().map(function (r) {
    if (String(r[0]).trim() === want) {
      n++;
      return [newVal];
    }
    return [r[0]];
  });
  if (n) range.setValues(out);
  return n;
}

/**
 * 公司改名時，其他分頁用公司名稱關聯的資料一起改，不然案件、聯絡窗口、聯繫紀錄會「找不到客戶」。
 * 案件編號（專案名稱）裡的客戶名稱不會自動改，要改請用案件頁的「修改專案名稱」。
 */
function renameCompanyEverywhere_(oldName, newName) {
  return {
    cases: replaceColumnValue_(SHEET_CASES, 'CustomerName', oldName, newName),
    endCustomer: replaceColumnValue_(SHEET_CASES, 'EndCustomerName', oldName, newName),
    caseCompanies: replaceColumnValue_(SHEET_CASE_COMPANIES, 'CompanyName', oldName, newName),
    contacts: replaceColumnValue_(SHEET_CUSTOMER_CONTACTS, 'CompanyName', oldName, newName),
    contactLogs: replaceColumnValue_(SHEET_CONTACT_LOGS, 'CompanyName', oldName, newName),
  };
}

/** 換主要聯絡人時，把原本的聯絡人存到「其他聯絡窗口」（已經有同名的就不重複加）。 */
function keepOldContact_(companyName, oldObj) {
  var name = custVal_('Contact', oldObj.Contact);
  if (!name) return false;
  var exists = sheetToObjects(SHEET_CUSTOMER_CONTACTS).rows.some(function (r) {
    return String(r['CompanyName']).trim() === String(companyName).trim() && String(r['ContactName']).trim() === name;
  });
  if (exists) return false;
  appendObjectRow(SHEET_CUSTOMER_CONTACTS, {
    CompanyName: companyName,
    ContactName: name,
    Phone: custVal_('Phone', oldObj.Phone),
    Email: custVal_('Email', oldObj.Email),
    Title: '',
    Notes: '原主要聯絡人（' + todayStr() + ' 更換）',
  });
  return true;
}

/** 回傳給前端的客戶資料（含列號、預約時間統一成 HH:mm）。 */
function customerOut_(rowNum) {
  var obj = readRowAsObject(SHEET_CUSTOMERS, rowNum);
  obj.RowIndex = rowNum;
  obj.NextFollowUpTime = normTimeStr_(obj.NextFollowUpTime);
  return obj;
}

/**
 * 修改一筆客戶：只寫入真的有變的欄位，公司改名時連動其他分頁，追蹤日 / 聯絡人有變才同步日曆。
 * 回傳 { customer, changed:[欄位], changes:[中文說明], renamed, keptOld } 或 { error }。
 */
function applyCustomerUpdate_(rowNum, fields, opts) {
  opts = opts || {};
  custLevelEnsure_();
  custTagsEnsure_();
  var sheet = getSheet(SHEET_CUSTOMERS);
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  var oldObj = readRowAsObject(SHEET_CUSTOMERS, rowNum);
  var input = {};
  var badWebsite = false;
  Object.keys(fields || {}).forEach(function (k) {
    if (header.indexOf(k) < 0 || k === 'CalendarEventId') return; // 行事曆 ID 只由系統維護
    var v = fields[k] == null ? '' : fields[k];
    if (k === 'NextFollowUpTime') v = normTimeStr_(v);
    else if (k === 'NextFollowUpDate') v = dateKey_(v);
    else if (k === 'Tags') v = psTags_(v);
    else if (k === 'Website') {
      var w = cleanWebsite_(v);
      if (w === null) { badWebsite = true; return; }
      v = w;
    } else if (typeof v === 'string' && k !== 'Notes' && k !== 'NextFollowUpNote') v = v.trim();
    input[k] = v;
  });
  if (badWebsite) return { error: '公司網址格式不正確（例如 www.example.com 或 https://www.example.com）' };
  if (input.Level !== undefined) {
    var lvNum = custLevelNum_(input.Level);
    if (lvNum < 2) return { error: '客戶等級要是 2～8（' + CUST_LEVELS.slice(2).map(function (n, i) { return (i + 2) + ' ' + n; }).join('、') + '）；1 陌生開發名單請放在開發名單庫' };
    input.Level = String(lvNum);
  }
  if (input.CustomerType !== undefined && input.CustomerType && CUST_TYPES.indexOf(input.CustomerType) < 0) return { error: '類型只能是：' + CUST_TYPES.join('、') };
  if (input.CompanyName !== undefined) {
    if (!input.CompanyName) return { error: '公司名稱不能空白' };
    var dup = findDuplicateCustomerRow_(input.CompanyName, rowNum);
    if (dup) return { error: '已經有「' + input.CompanyName + '」這間客戶了（第 ' + dup + ' 列），不能改成重複的名稱。' };
  }
  if (input.NextFollowUpDate === '' && fields.NextFollowUpDate != null && String(fields.NextFollowUpDate).trim() !== '') {
    return { error: '下次追蹤日格式不對（要是 YYYY-MM-DD）' };
  }
  if (input.NextFollowUpDate === '') input.NextFollowUpTime = ''; // 不再追蹤就不會有預約時間

  var changed = Object.keys(input).filter(function (k) {
    return custVal_(k, oldObj[k]) !== custVal_(k, input[k]);
  });
  if (!changed.length) return { customer: customerOut_(rowNum), changed: [], changes: [], renamed: null, keptOld: false };

  var write = {};
  changed.forEach(function (k) {
    write[k] = input[k];
  });
  if (changed.indexOf('Level') > -1 && header.indexOf('LevelAt') > -1) write.LevelAt = nowStr();
  updateRowFields(SHEET_CUSTOMERS, rowNum, write);
  var newObj = Object.assign({}, oldObj, write);

  var renamed = null;
  if (changed.indexOf('CompanyName') > -1) renamed = renameCompanyEverywhere_(oldObj.CompanyName, newObj.CompanyName);
  var keptOld = false;
  if (opts.keepOldContact && changed.indexOf('Contact') > -1) keptOld = keepOldContact_(newObj.CompanyName, oldObj);
  var calendarFields = ['NextFollowUpDate', 'NextFollowUpTime', 'NextFollowUpNote', 'CompanyName', 'Contact'];
  if (changed.some(function (f) { return calendarFields.indexOf(f) > -1; })) syncCustomerFollowUpToCalendar(rowNum, header, sheet, newObj, renamed ? oldObj.CompanyName : '');

  return {
    customer: customerOut_(rowNum),
    changed: changed,
    changes: describeCustomerChanges_(oldObj, newObj, changed),
    renamed: renamed,
    keptOld: keptOld,
  };
}

/** 只改了追蹤日 / 洽談內容的算「改期」，其他算「資料修改」。 */
function changeLogMethod_(changed) {
  return changed.every(function (f) {
    return CUSTOMER_FOLLOW_FIELDS.indexOf(f) > -1;
  })
    ? '改期'
    : '資料修改';
}

function handleUpdateCustomer(body) {
  return withLock_(function () {
    var rowNum = resolveCustomerRow_(body.rowIndex, body.companyName);
    if (!rowNum) return { success: false, message: '找不到這間客戶（可能已被刪除或改名），請按「↻ 重撈資料」後再試' };
    var res = applyCustomerUpdate_(rowNum, body.fields || {}, { keepOldContact: !!body.keepOldContact });
    if (res.error) return { success: false, message: res.error };
    var entry = null;
    if (res.changes.length && !body.noLog) {
      var method = changeLogMethod_(res.changed);
      entry = appendContactLog_(
        {
          companyName: res.customer.CompanyName,
          method: body.logMethod || method,
          summary: body.logSummary || (method === '改期' ? '修改下次追蹤' : '修改客戶資料'),
          caseId: body.caseId || '',
          changes: res.changes.join('\n'),
        },
        body._user
      );
    }
    return { success: true, customer: res.customer, log: entry, changes: res.changes, renamed: res.renamed, keptOldContact: res.keptOld };
  });
}

/**
 * 追蹤視窗一次存檔：記下這次聯繫（log，可省略）+ 更新客戶資料與下次追蹤（fields）。
 *  - 有 log：寫一筆聯繫紀錄，Changes 欄記下這次一併改了哪些資料 / 追蹤日；
 *  - 沒有 log 但有改資料：寫一筆「資料修改」或「改期」紀錄，之後在歷史紀錄看得到改了什麼。
 * body: { rowIndex, companyName(用來確認是同一間), fields, log:{method,contact,summary,caseId}, keepOldContact, caseId }
 */
function handleSaveFollowUp(body) {
  return withLock_(function () {
    var rowNum = resolveCustomerRow_(body.rowIndex, body.companyName);
    if (!rowNum) return { success: false, message: '找不到「' + (body.companyName || '') + '」這間客戶（可能已被刪除或改名），請按「↻ 重撈資料」後再試' };
    var log = body.log || null;
    if (log && !String(log.summary || '').trim()) return { success: false, message: '請填寫這次追蹤的結果 / 聯繫內容' };
    var res = applyCustomerUpdate_(rowNum, body.fields || {}, { keepOldContact: !!body.keepOldContact });
    if (res.error) return { success: false, message: res.error };
    var changesText = res.changes.join('\n');
    var entry = null;
    if (log) {
      entry = appendContactLog_(
        { companyName: res.customer.CompanyName, contact: log.contact, method: log.method, summary: String(log.summary).trim(), caseId: log.caseId, changes: changesText },
        body._user
      );
    } else if (res.changes.length) {
      var method = changeLogMethod_(res.changed);
      entry = appendContactLog_(
        { companyName: res.customer.CompanyName, method: method, summary: method === '改期' ? '修改下次追蹤' : '修改客戶資料', caseId: body.caseId || '', changes: changesText },
        body._user
      );
    }
    return { success: true, customer: res.customer, log: entry, changes: res.changes, renamed: res.renamed, keptOldContact: res.keptOld };
  });
}

/** 刪除客戶：還有案件掛在這間客戶底下時先回報，前端確認後帶 force 再刪；同時刪掉日曆上的追蹤提醒。聯繫紀錄與聯絡窗口保留。 */
function handleDeleteCustomer(body) {
  return withLock_(function () {
    var rowNum = resolveCustomerRow_(body.rowIndex, body.companyName);
    if (!rowNum) return { success: false, message: '找不到這間客戶（可能已被刪除），請重新整理' };
    var cust = readRowAsObject(SHEET_CUSTOMERS, rowNum);
    var name = String(cust['CompanyName'] || '').trim();
    var caseCount = sheetToObjects(SHEET_CASES).rows.filter(function (r) {
      return String(r['CustomerName']).trim() === name;
    }).length;
    if (caseCount && !body.force) {
      return { success: false, needConfirm: true, caseCount: caseCount, message: '「' + name + '」底下還有 ' + caseCount + ' 個案件，刪除客戶後這些案件會找不到客戶資料。' };
    }
    wsRemoveFollowUp_(name);
    if (cust['CalendarEventId']) {
      try {
        var ev = CalendarApp.getDefaultCalendar().getEventById(String(cust['CalendarEventId']));
        if (ev) ev.deleteEvent();
      } catch (e) {
        // 行程已經被手動刪掉或沒有日曆權限，略過
      }
    }
    getSheet(SHEET_CUSTOMERS).deleteRow(rowNum);
    return { success: true };
  });
}

/**
 * 依列號改 / 刪資料前確認這一列還是前端看到的那筆（expect = {欄位: 值}），
 * 避免別人刪了上面的資料後列號位移，改到 / 刪到別筆。回傳錯誤訊息，沒問題回傳空字串。
 */
function checkRowExpect_(sheetName, rowNum, expect) {
  rowNum = Number(rowNum);
  var sheet = getSheet(sheetName);
  if (!(rowNum >= 2 && rowNum <= sheet.getLastRow())) return '找不到這筆資料（可能已被刪除），請重新整理後再試';
  if (!expect) return '';
  var obj = readRowAsObject(sheetName, rowNum);
  var bad = Object.keys(expect).some(function (k) {
    var a = k === 'Date' ? dateKey_(obj[k]) || String(obj[k]) : String(obj[k] == null ? '' : obj[k]).trim();
    var b = k === 'Date' ? dateKey_(expect[k]) || String(expect[k]) : String(expect[k] == null ? '' : expect[k]).trim();
    return a !== b;
  });
  return bad ? '這筆資料已經被修改或刪除（列號對不上），請重新整理後再試' : '';
}

// ------------------------------------------------------------
// 客戶聯絡人（一間公司可以有多個聯絡窗口，各自的姓名/電話/Email 都不一樣）
// Customers 分頁的 Contact/Phone/Email 仍是「主要聯絡人」，這裡是額外/其他聯絡窗口。
// ------------------------------------------------------------
function handleGetCustomerContacts(body) {
  var data = sheetToObjects(SHEET_CUSTOMER_CONTACTS);
  var rows = data.rows.map(function (r, i) {
    return Object.assign({ RowIndex: i + 2 }, r);
  });
  if (body.companyName) {
    rows = rows.filter(function (r) {
      return r['CompanyName'] === body.companyName;
    });
  }
  return { success: true, contacts: rows };
}

function handleAddCustomerContact(body) {
  if (!body.companyName || !body.contactName) return { success: false, message: '公司名稱與聯絡人姓名為必填' };
  appendObjectRow(SHEET_CUSTOMER_CONTACTS, {
    CompanyName: body.companyName,
    ContactName: body.contactName,
    Phone: body.phone || '',
    Email: body.email || '',
    Title: body.title || '',
    Notes: body.notes || '',
  });
  return { success: true };
}

function handleUpdateCustomerContact(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  return withLock_(function () {
    var err = checkRowExpect_(SHEET_CUSTOMER_CONTACTS, body.rowIndex, body.expect);
    if (err) return { success: false, message: err };
    updateRowFields(SHEET_CUSTOMER_CONTACTS, body.rowIndex, body.fields);
    return { success: true };
  });
}

function handleDeleteCustomerContact(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  return withLock_(function () {
    var err = checkRowExpect_(SHEET_CUSTOMER_CONTACTS, body.rowIndex, body.expect);
    if (err) return { success: false, message: err };
    getSheet(SHEET_CUSTOMER_CONTACTS).deleteRow(body.rowIndex);
    return { success: true };
  });
}

// ------------------------------------------------------------
// 客戶聯繫紀錄
// ------------------------------------------------------------
/** 寫一筆聯繫紀錄（Date = 今天、CreatedAt = 現在；業務沒給就用登入者）。回傳寫入的資料（含列號）。 */
function appendContactLog_(o, user) {
  var row = {
    Date: todayStr(),
    CreatedAt: nowStr(),
    CompanyName: o.companyName || '',
    Contact: o.contact || '',
    Method: o.method || '',
    Summary: o.summary || '',
    Salesperson: o.salesperson || (user && (user.displayName || user.username)) || '',
    CaseID: o.caseId || '',
    Changes: o.changes || '',
  };
  row.RowIndex = appendObjectRow(SHEET_CONTACT_LOGS, row);
  return row;
}

function handleAddContactLog(body) {
  if (!String(body.companyName || '').trim()) return { success: false, message: '請填公司名稱' };
  var entry = appendContactLog_(
    { companyName: String(body.companyName).trim(), contact: body.contact, method: body.method, summary: body.summary, salesperson: body.salesperson, caseId: body.caseId },
    body._user
  );
  return { success: true, log: entry };
}

/** date：只看某一天；companyName：只看某間公司，兩個都可以不給。新的在前（同一天依記錄時間 / 寫入順序）。 */
function handleGetContactLogs(body) {
  var data = sheetToObjects(SHEET_CONTACT_LOGS);
  var rows = data.rows.map(function (r, i) {
    var o = Object.assign({ RowIndex: i + 2 }, r);
    o.Date = dateKey_(r['Date']) || String(r['Date'] || '');
    return o;
  });
  if (body.date) {
    rows = rows.filter(function (r) {
      return r['Date'] === body.date;
    });
  }
  if (body.companyName) {
    var want = String(body.companyName).trim();
    rows = rows.filter(function (r) {
      return String(r['CompanyName']).trim() === want;
    });
  }
  rows.sort(function (a, b) {
    return String(b['Date']).localeCompare(String(a['Date'])) || String(b['CreatedAt'] || '').localeCompare(String(a['CreatedAt'] || '')) || b.RowIndex - a.RowIndex;
  });
  return { success: true, logs: rows };
}

function handleUpdateContactLog(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  return withLock_(function () {
    var err = checkRowExpect_(SHEET_CONTACT_LOGS, body.rowIndex, body.expect);
    if (err) return { success: false, message: err };
    var fields = {};
    ['Contact', 'Method', 'Summary', 'CaseID'].forEach(function (k) {
      if (body.fields && body.fields[k] !== undefined) fields[k] = body.fields[k];
    });
    updateRowFields(SHEET_CONTACT_LOGS, body.rowIndex, fields);
    return { success: true };
  });
}

function handleDeleteContactLog(body) {
  if (!body.rowIndex) return { success: false, message: '缺少 rowIndex' };
  return withLock_(function () {
    var err = checkRowExpect_(SHEET_CONTACT_LOGS, body.rowIndex, body.expect);
    if (err) return { success: false, message: err };
    getSheet(SHEET_CONTACT_LOGS).deleteRow(body.rowIndex);
    return { success: true };
  });
}

// ============================================================
// ===== 以下來自 Bot.gs =====
// ============================================================
/**
 * ============================================================
 * Bot.gs - BOT 設定模組：客服機器人（對外 LINE 官方帳號 + 網站右下角客服視窗）的設定、知識庫、對話與小編接手
 * ------------------------------------------------------------
 * 選用模組：跟 Code.gs 貼在同一個 Apps Script 專案（沒貼就沒有 BOT 設定功能，其他功能不受影響）。
 * 架構（跟瘋菓的 BOT 管理一樣）：
 *   LINE 官方帳號 / 網站客服視窗 ──► linebot/（Vercel，驗簽、檢索知識庫、呼叫 AI）──► 這裡（設定、知識庫、對話紀錄都存在試算表）
 *   網站「BOT 設定」頁 ──► 這裡的 bot* 動作（用網站登入權杖，需要「BOT 設定」權限）
 *   linebot ──► 這裡的 { action:'bot', secret, op } （用「Bot 金鑰」，不是登入權杖）
 * 資料表：BotConfig（設定，每個區塊一列 JSON）、BotKnowledge（常見問題 / 文件段落）、BotMessages（對話紀錄）。
 * 機器人只看得到知識庫（常見問答、文件、產品名稱與規格、公司簡介），看不到任何內部資料；產品「底價」「供應商」永遠不會給機器人。
 * ============================================================
 */

var SHEET_BOT_CONFIG = 'BotConfig';
var SHEET_BOT_KB = 'BotKnowledge';
var SHEET_BOT_MSG = 'BotMessages';
var SHEET_BOT_LEADS = 'BotLeads';
var SHEET_BOT_VISITS = 'BotVisits';

var BOT_SECRET_PROP = 'BOT_SECRET'; // 舊版共用金鑰（只讀，重新產生金鑰時會自動拆成下面兩把）
var BOT_CS_SECRET_PROP = 'BOT_CS_SECRET'; // 客服機器人專用：只能呼叫客服的操作
var BOT_STAFF_SECRET_PROP = 'BOT_STAFF_SECRET'; // 員工助理專用：只能呼叫員工助理的操作
var BOT_CS_OPS = ['csVisit', 'csStart', 'csRemember', 'csForget', 'csHandoff', 'csMessages', 'csThread', 'csKnowledge', 'csVectors', 'csCalcCatalog', 'csWidget', 'csLead', 'csEnd'];
var SHEET_BOT_VEC = 'BotVectors';
var BOT_KB_VER_PROP = 'BOT_KB_VER';
var BOT_VEC_DIM = 256; // 向量維度（Gemini / OpenAI 都支援縮小維度；256 維兼顧準確度與試算表容量）
var BOT_EMBED_MODELS = { gemini: 'gemini-embedding-001', openai: 'text-embedding-3-small' };
var BOT_SEARCH_MODES = ['vector', 'meta_vector', 'meta', 'both'];
// 客服機器人（對外）能看到的產品欄位白名單：底價、供應商、備註永遠不在裡面
var BOT_CS_PRODUCT_FIELDS = [
  ['SupplierModel', '原廠型號'], ['Category', '類別'], ['Brand', '品牌'], ['Interface', '介面'], ['Resolution', '解析度'], ['PixelSize', '像元尺寸 µm'], ['SensorSize', '靶面'],
  ['FPS', '影格率 fps'], ['Mount', '接口'], ['FocalLength', '焦距 mm'], ['Magnification', '放大倍率'], ['WD', '工作距離 WD'], ['DOF', '景深 DOF'], ['FocusWD', '最近對焦距離'], ['EffectivePixels', '有效像素'],
];
var BOT_GEN_PROP = 'BOT_HIST_GEN';
var BOT_CLOSE_TEXT = '（客人關閉聊天室）';
var BOT_LOG_MAX = 4000; // 對話紀錄最多留幾筆的「預設值」（BOT 設定 → 連線與設定可以自己改；超過會自動刪最舊的）

var BOT_AI_PROVIDERS = {
  gemini: { name: 'Gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' },
  claude: { name: 'Claude', endpoint: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-5' },
  openai: { name: 'OpenAI 相容', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
};

/**
 * 客服可以「交給真人回答」的問題類型（預設全部不勾，BOT 設定頁自己勾；關鍵字可改）。
 * ask = 轉給小編時請客人先留下的資料（BOT 設定可改，清空 = 不請客人留資料）。
 */
var BOT_CS_TOPICS = [
  { key: 'price', name: '價格 / 報價', words: '多少錢 價格 價錢 售價 報價 費用 幾元 優惠 折扣 特價 便宜 預算',
    ask: '為了加快報價，請先留下以下資料：\n・公司名稱與聯絡人\n・電話或 Email\n・需要的產品型號 / 數量，或應用說明' },
  { key: 'order', name: '訂購 / 下單', words: '訂購 下單 訂貨 我要買 怎麼買 想買 購買 採購',
    ask: '為了加快處理，請先留下以下資料：\n・公司名稱與聯絡人\n・電話\n・想訂購的品項與數量\n・希望交期' },
  { key: 'sample', name: '樣品測試 / 專案評估', words: '樣品 打樣 測試 評估 專案 客製 驗證 試用 借測',
    ask: '請先留下您的需求，FAE 會更快回覆您：\n・公司名稱與聯絡人、電話\n・產品應用與待測物件\n・檢測需求（要抓什麼缺陷、精度、速度）' },
  { key: 'shipping', name: '運費 / 交期', words: '運費 配送 寄送 出貨 物流 到貨 交期 現貨 缺貨' },
  { key: 'complaint', name: '客訴 / 退換貨 / 維修', words: '退貨 退款 換貨 客訴 投訴 故障 維修 壞掉 保固 RMA 不良' },
];
var BOT_STAFF_OPS = ['start', 'call', 'stage', 'commit', 'cancel', 'remember', 'forget', 'unfollow', 'memory', 'audit', 'cards'];
var BOT_HANDOFF_WORDS = '真人 客服人員 小編 專人 人工 業務';
/** 預設訊息（BOT 設定 → 客服設定 → 轉真人訊息 可以改；清空 = 用這裡的預設）。 */
var BOT_DEFAULT_TEXTS = {
  handoffLeadText: '📇 為了方便專員與您聯繫，請先留下您的姓名，以及電話或 Email，專員會盡快回覆您。',
  leaveText: '您還沒有留下聯絡方式，專員可能無法主動聯繫您。離開前要不要留下資料？',
  gateText: '🙋 轉接專人前，請先在下方表單留下您的需求與聯絡方式，送出後馬上幫您轉接，專人看到需求就能直接協助您 🙏',
  gateLineText: '🙋 轉接專人前，請先直接回覆以下資料，收到後馬上幫您轉接專人：\n・您的需求（想詢問的產品或問題）\n・姓名、公司\n・電話或 Email',
  leaveYes: '📇 留下資料',
  leaveNo: '不用了，離開',
  salesContactText: '☎️ 想直接和真人業務聯絡，也可以打給董先生：0972259172',
};
var BOT_TONES = ['friendly', 'formal', 'concise'];
var BOT_EMOJI = ['many', 'some', 'none'];

function botSchema_() {
  var base = {
    schema: {
      BotConfig: ['Key', 'Value'],
      BotKnowledge: ['ID', 'Type', 'Title', 'Question', 'Content', 'Tags', 'Source', 'IsActive', 'UpdatedAt', 'BigCategory', 'Topic', 'Notes', 'Audience', 'Overlap', 'ChunkSize', 'SortOrder', 'FileName', 'Images', 'SubmitId', 'UploadedBy'],
      BotVectors: ['ID', 'Model', 'Vec'],
      BotLeads: ['ID', 'Time', 'Channel', 'UserId', 'Name', 'Company', 'Phone', 'Email', 'Note', 'Source'],
      BotVisits: ['VisitId', 'VisitorId', 'Date', 'StartMs', 'LastMs', 'Page', 'Ref'],
      BotMessages: ['ID', 'Time', 'Channel', 'UserId', 'Name', 'Role', 'Text', 'Topic', 'Refs'],
    },
    text: { BotMessages: ['Time', 'UserId'], BotKnowledge: [], BotVectors: [], BotLeads: ['Time', 'UserId', 'Phone'], BotVisits: ['VisitId', 'VisitorId', 'Date', 'StartMs', 'LastMs'] },
  };
  return botMerge_(base, typeof botStaffSchema_ === 'function' ? botStaffSchema_() : null);
}

/** 合併選用子模組（BotStaff.gs）的資料表。 */
function botMerge_(base, extra) {
  if (!extra) return base;
  Object.assign(base.schema, extra.schema || {});
  Object.assign(base.text, extra.text || {});
  return base;
}

/** 動作 → [區塊, 等級]。BOT 設定是可以獨立指定查看 / 編輯的功能區塊；刪除只有系統管理員。 */
function botPerms_() {
  var base = {
    botGetSettings: ['bot', 'r'], botKbList: ['bot', 'r'], botConversations: ['bot', 'r'], botThread: ['bot', 'r'],
    botSaveSettings: ['bot', 'w'], botSaveAi: ['bot', 'w'], botTestAi: ['bot', 'w'], botKbSave: ['bot', 'w'], botKbImport: ['bot', 'w'],
    botGenKey: ['bot', 'w'], botRevealKey: ['bot', 'w'], botHumanReply: ['bot', 'w'], botResume: ['bot', 'w'], botTestToken: ['bot', 'w'], botCsTest: ['*', 'w'],
    botKbDelete: ['bot', 'd'], botKbDocSave: ['bot', 'w'], botKbAiSplit: ['bot', 'w'], botKbSetAudience: ['bot', 'w'], botClear: ['bot', 'd'], botCsPreview: ['bot', 'r'], botKbEmbed: ['bot', 'w'],
    botKbImageUpload: ['bot', 'w'], botLeads: ['bot', 'r'], botLeadDelete: ['bot', 'd'],
    botAlerts: ['bot', 'r'], botAlertAck: ['bot', 'w'], botSendForm: ['bot', 'w'], botVisits: ['bot', 'r'], botTakeover: ['bot', 'w'], botNotifyTest: ['bot', 'w'],
    getNameCards: ['customers', 'r'], cardCompanies: ['customers', 'r'], cardUpdate: ['customers', 'w'], cardToCustomer: ['customers', 'w'], cardToProspect: ['prospects', 'w'], cardDelete: ['customers', 'w'],
  };
  return botMergePerms_(base, typeof botStaffPerms_ === 'function' ? botStaffPerms_() : null);
}

function botMergePerms_(base, extra) {
  Object.keys(extra || {}).forEach(function (k) { base[k] = extra[k]; });
  return base;
}

function botRoutes_() {
  var base = {
    bot: { auth: false, fn: handleBotApi },
    botGetSettings: { auth: true, fn: handleBotGetSettings },
    botSaveSettings: { auth: true, fn: handleBotSaveSettings },
    botSaveAi: { auth: true, fn: handleBotSaveAi },
    botTestAi: { auth: true, fn: handleBotTestAi },
    botKbList: { auth: true, fn: handleBotKbList },
    botKbSave: { auth: true, fn: handleBotKbSave },
    botKbImport: { auth: true, fn: handleBotKbImport },
    botKbDelete: { auth: true, fn: handleBotKbDelete },
    botKbSetAudience: { auth: true, fn: handleBotKbSetAudience },
    botKbDocSave: { auth: true, fn: handleBotKbDocSave },
    botKbAiSplit: { auth: true, fn: handleBotKbAiSplit },
    botGenKey: { auth: true, fn: handleBotGenKey },
    botRevealKey: { auth: true, fn: handleBotRevealKey },
    botConversations: { auth: true, fn: handleBotConversations },
    botThread: { auth: true, fn: handleBotThread },
    botHumanReply: { auth: true, fn: handleBotHumanReply },
    botResume: { auth: true, fn: handleBotResume },
    botTestToken: { auth: true, fn: handleBotTestToken },
    botCsTest: { auth: true, fn: handleBotCsTest },
    botClear: { auth: true, fn: handleBotClear },
    botCsPreview: { auth: true, fn: handleBotCsPreview },
    botKbEmbed: { auth: true, fn: handleBotKbEmbed },
    botKbImageUpload: { auth: true, fn: handleBotKbImageUpload },
    botLeads: { auth: true, fn: handleBotLeads },
    botLeadDelete: { auth: true, fn: handleBotLeadDelete },
    botAlerts: { auth: true, fn: handleBotAlerts },
    botAlertAck: { auth: true, fn: handleBotAlertAck },
    botSendForm: { auth: true, fn: handleBotSendForm },
    botVisits: { auth: true, fn: handleBotVisits },
    botTakeover: { auth: true, fn: handleBotTakeover },
    botNotifyTest: { auth: true, fn: handleBotNotifyTest },
    getNameCards: { auth: true, fn: handleGetNameCards },
    cardCompanies: { auth: true, fn: handleCardCompanies },
    cardUpdate: { auth: true, fn: handleCardUpdate },
    cardToCustomer: { auth: true, fn: handleCardToCustomer },
    cardToProspect: { auth: true, fn: handleCardToProspect },
    cardDelete: { auth: true, fn: handleCardDelete },
  };
  if (typeof botStaffRoutes_ === 'function') botMergePerms_(base, botStaffRoutes_());
  return base;
}

// ------------------------------------------------------------
// 小工具
// ------------------------------------------------------------
function botInt_(v, min, max, def) {
  var n = Number(v);
  if (v === '' || v === null || v === undefined || isNaN(n)) return def;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

function botClip_(v, n) {
  var t = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) : t;
}

// ---- 防濫用（網站客服視窗是公開的，任何人都能呼叫：限制流量，避免被灌訊息消耗 AI 費用與 Apps Script 額度） ----
var BOT_GUARD_TEXT = '目前諮詢的人比較多，暫時無法即時回覆。請稍後再試，或按「轉真人」、留下聯絡方式，由專人與您聯繫 🙏';

/** 流量上限設定（BOT 設定 → 客服設定 → 防濫用）。0 = 不限制該項（訪客每分鐘至少 1）。 */
function botGuardCfg_(g) {
  g = g || {};
  return {
    visitorPerMin: botInt_(g.visitorPerMin, 1, 120, 12), // 同一個訪客編號每分鐘最多幾則
    ipPerMin: botInt_(g.ipPerMin, 0, 600, 20), // 同一個 IP 每分鐘最多幾則（換訪客編號也繞不過）
    ipPerHour: botInt_(g.ipPerHour, 0, 10000, 120), // 同一個 IP 每小時最多幾則
    reqPerMin: botInt_(g.reqPerMin, 0, 1000, 120), // 同一個 IP 每分鐘最多幾次視窗請求（含查看新訊息、關閉、留資料）
    globalPerHour: botInt_(g.globalPerHour, 0, 100000, 600), // 全站（所有訪客合計）每小時最多幾則
    globalPerDay: botInt_(g.globalPerDay, 0, 1000000, 3000), // 全站每天最多幾則
    leadPerHour: botInt_(g.leadPerHour, 0, 1000, 10), // 同一個 IP 每小時最多留幾次聯繫資料
    requireOrigin: g.requireOrigin !== false, // 有設定「允許嵌入的網站」時，沒帶來源的請求（腳本）一律拒絕
    alert: g.alert !== false, // 全站上限被用完時寄信通知管理員（每小時最多一封）
    overText: botClip_(g.overText, 200) || BOT_GUARD_TEXT, // 超過 IP / 全站上限時回給客人的話
  };
}

/** 固定時間窗的計數器（快取）：key 已含時間窗編號，回傳加 1 之後的次數。 */
function botGuardBump_(key, seconds) {
  var n = Number(botCache_().get(key) || 0) + 1;
  botCachePut_(key, n, seconds);
  return n;
}

/** 全站每日計數（快取最久只能存 6 小時，所以放在指令碼屬性；沒有鎖，高併發時會略少算，可接受）。 */
function botGuardDayBump_() {
  try {
    var today = botNow_().slice(0, 10);
    var key = 'csg:gd:' + today;
    var cache = botCache_();
    var n = Number(cache.get(key) || 0);
    var props = PropertiesService.getScriptProperties();
    if (!n) {
      var raw = String(props.getProperty('CS_GUARD_DAY') || '').split('|');
      n = raw[0] === today ? Number(raw[1]) || 0 : 0;
    }
    n++;
    botCachePut_(key, n, 21600);
    if (n % 10 === 1) props.setProperty('CS_GUARD_DAY', today + '|' + n); // 每 10 則才寫一次指令碼屬性，省每日讀寫額度（快取被清掉時最多少算 9 則）
    return n;
  } catch (e) {
    return 0;
  }
}

/** 檢查這則網站訊息有沒有超過上限。回傳 '' = 通過；'visitor' 訪客傳太快；'ip' 同一個 IP 太多；'global' 全站用完。 */
function botGuardCheck_(id, ip, cfg) {
  var now = Date.now();
  var m = Math.floor(now / 60000);
  var h = Math.floor(now / 3600000);
  var reason = '';
  if (botGuardBump_('csg:v:' + id + ':' + m, 120) > cfg.visitorPerMin) reason = 'visitor';
  if (ip) {
    var perMin = botGuardBump_('csg:im:' + ip + ':' + m, 120);
    var perHour = botGuardBump_('csg:ih:' + ip + ':' + h, 7200);
    if (!reason && cfg.ipPerMin && perMin > cfg.ipPerMin) reason = 'ip';
    if (!reason && cfg.ipPerHour && perHour > cfg.ipPerHour) reason = 'ip';
  }
  // 全站計數只算沒被擋下的訊息：單一來源狂灌不會把全站額度吃光
  if (!reason && cfg.globalPerHour) {
    var gh = botGuardBump_('csg:gh:' + h, 7200);
    if (gh > cfg.globalPerHour) reason = 'global';
    else botGuardWarn_(cfg, 'hour', gh, cfg.globalPerHour, String(h));
  }
  if (!reason && cfg.globalPerDay) {
    var gd = botGuardDayBump_();
    if (gd > cfg.globalPerDay) reason = 'global';
    else botGuardWarn_(cfg, 'day', gd, cfg.globalPerDay, botNow_().slice(0, 10));
  }
  if (reason === 'global') botGuardAlert_(cfg, h);
  return reason;
}

/** 用到上限的 80%：後台右下角跳提醒 + 寄信（每個小時 / 每天各一次），讓你在客人被擋下之前先調整。 */
function botGuardWarn_(cfg, kind, n, limit, bucket) {
  if (n < Math.ceil(limit * 0.8)) return;
  var flag = 'csg:warn:' + kind + ':' + bucket;
  if (botCache_().get(flag)) return;
  botCachePut_(flag, 1, kind === 'hour' ? 3600 : 21600);
  var label = kind === 'hour' ? '每小時' : '每天';
  try {
    var today = todayStr();
    appendObjectRow(SHEET_MEMOS, {
      Owner: 'SYSTEM', OwnerName: '客服機器人',
      Title: '⚠️ 客服機器人流量快到上限：' + label + ' ' + n + ' / ' + limit + ' 則',
      Content: '網站客服視窗的全站「' + label + '」上限是 ' + limit + ' 則，目前已用 ' + n + ' 則（超過 80%）。用完之後客人會看到「請稍後再試或轉真人」。\n\n要調高請到「BOT 設定 → 客服設定 → 防濫用」。',
      Shared: '是', CreatedDate: today, LastUpdated: today, LinkType: 'csLimit', LinkId: 'limit-' + kind + '-' + bucket, NeedBlock: 'bot', CreatedAt: Date.now(),
    });
    botAlertsBust_();
    botAdminLine_('limit', '⚠️ 客服機器人流量快到上限：' + label + ' ' + n + ' / ' + limit + ' 則。要調高請到「BOT 設定 → 客服設定 → 防濫用」。');
    if (cfg.alert) {
      resetNotifyAdmins_().forEach(function (u) {
        var email = String(u['Email'] || '').trim();
        if (validEmail_(email)) sendResetMail_(email, '【AOI】客服機器人流量快到上限', '網站客服視窗全站「' + label + '」上限 ' + limit + ' 則，目前已用 ' + n + ' 則（超過 80%）。\n要調高請到「BOT 設定 → 客服設定 → 防濫用」。\n時間：' + botNow_());
      });
    }
  } catch (e) {
    // 通知失敗不影響客服
  }
}

/** 全站上限被用完：寄信給管理員（通知對象跟忘記密碼通知同一份設定），每小時最多一封。 */
function botGuardAlert_(cfg, hourBucket) {
  var lineFlag = 'csg:alertL:' + hourBucket;
  if (!botCache_().get(lineFlag)) {
    botCachePut_(lineFlag, 1, 3600);
    botAdminLine_('limit', '🚫 客服機器人流量已達全站上限，超過的訊息被擋下（客人會看到請稍後再試或轉真人）。要調高請到「BOT 設定 → 客服設定 → 防濫用」。');
  }
  if (!cfg.alert) return;
  var flag = 'csg:alert:' + hourBucket;
  if (botCache_().get(flag)) return;
  botCachePut_(flag, 1, 3600);
  try {
    var text = '網站客服視窗的流量達到全站上限，超過的訊息已被擋下（客人會看到請稍後再試或轉真人）。\n\n' +
      '目前上限：每小時 ' + (cfg.globalPerHour || '不限') + ' 則、每天 ' + (cfg.globalPerDay || '不限') + ' 則。\n' +
      '時間：' + botNow_() + '\n\n' +
      '如果是正常的詢問量增加，可以到「BOT 設定 → 客服設定 → 防濫用」調高上限；如果流量不尋常，請到「對話紀錄」查看是否有人在灌訊息。';
    resetNotifyAdmins_().forEach(function (u) {
      var email = String(u['Email'] || '').trim();
      if (validEmail_(email)) sendResetMail_(email, '【AOI】客服機器人流量已達上限', text);
    });
  } catch (e) {
    // 寄信失敗（沒有 Email、額度用完）不影響擋下流量
  }
}

/** 只收長得像 IP 位址的字串（Vercel 帶過來的來源 IP）。 */
function botGuardIp_(v) {
  var s = String(v || '').trim();
  return /^[0-9a-fA-F:.]{3,45}$/.test(s) ? s : '';
}

/** 知識庫版本號：知識、向量、客服來源設定、搜尋與 AI 設定有變就換一個新的；機器人每則訊息都會帶回來比對，變了就馬上重讀（不用等 5 分鐘快取）。 */
function botKbVer_() {
  try {
    return PropertiesService.getScriptProperties().getProperty(BOT_KB_VER_PROP) || '0';
  } catch (e) {
    return '0';
  }
}

function botKbBump_() {
  try {
    PropertiesService.getScriptProperties().setProperty(BOT_KB_VER_PROP, String(Date.now()));
  } catch (e) {
    // 換版本號失敗不影響儲存（最多就是機器人 5 分鐘後才更新）
  }
}

function botNow_() {
  return Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd HH:mm:ss');
}

function botCache_() {
  return CacheService.getScriptCache();
}

function botCacheGet_(key) {
  try {
    var v = botCache_().get(key);
    return v ? JSON.parse(v) : null;
  } catch (e) {
    return null;
  }
}

function botCachePut_(key, value, seconds) {
  try {
    botCache_().put(key, JSON.stringify(value), Math.min(21600, Math.max(1, Math.floor(seconds))));
  } catch (e) {
    // 超過快取大小上限或快取暫時不可用：略過（功能不受影響，只是少了加速）
  }
}

function botCacheRemove_(keys) {
  try {
    botCache_().removeAll(keys);
  } catch (e) {
    // ignore
  }
}

/** 關鍵字：以空白、逗號、頓號分隔 */
function botWords_(text) {
  var list = String(text || '').split(/[\s,，、;；]+/).map(function (w) { return w.trim(); }).filter(Boolean);
  return list.filter(function (w, i) { return list.indexOf(w) === i; }).slice(0, 100);
}

/** 常用按鈕：一行一個（LINE 最多 13 個、每個 20 字） */
function botButtons_(text) {
  var list = String(text || '').split(/\n/).map(function (w) { return w.trim(); }).filter(Boolean);
  return list.filter(function (w, i) { return list.indexOf(w) === i; }).slice(0, 13).map(function (w) { return w.slice(0, 20); });
}

function botRandomKey_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

// ------------------------------------------------------------
// 設定（BotConfig 分頁：每個區塊一列 JSON；快取 2 分鐘，儲存時清掉）
// ------------------------------------------------------------
function botCfgAll_() {
  var cached = botCacheGet_('botcfg');
  if (cached) return cached;
  var out = {};
  sheetToObjects(SHEET_BOT_CONFIG).rows.forEach(function (r) {
    if (!r['Key']) return;
    try {
      out[r['Key']] = JSON.parse(String(r['Value'] || 'null'));
    } catch (e) {
      out[r['Key']] = null;
    }
  });
  botCachePut_('botcfg', out, 120);
  return out;
}

function botCfg_(key, def) {
  var v = botCfgAll_()[key];
  return v === null || v === undefined ? def : v;
}

function botCfgSet_(key, value) {
  withLock_(function () {
    var sheet = getSheet(SHEET_BOT_CONFIG);
    var data = sheet.getDataRange().getValues();
    var json = JSON.stringify(value);
    var found = 0;
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === key) {
        found = i + 1;
        break;
      }
    }
    if (found) sheet.getRange(found, 2).setValue(json);
    else appendObjectRow(SHEET_BOT_CONFIG, { Key: key, Value: json });
    botCacheRemove_(['botcfg']);
  });
}

/** 客服機器人設定：沒設定的用預設值。topics 每類 { on, words, ask, askPos }；關鍵字留空 = 預設關鍵字。 */
function botCsFields_(list) {
  var all = BOT_CS_PRODUCT_FIELDS.map(function (f) { return f[0]; });
  if (!Array.isArray(list)) return all;
  return all.filter(function (k) { return list.indexOf(k) > -1; });
}

/**
 * 轉真人前先留資料（BOT 設定 → 客服設定 → 客人要找真人）：
 * mode：off 不擋 / first 第一句就要找真人才擋 / always 每次轉真人都要先留（預設）；
 * need / name / company：表單裡需求、姓名、公司是否必填（電話或 Email 一定要有一個）；text 網站視窗的說明、lineText LINE 的說明。
 */
function botCsGate_(g) {
  g = g || {};
  return {
    mode: g.mode === 'off' || g.mode === 'first' ? g.mode : 'always',
    need: g.need !== false,
    name: g.name !== false,
    company: g.company === true,
    text: String(g.text || '').trim().slice(0, 300) || BOT_DEFAULT_TEXTS.gateText,
    lineText: String(g.lineText || '').trim().slice(0, 300) || BOT_DEFAULT_TEXTS.gateLineText,
  };
}

function botCsConfig_(cs) {
  cs = cs || {};
  var src = cs.sources || {}, st = cs.style || {}, h = cs.hours || {}, tp = cs.topics || {}, web = cs.web || {};
  var on = function (v) { return v !== false; };
  var hm = function (v, d) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : d; };
  var days = Array.isArray(h.days) ? h.days.map(Number).filter(function (d, i, a) { return d >= 0 && d <= 6 && Math.floor(d) === d && a.indexOf(d) === i; }) : [1, 2, 3, 4, 5];
  var color = /^#[0-9a-fA-F]{6}$/.test(String(web.color || '')) ? String(web.color) : '#2c5aa0';
  return {
    enabled: cs.enabled === true,
    welcome: String(cs.welcome || ''),
    prompt: String(cs.prompt || ''),
    handoffText: String(cs.handoffText || ''),
    handoffLeadText: String(cs.handoffLeadText || '').trim() || BOT_DEFAULT_TEXTS.handoffLeadText, // 按「轉真人」後，先請客人留下資料
    leaveText: String(cs.leaveText || '').trim().slice(0, 200) || BOT_DEFAULT_TEXTS.leaveText, // 轉真人後、還沒留資料就要關閉視窗時的再次提醒
    leaveYes: String(cs.leaveYes || '').trim().slice(0, 12) || BOT_DEFAULT_TEXTS.leaveYes,
    leaveNo: String(cs.leaveNo || '').trim().slice(0, 12) || BOT_DEFAULT_TEXTS.leaveNo,
    salesContactText: String(cs.salesContactText || '').trim().slice(0, 200) || BOT_DEFAULT_TEXTS.salesContactText, // 請客人留資料、轉真人時，一併告知真人業務聯絡方式（填「-」= 不顯示，存檔保留「-」）
    gate: botCsGate_(cs.gate),
    sources: {
      qa: on(src.qa),
      products: src.products === true,
      brand: on(src.brand),
      productLimit: botInt_(src.productLimit, 50, 10000, 3000),
      docs: on(src.docs),
      // 客服能看到的產品欄位（白名單；沒設定 = 全部白名單欄位）與產品類別（空白 = 全部類別）
      productFields: botCsFields_(src.productFields),
      productCategories: String(src.productCategories || '').slice(0, 500),
      // 選型計算用的相機 / 鏡頭型錄（不含價格）：預設開，不用打開「產品型號與規格」也能用
      calc: src.calc !== false,
    },
    brandInfo: String(cs.brandInfo || ''),
    replyWhen: cs.replyWhen === 'offHours' ? 'offHours' : 'always',
    hours: { enabled: h.enabled === true, days: days, start: hm(h.start, '09:00'), end: hm(h.end, '18:00'), offText: String(h.offText || '') },
    handoffWords: cs.handoffWords === undefined || cs.handoffWords === null ? BOT_HANDOFF_WORDS : String(cs.handoffWords),
    pauseMinutes: botInt_(cs.pauseMinutes, 0, 360, 30),
    topics: BOT_CS_TOPICS.map(function (t) {
      var v = tp[t.key] || {};
      return {
        key: t.key,
        name: t.name,
        on: v.on === true,
        words: String(v.words || '').trim() || t.words,
        defaultWords: t.words,
        ask: v.ask === undefined || v.ask === null ? t.ask || '' : String(v.ask),
        defaultAsk: t.ask || '',
        askPos: v.askPos === 'before' ? 'before' : 'after',
      };
    }),
    customWords: String(cs.customWords || ''),
    customAsk: String(cs.customAsk || ''),
    customAskPos: cs.customAskPos === 'before' ? 'before' : 'after',
    topicText: String(cs.topicText || ''),
    unsure: cs.unsure === 'handoff' ? 'handoff' : 'ask',
    handoffButton: cs.handoffButton !== false, // 每則回覆下方附「轉真人」按鈕
    contactAfter: botInt_(cs.contactAfter, 0, 50, 1), // 聊到第幾段請訪客留聯繫資料（0 = 不問；預設 1 = 客人第一句問完就請他留）
    // 選型計算的回覆格式（客服與員工助理共用）：精簡 = 只回「型號(有效像素)」；推薦幾台相機 / 鏡頭；空間解析度以哪一邊為基準
    calc: {
      brief: (cs.calc || {}).brief !== false,
      cameras: botInt_((cs.calc || {}).cameras, 1, 5, 1),
      lenses: botInt_((cs.calc || {}).lenses, 1, 3, 1),
      base: (cs.calc || {}).base === 'l' ? 'l' : 's',
    },
    sendImages: cs.sendImages !== false, // 問到有附圖的知識時，可以直接給圖片
    noThinking: cs.noThinking !== false, // 回覆時關閉 Gemini 2.5 Flash 的思考（較快較省；關掉這個開關 = 讓模型先推理再回答）
    groundCheck: cs.groundCheck === true, // AI 回覆前先檢查有沒有知識庫根據（預設關閉；會多花一次 AI）
    guard: botGuardCfg_(cs.guard), // 防濫用：網站視窗的流量上限（每訪客 / 每 IP / 全站）
    style: {
      tone: BOT_TONES.indexOf(st.tone) >= 0 ? st.tone : 'friendly',
      address: String(st.address || '').trim() || '您',
      emoji: BOT_EMOJI.indexOf(st.emoji) >= 0 ? st.emoji : 'some',
      maxLines: botInt_(st.maxLines, 2, 15, 5),
    },
    buttons: String(cs.buttons || ''),
    buttonsAlways: cs.buttonsAlways === true,
    web: {
      enabled: web.enabled === true,
      title: String(web.title || '').trim() || '線上客服',
      subtitle: String(web.subtitle || '').trim() || '有任何問題都可以問我',
      color: color,
      position: web.position === 'left' ? 'left' : 'right',
      autoOpen: web.autoOpen === true,
      formOnOpen: web.formOnOpen !== false, // 預設：訪客一打開視窗就跳出公司與聯繫資料表單（已留過資料不跳）
      resetOnReload: web.resetOnReload !== false, // 預設：訪客按 F5 重新整理網頁就重新開始對話
      trackTraffic: web.trackTraffic === true, // 網站流量擷取：預設關閉，後台勾選才開始記錄
      allowedOrigins: String(web.allowedOrigins || ''),
    },
  };
}

/** 存進試算表的格式：topics 存成 { key: { on, words, ask, askPos } }（關鍵字跟預設一樣就不存） */
function botCsStored_(cs) {
  var out = Object.assign({}, cs);
  if (Array.isArray(cs.topics)) {
    out.topics = {};
    cs.topics.forEach(function (t) {
      out.topics[t.key] = { on: t.on, words: t.words === t.defaultWords ? '' : t.words, ask: t.ask, askPos: t.askPos };
    });
  }
  return out;
}

function botGeneral_() {
  var g = botCfg_('general', {}) || {};
  return {
    replyDelay: botInt_(g.replyDelay, 0, 10, 2), // 回覆最少等待秒數（像真人打字）
    botUrl: String(g.botUrl || ''),
    memory: { turns: botInt_((g.memory || {}).turns, 2, 40, 10), hours: botInt_((g.memory || {}).hours, 1, 6, 6), chars: botInt_((g.memory || {}).chars, 50, 2000, 600) },
    logMax: botInt_(g.logMax, 50, 20000, BOT_LOG_MAX), // 對話紀錄最多留幾筆
  };
}

function botSettings_() {
  return botCsConfig_(botCfg_('cs', {}));
}

// ------------------------------------------------------------
// AI（依順序備援：第一個失敗就換下一個）
// ------------------------------------------------------------
/** 每組 AI 可以指定用在哪些功能（每個功能只會用一組；沒指定的功能用「整個系統」那組）。 */
var BOT_AI_FEATURES = { all: '整個系統', cs: 'LINE 機器人（含網站客服視窗）', copy: 'AI 文案', staff: '小助理（員工助理）', vector: '向量', check: '回覆檢查（客服回覆前核對知識庫）' };

function botAiUses_(raw) {
  var seen = {};
  return (Array.isArray(raw) ? raw : []).map(String).filter(function (u) {
    if (!BOT_AI_FEATURES[u] || seen[u]) return false;
    seen[u] = true;
    return true;
  });
}

/** 每個問題最多查幾輪資料（機器人呼叫工具的輪數上限）。 */
function botAiRounds_() {
  return botInt_((botCfg_('ai', {}) || {}).maxRounds, 1, 12, 6);
}

// ------------------------------------------------------------
// 多金鑰、多模型的使用順序（照 NET 製單助手的做法）：
//   每一組 = 一個服務 + 模型清單（依序，最多 AI_MAX_MODELS 個）+ 金鑰清單（依序，最多 AI_MAX_KEYS 支）。
//   實際嘗試：模型 1 用金鑰 1 → 金鑰 2 → …，都不行換模型 2、再從金鑰 1 開始（金鑰有時只對某個模型失效）；
//   這組都不行才換下一組。今日額度用完的「模型＋金鑰」記下恢復時間，恢復前排到最後、呼叫時直接跳過。
//   舊設定（一組只有 apiKey / model 一個）照常讀；存檔時 apiKey / model 也寫第一支、第一個，舊版 Code.gs 讀得懂。
// ------------------------------------------------------------
var AI_MAX_MODELS = 4; // 跟 NET 的模型順位 1～4 一樣
var AI_MAX_KEYS = 5; // 自訂上限：一組最多 5 支金鑰
var AI_QUOTA_PROP = 'AI_QUOTA'; // 指令碼屬性：{ "服務|模型#金鑰指紋": 恢復時間毫秒 }（不存金鑰本身）
var AI_BUSY_WAIT_MS = 3000; // 對方伺服器忙碌：等 3 秒再試一次（NET 第一次重試的間隔）

/** 一組的金鑰清單（依順序、去重複）；舊設定只有 apiKey 一支。 */
function aiEntryKeys_(m) {
  var raw = m && Array.isArray(m.apiKeys) ? m.apiKeys : [m && m.apiKey];
  var seen = {};
  var out = [];
  raw.forEach(function (k) {
    k = String(k || '').trim();
    if (k && !seen[k]) {
      seen[k] = true;
      out.push(k);
    }
  });
  return out.slice(0, AI_MAX_KEYS);
}

/** 一組的模型清單（依順序、去重複，空白 = 用服務預設模型）；舊設定只有 model 一個（逗號分隔也當多個）。 */
function aiEntryModels_(m) {
  var raw = m && Array.isArray(m.models) ? m.models : String((m && m.model) || '').split(',');
  var seen = {};
  var out = [];
  raw.forEach(function (x) {
    x = String(x || '').trim();
    if (x && !seen[x]) {
      seen[x] = true;
      out.push(x);
    }
  });
  return out.slice(0, AI_MAX_MODELS);
}

/** 向量（embedding）模型：名稱含 embed（gemini-embedding-001、text-embedding-3-small…）。不能拿來對話（NET 也把 embedding 從對話模型清單濾掉）。 */
function aiIsEmbedModel_(name) {
  return /embed/i.test(String(name || ''));
}

/**
 * 存著的一組整理成伺服器內部用的樣子（含金鑰）；沒有金鑰回傳 null。
 *   models = 對話用（向量模型拿掉；整組都沒寫模型 = 服務預設；只寫了向量模型 = 這組只算向量，對話不用它）
 *   embedModels = 這組寫的向量模型（依順序）
 */
function aiEntryNorm_(m, source) {
  if (!m) return null;
  var keys = aiEntryKeys_(m);
  if (!keys.length) return null;
  var provider = BOT_AI_PROVIDERS[m.provider] ? m.provider : 'gemini';
  var def = BOT_AI_PROVIDERS[provider];
  var all = aiEntryModels_(m);
  var models = all.filter(function (x) { return !aiIsEmbedModel_(x); });
  var embedModels = all.filter(aiIsEmbedModel_);
  if (!all.length) models = [def.model];
  return { source: source, provider: provider, apiKeys: keys, apiKey: keys[0], models: models, model: models[0] || '', embedModels: embedModels, endpoint: String(m.endpoint || '').trim() || def.endpoint, name: String(m.name || '').trim().slice(0, 30), uses: botAiUses_(m.uses) };
}

/** 一組展開成實際嘗試順序：模型在外、金鑰在內（每個模型都從金鑰 1 重新輪）。 */
function aiExpand_(e) {
  var out = [];
  e.models.forEach(function (model, mi) {
    e.apiKeys.forEach(function (key, ki) {
      out.push({ source: e.source, provider: e.provider, apiKey: key, model: model, endpoint: e.endpoint, name: e.name || '', modelNo: mi + 1, keyNo: ki + 1, keyCount: e.apiKeys.length });
    });
  });
  return out;
}

/** 多組 → 嘗試順序：完全相同的（服務＋模型＋金鑰＋endpoint）只留第一個；今日額度用完的排到最後（順序不變）。 */
function aiChain_(entries) {
  var seen = {};
  var all = [];
  entries.forEach(function (e) {
    aiExpand_(e).forEach(function (c) {
      var id = [c.provider, c.model, c.apiKey, c.endpoint].join('\n');
      if (seen[id]) return;
      seen[id] = true;
      all.push(c);
    });
  });
  var q = aiQuotaGet_();
  var now = Date.now();
  var ready = all.filter(function (c) { return !(q[aiQuotaId_(c)] > now); });
  return ready.concat(all.filter(function (c) { return q[aiQuotaId_(c)] > now; }));
}

/** 金鑰指紋（FNV-1a 32 位元，不可逆）：額度標記只記指紋，金鑰本身不寫進去。 */
function aiKeyFp_(key) {
  var h = 0x811c9dc5;
  var s = String(key || '');
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}

function aiQuotaId_(c) {
  return c.provider + '|' + c.model + '#' + aiKeyFp_(c.apiKey);
}

/** 目前還沒恢復的額度標記（過期的不回傳）。 */
function aiQuotaGet_() {
  var q = {};
  try {
    q = JSON.parse(PropertiesService.getScriptProperties().getProperty(AI_QUOTA_PROP) || '{}') || {};
  } catch (e) {
    q = {};
  }
  var now = Date.now();
  var out = {};
  Object.keys(q).forEach(function (k) {
    if (Number(q[k]) > now) out[k] = Number(q[k]);
  });
  return out;
}

function aiQuotaMark_(c, until) {
  var q = aiQuotaGet_(); // 順便清掉過期的
  q[aiQuotaId_(c)] = until;
  PropertiesService.getScriptProperties().setProperty(AI_QUOTA_PROP, JSON.stringify(q));
}

/** 美西時間與 UTC 的時差（小時）：夏令時間 3 月第 2 個週日 10:00 UTC 起、11 月第 1 個週日 09:00 UTC 止（照 NET）。 */
function aiPacificOffset_(ms) {
  var y = new Date(ms).getUTCFullYear();
  var day = 864e5;
  var mar = Date.UTC(y, 2, 8);
  var nov = Date.UTC(y, 10, 1);
  var start = mar + ((7 - new Date(mar).getUTCDay()) % 7) * day + 10 * 36e5;
  var end = nov + ((7 - new Date(nov).getUTCDay()) % 7) * day + 9 * 36e5;
  return ms >= start && ms < end ? -7 : -8;
}

/** 每日額度的恢復時間（毫秒）：Gemini 在美西午夜重置；其他家用台灣時間隔天 0 點。 */
function aiQuotaReset_(provider, now) {
  var day = 864e5;
  var off = (provider === 'gemini' ? aiPacificOffset_(now) : 8) * 36e5;
  var nxt = Math.floor((now + off) / day) * day + day; // 當地隔天 0 點（以 UTC 數字表示）
  if (provider === 'gemini') return nxt - aiPacificOffset_(nxt - off) * 36e5;
  return nxt - off;
}

/** 恢復時間用台灣時間顯示（跨日加「明天」）。 */
function aiHhmm_(ms) {
  var tw = function (x) { return new Date(x + 8 * 36e5); };
  var d = tw(ms);
  var pad = function (n) { return ('0' + n).slice(-2); };
  var tomorrow = d.getUTCDate() !== tw(Date.now()).getUTCDate();
  return (tomorrow ? '明天 ' : '') + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
}

/** 錯誤分類（照 NET）：auth 金鑰錯／沒權限／沒額度、daily 今日額度用完、rate 太頻繁、missing 找不到模型、busy 對方忙碌、other。 */
function aiErrKind_(code, msg) {
  var m = String(msg || '').toLowerCase();
  if (code === 401 || code === 403 || /api key not valid|invalid.{0,12}api.?key|permission_denied|insufficient_quota|credit balance/.test(m)) return 'auth';
  if (code === 429 || /resource_exhausted|rate.?limit|quota/.test(m)) return /per ?day|per_day|perday|daily|limit: 0/.test(m) ? 'daily' : 'rate';
  if (code === 404 || /not.?found|model_not_found/.test(m)) return 'missing';
  if (code >= 500 || /overloaded|unavailable|high demand/.test(m)) return 'busy';
  return 'other';
}

/** 錯誤訊息裡的「服務 模型 金鑰N」。 */
function aiTag_(c) {
  return (BOT_AI_PROVIDERS[c.provider] || {}).name + ' ' + c.model + (c.keyCount > 1 ? ' 金鑰' + c.keyNo : '');
}

/** 測試一整組：每個對話模型 × 每支金鑰各發一句話；向量模型 × 每支金鑰各算一個向量（不管額度標記，測到就算）。 */
function aiTestEntry_(e) {
  var results = aiExpand_(e).map(function (c) {
    var t0 = Date.now();
    try {
      botCallAi_(c, '你是測試助理，請用繁體中文只回覆兩個字：成功。', [{ role: 'user', text: '測試' }], { ignoreQuota: true });
      return { ok: true, model: c.model, keyNo: c.keyNo, ms: Date.now() - t0 };
    } catch (err) {
      return { ok: false, model: c.model, keyNo: c.keyNo, message: String(err.message || err).slice(0, 200) };
    }
  });
  (e.embedModels || []).forEach(function (model) {
    e.apiKeys.forEach(function (key, ki) {
      var t0 = Date.now();
      var tag = model + '（向量）';
      if (!BOT_EMBED_MODELS[e.provider]) return results.push({ ok: false, model: tag, keyNo: ki + 1, message: (BOT_AI_PROVIDERS[e.provider] || {}).name + ' 沒有向量功能，只有 Gemini 或 OpenAI 相容的可以算向量' });
      try {
        botEmbed_({ provider: e.provider, apiKeys: [key], endpoint: e.endpoint, model: model, dim: BOT_VEC_DIM }, ['測試'], 'query', { ignoreQuota: true });
        results.push({ ok: true, model: tag, keyNo: ki + 1, ms: Date.now() - t0 });
      } catch (err) {
        results.push({ ok: false, model: tag, keyNo: ki + 1, message: String(err.message || err).slice(0, 200) });
      }
    });
  });
  var good = results.filter(function (r) { return r.ok; })[0];
  var res = { success: !!good, results: results, provider: BOT_AI_PROVIDERS[e.provider].name };
  if (good) {
    res.model = good.model;
    res.ms = good.ms;
    res.reply = '成功';
  } else res.message = results.map(function (r) { return r.message; }).join('；').slice(0, 500);
  return res;
}

/** 給設定畫面看的一組（金鑰只給末 4 碼）：models、keys（提示）、今日額度用完的項目。 */
function aiEntryMask_(m) {
  var keys = aiEntryKeys_(m);
  var models = aiEntryModels_(m);
  var provider = BOT_AI_PROVIDERS[m.provider] ? m.provider : 'gemini';
  var def = BOT_AI_PROVIDERS[provider];
  var hint = function (k) { return '••••' + String(k).slice(-4); };
  var q = aiQuotaGet_();
  var exhausted = [];
  (models.length ? models : [def.model]).forEach(function (model) {
    keys.forEach(function (k, ki) {
      var until = q[aiQuotaId_({ provider: provider, model: model, apiKey: k })];
      if (until) exhausted.push({ model: model, keyNo: ki + 1, until: until, text: aiHhmm_(until) + ' 恢復' });
    });
  });
  return { provider: provider, model: models[0] || '', models: models, endpoint: String(m.endpoint || ''), hasKey: keys.length > 0, keyHint: keys.length ? hint(keys[0]) : '', keys: keys.map(hint), defaultModel: def.model, exhausted: exhausted };
}

/**
 * 畫面送來的一組 → 要存的樣子；沒有金鑰回傳 null。
 *   orig = 這組原本存在第幾個（排序過也找得回自己的舊金鑰；沒給就照舊用同一位置）。
 *   keys = [{keep: 第幾支舊金鑰} | {key: '新金鑰'}]（依順序）；舊格式 apiKey：有填 = 換成這一支，留空 = 沿用舊的全部金鑰。
 *   models = ['模型1', ...]；舊格式 model（逗號分隔也可以）。換了服務就不沿用舊金鑰。
 */
function aiEntryFromInput_(m, old, i) {
  var provider = BOT_AI_PROVIDERS[m.provider] ? m.provider : 'gemini';
  var src = m.orig !== undefined && m.orig !== null && m.orig !== '' && old[Number(m.orig)] ? old[Number(m.orig)] : old[i];
  var oldKeys = src && src.provider === provider ? aiEntryKeys_(src) : [];
  var keys;
  if (Array.isArray(m.keys)) {
    keys = m.keys.map(function (k) {
      if (k && k.key) return String(k.key).trim();
      if (k && k.keep !== undefined && k.keep !== null) return oldKeys[Number(k.keep)] || '';
      return '';
    });
  } else {
    var one = String(m.apiKey || '').trim();
    keys = one ? [one] : oldKeys;
  }
  keys = aiEntryKeys_({ apiKeys: keys });
  if (!keys.length) return null;
  var models = Array.isArray(m.models) ? aiEntryModels_({ models: m.models }) : aiEntryModels_({ model: m.model });
  var endpoint = String(m.endpoint || '').trim();
  if (endpoint && !/^https:\/\//i.test(endpoint)) throw new Error('Endpoint 要用 https:// 開頭');
  return { provider: provider, apiKeys: keys, apiKey: keys[0], models: models, model: models[0] || '', endpoint: endpoint };
}

/** 存著的 AI（含金鑰、依存的順序；只給伺服器內部用）。舊設定沒有指定功能時，第一組視為「整個系統」。 */
function botAiStored_() {
  var cfg = botCfg_('ai', {}) || {};
  var list = Array.isArray(cfg.models) ? cfg.models : [];
  var out = [];
  list.forEach(function (m) {
    var e = aiEntryNorm_(m, 'bot');
    if (e) out.push(e);
  });
  if (out.length && !out.some(function (m) { return m.uses.length; })) out[0].uses = ['all'];
  return out;
}

/**
 * 某個功能用的 AI 嘗試順序（含金鑰，只給伺服器內部與 Bot 金鑰的呼叫用），第一個是主要、其餘依序備援：
 *   主要 = 指定給這個功能的那組 → 沒有就用「整個系統」那組 → 再沒有就用清單第一組；
 *   備援 = 其他組依清單順序；最後是系統共用的 GEMINI_API_KEY（Script Properties）。
 *   每一組照 aiExpand_ 展開成「模型 × 金鑰」；今日額度用完的排最後（aiChain_）。
 * feature：cs / copy / staff / vector / all（不給 = all）。
 */
function botAiList_(feature) {
  var rounds = botAiRounds_();
  return aiChain_(botAiOrdered_(feature)).map(function (c) {
    c.maxRounds = rounds;
    return c;
  });
}

/** 某個功能用的「組」順序（還沒展開成模型 × 金鑰）：指定給這功能的 → 整個系統 → 清單第一組，其餘依清單；最後是系統共用 GEMINI_API_KEY。 */
function botAiOrdered_(feature) {
  var stored = botAiStored_();
  var out = [];
  if (stored.length) {
    var idx = -1;
    stored.forEach(function (m, i) { if (idx < 0 && feature && m.uses.indexOf(feature) > -1) idx = i; });
    stored.forEach(function (m, i) { if (idx < 0 && m.uses.indexOf('all') > -1) idx = i; });
    if (idx < 0) idx = 0;
    out = [stored[idx]].concat(stored.filter(function (m, i) { return i !== idx; }));
  }
  var key = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (key && !out.some(function (m) { return m.apiKeys.indexOf(key) > -1; })) {
    var sysModel = PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || BOT_AI_PROVIDERS.gemini.model;
    out.push({ source: 'system', provider: 'gemini', apiKeys: [key], models: aiIsEmbedModel_(sysModel) ? [BOT_AI_PROVIDERS.gemini.model] : [sysModel], embedModels: [], endpoint: BOT_AI_PROVIDERS.gemini.endpoint, name: '' });
  }
  return out;
}

/** 呼叫一個 AI（純文字，沒有工具）。messages：[{role:'user'|'assistant', text}]。失敗丟出錯誤。 */
function botCallAi_(cfg, system, messages, opts) {
  var maxTokens = (opts && opts.maxTokens) || 0;
  var msgs = [];
  (messages || []).forEach(function (m) {
    var last = msgs[msgs.length - 1];
    if (!msgs.length && m.role !== 'user') return;
    if (last && last.role === m.role) last.text += '\n\n' + m.text;
    else msgs.push({ role: m.role, text: String(m.text || '') });
  });
  if (!msgs.length) throw new Error('沒有要送給 AI 的內容');
  var base = String(cfg.endpoint).replace(/\/+$/, '');
  var url, headers, payload, pick;
  if (cfg.provider === 'claude') {
    url = base + '/messages';
    headers = { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' };
    payload = { model: cfg.model, max_tokens: maxTokens || 4096, system: system, messages: msgs.map(function (m) { return { role: m.role, content: m.text }; }) };
    pick = function (b) { return (b.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join(''); };
  } else if (cfg.provider === 'openai') {
    url = base + '/chat/completions';
    headers = { Authorization: 'Bearer ' + cfg.apiKey };
    payload = { model: cfg.model, messages: [{ role: 'system', content: system }].concat(msgs.map(function (m) { return { role: m.role, content: m.text }; })) };
    if (maxTokens) payload.max_tokens = maxTokens;
    pick = function (b) { return (((b.choices || [])[0] || {}).message || {}).content || ''; };
  } else {
    url = base + '/models/' + encodeURIComponent(cfg.model) + ':generateContent';
    headers = { 'x-goog-api-key': cfg.apiKey };
    payload = {
      systemInstruction: { parts: [{ text: system }] },
      contents: msgs.map(function (m) { return { role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }; }),
    };
    if (maxTokens) payload.generationConfig = { maxOutputTokens: maxTokens };
    pick = function (b) { return (((((b.candidates || [])[0] || {}).content || {}).parts) || []).filter(function (p) { return !p.thought; }).map(function (p) { return p.text || ''; }).join(''); };
  }
  var fail = function (text, kind) {
    var e = new Error(text);
    e.aiKind = kind;
    return e;
  };
  // 今日額度用完、還沒恢復：直接跳過，不浪費一次呼叫（測試按鈕例外）
  var until = opts && opts.ignoreQuota ? 0 : aiQuotaGet_()[aiQuotaId_(cfg)];
  if (until) throw fail('AI 略過（' + aiTag_(cfg) + '）：今日額度用完，' + aiHhmm_(until) + ' 恢復', 'daily');
  for (var attempt = 0; ; attempt++) {
    var res;
    try {
      res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: headers, muteHttpExceptions: true, payload: JSON.stringify(payload) });
    } catch (e) {
      throw fail('無法連線到 AI 服務（' + (BOT_AI_PROVIDERS[cfg.provider] || {}).name + '），請確認 Endpoint 是否正確', 'other');
    }
    var body = {};
    try {
      body = JSON.parse(res.getContentText() || '{}');
    } catch (e) {
      // 非 JSON
    }
    var code = res.getResponseCode();
    if (code >= 200 && code < 300) return String(pick(body) || '').trim() || '（AI 沒有回應內容）';
    var err = body.error;
    var msg = String((err && (err.message || (typeof err === 'string' ? err : ''))) || 'HTTP ' + code);
    var kind = aiErrKind_(code, msg + ' ' + ((err && (err.status || err.type || err.code)) || ''));
    if (kind === 'busy' && attempt === 0) {
      Utilities.sleep(AI_BUSY_WAIT_MS);
      continue;
    }
    var why = '';
    if (kind === 'daily') {
      var reset = aiQuotaReset_(cfg.provider, Date.now());
      aiQuotaMark_(cfg, reset);
      why = '今日額度用完，' + aiHhmm_(reset) + ' 恢復｜';
    }
    throw fail('AI 服務錯誤（' + aiTag_(cfg) + '）：' + why + msg.split(cfg.apiKey).join('••••').slice(0, 300), kind);
  }
}

/** 依順序試設定的 AI，第一個成功就回傳；全部失敗丟出最後一個錯誤。 */
function botGenerate_(system, messages) {
  var list = botAiList_();
  if (!list.length) throw new Error('尚未設定 AI：請到「BOT 設定 → AI 模型」填入 API Key');
  var lastErr = null;
  for (var i = 0; i < list.length; i++) {
    try {
      return botCallAi_(list[i], system, messages);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

// ------------------------------------------------------------
// Bot 金鑰：linebot（Vercel）用來呼叫這裡
// ------------------------------------------------------------
/** 這個角色（cs 客服 / staff 員工助理）的金鑰；還沒拆開的舊版共用金鑰兩邊都先沿用。 */
function botKey_(role) {
  var p = PropertiesService.getScriptProperties();
  return p.getProperty(role === 'staff' ? BOT_STAFF_SECRET_PROP : BOT_CS_SECRET_PROP) || p.getProperty(BOT_SECRET_PROP) || '';
}

/** 這個角色用的是不是舊版共用金鑰（建議重新產生，讓客服與員工助理各用各的）。 */
function botKeyShared_(role) {
  var p = PropertiesService.getScriptProperties();
  return !p.getProperty(role === 'staff' ? BOT_STAFF_SECRET_PROP : BOT_CS_SECRET_PROP) && !!p.getProperty(BOT_SECRET_PROP);
}

function handleBotApi(body) {
  var fail = function (msg, code) {
    return { success: false, message: msg, code: code };
  };
  var csKey = botKey_('cs');
  var staffKey = botKey_('staff');
  if (!csKey && !staffKey) return fail('機器人尚未啟用：請到「BOT 設定」產生 Bot 金鑰', 'BOT_OFF');
  // 比對雜湊值：長度固定，不會因為比對到第幾個字才不同而洩漏金鑰
  var given = sha256('bot:' + String(body.secret || ''));
  var roles = { cs: !!csKey && given === sha256('bot:' + csKey), staff: !!staffKey && given === sha256('bot:' + staffKey) };
  if (!roles.cs && !roles.staff) return fail('Bot 金鑰錯誤', 'BOT_AUTH');

  var op = String(body.op || '');
  // 每個操作只屬於一個角色：客服金鑰只能做客服的事，員工助理金鑰只能做員工助理的事（就算金鑰外流也碰不到另一邊的資料）
  var need = BOT_STAFF_OPS.indexOf(op) > -1 || op === 'pushTargets' ? 'staff' : BOT_CS_OPS.indexOf(op) > -1 ? 'cs' : '';
  // 知識投稿（綁定、投檔）：客服或員工助理的金鑰都能用，實際能不能投由「綁定到哪個網站帳號」決定
  if (typeof KT_BOT_OPS !== 'undefined' && KT_BOT_OPS.indexOf(op) > -1) {
    var kid = String(body.lineUserId || '');
    if (!/^[UVW][0-9a-f]{32}$/.test(kid)) return fail('使用者編號格式錯誤');
    try {
      return { success: true, data: ktBotOp_(op, kid, body) };
    } catch (e) {
      return fail(e.message);
    }
  }
  if (!need) return fail('未知的 Bot 操作：' + op);
  if (!roles[need]) return fail('這把金鑰沒有「' + (need === 'cs' ? '客服機器人' : '員工助理') + '」的權限', 'BOT_AUTH');
  if (body.botUrl) botLearnUrl_(body.botUrl);
  try {
    var data;
    if (op === 'pushTargets' && typeof botPushTargets_ === 'function') data = botPushTargets_();
    else if (op === 'csKnowledge') data = csKnowledge_();
    else if (op === 'csVectors') data = csVectors_(body);
    else if (op === 'csCalcCatalog') data = csCalcCatalog_();
    else if (op === 'csWidget') data = csWidgetConfig_();
    else {
      var id = String(body.lineUserId || '');
      // 客服：LINE 客人（U）、網站訪客（V）、後台測試（T）；員工助理：LINE 員工（U）、網站登入帳號（W）
      var idOk = need === 'cs' ? /^[UVT][0-9a-f]{32}$/.test(id) : /^[UW][0-9a-f]{32}$/.test(id);
      if (!idOk) return fail('使用者編號格式錯誤');
      if (op === 'csStart') data = csStart_(id, body);
      else if (op === 'csRemember') data = csRemember_(id, body);
      else if (op === 'csForget') data = csForget_(id);
      else if (op === 'csEnd') data = csEnd_(id);
      else if (op === 'csVisit') data = csVisit_(id, body);
      else if (op === 'csHandoff') data = csHandoff_(id, body);
      else if (op === 'csLead') data = csLead_(id, body);
      else if (op === 'csMessages') data = csMessages_(id, body);
      else if (op === 'csThread') data = csThread_(id, body);
      else if (typeof botStaffOp_ === 'function') data = botStaffOp_(op, id, body);
      else return fail('員工助理模組沒有安裝（請貼上 BotStaff.gs）');
    }
    return { success: true, data: data };
  } catch (e) {
    return fail(e.message);
  }
}

/** 機器人回報自己的網址：BOT 設定還沒填「機器人網址」就自動記下。 */
function botLearnUrl_(url) {
  url = String(url || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(url) || url.length > 300 || botGeneral_().botUrl) return;
  var g = botCfg_('general', {}) || {};
  g.botUrl = url;
  botCfgSet_('general', g);
}

// ------------------------------------------------------------
// 知識庫搜尋流程設定、embedding（向量）計算與儲存
// ------------------------------------------------------------
/** 搜尋流程：mode = vector 直接向量（預設）/ meta_vector 先用大分類主題備註縮小範圍再向量 / meta 只用大分類主題備註 / both 兩種都做，結果一致才回答；threshold = 向量相似度閥值。 */
function botSearchCfg_() {
  var s = botCfg_('search', {}) || {};
  var th = Number(s.threshold);
  return {
    mode: BOT_SEARCH_MODES.indexOf(s.mode) > -1 ? s.mode : 'vector',
    threshold: s.threshold === '' || s.threshold == null || isNaN(th) ? 0.6 : Math.min(1, Math.max(0, Math.round(th * 100) / 100)),
    topK: botInt_(s.topK, 1, 15, 6),
    embedProvider: s.embedProvider === 'gemini' || s.embedProvider === 'openai' ? s.embedProvider : 'auto',
  };
}

/**
 * 向量用哪個模型、哪些金鑰（Gemini 或 OpenAI 相容；Claude 沒有 embedding）。找不到回傳 null。
 *   組的順序跟對話一樣：指定「向量」的那組 → 整個系統 → 其餘依清單。
 *   模型：依這個順序第一組有寫向量模型的（組裡寫了幾個就取第一個）；都沒寫就用第一組服務的預設向量模型。
 *     只用一個模型、不自動換模型：不同向量模型算出來的向量不能互相比，換模型等於整個知識庫要重算。
 *   金鑰：同服務、同 Endpoint 的每一組金鑰依序全部排進來（去重複），今日額度用完的排最後；一支失敗就換下一支（botEmbed_）。
 */
function botEmbedCfg_() {
  var want = botSearchCfg_().embedProvider;
  var ents = botAiOrdered_('vector').filter(function (m) { return want === 'auto' ? m.provider === 'gemini' || m.provider === 'openai' : m.provider === want; });
  if (!ents.length) return null;
  var head = ents.filter(function (m) { return (m.embedModels || []).length; })[0] || ents[0];
  var provider = head.provider;
  var model = (head.embedModels || [])[0] || BOT_EMBED_MODELS[provider];
  var seen = {};
  var keys = [];
  ents.forEach(function (m) {
    if (m.provider !== provider || m.endpoint !== head.endpoint) return;
    m.apiKeys.forEach(function (k) {
      if (seen[k]) return;
      seen[k] = true;
      keys.push(k);
    });
  });
  var q = aiQuotaGet_();
  var now = Date.now();
  var tired = function (k) { return q[aiQuotaId_({ provider: provider, model: model, apiKey: k })] > now; };
  keys = keys.filter(function (k) { return !tired(k); }).concat(keys.filter(tired));
  return { provider: provider, apiKey: keys[0], apiKeys: keys, endpoint: head.endpoint, model: model, dim: BOT_VEC_DIM, key: provider + ':' + model + ':' + BOT_VEC_DIM };
}

function botNormVec_(v) {
  var n = 0;
  v.forEach(function (x) { n += x * x; });
  n = Math.sqrt(n) || 1;
  return v.map(function (x) { return Math.round((x / n) * 10000) / 10000; });
}

/**
 * 一批文字 → 向量（已正規化，內積 = 餘弦相似度）。kind = 'doc' 文件 / 'query' 查詢。
 * 金鑰依 cfg.apiKeys 順序用：一支失敗（金鑰錯、今日額度用完、太頻繁、忙碌重試後仍失敗）就換下一支，之後的批次從成功那支接著用；
 * 今日額度用完記恢復時間（跟對話分開記：記的是向量模型＋金鑰），恢復前直接跳過（opts.ignoreQuota 測試時不跳）。全部失敗丟出最後一個錯誤（金鑰會被遮掉）。
 */
function botEmbed_(cfg, texts, kind, opts) {
  var keys = cfg.apiKeys && cfg.apiKeys.length ? cfg.apiKeys : [cfg.apiKey];
  var out = [];
  var cur = 0;
  for (var i = 0; i < texts.length; i += 50) {
    var part = texts.slice(i, i + 50).map(function (t) { return String(t).slice(0, 6000) || ' '; });
    var vecs = null;
    var lastErr = null;
    for (var k = cur; k < keys.length && !vecs; k++) {
      var c = { provider: cfg.provider, model: cfg.model, apiKey: keys[k], keyNo: k + 1, keyCount: keys.length };
      var until = opts && opts.ignoreQuota ? 0 : aiQuotaGet_()[aiQuotaId_(c)];
      if (until) {
        lastErr = new Error('向量略過（' + aiTag_(c) + '）：今日額度用完，' + aiHhmm_(until) + ' 恢復');
        continue;
      }
      try {
        vecs = botEmbedOnce_(c, cfg.endpoint, cfg.dim, part, kind);
        cur = k;
      } catch (e) {
        if (!e.aiKind) throw e; // 回傳格式不對之類，換金鑰也沒用
        lastErr = e;
      }
    }
    if (!vecs) throw lastErr || new Error('沒有可用的向量金鑰');
    vecs.forEach(function (v) { out.push(botNormVec_(v)); });
  }
  return out;
}

/** 用一支金鑰算一批（≤ 50 筆）；忙碌等 3 秒重試一次；今日額度用完寫標記。HTTP／連線錯誤丟出帶 aiKind 的錯誤（讓 botEmbed_ 換下一支）。 */
function botEmbedOnce_(c, endpoint, dim, part, kind) {
  var base = String(endpoint).replace(/\/+$/, '');
  var url, headers, payload, pick;
  if (c.provider === 'openai') {
    url = base + '/embeddings';
    headers = { Authorization: 'Bearer ' + c.apiKey };
    payload = { model: c.model, input: part, dimensions: dim };
    pick = function (b) { return (b.data || []).map(function (d) { return d.embedding; }); };
  } else {
    url = base + '/models/' + c.model + ':batchEmbedContents';
    headers = { 'x-goog-api-key': c.apiKey };
    payload = {
      requests: part.map(function (t) {
        return { model: 'models/' + c.model, content: { parts: [{ text: t }] }, taskType: kind === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT', outputDimensionality: dim };
      }),
    };
    pick = function (b) { return (b.embeddings || []).map(function (d) { return d.values; }); };
  }
  var fail = function (text, k) {
    var e = new Error(text);
    e.aiKind = k;
    return e;
  };
  for (var attempt = 0; ; attempt++) {
    var res;
    try {
      res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: headers, muteHttpExceptions: true, payload: JSON.stringify(payload) });
    } catch (e) {
      throw fail('無法連線到 embedding 服務，請確認網路與 Endpoint', 'other');
    }
    var body = {};
    try {
      body = JSON.parse(res.getContentText() || '{}');
    } catch (e) {
      // 非 JSON
    }
    var code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      var vecs = pick(body);
      if (vecs.length !== part.length) throw new Error('embedding 回傳數量不對（要 ' + part.length + ' 個，收到 ' + vecs.length + ' 個）');
      return vecs;
    }
    var err = body.error;
    var msg = String((err && (err.message || (typeof err === 'string' ? err : ''))) || 'HTTP ' + code);
    var k = aiErrKind_(code, msg + ' ' + ((err && (err.status || err.type || err.code)) || ''));
    if (k === 'busy' && attempt === 0) {
      Utilities.sleep(AI_BUSY_WAIT_MS);
      continue;
    }
    var why = '';
    if (k === 'daily') {
      var reset = aiQuotaReset_(c.provider, Date.now());
      aiQuotaMark_(c, reset);
      why = '今日額度用完，' + aiHhmm_(reset) + ' 恢復｜';
    }
    throw fail('embedding 服務錯誤（' + c.model + (c.keyCount > 1 ? ' 金鑰' + c.keyNo : '') + '）：' + why + msg.split(c.apiKey).join('••••').slice(0, 300), k);
  }
}

function botKbEmbedText_(r) {
  return [r.BigCategory, r.Topic, r.Title, r.Question, r.Content, r.Notes].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join('\n');
}

function botVecRows_() {
  return sheetToObjects(SHEET_BOT_VEC).rows.map(function (r, i) {
    return { RowIndex: i + 2, id: Number(r['ID']) || 0, model: String(r['Model'] || ''), vec: String(r['Vec'] || '') };
  });
}

/** 寫入 / 更新向量。items = [{ id, model, vec:[數字] }] */
function botVecUpsert_(items) {
  if (!items.length) return;
  withLock_(function () {
    var sheet = getSheet(SHEET_BOT_VEC);
    var rowOf = {};
    botVecRows_().forEach(function (v) { rowOf[v.id] = v.RowIndex; });
    var fresh = [];
    items.forEach(function (it) {
      var cell = [it.model, JSON.stringify(it.vec)];
      if (rowOf[it.id]) sheet.getRange(rowOf[it.id], 2, 1, 2).setValues([cell]);
      else fresh.push([it.id, cell[0], cell[1]]);
    });
    if (fresh.length) {
      var start = sheet.getLastRow() + 1;
      ensureRows_(sheet, start + fresh.length - 1);
      sheet.getRange(start, 1, fresh.length, 3).setValues(fresh);
    }
  });
}

function botVecDelete_(ids) {
  var want = {};
  ids.forEach(function (i) { want[Number(i)] = true; });
  withLock_(function () {
    var sheet = getSheet(SHEET_BOT_VEC);
    botVecRows_().sort(function (a, b) { return b.RowIndex - a.RowIndex; }).forEach(function (v) {
      if (want[v.id]) sheet.deleteRow(v.RowIndex);
    });
  });
}

/** 為還沒有向量（或向量是用別的模型算的）的知識庫項目算向量，每次最多 40 筆；前端一直呼叫到 done。force = 全部重算（用 offset 分批）。 */
function handleBotKbEmbed(body) {
  var cfg = botEmbedCfg_();
  if (!cfg) return { success: false, message: '沒有可用的 embedding 模型：請到「AI 模型」設定 Gemini 或 OpenAI 的 API Key（Claude 沒有 embedding 功能）' };
  var rows = botKbRows_().filter(function (r) { return botKbEmbedText_(r); });
  var have = {};
  botVecRows_().forEach(function (v) { have[v.id] = v.model; });
  var force = body.force === true;
  var list = force ? rows : rows.filter(function (r) { return have[r.ID] !== cfg.key; });
  var start = force ? Math.max(0, Number(body.offset) || 0) : 0;
  var batch = list.slice(start, start + 40);
  if (batch.length) {
    try {
      var vecs = botEmbed_(cfg, batch.map(botKbEmbedText_), 'doc');
      botVecUpsert_(batch.map(function (r, i) { return { id: r.ID, model: cfg.key, vec: vecs[i] }; }));
    } catch (e) {
      return { success: false, message: e.message };
    }
  }
  botKbBump_(); // 向量有更新
  var next = start + batch.length;
  return { success: true, embedded: batch.length, next: next, total: list.length, remaining: Math.max(0, list.length - next), done: next >= list.length, model: cfg.key };
}

/**
 * 選型計算用的相機 / 鏡頭型錄（結構化，不含任何價格、供應商、備註）：
 *   cameras  GigE / USB3 相機（有解析度與像素尺寸才算）
 *   fa       FA 定焦鏡頭（有焦距）
 *   tele     遠心鏡頭（有放大倍率）
 * categories = 只開放的產品類別（客服機器人用，空 = 全部）
 */
var BOT_CALC_PREFERRED = 'Cetus'; // 選型推薦優先推薦的供應商 / 品牌（比對「供應商」或「品牌」欄含這個字，不分大小寫）

function botCalcCatalog_(categories) {
  var want = (categories || []).map(function (c) { return String(c).toLowerCase(); });
  var cams = [];
  var fa = [];
  var tele = [];
  var t = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };
  readProductsLite_().rows.forEach(function (r) {
    var cat = t(r['Category']);
    if (cat !== '相機' && cat !== '鏡頭') return;
    if (want.length && want.indexOf(cat.toLowerCase()) < 0) return;
    var name = t(r['InternalModel']) || t(r['SupplierModel']);
    if (!name) return;
    var iface = t(r['Interface']);
    var brand = t(r['Brand']);
    // 只回傳「是否優先推薦」的旗標，不把供應商名稱交給客服機器人
    var pref = (brand + '|' + t(r['Supplier'])).toLowerCase().indexOf(BOT_CALC_PREFERRED.toLowerCase()) > -1;
    if (cat === '相機') {
      var isUsb = /usb/i.test(iface);
      if (!/gige/i.test(iface) && !isUsb) return;
      if (isUsb && /usb\s*2/i.test(iface) && !/3/.test(iface)) return;
      var parts = t(r['Resolution']).toUpperCase().split(/X|\*|×/);
      var resW = parseInt(parts[0], 10);
      var resH = parseInt(parts[1], 10);
      if (!(resW > 0) || !(resH > 0)) return;
      var rawPix = t(r['PixelSize']);
      var pm = rawPix.match(/([0-9.]+)\s*[*xX×]\s*([0-9.]+)/);
      var single = rawPix.match(/([0-9.]+)/);
      var pixelW = pm ? parseFloat(pm[1]) : single ? parseFloat(single[1]) : 0;
      var pixelH = pm ? parseFloat(pm[2]) : pixelW;
      if (!(pixelW > 0)) return;
      cams.push({ name: name, brand: brand, resW: resW, resH: resH, pixelW: pixelW, pixelH: pixelH, size: t(r['SensorSize']), iface: isUsb ? 'USB3.0' : 'GigE', fps: parseFloat(t(r['FPS'])) || 0, mp: (resW * resH) / 1e6, effPx: effPixToWan_(t(r['EffectivePixels'])) || Math.floor((resW * resH) / 10000), pref: pref || undefined });
      return;
    }
    var mag = parseFloat(hwNum_(r['Magnification']));
    var f = parseFloat(hwNum_(r['FocalLength']));
    if (mag > 0) tele.push({ name: name, brand: brand, mag: mag, wd: t(r['WD']), dof: t(r['DOF']), sensorSize: t(r['SensorSize']), resolution: t(r['Resolution']), pref: pref || undefined });
    else if (f > 0) fa.push({ name: name, brand: brand, f: f, sensorSize: t(r['SensorSize']), resolution: t(r['Resolution']), focusWd: parseFloat(hwNum_(r['FocusWD'])) || 0, pref: pref || undefined });
  });
  return { cameras: cams, fa: fa, tele: tele, reply: botCalcReply_() };
}

/** 選型計算回覆格式設定（BOT 設定 → 回覆格式）：隨型錄一起交給機器人伺服器，客服與員工助理共用。 */
function botCalcReply_() {
  var c = botSettings_().calc;
  return { brief: c.brief, cameras: c.cameras, lenses: c.lenses, base: c.base };
}

/** 客服機器人用：選型計算的相機 / 鏡頭型錄（只有型號與規格，不含價格、供應商）。BOT 設定「選型計算」開關控制（預設開），跟「產品型號與規格」知識來源各自獨立。 */
function csCalcCatalog_() {
  var cs = botSettings_();
  if (!cs.sources.calc) return { cameras: [], fa: [], tele: [] };
  return botCalcCatalog_(null);
}

/** 知識庫向量（給機器人伺服器分頁取用）：只回傳目前這個 embedding 模型算的、且對應項目還在的。 */
function csVectors_(req, who) {
  who = who === 'staff' ? 'staff' : 'cs';
  var cfg = botEmbedCfg_();
  if (!cfg) return { model: '', items: [], total: 0, next: 0 };
  var alive = {};
  botKbRows_().forEach(function (r) { if (r.IsActive && botKbAud_(r.Audience)[who]) alive[r.ID] = true; });
  var all = botVecRows_().filter(function (v) { return v.model === cfg.key && alive[v.id]; });
  var after = Math.max(0, Number(req.after) || 0);
  var limit = Math.min(500, Math.max(1, Number(req.limit) || 300));
  var page = all.slice(after, after + limit).map(function (v) {
    var arr = [];
    try {
      arr = JSON.parse(v.vec);
    } catch (e) {
      arr = [];
    }
    return { id: 'k' + v.id, v: arr };
  });
  return { model: cfg.key, items: page, total: all.length, next: after + page.length };
}

// ------------------------------------------------------------
// 客服機器人：給 linebot 的操作
// ------------------------------------------------------------
function botHistGen_() {
  try {
    return Number(PropertiesService.getScriptProperties().getProperty(BOT_GEN_PROP) || 0) || 0;
  } catch (e) {
    return 0;
  }
}

function csHistKey_(id) {
  var gen = botHistGen_();
  return 'csh:' + (gen ? gen + ':' : '') + id;
}

/** 現在是不是小編服務時間（跨夜的時段也可以，例如 22:00 ~ 02:00） */
function csInHours_(h, at) {
  var d = at || new Date();
  var hm = Utilities.formatDate(d, 'GMT+8', 'HH:mm');
  var u = Number(Utilities.formatDate(d, 'GMT+8', 'u')); // 1 = 週一 … 7 = 週日
  var day = u % 7; // 0 = 週日
  if (h.start <= h.end) return h.days.indexOf(day) >= 0 && hm >= h.start && hm < h.end;
  return (h.days.indexOf(day) >= 0 && hm >= h.start) || (h.days.indexOf((day + 6) % 7) >= 0 && hm < h.end);
}

function csHoursText_(h) {
  var names = '日一二三四五六';
  var days = h.days.slice().sort(function (a, b) { return ((a + 6) % 7) - ((b + 6) % 7); });
  var text = days.length === 7 ? '每天' : '週' + days.map(function (d) { return names[d]; }).join('、');
  return text + ' ' + h.start + '–' + h.end;
}

function csBrand_() {
  var g = botCfg_('general', {}) || {};
  return String(g.brand || '').trim() || '鑫堡股份有限公司';
}

function csStart_(id, req) {
  var channel = id.charAt(0) === 'V' ? 'web' : id.charAt(0) === 'T' ? 'test' : 'line';
  var cs = botSettings_();
  var gen = botGeneral_();
  var topics = cs.topics.filter(function (t) { return t.on; }).map(function (t) { return { name: t.name, words: botWords_(t.words), ask: t.ask, askPos: t.askPos }; });
  var custom = botWords_(cs.customWords);
  if (custom.length) topics.push({ name: '其他指定問題', words: custom, ask: cs.customAsk, askPos: cs.customAskPos });

  var ais = botAiList_('cs');
  var enabled = channel === 'line' ? cs.enabled : channel === 'web' ? cs.enabled && cs.web.enabled : true;
  var guard = botGuardCfg_(cs.guard);
  var limitReason = '';
  if (channel === 'web') limitReason = botGuardCheck_(id, botGuardIp_(req && req.ip), guard); // 訪客 / IP / 全站流量上限
  var rateLimited = limitReason !== '';
  return {
    enabled: enabled,
    channel: channel,
    appName: csBrand_(),
    brand: csBrand_(),
    welcome: cs.welcome,
    replyDelay: gen.replyDelay,
    prompt: cs.prompt,
    handoffText: cs.handoffText,
    handoffLeadText: cs.handoffLeadText,
    salesContactText: cs.salesContactText === '-' ? '' : cs.salesContactText,
    gate: cs.gate,
    ai: ais.length ? ais[0] : null,
    aiFallback: ais.slice(1),
    search: botSearchCfg_(),
    embedAi: botEmbedCfg_(),
    kbVer: botKbVer_(),
    groundCheck: cs.groundCheck === true,
    handoffButton: cs.handoffButton,
    contactAfter: cs.contactAfter,
    sendImages: cs.sendImages,
    noThinking: cs.noThinking,
    turnCount: Number(botCacheGet_('cscnt:' + id) || 0),
    leadState: String(botCacheGet_('cslead:' + id) || ''),
    // 回覆檢查另外指定了一組 AI 才用它；沒指定就用客服這一組
    checkAi: botAiStored_().some(function (m) { return m.uses.indexOf('check') > -1; }) ? botAiList_('check')[0] || null : null,
    history: botCacheGet_(csHistKey_(id)) || [],
    known: !!botCache_().get('csname:' + id),
    paused: !!botCache_().get('cspause:' + id),
    rateLimited: rateLimited,
    limitReason: limitReason,
    guard: guard,
    replyWhen: cs.replyWhen,
    inHours: cs.hours.enabled ? csInHours_(cs.hours) : null,
    hoursText: cs.hours.enabled ? csHoursText_(cs.hours) : '',
    offText: cs.hours.offText,
    handoffWords: botWords_(cs.handoffWords),
    topics: topics,
    topicText: cs.topicText,
    unsure: cs.unsure,
    style: cs.style,
    buttons: botButtons_(cs.buttons),
    buttonsAlways: cs.buttonsAlways,
  };
}

/** 記錄這一輪對話：短期記憶（快取）+ 對話紀錄（BotMessages）。turns：[{u:true, t:客人說的}, {u:false, t:機器人回的}] */
function csRemember_(id, req) {
  var channel = id.charAt(0) === 'V' ? 'web' : id.charAt(0) === 'T' ? 'test' : 'line';
  var name = botClip_(req.displayName, 40);
  if (name) botCachePut_('csname:' + id, name, 21600);
  var m = botGeneral_().memory;
  var add = (Array.isArray(req.turns) ? req.turns : [])
    .map(function (x) { return { u: !!(x && x.u === true), t: String((x && x.t) || '').trim().slice(0, m.chars) }; })
    .filter(function (x) { return x.t; });
  var list = (botCacheGet_(csHistKey_(id)) || []).concat(add).slice(-m.turns);
  botCachePut_(csHistKey_(id), list, m.hours * 3600);
  if (add.some(function (x) { return x.u; })) botCachePut_('cscnt:' + id, Number(botCacheGet_('cscnt:' + id) || 0) + 1, 21600); // 這位客人聊了幾段
  if (req.askedContact === true && !botCache_().get('cslead:' + id)) botCachePut_('cslead:' + id, 'asked', 21600);
  if (req.gate === true && String(botCacheGet_('cslead:' + id) || '') !== 'done') botCachePut_('cslead:' + id, 'gate', 21600); // 要轉真人、正在等客人留資料
  // 對話紀錄：機器人這則附了圖片，在文字後面加上圖片標記（網站視窗還原對話時會顯示成圖片）
  var imgs = (Array.isArray(req.images) ? req.images : []).slice(0, 5).map(function (im) { return '[[img:' + String((im && im.url) || '').slice(0, 300) + '|' + String((im && im.caption) || '').replace(/[\]|\[]/g, ' ').slice(0, 60) + ']]'; });
  if (channel !== 'test' && add.some(function (x) { return x.u; })) csChatNotify_(channel, id, name, add);
  if (channel !== 'test') botLogTurns_(channel, id, name || String(botCacheGet_('csname:' + id) || ''), add.map(function (x) { return { role: x.u ? 'user' : 'bot', text: String(x.t) + (!x.u && imgs.length ? '\n' + imgs.join('\n') : ''), refs: x.u ? '' : botRefs_(req.refs) }; }), String(req.topic || ''));
  return list.length;
}

/** 有人開始使用機器人（30 分鐘內同一位只通知一次）：後台右下角提醒，小編可以按「轉真人」直接接手。 */
function csChatNotify_(channel, id, name, add) {
  if (botCache_().get('cscn:' + id)) return;
  botCachePut_('cscn:' + id, 1, 1800);
  try {
    var first = add.filter(function (x) { return x.u; })[0];
    var today = todayStr();
    appendObjectRow(SHEET_MEMOS, {
      Owner: 'SYSTEM', OwnerName: '客服機器人',
      Title: '💬 有人正在使用機器人：' + (name || (channel === 'web' ? '網站訪客' : 'LINE 客人')),
      Content: '客人說：' + String(first.t).slice(0, 300) + '\n\n想親自回覆可以到「BOT 設定 → 對話與小編接手」按「🙋 轉真人（接手）」；不用處理就讓它自己消失。',
      Shared: '是', CreatedDate: today, LastUpdated: today, LinkType: 'csChat', LinkId: id, NeedBlock: 'bot', CreatedAt: Date.now(),
    });
    botAlertsBust_();
    botNotifyChat_(channel, name, first.t);
  } catch (e) {
    // 通知失敗不影響機器人回覆
  }
}

function csForget_(id) {
  botCacheRemove_([csHistKey_(id), 'cscnt:' + id]);
  if (botCacheGet_('cslead:' + id) === 'asked') botCacheRemove_(['cslead:' + id]);
  // 對話紀錄裡記一筆「重新開始」：網站視窗重新整理後不再顯示這之前的對話
  if (id.charAt(0) !== 'T') botLogTurns_(id.charAt(0) === 'V' ? 'web' : 'line', id, '', [{ role: 'reset', text: '（客人重新開始對話）' }], '');
  return csResume_(id);
}

/** 這位客人目前有沒有「進行中」的對話：最後一次 reset（重新開始 / 關閉聊天室）之後還有客人或機器人的訊息。 */
function botSessionOpen_(id) {
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  if (last < 2) return false;
  var from = Math.max(2, last - 400);
  var rows = sheet.getRange(from, 4, last - from + 1, 3).getValues(); // UserId, Name, Role
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0]) !== id) continue;
    return rows[i][2] !== 'reset';
  }
  return false;
}

/**
 * 客人關閉了網站客服視窗：這一段對話結束。後台記一筆「客人關閉聊天室」，下次開視窗是全新的一段（機器人不記得上一段）；
 * 之前的紀錄都還在，後台用不同顏色區分。跟「重新開始」不同：不會解除小編接手（還在等專人回覆時視窗不會呼叫這個）。
 */
function csEnd_(id) {
  if (id.charAt(0) === 'T') return true;
  var wasOpen = botSessionOpen_(id);
  botCacheRemove_([csHistKey_(id), 'cscnt:' + id]);
  if (botCacheGet_('cslead:' + id) === 'asked') botCacheRemove_(['cslead:' + id]);
  if (wasOpen) botLogTurns_(id.charAt(0) === 'V' ? 'web' : 'line', id, '', [{ role: 'reset', text: BOT_CLOSE_TEXT }], '');
  return wasOpen;
}

// ---- 對話紀錄（BotMessages） ----
function botNextMsgId_() {
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  if (last < 2) return 1;
  return (Number(sheet.getRange(last, 1).getValue()) || 0) + 1;
}

/** 一次寫入多筆對話紀錄；超過上限就刪最舊的。 */
function botLogTurns_(channel, userId, name, items, topic) {
  if (!items.length) return;
  withLock_(function () {
    var sheet = getSheet(SHEET_BOT_MSG);
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var id = botNextMsgId_();
    var t = botNow_();
    var rows = items.map(function (x, i) {
      var o = { ID: id + i, Time: t, Channel: channel, UserId: userId, Name: name, Role: x.role, Text: String(x.text).slice(0, 3000), Topic: x.role === 'user' ? '' : topic, Refs: x.refs || '' };
      return header.map(function (h) { return o.hasOwnProperty(h) ? o[h] : ''; });
    });
    var start = sheet.getLastRow() + 1;
    ensureRows_(sheet, start + rows.length - 1);
    var range = sheet.getRange(start, 1, rows.length, header.length);
    range.setNumberFormat('@');
    range.setValues(rows);
    botLogTrim_(sheet, false);
  });
}

/**
 * 對話紀錄超過上限（BOT 設定可調）就刪掉最舊的。寫入時多留一點緩衝（上限的 10%，最少 10 筆、最多 300 筆）不用每則都刪；
 * force = true（上限改小時）立刻刪到剛好等於上限。回傳刪了幾筆。
 */
function botLogTrim_(sheet, force) {
  var max = botGeneral_().logMax;
  var total = sheet.getLastRow() - 1;
  var slack = force ? 0 : Math.min(300, Math.max(10, Math.floor(max * 0.1)));
  if (total <= max + slack) return 0;
  var n = total - max;
  sheet.deleteRows(2, n);
  return n;
}

/** 客人留下的聯繫資料：客人編號 → { name, company, phone, email, time }（同一位多次留，後面的覆蓋前面的）。 */
function botLeadMap_() {
  var map = {};
  sheetToObjects(SHEET_BOT_LEADS).rows.forEach(function (r) {
    var id = String(r['UserId'] || '');
    if (!id) return;
    var cur = map[id] || { name: '', company: '', phone: '', email: '', time: '' };
    ['Name', 'Company', 'Phone', 'Email'].forEach(function (k) {
      if (String(r[k] || '').trim()) cur[k.toLowerCase()] = String(r[k]).trim();
    });
    cur.time = String(r['Time'] || '');
    map[id] = cur;
  });
  return map;
}

// ---- 轉真人 / 小編接手 ----
function csPauseList_() {
  return (botCacheGet_('cspauses') || []).filter(function (p) { return p.until > Date.now(); });
}

function csPause_(id, name, minutes) {
  botCachePut_('cspause:' + id, 1, minutes * 60);
  withLock_(function () {
    var list = csPauseList_().filter(function (p) { return p.id !== id; });
    list.push({ id: id, name: name || '客人', at: botNow_(), until: Date.now() + minutes * 60000 });
    botCachePut_('cspauses', list.slice(-200), 21600);
  });
}

/** 恢復機器人：解除暫停；下次再找真人會重新通知。 */
function csResume_(id) {
  botCacheRemove_(['cspause:' + id, 'csho:' + id]);
  withLock_(function () {
    botCachePut_('cspauses', csPauseList_().filter(function (p) { return p.id !== id; }), 21600);
  });
  return true;
}

/**
 * 客人要找真人：首頁備忘錄通知（只有有「BOT 設定」權限的人看得到，附上最近的對話；同一位客人 30 分鐘內只通知一次）；
 * 設定「轉真人後暫停」時，這段時間機器人不回這位客人。提早恢復：備忘錄刪除、BOT 設定按「恢復機器人」、客人說「重新開始」。
 */
function csHandoff_(id, req) {
  var pause = botSettings_().pauseMinutes;
  var name = botClip_(req.displayName, 40) || String(botCacheGet_('csname:' + id) || '');
  if (pause > 0) csPause_(id, name, pause);
  botAlertAck_('csChat', id, '轉真人'); // 「有人使用機器人」的通知，改由「找真人」通知接手
  if (botCache_().get('csho:' + id)) return false;
  botCachePut_('csho:' + id, 1, 1800);

  var topic = botClip_(req.topic, 40);
  var recent = (botCacheGet_(csHistKey_(id)) || []).slice(-6).map(function (x) { return (x.u ? '客人：' : '機器人：') + String(x.t || '').slice(0, 150); });
  var channelText = id.charAt(0) === 'V' ? '網站訪客' : 'LINE 客人';
  var today = todayStr();
  appendObjectRow(SHEET_MEMOS, {
    Owner: 'SYSTEM',
    OwnerName: '客服機器人',
    Title: '🛎️ 客人找真人：' + (name || channelText) + (topic ? '（' + topic + '）' : ''),
    Content:
      '客人說：' + String(req.text || '').slice(0, 300) +
      (botCacheGet_('csleadsum:' + id) ? '\n\n【客人留的資料】\n' + botCacheGet_('csleadsum:' + id) : '') +
      (recent.length ? '\n\n【之前的對話】\n' + recent.join('\n') : '') +
      '\n\n' + (id.charAt(0) === 'V' ? '請到「BOT 設定 → 對話與小編接手」回覆這位網站訪客' : '請到 LINE 官方帳號後台（LINE Official Account Manager）回覆') +
      (pause > 0 ? '；機器人 ' + pause + ' 分鐘內不會回這位客人' : '') +
      '\n處理完了把這則備忘錄刪除，機器人就會恢復回覆這位客人。',
    Shared: '是',
    CreatedDate: today,
    LastUpdated: today,
    LinkType: 'csHandoff',
    LinkId: id,
    NeedBlock: 'bot',
    CreatedAt: Date.now(),
  });
  botAlertsBust_();
  botAdminLine_('handoff', '🛎️ 客人找真人：' + (name || channelText) + (topic ? '（' + topic + '）' : '') + '\n客人說：' + String(req.text || '').slice(0, 100) + '\n請到「BOT 設定 → 對話與小編接手」回覆' + (id.charAt(0) === 'V' ? '。' : '（LINE 客人請到官方帳號後台）。'));
  return true;
}

// ---- 聯繫名單（客人聊了幾段後留下的聯繫資料；網站視窗的表單、或 AI 聽到客人主動留資料）----
/** 客人留下聯繫資料：存進 BotLeads、首頁備忘錄通知有「BOT 設定」權限的人；至少要有電話或 Email。 */
function csLead_(id, req) {
  var name = botClip_(req.name, 40);
  var company = botClip_(req.company, 60);
  var phone = botClip_(req.phone, 30);
  var email = botClip_(req.email, 80);
  var note = botClip_(req.note, 300);
  if (!phone && !email) throw new Error('請留下電話或 Email，專人才能聯繫您');
  if (phone && phone.replace(/\D/g, '').length < 6) throw new Error('電話號碼看起來不完整');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email 格式不正確');
  if (req.gate === true) { // 轉真人前的表單：照 BOT 設定檢查必填
    var gate = botSettings_().gate;
    if (gate.need && !note) throw new Error('請填寫您的需求，專人才能直接協助您');
    if (gate.name && !name) throw new Error('請填寫您的姓名');
    if (gate.company && !company) throw new Error('請填寫公司名稱');
  }
  var channel = id.charAt(0) === 'V' ? 'web' : id.charAt(0) === 'T' ? 'test' : 'line';
  var source = req.source === 'ai' || req.source === 'chat' ? req.source : 'form';
  var lineName = String(botCacheGet_('csname:' + id) || '');
  var sent = Number(botCacheGet_('cslc:' + id) || 0); // 同一位客人一小時最多留 5 次，避免被灌名單
  if (sent >= 5) throw new Error('送出太頻繁了，請稍後再試');
  botCachePut_('cslc:' + id, sent + 1, 3600);
  // 換訪客編號也繞不過：同一個 IP 每小時最多留幾次（設定在 BOT 設定 → 防濫用）
  var leadIp = botGuardIp_(req.ip);
  var leadCap = botSettings_().guard.leadPerHour;
  if (channel === 'web' && leadIp && leadCap && botGuardBump_('csg:ld:' + leadIp + ':' + Math.floor(Date.now() / 3600000), 7200) > leadCap) throw new Error('送出太頻繁了，請稍後再試');
  withLock_(function () {
    var max = 0;
    sheetToObjects(SHEET_BOT_LEADS).rows.forEach(function (r) { max = Math.max(max, Number(r['ID']) || 0); });
    appendObjectRow(SHEET_BOT_LEADS, { ID: max + 1, Time: botNow_(), Channel: channel, UserId: id, Name: name || lineName, Company: company, Phone: phone, Email: email, Note: note, Source: source });
  });
  botCachePut_('cslead:' + id, 'done', 21600);
  botCachePut_('csleadsum:' + id, ['姓名：' + (name || lineName || '—'), company ? '公司：' + company : '', phone ? '電話：' + phone : '', email ? 'Email：' + email : '', note ? '需求 / 備註：' + note : ''].filter(Boolean).join('\n'), 21600);
  if (channel !== 'test') {
    var today = todayStr();
    var who = (name || lineName || (channel === 'web' ? '網站訪客' : 'LINE 客人')) + (company ? '（' + company + '）' : '');
    appendObjectRow(SHEET_MEMOS, {
      Owner: 'SYSTEM',
      OwnerName: '客服機器人',
      Title: '📇 新的聯繫名單：' + who,
      Content: ['姓名：' + (name || lineName || '—'), company ? '公司：' + company : '', phone ? '電話：' + phone : '', email ? 'Email：' + email : '', note ? '備註：' + note : '', '來源：' + (channel === 'web' ? '網站客服視窗' : 'LINE') + (source === 'ai' ? '（客人在聊天中主動留下）' : source === 'chat' ? '（轉真人前在聊天中留下）' : '（留資料表單）'), '\n完整名單在「BOT 設定 → 聯繫名單」。'].filter(Boolean).join('\n'),
      Shared: '是',
      CreatedDate: today,
      LastUpdated: today,
      LinkType: 'csLead',
      LinkId: id,
      NeedBlock: 'bot',
      CreatedAt: Date.now(),
    });
    botAlertsBust_();
    botAdminLine_('lead', '📇 新的聯繫名單：' + who + (phone ? '\n電話：' + phone : '') + (email ? '\nEmail：' + email : '') + (note ? '\n備註：' + note.slice(0, 80) : '') + '\n完整名單在「BOT 設定 → 聯繫名單」。');
  }
  return true;
}

function handleBotLeads(body) {
  var rows = sheetToObjects(SHEET_BOT_LEADS).rows.map(function (r) {
    return { id: Number(r['ID']) || 0, time: String(r['Time'] || ''), channel: String(r['Channel'] || ''), userId: String(r['UserId'] || ''), name: String(r['Name'] || ''), company: String(r['Company'] || ''), phone: String(r['Phone'] || ''), email: String(r['Email'] || ''), note: String(r['Note'] || ''), source: String(r['Source'] || '') };
  });
  rows.sort(function (a, b) { return b.id - a.id; });
  return { success: true, leads: rows.slice(0, 500), total: rows.length };
}

function handleBotLeadDelete(body) {
  var want = {};
  (Array.isArray(body.ids) ? body.ids : []).forEach(function (i) { want[Number(i)] = true; });
  return withLock_(function () {
    var sheet = getSheet(SHEET_BOT_LEADS);
    var rows = sheetToObjects(SHEET_BOT_LEADS).rows;
    var n = 0;
    for (var i = rows.length - 1; i >= 0; i--) {
      if (want[Number(rows[i]['ID'])]) {
        sheet.deleteRow(i + 2);
        n++;
      }
    }
    return { success: true, deleted: n };
  });
}

// ---- 知識庫圖片（架構圖、示意圖）：存在雲端硬碟「AOI機器人圖片」資料夾（設成知道連結的人可檢視），知識庫項目記下檔案代號與說明 ----
var BOT_IMG_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
var BOT_IMG_MAX_BYTES = 8 * 1024 * 1024;

function botImgFolder_() {
  var id = getConfig('BotImagesFolderId');
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (e) {
      // 資料夾被刪掉，往下重建
    }
  }
  var folder = DriveApp.createFolder('AOI機器人圖片');
  setConfig('BotImagesFolderId', folder.getId());
  return folder;
}

/** 知識庫項目的圖片清單：[{id: 雲端硬碟檔案代號, caption: 說明}]，最多 6 張，格式不對的丟掉。 */
function botKbImages_(raw) {
  var list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw || '[]');
    } catch (e) {
      list = [];
    }
  }
  var seen = {};
  return (Array.isArray(list) ? list : []).map(function (x) {
    return { id: String((x && x.id) || '').trim(), caption: botClip_(x && x.caption, 60) };
  }).filter(function (x) {
    if (!/^[A-Za-z0-9_-]{10,80}$/.test(x.id) || seen[x.id]) return false;
    seen[x.id] = true;
    return true;
  }).slice(0, 6);
}

/** 上傳一張知識庫圖片（網頁端先縮到 1600px 以內再傳）。回傳雲端硬碟檔案代號。 */
function handleBotKbImageUpload(body) {
  var mime = String(body.mimeType || '').toLowerCase();
  if (!BOT_IMG_TYPES[mime]) return { success: false, message: '只能上傳 JPG / PNG / WebP / GIF 圖片' };
  var b64 = String(body.base64 || '');
  if (!b64) return { success: false, message: '沒有收到圖片內容' };
  var bytes;
  try {
    bytes = Utilities.base64Decode(b64);
  } catch (e) {
    return { success: false, message: '圖片內容格式不正確' };
  }
  if (bytes.length > BOT_IMG_MAX_BYTES) return { success: false, message: '圖片太大了（上限 8MB），請縮小後再上傳' };
  var name = String(body.filename || 'image').replace(/[^\w.\-一-龥]+/g, '_').slice(0, 80) || 'image';
  var file = botImgFolder_().createFile(Utilities.newBlob(bytes, mime, name));
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e2) {
    file.setTrashed(true);
    return { success: false, message: '無法把圖片設成「知道連結的人可檢視」（可能是 Google Workspace 的組織政策擋住分享），客人才看不到圖片。請管理員開放分享，或改用個人 Google 帳號部署。' };
  }
  return { success: true, id: file.getId(), name: name };
}

/**
 * 網站訪客視窗用：這位訪客的對話（只算最後一次「重新開始」之後的）。
 * after = 最後一則的編號：只回比它新的（輪詢小編的回覆）；不帶 = 最近 40 則（重新整理後還原）。
 */
function csThread_(id, req) {
  var after = Number(req.after) || 0;
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  var rows = [];
  if (last >= 2) {
    var from = Math.max(2, last - 400);
    sheet.getRange(from, 1, last - from + 1, 8).getValues().forEach(function (r) {
      if (String(r[3]) !== id) return;
      if (r[5] === 'reset') rows = [];
      else rows.push({ id: Number(r[0]), role: String(r[5]) === 'human' ? 'human' : String(r[5]) === 'bot' ? 'bot' : 'user', text: String(r[6]) });
    });
  }
  if (after > 0) rows = rows.filter(function (m) { return m.id > after; });
  else rows = rows.slice(-40);
  return { messages: rows, paused: !!botCache_().get('cspause:' + id) };
}

/** 網站訪客視窗輪詢：小編（真人）在後台回覆的訊息，以及現在是不是小編接手中。 */
function csMessages_(id, req) {
  var after = Number(req.after) || 0;
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  var out = [];
  if (last >= 2) {
    var from = Math.max(2, last - 150);
    sheet.getRange(from, 1, last - from + 1, 8).getValues().forEach(function (r) {
      if (String(r[3]) === id && r[5] === 'human' && Number(r[0]) > after) out.push({ id: Number(r[0]), text: String(r[6]) });
    });
  }
  return { messages: out, paused: !!botCache_().get('cspause:' + id) };
}

// ---- 知識庫（RAG 的資料來源；機器人端再做檢索） ----
function botChunkText_(text, size) {
  var paras = String(text || '').split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean);
  var out = [];
  var cur = '';
  paras.forEach(function (p) {
    while (p.length > size) {
      if (cur) {
        out.push(cur);
        cur = '';
      }
      out.push(p.slice(0, size));
      p = p.slice(size);
    }
    if ((cur + '\n' + p).length > size && cur) {
      out.push(cur);
      cur = p;
    } else {
      cur = cur ? cur + '\n' + p : p;
    }
  });
  if (cur) out.push(cur);
  return out;
}

/** 產品放進知識庫的文字：型號、品牌、類別與選型規格（不含底價、供應商與任何內部資料）。 */
/** 一個產品給客服看的文字：只含白名單欄位（fields 是管理員勾選的子集）；底價、供應商、備註不在白名單裡，無論如何不會出現。 */
function botProductText_(p, fields) {
  var t = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };
  var use = botCsFields_(fields);
  var model = t(p['InternalModel']) || t(p['SupplierModel']);
  var lines = ['產品型號：' + model + (use.indexOf('SupplierModel') > -1 && t(p['SupplierModel']) && t(p['SupplierModel']) !== model ? '（原廠型號 ' + t(p['SupplierModel']) + '）' : '')];
  BOT_CS_PRODUCT_FIELDS.forEach(function (f) {
    if (f[0] === 'SupplierModel' || use.indexOf(f[0]) < 0) return;
    var v = t(p[f[0]]);
    if (v && v.indexOf('不納入選型') < 0) lines.push(f[1] + '：' + v);
  });
  return lines.join('\n');
}

/**
 * 客服能看到的產品列：符合類別、有型號的全部列，相機 / 鏡頭排在前面（超過筆數上限時，被截掉的先是光源、配件，不會是相機鏡頭）。
 * total = 符合的總數、shown = 實際給機器人的（受「最多 N 筆」限制）。
 */
function botCsProductRows_(cs) {
  var text = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };
  var cats = String(cs.sources.productCategories || '').split(/[,，、\n]+/).map(function (c) { return c.trim().toLowerCase(); }).filter(Boolean);
  var first = [];
  var rest = [];
  readProductsLite_().rows.forEach(function (p) {
    if (cats.length && cats.indexOf(text(p['Category']).toLowerCase()) < 0) return;
    if (!(text(p['InternalModel']) || text(p['SupplierModel']))) return;
    var c = text(p['Category']);
    (c === '相機' || c === '鏡頭' ? first : rest).push(p);
  });
  var all = first.concat(rest);
  return { total: all.length, shown: all.slice(0, cs.sources.productLimit) };
}

function csKnowledge_() {
  var cs = botSettings_();
  var out = [];
  var text = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };
  if (cs.sources.qa || cs.sources.docs) {
    sheetToObjects(SHEET_BOT_KB).rows.forEach(function (k) {
      if (k['IsActive'] === false || String(k['IsActive']).toUpperCase() === 'FALSE') return;
      if (k['Type'] === 'doc' ? !cs.sources.docs : !cs.sources.qa) return;
      if (!botKbAud_(k['Audience']).cs) return; // 這一筆沒有開放給對外客服
      out.push({
        id: 'k' + k['ID'],
        source: k['Type'] === 'doc' ? '文件' : '常見問題',
        title: text(k['Title']) || text(k['Question']),
        category: text(k['BigCategory']),
        topic: text(k['Topic']),
        notes: text(k['Notes']),
        tags: text(k['Tags']),
        images: cs.sendImages ? botKbImages_(k['Images']) : [],
        text: [k['Question'] ? '問：' + text(k['Question']) : '', k['Question'] ? '答：' + text(k['Content']) : text(k['Content']), k['Tags'] ? '關鍵字：' + text(k['Tags']) : ''].filter(Boolean).join('\n'),
      });
    });
  }
  if (cs.sources.brand && text(cs.brandInfo)) {
    botChunkText_(cs.brandInfo, 500).forEach(function (c, i) {
      out.push({ id: 'b' + i, source: '公司資訊', title: '公司資訊', text: c });
    });
  }
  if (cs.sources.products) {
    var n = 0;
    botCsProductRows_(cs).shown.forEach(function (p) {
      n++;
      out.push({ id: 'p' + n, source: '產品', title: text(p['InternalModel']) || text(p['SupplierModel']), text: botProductText_(p, cs.sources.productFields) });
    });
  }
  return out;
}

/**
 * 員工助理用的知識庫：全部「啟用中」的常見問答、文件與公司資訊（不受客服「可用來源」勾選限制，因為這是公司自己的資料）。
 * 產品另有產品查詢工具（含權限與底價隱藏），所以不放在這裡。id 與客服相同（向量共用）。
 */
function botStaffKnowledge_() {
  var cs = botSettings_();
  var out = [];
  var text = function (v) { return String(v === null || v === undefined ? '' : v).trim(); };
  sheetToObjects(SHEET_BOT_KB).rows.forEach(function (k) {
    if (k['IsActive'] === false || String(k['IsActive']).toUpperCase() === 'FALSE') return;
    if (!botKbAud_(k['Audience']).staff) return; // 這一筆沒有開放給員工助理
    out.push({
      id: 'k' + k['ID'],
      source: k['Type'] === 'doc' ? '文件' : '常見問題',
      title: text(k['Title']) || text(k['Question']),
      category: text(k['BigCategory']),
      topic: text(k['Topic']),
      notes: text(k['Notes']),
      tags: text(k['Tags']),
      text: [k['Question'] ? '問：' + text(k['Question']) : '', k['Question'] ? '答：' + text(k['Content']) : text(k['Content']), k['Tags'] ? '關鍵字：' + text(k['Tags']) : ''].filter(Boolean).join('\n'),
    });
  });
  if (text(cs.brandInfo)) {
    botChunkText_(cs.brandInfo, 500).forEach(function (c, i) {
      out.push({ id: 'b' + i, source: '公司資訊', title: '公司資訊', text: c });
    });
  }
  return out;
}

var ROBOT_ITEM_TYPES = ['chat', 'contact', 'human', 'url'];
var ROBOT_DEFAULT_ITEMS = [
  { icon: '💬', label: '專屬智能客服', type: 'chat', url: '', target: '_self', on: true },
  { icon: '✉️', label: '聯繫我', type: 'contact', url: '', target: '_self', on: true },
  { icon: '🧭', label: '選型工具', type: 'url', url: 'https://austincetus-maker.github.io/cetustool/', target: '_self', on: true },
];

/** 官網小機器人（右下角那隻）的設定：大小、文字、泡泡、滑過去出現的選項。沒設定的用預設值；網址只收 http / https / mailto / tel。 */
function botRobotCfg_(r) {
  r = r || {};
  var color = /^#[0-9a-fA-F]{6}$/.test(String(r.color || '')) ? String(r.color) : '#2563eb';
  var str = function (v, d, n) { return v === undefined || v === null ? d : botClip_(v, n); };
  var items = Array.isArray(r.items) ? r.items : ROBOT_DEFAULT_ITEMS;
  var clean = [];
  items.slice(0, 8).forEach(function (it) {
    it = it || {};
    var type = ROBOT_ITEM_TYPES.indexOf(it.type) > -1 ? it.type : 'url';
    var label = botClip_(it.label, 16);
    if (!label) return;
    var url = String(it.url || '').trim().slice(0, 300);
    if (type === 'url' && !/^(https?:\/\/|mailto:|tel:)/i.test(url)) return; // 沒有正確網址的連結項目略過
    if (type !== 'url') url = '';
    clean.push({ icon: botClip_(it.icon, 4), label: label, type: type, url: url, target: it.target === '_blank' ? '_blank' : '_self', on: it.on !== false });
  });
  return {
    enabled: r.enabled !== false,
    size: botInt_(r.size, 56, 160, 96),
    color: color,
    right: botInt_(r.right, 0, 400, 80),
    bottom: botInt_(r.bottom, 0, 400, 24),
    banner: str(r.banner, '歡迎詢問、選配等', 30),
    greeting: str(r.greeting, '需要協助嗎？', 30),
    greetingSeconds: botInt_(r.greetingSeconds, 0, 60, 5),
    // 改放左下角的網頁：網址含其中任一段文字就放左邊（其他網頁照舊右下）；可貼一行一個或陣列，最多 20 條
    leftOn: (Array.isArray(r.leftOn) ? r.leftOn : String(r.leftOn || '').split(/[\r\n,，]+/))
      .map(function (s) { return String(s || '').trim().slice(0, 200); })
      .filter(function (s, i, a) { return s && a.indexOf(s) === i; })
      .slice(0, 20),
    minimize: r.minimize !== false, // 機器人角落顯示「－」縮小鈕，訪客可縮成小圓鈕
    items: clean,
  };
}

/** 網站嵌入視窗的公開設定（外觀、歡迎詞、按鈕、允許嵌入的網站）；沒有任何金鑰。 */
function csWidgetConfig_() {
  var cs = botSettings_();
  return {
    enabled: cs.enabled && cs.web.enabled,
    title: cs.web.title,
    subtitle: cs.web.subtitle,
    color: cs.web.color,
    position: cs.web.position,
    autoOpen: cs.web.autoOpen,
    formOnOpen: cs.web.formOnOpen !== false,
    resetOnReload: cs.web.resetOnReload,
    trackTraffic: cs.web.trackTraffic === true,
    allowedOrigins: cs.web.allowedOrigins,
    guard: cs.guard,
    welcome: cs.welcome || '👋 您好，我是' + csBrand_() + '的線上客服，有任何問題都可以直接問我；需要專人協助請輸入「' + (botWords_(cs.handoffWords)[0] || '真人') + '」。',
    buttons: botButtons_(cs.buttons),
    replyDelay: botGeneral_().replyDelay,
    handoffButton: cs.handoffButton,
    handoffWord: botWords_(cs.handoffWords)[0] || '真人',
    leave: { text: cs.leaveText, yes: cs.leaveYes, no: cs.leaveNo },
    robot: botRobotCfg_(botCfg_('robot', {})),
  };
}

// ------------------------------------------------------------
// BOT 設定頁（需要「BOT 設定」權限）
// ------------------------------------------------------------
function botKeyHint_(role) {
  var s = botKey_(role);
  return s ? '••••' + s.slice(-4) : '';
}

function botMaskedAi_() {
  var cfg = botCfg_('ai', {}) || {};
  var list = (Array.isArray(cfg.models) ? cfg.models : []).filter(function (m) { return aiEntryKeys_(m).length; });
  var stored = botAiStored_(); // 套用「舊設定第一組 = 整個系統」
  return list.map(function (m, i) {
    return Object.assign(aiEntryMask_(m), { name: String(m.name || '').trim().slice(0, 30), uses: stored[i] ? stored[i].uses : [] });
  });
}

/** 每個功能現在實際用哪一組（給設定畫面的「目前：…」摘要）。 */
function botAiAssign_() {
  var out = {};
  Object.keys(BOT_AI_FEATURES).forEach(function (f) {
    var l = f === 'vector' ? [] : botAiList_(f);
    if (f === 'vector') {
      var e = botEmbedCfg_();
      out[f] = e ? { name: '', provider: e.provider, model: e.model } : null;
    } else {
      out[f] = l.length ? { name: l[0].name, provider: l[0].provider, model: l[0].model } : null;
    }
  });
  return out;
}

function handleBotGetSettings(body) {
  var cs = botSettings_();
  var gen = botGeneral_();
  var url = '';
  try {
    url = ScriptApp.getService().getUrl() || '';
  } catch (e) {
    url = '';
  }
  var ais = botAiList_('cs');
  var kbCount = Math.max(0, getSheet(SHEET_BOT_KB).getLastRow() - 1);
  return {
    success: true,
    cs: cs,
    general: { replyDelay: gen.replyDelay, botUrl: gen.botUrl, brand: csBrand_(), memory: gen.memory, logMax: gen.logMax },
    ai: botMaskedAi_(),
    aiFeatures: BOT_AI_FEATURES,
    aiSystem: !!PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY'),
    aiAssign: botAiAssign_(),
    aiRounds: botAiRounds_(),
    aiProviders: BOT_AI_PROVIDERS,
    aiUsing: ais.length ? { source: ais[0].source, name: BOT_AI_PROVIDERS[ais[0].provider].name, model: ais[0].model, count: ais.length } : null,
    keys: {
      cs: { has: !!botKey_('cs'), hint: botKeyHint_('cs'), shared: botKeyShared_('cs') },
      staff: { has: !!botKey_('staff'), hint: botKeyHint_('staff'), shared: botKeyShared_('staff') },
    },
    robot: botRobotCfg_(botCfg_('robot', {})),
    notify: botNotifyCfg_(),
    notifyEvents: BOT_NOTIFY_EVENTS,
    notifyTargets: botAdminTargets_().length,
    defaultTexts: BOT_DEFAULT_TEXTS,
    csProductFields: BOT_CS_PRODUCT_FIELDS,
    search: botSearchCfg_(),
    embed: (function () { var c = botEmbedCfg_(); return c ? { provider: c.provider, model: c.model, dim: c.dim } : null; })(),
    gasUrl: url,
    kbCount: kbCount,
    pauses: csPauseList_(),
    topicDefaults: BOT_CS_TOPICS,
  };
}

function handleBotSaveSettings(body) {
  botKbBump_(); // 客服可用來源 / 公司資訊 / 搜尋設定有變，機器人要重讀
  return withLock_(function () {
    var trimmed = 0;
    if (body.cs) {
      var cs = body.cs;
      // 表單送上來的 topics 是陣列 [{key,on,words,ask,askPos}]：轉成存檔格式再整理
      var stored = Object.assign({}, cs);
      if (Array.isArray(cs.topics)) {
        stored.topics = {};
        cs.topics.forEach(function (t) {
          stored.topics[t.key] = { on: t.on === true, words: t.words, ask: t.ask, askPos: t.askPos };
        });
      }
      if (stored.groundCheck === undefined) stored.groundCheck = (botCfg_('cs', {}) || {}).groundCheck === true; // 表單沒帶（例如只改別的設定）就沿用
      var clean = botCsConfig_(stored);
      botCfgSet_('cs', botCsStored_(clean));
    }
    if (body.robot) botCfgSet_('robot', botRobotCfg_(body.robot));
    if (body.notify) botCfgSet_('notify', botNotifyCfg_(body.notify));
    if (body.groundCheck !== undefined && !body.cs) {
      var curCs = botCfg_('cs', {}) || {};
      curCs.groundCheck = body.groundCheck === true;
      botCfgSet_('cs', curCs);
    }
    if (body.search) {
      var sc = body.search;
      botCfgSet_('search', { mode: sc.mode, threshold: sc.threshold, topK: sc.topK, embedProvider: sc.embedProvider });
    }
    if (body.general) {
      var g = botCfg_('general', {}) || {};
      var gg = body.general;
      if (gg.replyDelay !== undefined) g.replyDelay = botInt_(gg.replyDelay, 0, 10, 2);
      if (gg.botUrl !== undefined) {
        var u = String(gg.botUrl || '').trim().replace(/\/+$/, '');
        if (u && !/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[^\s]*)?$/i.test(u)) throw new Error('機器人網址格式不對（要是 https://你的專案.vercel.app）');
        g.botUrl = u;
      }
      if (gg.brand !== undefined) g.brand = botClip_(gg.brand, 60);
      if (gg.memory) g.memory = { turns: botInt_(gg.memory.turns, 2, 40, 10), hours: botInt_(gg.memory.hours, 1, 6, 6), chars: botInt_(gg.memory.chars, 50, 2000, 600) };
      if (gg.logMax !== undefined) g.logMax = botInt_(gg.logMax, 50, 20000, BOT_LOG_MAX);
      botCfgSet_('general', g);
      // 對話紀錄上限改小：立刻把超過的最舊紀錄刪掉
      if (gg.logMax !== undefined) trimmed = botLogTrim_(getSheet(SHEET_BOT_MSG), true);
    }
    return { success: true, trimmed: trimmed };
  });
}

/** 儲存 AI 模型清單（依順序備援）與各組用在哪些功能。每組可有多個模型、多支金鑰（aiEntryFromInput_）。 */
function handleBotSaveAi(body) {
  return withLock_(function () {
    var oldCfg = botCfg_('ai', {}) || {};
    var old = (oldCfg.models || []).filter(function (m) { return aiEntryKeys_(m).length; }); // 跟畫面拿到的清單同一個編號
    var models = [];
    var taken = {}; // 每個功能只會用一組：重複勾選時，排在前面的保留
    (Array.isArray(body.models) ? body.models : []).slice(0, 8).forEach(function (m, i) {
      if (!m) return;
      var e = aiEntryFromInput_(m, old, i);
      if (!e) return; // 沒有金鑰的列略過
      e.name = String(m.name || '').trim().slice(0, 30);
      e.uses = botAiUses_(m.uses).filter(function (u) {
        if (taken[u]) return false;
        taken[u] = true;
        return true;
      });
      models.push(e);
    });
    var rounds = body.maxRounds !== undefined ? botInt_(body.maxRounds, 1, 12, 6) : botInt_(oldCfg.maxRounds, 1, 12, 6);
    botCfgSet_('ai', { models: models, maxRounds: rounds });
    botKbBump_(); // 向量用哪組 AI 可能變了
    return { success: true, ai: botMaskedAi_(), aiAssign: botAiAssign_(), aiRounds: botAiRounds_() };
  });
}

/** 用目前存的第 index 組 AI 測試：每個模型 × 每支金鑰各發一句話（金鑰不會出現在回傳）。 */
function handleBotTestAi(body) {
  var list = botAiStored_();
  var i = Number(body.index) || 0;
  if (!list.length) return { success: false, message: '還沒有設定 AI（或金鑰是空的）' };
  if (!list[i]) return { success: false, message: '沒有第 ' + (i + 1) + ' 個 AI 模型' };
  return aiTestEntry_(list[i]);
}

/** 預覽客服機器人「現在實際看得到」的資料：各來源筆數、產品範例，以及永遠看不到的內部資料。 */
function handleBotCsPreview(body) {
  var chunks = csKnowledge_();
  var counts = {};
  var products = [];
  chunks.forEach(function (c) {
    counts[c.source] = (counts[c.source] || 0) + 1;
    if (c.source === '產品' && products.length < 3) products.push(c.text);
  });
  var cs = botSettings_();
  var prod = cs.sources.products ? botCsProductRows_(cs) : { total: 0, shown: [] };
  return {
    success: true,
    productTotal: prod.total,
    productShown: prod.shown.length,
    productLimit: cs.sources.productLimit,
    total: chunks.length,
    counts: counts,
    sampleProducts: products,
    productFields: cs.sources.productFields,
    blocked: ['產品底價、供應商、產品備註', '客戶資料、聯絡窗口、聯繫紀錄與追蹤', '案件與評估、報價', '員工、帳號與權限', '員工助理的記憶與對話', '其他試算表分頁'],
  };
}

function botKbRows_() {
  return sheetToObjects(SHEET_BOT_KB).rows.map(function (r, i) {
    return {
      RowIndex: i + 2,
      ID: Number(r['ID']) || 0,
      Type: r['Type'] === 'doc' ? 'doc' : 'qa',
      Title: String(r['Title'] || ''),
      Question: String(r['Question'] || ''),
      Content: String(r['Content'] || ''),
      Tags: String(r['Tags'] || ''),
      Source: String(r['Source'] || ''),
      IsActive: !(r['IsActive'] === false || String(r['IsActive']).toUpperCase() === 'FALSE'),
      UpdatedAt: String(r['UpdatedAt'] || ''),
      BigCategory: String(r['BigCategory'] || ''),
      Topic: String(r['Topic'] || ''),
      Notes: String(r['Notes'] || ''),
      Audience: String(r['Audience'] || ''),
      Overlap: Number(r['Overlap']) || 0,
      ChunkSize: r['ChunkSize'] === '' || r['ChunkSize'] == null ? '' : Number(r['ChunkSize']) || '',
      SortOrder: Number(r['SortOrder']) || 0,
      FileName: String(r['FileName'] || ''),
      Images: String(r['Images'] || ''),
      SubmitId: String(r['SubmitId'] || ''),
      UploadedBy: String(r['UploadedBy'] || ''),
    };
  });
}

/** 知識庫每一筆「誰看得到」：空白 = 都開放；cs = 對外客服、staff = 員工助理（逗號分隔）；none = 都不開放。 */
function botKbAud_(raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return { cs: true, staff: true };
  var parts = s.split(',').map(function (x) { return x.trim(); });
  return { cs: parts.indexOf('cs') > -1, staff: parts.indexOf('staff') > -1 };
}

function botKbAudList_(raw) {
  var a = botKbAud_(raw);
  return ['cs', 'staff'].filter(function (k) { return a[k]; });
}

/** 前端送來的 ['cs','staff'] 整理成要存的字串（沒帶 = 都開放）。 */
function botKbAudStore_(arr) {
  if (arr === undefined || arr === null) return 'cs,staff';
  var list = (Array.isArray(arr) ? arr : String(arr).split(',')).map(String);
  var out = ['cs', 'staff'].filter(function (k) { return list.indexOf(k) > -1; });
  return out.length ? out.join(',') : 'none';
}

/** 批次設定知識庫的「誰看得到」。ids = 知識庫項目編號陣列。 */
function handleBotKbSetAudience(body) {
  var ids = (Array.isArray(body.ids) ? body.ids : []).map(Number).filter(function (n) { return n > 0; });
  if (!ids.length) return { success: false, message: '沒有選任何項目' };
  try {
    ktPendingGuard_(body, botKbDocKeysOf_(ids));
  } catch (e) {
    return { success: false, message: e.message };
  }
  var value = botKbAudStore_(body.audience || []);
  botKbBump_();
  return withLock_(function () {
    var want = {};
    ids.forEach(function (i) { want[i] = true; });
    var n = 0;
    botKbRows_().forEach(function (r) {
      if (!want[r.ID]) return;
      updateRowFields(SHEET_BOT_KB, r.RowIndex, { Audience: value });
      n++;
    });
    return { success: true, count: n, audience: botKbAudList_(value) };
  });
}

function handleBotKbList(body) {
  var cfg = botEmbedCfg_();
  var have = {};
  botVecRows_().forEach(function (v) { have[v.id] = v.model; });
  var items = botKbRows_().map(function (r) {
    r.HasVector = !!cfg && have[r.ID] === cfg.key;
    r.audience = botKbAudList_(r.Audience);
    r.images = botKbImages_(r.Images);
    return r;
  });
  var cats = {};
  items.forEach(function (r) { if (r.BigCategory) cats[r.BigCategory] = (cats[r.BigCategory] || 0) + 1; });
  return { success: true, items: items, embed: cfg ? { provider: cfg.provider, model: cfg.model, dim: cfg.dim } : null, categories: Object.keys(cats).sort(), pendingVectors: cfg ? items.filter(function (r) { return !r.HasVector && botKbEmbedText_(r); }).length : 0 };
}

var BOT_KB_SPLIT_MAX = 120000;
var BOT_KB_SPLIT_PROMPT = [
  '你是文件整理員，要把一份文件切成適合「向量搜尋」的段落：每一段要能單獨被看懂、只講一個主題。',
  '文件已經切成編號的句子（[編號] 句子；⏎ 代表換行）。請先讀完整份文件，再決定每一段從第幾句開始。',
  '規則：',
  '1. 每段大約 {target} 字，可以在 {min}～{max} 字之間調整，以「主題完整」優先。',
  '2. 不要把同一個重點、同一張表格、同一組條列、問題和它的答案拆到兩段。',
  '3. 第一段一定從 1 開始，start 要由小到大，不能跳號重複。',
  '4. 每段給一個 4～12 字的小標，說明這段在講什麼（例如：保險金額、保險期間）。',
  '只輸出 JSON，不要其他文字：{"chunks":[{"start":1,"title":"小標"},{"start":8,"title":"小標"}]}',
].join('\n');

/** 文件切成句子（句號、問號、驚嘆號、分號、換行後切開；太長的句子再硬切），接起來 = 原文。 */
function botKbUnits_(text, maxLen) {
  var out = [];
  var cur = '';
  for (var i = 0; i < text.length; i++) {
    var ch = text.charAt(i);
    cur += ch;
    var end = /[。！？!?；;\n]/.test(ch) && !/[。！？!?；;\n」』）)]/.test(text.charAt(i + 1) || '');
    if (end || cur.length >= maxLen) {
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * 讓 AI 來切文件：先把文件切成編號的句子，AI 讀過整份文件後只回傳「每一段從第幾句開始」與小標（不重寫內容，原文不會被改）。
 * { text, target 每段大約幾字, profile 用哪一組 AI（空白 = 整個系統那組；sys = 系統共用 Gemini；數字 = 清單第幾組，從 0 開始）, model 指定模型（空白 = 那組設定的模型） }
 * → { chunks: [{ text, title }], model, name, units }；段落接起來 = 原文。費用記在選的那組金鑰，不備援。
 */
function handleBotKbAiSplit(body) {
  var text = String(body.text || '').replace(/\r/g, '').trim();
  if (!text) return { success: false, message: '請先貼上文件內容' };
  if (text.length > BOT_KB_SPLIT_MAX) return { success: false, message: '文件太長（超過 ' + BOT_KB_SPLIT_MAX + ' 字），請分成幾份文件' };
  var target = botInt_(body.target, 100, 3000, 500);
  var pick = body.profile === undefined || body.profile === null ? '' : String(body.profile);
  var ai = null;
  if (pick === '') ai = botAiList_('all')[0] || null;
  else if (pick === 'sys') ai = botAiList_().filter(function (m) { return m.source === 'system'; })[0] || null;
  else ai = botAiStored_()[Number(pick)] || null;
  if (!ai) return { success: false, message: '找不到這組 AI，或還沒有設定 AI：請到「AI 模型」新增' };
  var model = String(body.model || '').trim().slice(0, 100);
  if (model && !/^[\w.:\/@-]+$/.test(model)) return { success: false, message: '模型名稱格式不正確' };
  var use = { provider: ai.provider, apiKey: ai.apiKey, endpoint: ai.endpoint, model: model || ai.model };
  var units = botKbUnits_(text, Math.max(60, Math.floor(target / 2)));
  var listing = units.map(function (u, i) { return '[' + (i + 1) + '] ' + u.replace(/\n/g, '⏎'); }).join('\n');
  var system = BOT_KB_SPLIT_PROMPT.replace('{target}', target).replace('{min}', Math.round(target * 0.5)).replace('{max}', Math.round(target * 1.5));
  var reply;
  try {
    reply = botCallAi_(use, system, [{ role: 'user', text: listing }], { maxTokens: 8192 });
  } catch (e) {
    return { success: false, message: e.message };
  }
  var res = null;
  try {
    var m = String(reply).match(/\{[\s\S]*\}/);
    res = JSON.parse(m ? m[0] : '');
  } catch (e2) {
    res = null;
  }
  var list = res && Array.isArray(res.chunks) ? res.chunks : null;
  if (!list || !list.length) return { success: false, message: 'AI 回覆的格式不對（' + use.model + '），請再試一次，或取消勾選改用一般切段' };
  // 整理起點：整數、由小到大、第一段從 1 開始；不合理的丟掉
  var starts = [];
  var titles = [];
  list.forEach(function (c) {
    var n = Math.round(Number(c && c.start));
    if (!(n >= 1 && n <= units.length) || (starts.length && n <= starts[starts.length - 1])) return;
    starts.push(n);
    titles.push(botClip_(c.title, 20));
  });
  if (!starts.length) return { success: false, message: 'AI 回覆的段落編號不對，請再試一次，或取消勾選改用一般切段' };
  if (starts[0] !== 1) {
    starts.unshift(1);
    titles.unshift('');
  }
  var chunks = starts.map(function (st, i) {
    return { text: units.slice(st - 1, (starts[i + 1] || units.length + 1) - 1).join(''), title: titles[i] };
  }).filter(function (c) { return c.text; });
  return { success: true, chunks: chunks, model: use.model, name: ai.source === 'system' ? '系統共用' : ai.name || '', units: units.length };
}

function botNextKbId_() {
  var max = 0;
  sheetToObjects(SHEET_BOT_KB).rows.forEach(function (r) {
    max = Math.max(max, Number(r['ID']) || 0);
  });
  return max + 1;
}

function handleBotKbSave(body) {
  var type = body.type === 'doc' ? 'doc' : 'qa';
  var content = String(body.content || '').trim();
  var question = String(body.question || '').trim();
  var title = String(body.title || '').trim();
  if (type === 'qa' && !question) return { success: false, message: '請填問題' };
  if (!content) return { success: false, message: '請填內容 / 答案' };
  if (content.length > 20000) return { success: false, message: '內容太長了（上限 20000 字），長文件請用「文件」匯入，會自動切成小段' };
  if (body.rowIndex) {
    try {
      ktPendingGuard_(body, botKbDocKeysOf_([body.id]));
    } catch (e) {
      return { success: false, message: e.message };
    }
  }
  return withLock_(function () {
    var fields = { Type: type, Title: title || (type === 'qa' ? question.slice(0, 40) : content.slice(0, 20)), Question: type === 'qa' ? question : '', Content: content, Tags: String(body.tags || '').trim(), Source: String(body.source || ''), IsActive: body.isActive === false ? false : true, UpdatedAt: botNow_(), BigCategory: botClip_(body.bigCategory, 40), Topic: botClip_(body.topic, 60), Notes: String(body.notes || '').trim().slice(0, 1000) };
    if (body.audience !== undefined) fields.Audience = botKbAudStore_(body.audience); // 沒帶 = 修改時不動、新增時都開放
    if (body.images !== undefined) fields.Images = JSON.stringify(botKbImages_(body.images)); // 沒帶 = 修改時不動
    botKbBump_();
    var id;
    if (body.rowIndex) {
      var sheet = getSheet(SHEET_BOT_KB);
      var rowNum = Number(body.rowIndex);
      if (!(rowNum >= 2 && rowNum <= sheet.getLastRow()) || Number(sheet.getRange(rowNum, 1).getValue()) !== Number(body.id)) return { success: false, message: '這筆資料已經被修改或刪除，請重新整理後再試' };
      updateRowFields(SHEET_BOT_KB, rowNum, fields);
      id = Number(body.id);
    } else {
      id = botNextKbId_();
      appendObjectRow(SHEET_BOT_KB, Object.assign({ ID: id, Audience: 'cs,staff' }, fields));
    }
    // 順便算這一筆的向量（失敗不影響儲存；之後可以按「重新計算向量」補上）
    var embedded = false;
    var embedError = '';
    var ecfg = botEmbedCfg_();
    if (ecfg) {
      try {
        var v = botEmbed_(ecfg, [botKbEmbedText_(Object.assign({ ID: id }, fields))], 'doc');
        botVecUpsert_([{ id: id, model: ecfg.key, vec: v[0] }]);
        embedded = true;
      } catch (e) {
        embedError = e.message;
      }
    }
    return { success: true, id: id, embedded: embedded, embedError: embedError };
  });
}

/**
 * 儲存一份文件（新增或整份重建）：chunks = [{ title(小標), content, overlap }] 前端已經切好段（一般切段或「讓 AI 來切」）。
 * key = 這份文件的代號（編輯既有文件時帶；沒帶就是新文件）：同一個 key 的舊段落會先整份刪掉（連同向量）再寫入新的。
 * 段落標題 = 文件名稱（第幾段/共幾段）｜小標；content 開頭的 overlap 個字是上一段結尾（接回原文時要去掉）。
 */
function handleBotKbDocSave(body) {
  var title = String(body.title || '').trim().slice(0, 100);
  if (!title) return { success: false, message: '請填文件名稱' };
  try {
    ktPendingGuard_(body, [body.key]);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var chunks = (Array.isArray(body.chunks) ? body.chunks : []).map(function (c) {
    return { content: String((c && c.content) || '').trim().slice(0, 20000), overlap: Math.max(0, Number(c && c.overlap) || 0), title: botClip_(c && c.title, 40) };
  }).filter(function (c) { return c.content; });
  if (!chunks.length) return { success: false, message: '沒有可儲存的內容' };
  if (chunks.length > 1000) return { success: false, message: '這份文件太大了（超過 1000 段），請拆成幾份再儲存' };
  var size = botInt_(body.chunkSize, 100, 3000, 500);
  var key = String(body.key || '').trim().slice(0, 80) || 'doc-' + Date.now();
  botKbBump_();
  return withLock_(function () {
    // 舊段落（同一份文件）整份刪掉
    var sheet = getSheet(SHEET_BOT_KB);
    var gone = [];
    botKbRows_().filter(function (r) {
      return r.Type === 'doc' && (r.FileName === key || (!r.FileName && r.Source === key));
    }).sort(function (a, b) { return b.RowIndex - a.RowIndex; }).forEach(function (r) {
      gone.push(r.ID);
      sheet.deleteRow(r.RowIndex);
    });
    if (gone.length) botVecDelete_(gone);
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var id = botNextKbId_();
    var t = botNow_();
    var n = chunks.length;
    var rows = chunks.map(function (c, i) {
      var o = {
        ID: id + i, Type: 'doc',
        Title: c.title ? title + '（' + (i + 1) + '/' + n + '）｜' + c.title : n > 1 ? title + '（' + (i + 1) + '/' + n + '）' : title,
        Question: '', Content: c.content, Tags: String(body.tags || '').trim().slice(0, 200), Source: title, IsActive: body.isActive === false ? false : true, UpdatedAt: t,
        BigCategory: botClip_(body.bigCategory, 40), Topic: botClip_(body.topic, 60), Notes: String(body.notes || '').trim().slice(0, 1000),
        Audience: botKbAudStore_(body.audience), Overlap: c.overlap, ChunkSize: size, SortOrder: i + 1, FileName: key, Images: JSON.stringify(botKbImages_(body.images)), SubmitId: String(body.submitId || ''), UploadedBy: String(body.uploadedBy || ''),
      };
      return o;
    });
    var values = rows.map(function (o) { return header.map(function (h) { return o.hasOwnProperty(h) ? o[h] : ''; }); });
    var start = sheet.getLastRow() + 1;
    ensureRows_(sheet, start + values.length - 1);
    sheet.getRange(start, 1, values.length, header.length).setValues(values);
    // 順便算向量（失敗不影響儲存；之後可以按「補算還沒有向量的」）
    var embedded = 0;
    var embedError = '';
    var ecfg = botEmbedCfg_();
    if (ecfg && rows.length <= 150) {
      try {
        for (var i = 0; i < rows.length; i += 50) {
          var part = rows.slice(i, i + 50);
          var vecs = botEmbed_(ecfg, part.map(botKbEmbedText_), 'doc');
          botVecUpsert_(part.map(function (o, j) { return { id: o.ID, model: ecfg.key, vec: vecs[j] }; }));
          embedded += part.length;
        }
      } catch (e) {
        embedError = e.message;
      }
    }
    return { success: true, key: key, count: rows.length, embedded: embedded, embedError: embedError };
  });
}

/** 匯入文件：rows = [{ title, content, source, tags }]（前端已經切好段），一次寫入。 */
function handleBotKbImport(body) {
  var rows = Array.isArray(body.rows) ? body.rows : [];
  if (!rows.length) return { success: false, message: '沒有要匯入的內容' };
  if (rows.length > 400) return { success: false, message: '一次最多匯入 400 段，請分批匯入' };
  botKbBump_();
  return withLock_(function () {
    var sheet = getSheet(SHEET_BOT_KB);
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var id = botNextKbId_();
    var t = botNow_();
    var values = [];
    rows.forEach(function (r) {
      var content = String(r.content || '').trim().slice(0, 20000);
      if (!content) return;
      var o = { ID: id++, Type: 'doc', Title: String(r.title || '').trim().slice(0, 120) || content.slice(0, 20), Question: '', Content: content, Tags: String(r.tags || ''), Source: String(r.source || '').slice(0, 120), IsActive: true, UpdatedAt: t, BigCategory: botClip_(r.bigCategory || body.bigCategory, 40), Topic: botClip_(r.topic || body.topic, 60), Notes: String(r.notes || body.notes || '').trim().slice(0, 1000), Audience: botKbAudStore_(body.audience) };
      values.push(header.map(function (h) { return o.hasOwnProperty(h) ? o[h] : ''; }));
    });
    if (!values.length) return { success: false, message: '沒有可匯入的內容' };
    var start = sheet.getLastRow() + 1;
    ensureRows_(sheet, start + values.length - 1);
    sheet.getRange(start, 1, values.length, header.length).setValues(values);
    return { success: true, count: values.length };
  });
}

/** 刪除知識庫項目：ids = ID 陣列；或 source = 整份文件（同一個來源名稱的全部段落）。 */
function handleBotKbDelete(body) {
  botKbBump_();
  return withLock_(function () {
    var sheet = getSheet(SHEET_BOT_KB);
    var data = sheet.getDataRange().getValues();
    var h = data[0];
    var idCol = h.indexOf('ID');
    var srcCol = h.indexOf('Source');
    var ids = {};
    (body.ids || []).forEach(function (x) { ids[String(x)] = true; });
    var source = body.source ? String(body.source) : '';
    var n = 0;
    var gone = [];
    for (var i = data.length - 1; i >= 1; i--) {
      if (ids[String(data[i][idCol])] || (source && String(data[i][srcCol]) === source)) {
        gone.push(Number(data[i][idCol]));
        sheet.deleteRow(i + 1);
        n++;
      }
    }
    if (gone.length) botVecDelete_(gone);
    return { success: true, deleted: n };
  });
}

/** 產生 / 重新產生某個角色（role = cs 客服 / staff 員工助理）的金鑰；舊版共用金鑰會先拆成兩把再各自更新。 */
function handleBotGenKey(body) {
  var role = body.role === 'staff' ? 'staff' : 'cs';
  var p = PropertiesService.getScriptProperties();
  var legacy = p.getProperty(BOT_SECRET_PROP);
  if (legacy) {
    if (!p.getProperty(BOT_CS_SECRET_PROP)) p.setProperty(BOT_CS_SECRET_PROP, legacy);
    if (!p.getProperty(BOT_STAFF_SECRET_PROP)) p.setProperty(BOT_STAFF_SECRET_PROP, legacy);
    p.deleteProperty(BOT_SECRET_PROP);
  }
  var key = botRandomKey_();
  p.setProperty(role === 'staff' ? BOT_STAFF_SECRET_PROP : BOT_CS_SECRET_PROP, key);
  return { success: true, key: key, keyHint: botKeyHint_(role), role: role };
}

function handleBotRevealKey(body) {
  var s = botKey_(body.role === 'staff' ? 'staff' : 'cs');
  if (!s) return { success: false, message: '還沒有產生這把金鑰' };
  return { success: true, key: s };
}

/** 對話列表：依客人分組（最近 N 筆紀錄），含最後一句、是否小編接手中。 */
function handleBotConversations(body) {
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  var groups = {};
  var order = [];
  if (last >= 2) {
    var from = Math.max(2, last - 799);
    sheet.getRange(from, 1, last - from + 1, 8).getValues().forEach(function (r) {
      var id = String(r[3]);
      if (!id) return;
      if (!groups[id]) {
        groups[id] = { id: id, name: '', channel: String(r[2]), count: 0, lastAt: '', lastText: '', lastRole: '', topic: '', sessions: 0, closed: false, inSession: false };
        order.push(id);
      }
      var g = groups[id];
      g.lastAt = String(r[1]);
      if (String(r[5]) === 'reset') {
        // 重新開始 / 關閉聊天室：這一段對話結束（closed = 客人關閉了視窗，目前沒有進行中的對話）
        g.inSession = false;
        g.closed = String(r[6]).indexOf('關閉聊天室') > -1;
        return;
      }
      if (!g.inSession) {
        g.inSession = true;
        g.sessions++;
      }
      g.closed = false;
      g.count++;
      if (r[4]) g.name = String(r[4]);
      g.lastText = String(r[6]).slice(0, 80);
      g.lastRole = String(r[5]);
      if (r[7]) g.topic = String(r[7]);
    });
  }
  var paused = {};
  csPauseList_().forEach(function (p) { paused[p.id] = p; });
  var leads = botLeadMap_();
  var list = order.filter(function (id) { return groups[id].count > 0; }).map(function (id) {
    delete groups[id].inSession;
    return Object.assign(groups[id], { paused: !!paused[id], lead: leads[id] || null });
  });
  list.sort(function (a, b) { return String(b.lastAt).localeCompare(String(a.lastAt)); });
  return { success: true, conversations: list.slice(0, 100), pauses: csPauseList_(), total: Math.max(0, last - 1), max: botGeneral_().logMax };
}

function handleBotThread(body) {
  var id = String(body.userId || '');
  if (!id) return { success: false, message: '缺少客人編號' };
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  var out = [];
  if (last >= 2) {
    sheet.getRange(2, 1, last - 1, 8).getValues().forEach(function (r) {
      if (String(r[3]) === id) out.push({ id: Number(r[0]), time: String(r[1]), channel: String(r[2]), name: String(r[4]), role: String(r[5]), text: String(r[6]), topic: String(r[7]) });
    });
  }
  return { success: true, messages: out.slice(-150), paused: !!botCache_().get('cspause:' + id), lead: botLeadMap_()[id] || null };
}

/** 小編手動發送表單給網站訪客：kind = lead 基本資料 / camera 找相機 / lens 找鏡頭。存成一則「真人」訊息，訪客視窗輪詢到就跳出對應表單。 */
function handleBotSendForm(body) {
  var id = String(body.userId || '');
  var kind = String(body.kind || '');
  if (id.charAt(0) !== 'V') return { success: false, message: '只能發送給網站訪客（LINE 客人沒辦法跳出表單）' };
  if (['lead', 'camera', 'lens'].indexOf(kind) < 0) return { success: false, message: '表單種類不正確' };
  botLogTurns_('web', id, '', [{ role: 'human', text: '[[form:' + kind + ']]' }], '');
  botAckChat_(id, botAlertWho_(body));
  return { success: true };
}

/** 後台直接把某位客人轉真人（接手）：機器人暫停回覆這位客人，小編直接回；不用等客人按「轉真人」。 */
function handleBotTakeover(body) {
  var id = String(body.userId || '');
  if (!/^[UV][0-9a-f]{32}$/.test(id)) return { success: false, message: '客人編號不正確' };
  var pause = botSettings_().pauseMinutes || 30;
  csPause_(id, String(botCacheGet_('csname:' + id) || ''), pause);
  botAckChat_(id, botAlertWho_(body));
  return { success: true, paused: true, minutes: pause, pauses: csPauseList_() };
}

// ---- 網站流量：視窗在每個頁面載入時回報一次、之後每 30 秒回報一次停留 ----
var BOT_VISIT_MAX = 20000;

function csVisit_(id, req) {
  if (!botSettings_().web.trackTraffic) return false; // 後台沒開「網站流量擷取」就不記（舊版視窗或有人亂送也不會寫試算表）
  var visitId = String(req.visitId || '');
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(visitId)) throw new Error('訪客紀錄編號不正確');
  var now = Date.now();
  var key = 'csvr:' + visitId;
  var sheet = getSheet(SHEET_BOT_VISITS);
  var row = Number(botCacheGet_(key) || 0);
  if (row >= 2 && row <= sheet.getLastRow() && String(sheet.getRange(row, 1).getValue()) === visitId) {
    sheet.getRange(row, 5).setValue(String(now));
    return true;
  }
  var rowNum = appendObjectRow(SHEET_BOT_VISITS, { VisitId: visitId, VisitorId: id.slice(1, 13), Date: botNow_().slice(0, 10), StartMs: String(now), LastMs: String(now), Page: botClip_(req.page, 200), Ref: botClip_(req.ref, 200) });
  botCachePut_(key, rowNum, 21600);
  if (sheet.getLastRow() > BOT_VISIT_MAX + 2000) sheet.deleteRows(2, 2000); // 太多就刪最舊的
  return true;
}

/** 流量統計：每天的訪客數 / 瀏覽次數 / 平均停留，最常瀏覽的頁面，最近的訪問。 */
function handleBotVisits(body) {
  var days = botInt_(body.days, 1, 90, 14);
  var from = Utilities.formatDate(new Date(Date.now() - (days - 1) * 86400000), 'GMT+8', 'yyyy-MM-dd');
  var sheet = getSheet(SHEET_BOT_VISITS);
  var last = sheet.getLastRow();
  var byDay = {};
  var pages = {};
  var recent = [];
  var visitors = {};
  var all = { views: 0, secs: 0 };
  if (last >= 2) {
    sheet.getRange(2, 1, last - 1, 7).getValues().forEach(function (r) {
      var date = String(r[2]);
      if (date < from) return;
      var secs = Math.max(0, Math.round((Number(r[4]) - Number(r[3])) / 1000));
      var d = byDay[date] || (byDay[date] = { date: date, views: 0, secs: 0, visitors: {} });
      var vid = String(r[1]);
      d.views++;
      d.secs += secs;
      d.visitors[vid] = true;
      visitors[vid] = true;
      all.views++;
      all.secs += secs;
      var pg = String(r[5] || '/');
      pages[pg] = pages[pg] || { page: pg, views: 0, secs: 0 };
      pages[pg].views++;
      pages[pg].secs += secs;
      recent.push({ start: Number(r[3]), visitor: vid, page: pg, ref: String(r[6] || ''), secs: secs });
    });
  }
  var list = Object.keys(byDay).sort().reverse().map(function (k) {
    var d = byDay[k];
    var n = Object.keys(d.visitors).length;
    return { date: d.date, visitors: n, views: d.views, avgViewSecs: d.views ? Math.round(d.secs / d.views) : 0, avgVisitorSecs: n ? Math.round(d.secs / n) : 0 };
  });
  recent.sort(function (a, b) { return b.start - a.start; });
  return {
    success: true, days: days, daily: list,
    total: { visitors: Object.keys(visitors).length, views: all.views, avgViewSecs: all.views ? Math.round(all.secs / all.views) : 0 },
    pages: Object.keys(pages).map(function (k) { return pages[k]; }).sort(function (a, b) { return b.views - a.views; }).slice(0, 15).map(function (p) { return { page: p.page, views: p.views, avgSecs: Math.round(p.secs / p.views) }; }),
    recent: recent.slice(0, 40).map(function (r) { return { time: Utilities.formatDate(new Date(r.start), 'GMT+8', 'MM-dd HH:mm'), visitor: r.visitor, page: r.page, ref: r.ref, secs: r.secs }; }),
  };
}

/** 小編在後台回覆網站訪客：存成「真人」訊息，訪客視窗輪詢時會看到；LINE 客人請到官方帳號後台回覆。 */
function handleBotHumanReply(body) {
  var id = String(body.userId || '');
  var text = String(body.text || '').trim();
  if (id.charAt(0) !== 'V') return { success: false, message: 'LINE 客人請到 LINE 官方帳號後台（Official Account Manager）回覆；這裡只能回覆網站訪客' };
  if (!text) return { success: false, message: '請輸入回覆內容' };
  botLogTurns_('web', id, '', [{ role: 'human', text: text.slice(0, 1500) }], '');
  // 機器人之後接手時，看得到小編說過什麼
  var m = botGeneral_().memory;
  var list = (botCacheGet_(csHistKey_(id)) || []).concat([{ u: false, t: '（小編）' + text.slice(0, m.chars) }]).slice(-m.turns);
  botCachePut_(csHistKey_(id), list, m.hours * 3600);
  botAckChat_(id, botAlertWho_(body)); // 有人回覆了 → 這位訪客的右下角提醒停止
  return { success: true };
}

function handleBotResume(body) {
  var id = String(body.userId || '');
  csResume_(id);
  botAckChat_(id, botAlertWho_(body)); // 按「恢復機器人」= 已經處理
  return { success: true, pauses: csPauseList_() };
}

// ---- LINE 官方助手通知系統管理員（只在設定的時段推播，避免用光每月推播則數；時段外只在後台右下角提醒）----
var BOT_NOTIFY_EVENTS = [['handoff', '客人按「轉真人」'], ['lead', '客人留下聯繫資料'], ['limit', '流量快到上限 / 已達上限'], ['chat', '有人開始使用機器人（每 N 分鐘彙整一則）']];

/** 通知設定：enabled 總開關；weekday = 週一～五、weekend = 週六日，各有 on / start / end；events 勾選哪些事件要推播。 */
function botNotifyCfg_(raw) {
  raw = (raw === undefined ? botCfg_('notify', {}) : raw) || {};
  var hm = function (v, d) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) ? String(v) : d; };
  var win = function (w, s, e) {
    w = w || {};
    return { on: w.on !== false, start: hm(w.start, s), end: hm(w.end, e) };
  };
  var ev = raw.events || {};
  var events = {};
  BOT_NOTIFY_EVENTS.forEach(function (x) { events[x[0]] = ev[x[0]] !== false; });
  return {
    enabled: raw.enabled !== false,
    weekday: win(raw.weekday, '17:30', '23:00'),
    weekend: win(raw.weekend, '08:00', '23:00'),
    events: events,
    chatEvery: botInt_(raw.chatEvery, 5, 720, 30),
  };
}

/** 這個時間點在不在通知時段內（台灣時間；週六、週日用 weekend 設定）。 */
function botNotifyInWindow_(n, at) {
  var d = at || new Date();
  var u = Number(Utilities.formatDate(d, 'GMT+8', 'u')); // 1 = 週一 … 7 = 週日
  var w = u >= 6 ? n.weekend : n.weekday;
  if (!w.on) return false;
  var t = Utilities.formatDate(d, 'GMT+8', 'HH:mm');
  return w.start <= w.end ? t >= w.start && t < w.end : t >= w.start || t < w.end;
}

/** 要收到通知的人：已開通、還在追蹤官方帳號、而且綁定的網站帳號是系統管理員的員工助理成員。 */
function botAdminTargets_() {
  if (typeof botMemberRows_ !== 'function') return [];
  var admins = {};
  sheetToObjects(SHEET_USERS).rows.forEach(function (u) { if (u['Role'] === 'admin') admins[String(u['Username'])] = true; });
  return botMemberRows_()
    .filter(function (m) {
      var following = !(m['IsFollowing'] === false || String(m['IsFollowing']).toUpperCase() === 'FALSE');
      return m['Status'] === BOT_STAFF_STATUS.ACTIVE && following && admins[String(m['LinkedUsername'] || '')] && /^U[0-9a-f]{32}$/.test(String(m['LineUserId']));
    })
    .map(function (m) { return String(m['LineUserId']); })
    .slice(0, 20);
}

/** 實際推播（透過機器人伺服器 /api/push，用員工助理的官方帳號）。force = 不管時段與勾選（測試用）。回傳 { sent, why }。 */
function botAdminLine_(kind, text, force) {
  try {
    var n = botNotifyCfg_();
    if (!force) {
      if (!n.enabled) return { sent: false, why: '通知沒有開啟' };
      if (!n.events[kind]) return { sent: false, why: '這類事件沒有勾選' };
      if (!botNotifyInWindow_(n, new Date())) return { sent: false, why: '不在通知時段內' };
    }
    var url = botGeneral_().botUrl;
    var secret = botKey_('staff');
    if (!url || !secret) return { sent: false, why: '還沒有設定機器人網址或員工助理金鑰' };
    var targets = botAdminTargets_();
    if (!targets.length) return { sent: false, why: '沒有可通知的管理員：請到「員工助理」成員，把管理員的 LINE 開通並綁定他的網站帳號' };
    var res = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/api/push', {
      method: 'post', contentType: 'application/json', headers: { 'x-bot-secret': secret }, muteHttpExceptions: true,
      payload: JSON.stringify({ alert: String(text).slice(0, 900), targets: targets }),
    });
    var code = res.getResponseCode();
    return code >= 200 && code < 300 ? { sent: true, targets: targets.length } : { sent: false, why: '機器人伺服器回應 ' + code + '（可能還沒重新部署 linebot）' };
  } catch (e) {
    return { sent: false, why: String(e && e.message ? e.message : e).slice(0, 120) };
  }
}

/** 「有人使用機器人」：每 chatEvery 分鐘最多推一則，期間其他人合併計數。 */
function botNotifyChat_(channel, name, firstText) {
  var n = botNotifyCfg_();
  if (!n.enabled || !n.events.chat) return;
  var held = Number(botCacheGet_('csadm:cnt') || 0);
  if (botCache_().get('csadm:chat')) {
    botCachePut_('csadm:cnt', held + 1, n.chatEvery * 60 + 600);
    return;
  }
  var total = held + 1;
  var who = name || (channel === 'web' ? '網站訪客' : 'LINE 客人');
  var r = botAdminLine_('chat', '💬 有人正在使用機器人：' + who + (total > 1 ? '（這段時間共 ' + total + ' 位）' : '') + '\n客人說：' + String(firstText || '').slice(0, 100) + '\n想親自回覆請到「BOT 設定 → 對話與小編接手」。');
  if (r.sent) {
    botCacheRemove_(['csadm:cnt']);
    botCachePut_('csadm:chat', 1, n.chatEvery * 60);
  } else {
    botCachePut_('csadm:cnt', held + 1, n.chatEvery * 60 + 600);
  }
}

function handleBotNotifyTest(body) {
  var r = botAdminLine_('handoff', '✅ 這是 AOI 系統的測試通知（' + botNow_() + '）。收到這則代表「LINE 通知管理員」設定正確。', true);
  return r.sent ? { success: true, targets: r.targets } : { success: false, message: r.why };
}

// ---- 待回覆提醒：每頁右下角持續跳通知，直到有人回覆 / 處理 ----
// 通知來源 = 首頁備忘錄裡的機器人通知（客人找真人 csHandoff、新的聯繫名單 csLead）；備忘錄的 AckAt 有值 = 已經有人處理，不再提醒。
// 網站訪客：小編在「BOT 設定」回覆（botHumanReply）或按「恢復機器人」就自動停止；LINE 客人是在 LINE 官方帳號後台回覆，系統看不到，所以由同事按「我已處理」。
var BOT_ALERT_TYPES = ['csHandoff', 'csLead', 'csChat', 'csLimit'];

function botAlertWho_(body) {
  var u = (body && body._user) || {};
  return String(u.displayName || u.username || '');
}

function botAlertsBust_() {
  botCacheRemove_(['botalerts']);
}

/** 還沒有人處理的通知（同一位客人同一種通知只留最新一則）；快取 20 秒，有新通知 / 有人處理時立刻清掉。沒有建立時間的舊通知不提醒，避免上線當天一次跳出一堆。 */
function botAlertsPending_() {
  var cached = botCacheGet_('botalerts');
  if (cached) return cached;
  var latest = {};
  sheetToObjects(SHEET_MEMOS).rows.forEach(function (r) {
    var type = String(r['LinkType'] || '');
    var at = Number(r['CreatedAt']) || 0;
    if (BOT_ALERT_TYPES.indexOf(type) < 0 || r['AckAt'] || !at) return;
    var id = String(r['LinkId'] || '');
    var key = type + ':' + id;
    if (latest[key] && latest[key].at > at) return;
    latest[key] = { type: type, id: id, channel: id.charAt(0) === 'V' ? 'web' : 'line', title: String(r['Title'] || ''), content: String(r['Content'] || '').slice(0, 400), at: at };
  });
  var list = Object.keys(latest).map(function (k) { return latest[k]; }).sort(function (a, b) { return a.at - b.at; }).slice(-30);
  botCachePut_('botalerts', list, 20);
  return list;
}

/** 把某位客人的通知標成「已有人處理」。type 空白 = 全部種類。回傳處理了幾則。 */
function botAlertAck_(type, id, who) {
  if (!id) return 0;
  var n = 0;
  withLock_(function () {
    sheetToObjects(SHEET_MEMOS).rows.forEach(function (r, i) {
      var t = String(r['LinkType'] || '');
      if (BOT_ALERT_TYPES.indexOf(t) < 0 || r['AckAt'] || String(r['LinkId'] || '') !== id || (type && t !== type)) return;
      updateRowFields(SHEET_MEMOS, i + 2, { AckBy: who || '', AckAt: Date.now() });
      n++;
    });
  });
  if (n) botAlertsBust_();
  return n;
}

/** 這位客人的「找真人」與「有人使用機器人」通知都算處理了（聯繫名單通知不受影響）。 */
function botAckChat_(id, who) {
  botAlertAck_('csHandoff', id, who);
  botAlertAck_('csChat', id, who);
}

function botAlertCanAck_(body) {
  var a = accessFor_(body);
  return !!(a.isAdmin || a.blocks.bot === 'edit');
}

function handleBotAlerts(body) {
  return { success: true, alerts: botAlertsPending_(), canAck: botAlertCanAck_(body), now: Date.now() };
}

function handleBotAlertAck(body) {
  botAlertAck_(String(body.type || ''), String(body.id || ''), botAlertWho_(body));
  return { success: true, alerts: botAlertsPending_(), canAck: true, now: Date.now() };
}

/** 後台「測試聊天」用：簽一個 5 分鐘有效的權杖給 linebot（用 Bot 金鑰簽，瀏覽器看不到金鑰）。 */
function handleBotTestToken(body) {
  return botTestSign_(body._user.username);
}

/** 測試聊天的權杖（後台測試聊天、botCsTest 共用）：用客服金鑰簽 5 分鐘有效；測試編號依帳號固定，兩邊是同一段測試對話。 */
function botTestSign_(username) {
  var secret = botKey_('cs');
  if (!secret) return { success: false, message: '請先產生客服機器人的金鑰' };
  var url = botGeneral_().botUrl;
  if (!url) return { success: false, message: '請先填「機器人網址」（Vercel 專案網址）' };
  var ts = String(Date.now());
  var sig = Utilities.computeHmacSha256Signature(ts, secret).map(function (b) { return ('0' + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join('');
  return { success: true, url: url, ts: ts, sig: sig, testId: 'T' + sha256('t:' + username).slice(0, 32) };
}

/**
 * 用 API 測試對外客服（同事自己的 Muse 投稿畫面「測試」分頁用）：系統在伺服器端轉給機器人的測試聊天（/api/test），
 * 流程跟官網客人一模一樣（只用對外〔cs〕的知識），但不通知同事、不留對話紀錄。呼叫端只跟系統 API 溝通、拿不到權杖。
 */
function handleBotCsTest(body) {
  var reset = body.reset === true;
  var text = String(body.text || '').trim();
  if (!reset && !text) return { success: false, message: '請輸入要問客服的問題' };
  var t = botTestSign_(body._user.username);
  if (!t.success) return { success: false, message: '對外客服還沒連線（' + t.message + '），請洽系統管理員' };
  var payload = { ts: t.ts, sig: t.sig, testId: t.testId };
  if (reset) payload.reset = true;
  else payload.text = text;
  var res;
  try {
    res = UrlFetchApp.fetch(t.url.replace(/\/+$/, '') + '/api/test', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(payload) });
  } catch (e) {
    return { success: false, message: '連不上機器人伺服器，請稍後再試' };
  }
  var json = {};
  try {
    json = JSON.parse(res.getContentText() || '{}');
  } catch (e) {
    return { success: false, message: '機器人伺服器回應格式錯誤（' + res.getResponseCode() + '）' };
  }
  if (res.getResponseCode() !== 200) return { success: false, message: json.error || '機器人伺服器錯誤（' + res.getResponseCode() + '）' };
  if (reset) return { success: true, reset: true };
  return { success: true, reply: json.reply || '', choices: json.choices || [], handoff: json.handoff === undefined ? null : json.handoff };
}

/**
 * 清除對話資料（只有系統管理員）：
 *   history 所有客人的短期記憶（最近對話）、pauses 小編接手中全部恢復、memos 首頁「客人找真人」通知（none / done / all，這裡 done = all）、
 *   messages 對話紀錄（all 全部 / 指定客人編號）。先回報筆數（dryRun）再真的清除。
 */
function handleBotClear(body) {
  var opts = body.options || {};
  var result = { messages: 0, memos: 0, pauses: csPauseList_().length };
  var sheet = getSheet(SHEET_BOT_MSG);
  var data = sheet.getDataRange().getValues();
  var target = String(opts.target || '');
  var delRows = [];
  if (opts.messages) {
    for (var i = 1; i < data.length; i++) if (!target || String(data[i][3]) === target) delRows.push(i + 1);
  }
  result.messages = delRows.length;
  var memoSheet = getSheet(SHEET_MEMOS);
  var memoRows = [];
  if (opts.memos) {
    var md = memoSheet.getDataRange().getValues();
    var lt = md[0].indexOf('LinkType');
    var li = md[0].indexOf('LinkId');
    for (var j = 1; j < md.length; j++) if (lt > -1 && md[j][lt] === 'csHandoff' && (!target || String(md[j][li]) === target)) memoRows.push(j + 1);
  }
  result.memos = memoRows.length;
  if (body.dryRun) return { success: true, dryRun: true, counts: result };
  return withLock_(function () {
    for (var a = delRows.length - 1; a >= 0; a--) sheet.deleteRow(delRows[a]);
    for (var b = memoRows.length - 1; b >= 0; b--) memoSheet.deleteRow(memoRows[b]);
    if (memoRows.length) botAlertsBust_();
    if (opts.history) {
      if (target) botCacheRemove_([csHistKey_(target)]);
      else PropertiesService.getScriptProperties().setProperty(BOT_GEN_PROP, String(botHistGen_() + 1));
    }
    if (opts.pauses) {
      if (target) csResume_(target);
      else {
        csPauseList_().forEach(function (p) { csResume_(p.id); });
      }
    }
    return { success: true, counts: result };
  });
}

/** setup 時順便做的事：BotConfig 預設的公司名稱。 */
function botSetup_(log) {
  var g = botCfg_('general', null);
  if (!g) {
    botCfgSet_('general', { replyDelay: 2, botUrl: '', brand: '鑫堡股份有限公司' });
    if (log) log.push('BOT 設定：已建立預設設定（請到「BOT 設定」頁完成 AI、知識庫與 LINE 設定）');
  }
}

// ============================================================
// ===== 以下來自 BotStaff.gs =====
// ============================================================
/**
 * ============================================================
 * BotStaff.gs - BOT 設定：員工助理（選用模組，需要 Bot.gs 一起貼上）
 * ------------------------------------------------------------
 * 員工在 LINE（員工助理官方帳號）或網站右下角的「智能助理」用聊天查資料、交代事情：
 *   「今天要追蹤哪些客戶？」「甲公司的聯絡人電話」「進行中的案件」「記一筆：今天電話聯繫乙公司，下週三再追蹤」
 * - 員工加官方帳號好友 → BotMembers 新增一列（待開通、沒有任何權限），首頁備忘錄通知有「BOT 設定」權限的人；
 *   在「BOT 設定 → 員工助理」開通並設定權限（跟網站帳號同一套：編輯者 / 查看 / 特定各功能區塊查看或編輯），可綁定網站帳號。
 * - 查詢只能用 BOT_STAFF_CALLS 這些動作，資料依這個人的權限過濾；
 *   新增 / 修改只能用 BOT_STAFF_WRITES 這些（白名單），AI 只能「提出」→ 暫存 15 分鐘 → 本人按「確認」才寫入；不能刪除。
 * - 網站智能助理（右下角）：同一個機器人，用登入帳號本人的權限（W 開頭的暫時編號，登入驗證過的 10 分鐘內有效）。
 * ============================================================
 */

var SHEET_BOT_MEMBERS = 'BotMembers';
var SHEET_BOT_MEMORY = 'BotMemory';
var SHEET_BOT_CARDS = 'BotCards';

var BOT_STAFF_CALLS = ['me', 'overview', 'customers', 'customer', 'followups', 'cases', 'case', 'products', 'product', 'priceHistory', 'inquiryDraft', 'logs', 'memos', 'calendar', 'todos', 'calcCatalog', 'kbChunks', 'kbVectors', 'copyPosts', 'copyStyle', 'cards'];
var BOT_STAFF_STATUS = { PENDING: '待開通', ACTIVE: '已開通', OFF: '停用' };
var BOT_PENDING_SECONDS = 900;
var BOT_CASE_STATUSES = ['需求單已發出', '評估單已發出', '已結案'];
var BOT_MEMORY_CATEGORIES = ['稱呼與職務', '負責的工作', '工作習慣', '回覆偏好', '客戶與專案', '產品與規格', '公司規定', '其他'];

function botStaffSchema_() {
  return {
    schema: {
      BotMembers: ['LineUserId', 'DisplayName', 'PictureUrl', 'Status', 'Role', 'Perms', 'LinkedUsername', 'Note', 'PushDaily', 'IsFollowing', 'FollowedAt', 'LastSeenAt', 'ApprovedBy', 'ApprovedAt'],
      BotMemory: ['ID', 'Scope', 'Owner', 'Category', 'Content', 'Importance', 'UpdatedAt'],
      BotCards: ['ID', 'Owner', 'Time', 'Status', 'Batch', 'Name', 'Title', 'Company', 'Phone', 'CompanyPhone', 'Fax', 'Email', 'Address', 'TaxId', 'Website', 'Note', 'Confidence', 'Result'],
    },
    text: { BotMembers: ['LineUserId'], BotMemory: ['Owner'], BotCards: ['Owner', 'Time', 'Phone', 'CompanyPhone', 'Fax', 'TaxId'] },
  };
}

function botStaffPerms_() {
  return {
    botGetStaff: ['bot', 'r'], botMemoryList: ['bot', 'r'],
    botSaveStaff: ['bot', 'w'], botMemberSave: ['bot', 'w'], botMemorySave: ['bot', 'w'], botPushNow: ['bot', 'w'],
    botMemberRemove: ['bot', 'd'], botMemoryDelete: ['bot', 'd'],
    botAssistInfo: ['*', 'r'], botAssist: ['*', 'w'],
  };
}

function botStaffRoutes_() {
  return {
    botGetStaff: { auth: true, fn: handleBotGetStaff },
    botSaveStaff: { auth: true, fn: handleBotSaveStaff },
    botMemberSave: { auth: true, fn: handleBotMemberSave },
    botMemberRemove: { auth: true, fn: handleBotMemberRemove },
    botMemorySave: { auth: true, fn: handleBotMemorySave },
    botMemoryDelete: { auth: true, fn: handleBotMemoryDelete },
    botPushNow: { auth: true, fn: handleBotPushNow },
    botAssistInfo: { auth: true, fn: handleBotAssistInfo },
    botAssist: { auth: true, fn: handleBotAssist },
  };
}

// ------------------------------------------------------------
// 設定
// ------------------------------------------------------------
function botStaffCfg_() {
  var c = botCfg_('staff', {}) || {};
  var m = c.memory || {};
  var push = c.push || {};
  return {
    enabled: c.enabled === true,
    welcome: String(c.welcome || ''),
    pendingText: String(c.pendingText || ''),
    prompt: String(c.prompt || ''),
    webEnabled: c.webEnabled !== false,
    push: { enabled: push.enabled === true, hour: botInt_(push.hour, 0, 23, 8), last: String(push.last || '') },
    // 助理能存取資料的上限：實際權限 = 成員（帳號）權限與這裡的上限取較小者
    ceiling: botStaffCeiling_(c.ceiling),
    // 助理可以提出的寫入動作（沒設定 = 全部）
    writes: botStaffWrites_(c.writes),
    // 助理永遠看不到產品底價與供應商（就算成員有產品權限）
    hidePrice: c.hidePrice === true,
    // 助理做的事都記在備忘錄（只有有「BOT 設定」權限的人看得到，只有系統管理員能改 / 刪）
    audit: { enabled: (c.audit || {}).enabled !== false, reads: (c.audit || {}).reads !== false },
    memory: {
      enabled: m.enabled !== false,
      maxItems: botInt_(m.maxItems, 5, 100, 30),
      confirm: m.confirm !== false, // 在 LINE 說「記住」要先按確認
      canShared: m.canShared === true, // 一般員工也可以新增 / 修改全公司的記憶
      auto: m.auto === true,
      autoEvery: botInt_(m.autoEvery, 2, 30, 6),
    },
  };
}

var BOT_STAFF_CEILING_BLOCKS = ['products', 'cases', 'customers'];

function botStaffCeiling_(c) {
  c = c || {};
  var out = {};
  BOT_STAFF_CEILING_BLOCKS.forEach(function (b) {
    out[b] = c[b] === 'none' || c[b] === 'view' ? c[b] : 'edit';
  });
  return out;
}

function botStaffWrites_(list) {
  var all = Object.keys(BOT_STAFF_WRITES);
  if (!Array.isArray(list)) return all;
  return all.filter(function (k) { return list.indexOf(k) > -1; });
}

/** 把帳號權限壓到管理員設定的上限以下（none < view < edit）。 */
function botCapAccess_(access) {
  var rank = { none: 0, view: 1, edit: 2 };
  var ceiling = botStaffCfg_().ceiling;
  BOT_STAFF_CEILING_BLOCKS.forEach(function (b) {
    if ((rank[access.blocks[b]] || 0) > rank[ceiling[b]]) access.blocks[b] = ceiling[b];
  });
  return access;
}

// ------------------------------------------------------------
// 成員與權限
// ------------------------------------------------------------
function botWebId_(username) {
  return 'W' + sha256('web:' + username).slice(0, 32);
}

function botMemberRows_() {
  return sheetToObjects(SHEET_BOT_MEMBERS).rows.map(function (r, i) {
    return Object.assign({ RowIndex: i + 2 }, r);
  });
}

function botMemberFind_(id) {
  var rows = botMemberRows_();
  for (var i = 0; i < rows.length; i++) if (String(rows[i]['LineUserId']) === id) return rows[i];
  return null;
}

/** 成員的權限（等級同網站帳號）：editor / viewer / limited；機器人沒有刪除功能，所以沒有系統管理員。 */
function botMemberAccess_(m, linkedUser) {
  var role = String(m['Role'] || '');
  if (role === 'admin') role = 'editor';
  if (role !== 'editor' && role !== 'viewer' && role !== 'limited') role = 'viewer';
  var a = accessOf_({ Role: role, Perms: m['Perms'] });
  a.canDelete = !!(linkedUser && accessOf_(linkedUser).canDelete); // 刪除只有「綁定的網站帳號本來就能刪除」的人（系統管理員）；沒綁定帳號就不能刪
  a.isAdmin = false;
  return botCapAccess_(a);
}

/** 這個編號（U 開頭 = LINE 成員；W 開頭 = 網站登入帳號）能做什麼；ok = 已開通可以用。 */
function botStaffCtx_(id) {
  var cfg = botStaffCfg_();
  if (id.charAt(0) === 'W') {
    var uname = botCacheGet_('webid:' + id);
    var u = uname ? findUserRow_(uname) : null;
    if (!u) return { ok: false, status: '未登入', problem: '網站登入已逾期，請重新整理頁面再試', id: id, web: true };
    var a = botCapAccess_(accessOf_(u));
    a.canDelete = !!accessOf_(u).canDelete;
    a.isAdmin = false;
    return { ok: cfg.enabled && cfg.webEnabled, status: '已開通', problem: !cfg.enabled ? '員工助理還沒啟用' : !cfg.webEnabled ? '網站智能助理沒有開放' : '', id: id, web: true, name: String(u['DisplayName'] || u['Username']), username: String(u['Username']), access: a, ownerKey: String(u['Username']) };
  }
  var m = botMemberFind_(id);
  if (!m) return { ok: false, status: '未登記', problem: '', id: id, web: false };
  var linked = String(m['LinkedUsername'] || '');
  var lu = linked ? findUserRow_(linked) : null;
  var access = botMemberAccess_(m, lu);
  return {
    ok: cfg.enabled && m['Status'] === BOT_STAFF_STATUS.ACTIVE,
    status: String(m['Status'] || BOT_STAFF_STATUS.PENDING),
    problem: !cfg.enabled ? '員工助理還沒啟用' : '',
    id: id,
    web: false,
    name: String(m['DisplayName'] || (lu && lu['DisplayName']) || ''),
    username: lu ? String(lu['Username']) : '',
    access: access,
    ownerKey: lu ? String(lu['Username']) : id,
    member: m,
  };
}

function botLevel_(ctx, block) {
  return (ctx.access && ctx.access.blocks[block]) || 'none';
}

function botNeed_(ctx, block, level) {
  var lv = botLevel_(ctx, block);
  var label = (PERM_BLOCKS.filter(function (b) { return b.key === block; })[0] || {}).label || block;
  label = label.replace(/（.*$/, '');
  if (lv === 'none' || (level === 'edit' && lv !== 'edit')) throw new Error(level === 'edit' ? '你沒有「' + label + '」的編輯權限' : '你沒有「' + label + '」的查看權限');
}

/** 員工在 LINE 加好友 / 傳訊息：登記成員（待開通），第一次出現時用備忘錄通知有「BOT 設定」權限的人。 */
function botMemberTouch_(id, profile) {
  var m = botMemberFind_(id);
  var now = botNow_();
  if (m) {
    var patch = {};
    if (profile.displayName && profile.displayName !== m['DisplayName']) patch.DisplayName = botClip_(profile.displayName, 60);
    if (profile.pictureUrl && profile.pictureUrl !== m['PictureUrl']) patch.PictureUrl = String(profile.pictureUrl).slice(0, 300);
    var last = String(m['LastSeenAt'] || '');
    // 最後使用時間約 10 分鐘更新一次，避免每則訊息都寫試算表
    if (!last || Date.now() - new Date(last.replace(' ', 'T') + '+08:00').getTime() > 600000) patch.LastSeenAt = now;
    if (m['IsFollowing'] === false) patch.IsFollowing = true;
    if (Object.keys(patch).length) updateRowFields(SHEET_BOT_MEMBERS, m.RowIndex, patch);
    return { row: m, isNew: false };
  }
  appendObjectRow(SHEET_BOT_MEMBERS, { LineUserId: id, DisplayName: botClip_(profile.displayName, 60), PictureUrl: String(profile.pictureUrl || '').slice(0, 300), Status: BOT_STAFF_STATUS.PENDING, Role: 'viewer', Perms: '', LinkedUsername: '', Note: '', PushDaily: false, IsFollowing: true, FollowedAt: now, LastSeenAt: now });
  var today = todayStr();
  appendObjectRow(SHEET_MEMOS, {
    Owner: 'SYSTEM',
    OwnerName: '員工助理',
    Title: '🤖 新的 LINE 員工助理成員等待開通：' + (profile.displayName || id.slice(0, 8)),
    Content: '有人加了員工助理官方帳號（' + (profile.displayName || '名稱未知') + '）。到「BOT 設定 → 員工助理」確認是同事後開通並設定權限；不認識的人設為「停用」或移除。',
    Shared: '是',
    CreatedDate: today,
    LastUpdated: today,
    LinkType: 'botMember',
    LinkId: id,
    NeedBlock: 'bot',
  });
  return { row: botMemberFind_(id), isNew: true };
}

// ------------------------------------------------------------
// 短期記憶 / 待確認
// ------------------------------------------------------------
function botStaffHistKey_(id) {
  var gen = botHistGen_();
  return 'lineh:' + (gen ? gen + ':' : '') + id;
}

function botStaffRemember_(id, turns) {
  var m = botGeneral_().memory;
  var add = (Array.isArray(turns) ? turns : [])
    .map(function (x) { return { u: !!(x && x.u === true), t: String((x && x.t) || '').trim().slice(0, m.chars) }; })
    .filter(function (x) { return x.t; });
  var list = (botCacheGet_(botStaffHistKey_(id)) || []).concat(add).slice(-m.turns);
  botCachePut_(botStaffHistKey_(id), list, m.hours * 3600);
  return list.length;
}

function botPendingGet_(id) {
  var p = botCacheGet_('linep:' + id);
  return p && p.ops ? p : null;
}

// ------------------------------------------------------------
// 給 linebot 的操作（Bot 金鑰）
// ------------------------------------------------------------
var BOT_AUDIT_ICON = { read: '🔎', stage: '📝', write: '✅', delete: '🗑️', cancel: '↩️', denied: '⛔', info: '•' };
var BOT_AUDIT_MAX = 40000;
var BOT_AUDIT_SKIP = ['me', 'kbChunks', 'kbVectors', 'calcCatalog'];
var BOT_AUDIT_LABEL = { customers: '客戶', customer: '客戶詳情', followups: '追蹤清單', cases: '案件', 'case': '案件詳情', products: '產品', product: '產品詳情', priceHistory: '報價紀錄', inquiryDraft: '詢價信草稿', logs: '聯繫紀錄', memos: '備忘錄', calendar: '行事曆', todos: '工作清單', overview: '今日總覽', copyPosts: '文案', copyStyle: '文案風格', cards: '名片收件匣' };

/**
 * 助理做的任何事，都記在「備忘錄」讓有「BOT 設定」權限的人檢查：每位成員每天一則（時間先後、持續追加）。
 * 查詢、提出修改、確認寫入、刪除、取消、被擋下的都記；只有系統管理員能改 / 刪這些備忘錄。記錄失敗不影響助理。
 */
function botAudit_(ctx, kind, line) {
  try {
    var cfg = botStaffCfg_().audit;
    if (!cfg.enabled || (kind === 'read' && !cfg.reads)) return;
    var key = String(ctx.ownerKey || ctx.id || '');
    if (!key) return;
    var today = todayStr();
    var linkId = key + '|' + today;
    var who = (ctx.name || key.slice(0, 8)) + (ctx.username && ctx.username !== ctx.name ? '／' + ctx.username : '');
    var entry = botNow_().slice(11, 16) + ' ' + (BOT_AUDIT_ICON[kind] || '•') + ' ' + String(line || '').replace(/\s+/g, ' ').slice(0, 400);
    var rows = sheetToObjects(SHEET_MEMOS).rows;
    var found = 0;
    rows.forEach(function (r, i) { if (r['LinkType'] === 'staffAudit' && r['LinkId'] === linkId) found = i + 2; });
    if (found) {
      var old = String(rows[found - 2]['Content'] || '');
      if (old.length + entry.length + 1 < BOT_AUDIT_MAX) {
        updateRowFields(SHEET_MEMOS, found, { Content: old + '\n' + entry, LastUpdated: today });
        return;
      }
      linkId = linkId + '#' + (rows.filter(function (r) { return r['LinkType'] === 'staffAudit' && String(r['LinkId']).indexOf(key + '|' + today) === 0; }).length + 1);
    }
    appendObjectRow(SHEET_MEMOS, {
      Owner: 'SYSTEM',
      OwnerName: '員工助理',
      Title: '🤖 助理紀錄 ' + today + '｜' + who + (ctx.web ? '（網站）' : '（LINE）') + (found ? '（續）' : ''),
      Content: entry,
      Shared: '是',
      CreatedDate: today,
      LastUpdated: today,
      LinkType: 'staffAudit',
      LinkId: linkId,
      NeedBlock: 'bot',
    });
  } catch (e) {
    Logger.log('助理紀錄失敗：' + e.message);
  }
}

function botAuditParams_(params) {
  var out = [];
  Object.keys(params || {}).forEach(function (k) {
    var v = params[k];
    if (k === 'limit' || v === '' || v == null || typeof v === 'object') return;
    out.push(k + '=' + String(v).slice(0, 40));
  });
  return out.join('、').slice(0, 120);
}

function botStaffOp_(op, id, body) {
  if (id.charAt(0) !== 'U' && id.charAt(0) !== 'W') throw new Error('使用者編號格式錯誤');
  if (op === 'start') return botStaffStart_(id, body);
  if (op === 'call') return botStaffCall_(botStaffCtx_(id), String(body.call || ''), body.params || {});
  if (op === 'stage') {
    var sctx = botStaffCtx_(id);
    try {
      var staged = botStage_(id, body);
      botAudit_(sctx, 'stage', '提出修改，等本人確認：' + String(staged.summary).replace(/\n/g, '；'));
      return staged;
    } catch (e) {
      botAudit_(sctx, 'denied', '提出修改被擋：' + e.message);
      throw e;
    }
  }
  if (op === 'commit') return botCommit_(id, body);
  if (op === 'cancel') {
    var hadPending = botPendingGet_(id);
    botCacheRemove_(['linep:' + id]);
    if (hadPending) botAudit_(botStaffCtx_(id), 'cancel', '取消待確認的修改：' + String(hadPending.summary).replace(/\n/g, '；'));
    return true;
  }
  if (op === 'audit') return botStaffAuditOp_(id, body);
  if (op === 'cards') return botStaffCardsOp_(id, body);
  if (op === 'remember') return botStaffRemember_(id, body.turns);
  if (op === 'forget') {
    botCacheRemove_([botStaffHistKey_(id)]);
    return true;
  }
  if (op === 'unfollow') {
    var m = id.charAt(0) === 'U' ? botMemberFind_(id) : null;
    if (m) updateRowFields(SHEET_BOT_MEMBERS, m.RowIndex, { IsFollowing: false });
    return true;
  }
  if (op === 'memory') {
    var ctx = botStaffCtx_(id);
    if (!botStaffCfg_().memory.enabled) throw new Error('長期記憶沒有開啟');
    var mres = withLock_(function () { return botMemoryWrite_(ctx, body.data || {}); });
    var md = body.data || {};
    botAudit_(ctx, md.mode === 'delete' ? 'delete' : 'write', '長期記憶 ' + (md.mode === 'delete' ? '刪除 #' + md.id : '新增 / 修改：' + String(md.content || '').slice(0, 80)));
    return mres;
  }
  throw new Error('未知的 Bot 操作：' + op);
}

/** 機器人伺服器回報它自己做的事（例如搜尋知識庫、選型計算），記進助理紀錄。 */
function botStaffAuditOp_(id, body) {
  var ctx = botStaffCtx_(id);
  if (!ctx.ok) return false;
  var kind = ['read', 'write', 'info'].indexOf(body.kind) > -1 ? body.kind : 'info';
  botAudit_(ctx, kind, String(body.text || '').slice(0, 300));
  return true;
}

function botStaffStart_(id, body) {
  var cfg = botStaffCfg_();
  var prof = { displayName: botClip_(body.displayName, 60), pictureUrl: String(body.pictureUrl || '') };
  var isNew = false;
  if (id.charAt(0) === 'U') isNew = botMemberTouch_(id, prof).isNew;
  var ctx = botStaffCtx_(id);
  var ais = botAiList_('staff');
  var base = {
    status: ctx.status,
    allowed: !!ctx.ok,
    problem: ctx.problem || '',
    isNew: isNew,
    name: ctx.name || prof.displayName || '',
    appName: csBrand_(),
    channel: id.charAt(0) === 'W' ? 'web' : 'line',
    replyDelay: botGeneral_().replyDelay,
    texts: {
      welcome: cfg.welcome || '👋 您好，我是' + csBrand_() + '的員工助理。',
      pending: cfg.pendingText || '👋 您好！你的帳號還在等待管理員開通，開通後就可以用我查詢客戶、案件與行程囉。',
    },
  };
  if (!ctx.ok) return base;
  var blocks = ctx.access.blocks;
  var mem = cfg.memory;
  var pending = botPendingGet_(id);
  return Object.assign(base, {
    userId: id,
    linked: !!ctx.username,
    username: ctx.username || '',
    blocks: blocks,
    prompt: cfg.prompt,
    ai: ais.length ? ais[0] : null,
    aiFallback: ais.slice(1),
    search: botSearchCfg_(),
    embedAi: botEmbedCfg_(),
    kbVer: botKbVer_(),
    history: botCacheGet_(botStaffHistKey_(id)) || [],
    writable: botWritableOps_(ctx),
    pending: pending ? pending.summary : '',
    today: todayStr(),
    memory: {
      enabled: mem.enabled,
      maxItems: mem.maxItems,
      confirm: mem.confirm,
      canShared: mem.canShared || blocksCanShare_(ctx),
      categories: BOT_MEMORY_CATEGORIES,
      items: mem.enabled ? botMemoryFor_(ctx) : [],
    },
  });
}

function blocksCanShare_(ctx) {
  return botLevel_(ctx, 'bot') === 'edit';
}

// ------------------------------------------------------------
// 查詢（依權限過濾）
// ------------------------------------------------------------
function botTrimRow_(obj, keys, noteLimit) {
  var out = {};
  keys.forEach(function (k) {
    var v = obj[k];
    if (v === '' || v === null || v === undefined) return;
    out[k] = typeof v === 'string' && v.length > noteLimit ? v.slice(0, noteLimit) + '…' : v;
  });
  return out;
}

var BOT_CUSTOMER_KEYS = ['CompanyName', 'CustomerType', 'Level', 'Contact', 'Phone', 'CompanyPhone', 'Email', 'Address', 'TaxId', 'Website', 'Category', 'Urgency', 'NextFollowUpDate', 'NextFollowUpTime', 'NextFollowUpNote', 'Notes', 'HasTransacted', 'LastTransactionDate'];
var BOT_CASE_KEYS = ['CaseID', 'CustomerName', 'EndCustomerName', 'ProjectContact', 'ContactPhone', 'Status', 'Urgency', 'Salesperson', 'FAE', 'ProductApplication', 'TestObject', 'SoftwareName', 'CreatedDate', 'RequirementDetails', 'EvaluationResult'];
var BOT_PRODUCT_KEYS = ['InternalModel', 'SupplierModel', 'Brand', 'Category', 'Interface', 'Resolution', 'PixelSize', 'SensorSize', 'FPS', 'Mount', 'FocalLength', 'Magnification', 'WD', 'DOF', 'FocusWD', 'EffectivePixels', 'Notes'];

/** 用內部型號（不分大小寫）或供應商型號找產品；找不到回傳 near（名稱相近的）。 */
function botFindProduct_(model) {
  var key = String(model || '').trim().toLowerCase();
  var rows = readProductsLite_().rows;
  var found = null;
  var idx = 0;
  if (key) {
    for (var i = 0; i < rows.length && !found; i++) if (String(rows[i]['InternalModel']).trim().toLowerCase() === key) { found = rows[i]; idx = i + 2; }
    for (var j = 0; j < rows.length && !found; j++) if (String(rows[j]['SupplierModel']).trim().toLowerCase() === key) { found = rows[j]; idx = j + 2; }
  }
  var near = [];
  if (!found && key) near = rows.filter(function (r) { return String(r['InternalModel'] + ' ' + r['SupplierModel']).toLowerCase().indexOf(key) > -1; }).slice(0, 5).map(function (r) { return r['InternalModel'] || r['SupplierModel']; });
  return { obj: found, row: idx, near: near };
}

/** 用日期 + 價格找出唯一一筆報價紀錄（刪除用）；找不到或有好幾筆都丟錯誤。 */
function botPriceMatch_(model, date, price) {
  var pf = botFindProduct_(model);
  var m = pf.obj ? pf.obj['InternalModel'] : String(model || '').trim();
  if (!pf.obj) throw new Error('找不到產品「' + m + '」' + (pf.near.length ? '，你是不是要找：' + pf.near.join('、') : ''));
  if (!isDateStr(String(date || ''))) throw new Error('要刪哪一筆報價？請提供日期（YYYY-MM-DD）與價格，先用 price_history 查');
  var num = Number(String(price == null ? '' : price).replace(/,/g, ''));
  var hits = (handleGetPriceHistory({ internalModel: m }).history || []).filter(function (h) { return dateKey_(h['Date']) === date && Number(h['Price']) === num; });
  if (!hits.length) throw new Error('找不到 ' + date + ' 價格 ' + price + ' 的報價紀錄');
  if (hits.length > 1) throw new Error('同一天同樣價格有 ' + hits.length + ' 筆報價紀錄，無法確定要刪哪一筆，請到網站刪除');
  return { model: m, row: hits[0] };
}

/** 自己的備忘錄（助理只能刪自己建立的一般備忘錄；機器人通知與助理紀錄不行）。 */
function botMemoOwn_(ctx, rowIndex, title) {
  var rowNum = Number(rowIndex);
  var sheet = getSheet(SHEET_MEMOS);
  if (!(rowNum >= 2 && rowNum <= sheet.getLastRow())) throw new Error('找不到這則備忘錄（可能已被刪除），請用 list_memos 重新查');
  var memo = readRowAsObject(SHEET_MEMOS, rowNum);
  if (String(memo['Owner']) !== ctx.username) throw new Error('這不是你的備忘錄，只有擁有者可以刪除');
  if (memo['LinkType']) throw new Error('這是系統通知 / 助理紀錄，不能用助理刪除');
  if (String(title || '').trim() && String(memo['Title'] || '').trim() !== String(title).trim()) throw new Error('備忘錄的標題對不上（列號可能已經變動），請用 list_memos 重新查');
  return memo;
}

function botPriceOut_(h) {
  return { Date: dateKey_(h['Date']) || String(h['Date'] || ''), Supplier: h['Supplier'], Price: h['Price'], Currency: h['Currency'] || 'TWD', CaseID: h['CaseID'] || undefined, Notes: h['Notes'] ? String(h['Notes']).slice(0, 100) : undefined };
}

function botMatch_(row, fields, kws) {
  var hay = fields.map(function (f) { return String(row[f] || ''); }).join(' ').toLowerCase().replace(/\s+/g, '');
  return kws.every(function (k) { return hay.indexOf(k) > -1; });
}

function botKws_(keyword) {
  return String(keyword || '').toLowerCase().split(/\s+/).filter(Boolean);
}

/** 查詢（記錄在助理紀錄備忘錄）。 */
function botStaffCall_(ctx, action, params) {
  var skip = BOT_AUDIT_SKIP.indexOf(action) > -1 || !ctx.ok;
  var out;
  try {
    out = botStaffCallRun_(ctx, action, params);
  } catch (e) {
    if (!skip) botAudit_(ctx, 'denied', '查詢「' + (BOT_AUDIT_LABEL[action] || action) + '」被擋 / 失敗：' + e.message);
    throw e;
  }
  if (!skip) {
    var n = out && typeof out.total === 'number' ? '，共 ' + out.total + ' 筆' : '';
    botAudit_(ctx, 'read', '查詢 ' + (BOT_AUDIT_LABEL[action] || action) + (botAuditParams_(params) ? '（' + botAuditParams_(params) + '）' : '') + n);
  }
  return out;
}

function botStaffCallRun_(ctx, action, params) {
  if (BOT_STAFF_CALLS.indexOf(action) < 0) throw new Error('員工助理不能使用：' + action);
  if (!ctx.ok) throw new Error(ctx.problem || '這個帳號還沒開通');
  var limit = botInt_(params.limit, 1, 30, 10);
  var today = todayStr();

  if (action === 'me') return { name: ctx.name, username: ctx.username, role: ctx.access.roleLabel, blocks: ctx.access.blocks, today: today };

  if (action === 'customers') {
    botNeed_(ctx, 'customers', 'view');
    var kws = botKws_(params.keyword);
    var rows = sheetToObjects(SHEET_CUSTOMERS).rows.filter(function (r) { return !kws.length || botMatch_(r, ['CompanyName', 'Contact', 'Phone', 'CompanyPhone', 'Email', 'Address', 'TaxId', 'Notes'], kws); });
    return { total: rows.length, items: rows.slice(0, limit).map(function (r) { var o = botTrimRow_(r, BOT_CUSTOMER_KEYS, 200); o.NextFollowUpTime = normTimeStr_(r['NextFollowUpTime']) || undefined; return o; }) };
  }

  if (action === 'customer') {
    botNeed_(ctx, 'customers', 'view');
    var name = String(params.companyName || '').trim();
    var key = normCompanyName_(name);
    var found = null;
    sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (r) {
      if (!found && normCompanyName_(r['CompanyName']) === key) found = r;
    });
    if (!found) {
      var near = sheetToObjects(SHEET_CUSTOMERS).rows.filter(function (r) { return normCompanyName_(r['CompanyName']).indexOf(key) > -1; }).slice(0, 5).map(function (r) { return r['CompanyName']; });
      throw new Error('找不到客戶「' + name + '」' + (near.length ? '，你是不是要找：' + near.join('、') : ''));
    }
    var cname = String(found['CompanyName']);
    var out = { customer: botTrimRow_(found, BOT_CUSTOMER_KEYS, 600) };
    out.contacts = sheetToObjects(SHEET_CUSTOMER_CONTACTS).rows.filter(function (r) { return String(r['CompanyName']) === cname; }).map(function (r) { return botTrimRow_(r, ['ContactName', 'Title', 'Phone', 'Email', 'Notes'], 100); });
    out.logs = sheetToObjects(SHEET_CONTACT_LOGS).rows
      .filter(function (r) { return String(r['CompanyName']) === cname; })
      .map(function (r) { return { Date: dateKey_(r['Date']), Method: r['Method'], Contact: r['Contact'], Summary: String(r['Summary'] || '').slice(0, 200), Changes: String(r['Changes'] || '').slice(0, 150) }; })
      .slice(-5)
      .reverse();
    if (botLevel_(ctx, 'cases') !== 'none') out.cases = sheetToObjects(SHEET_CASES).rows.filter(function (r) { return String(r['CustomerName']) === cname; }).slice(0, 10).map(function (r) { return botTrimRow_(r, ['CaseID', 'Status', 'Urgency', 'ProductApplication', 'CreatedDate'], 80); });
    return out;
  }

  if (action === 'followups') {
    botNeed_(ctx, 'customers', 'view');
    var days = botInt_(params.days, 0, 60, 0);
    var until = addDaysStr(today, days);
    var list = sheetToObjects(SHEET_CUSTOMERS).rows
      .map(function (r) { return { r: r, d: dateKey_(r['NextFollowUpDate']) }; })
      .filter(function (x) { return x.d && x.d <= until; })
      .sort(function (a, b) { return a.d.localeCompare(b.d) || normTimeStr_(a.r['NextFollowUpTime']).localeCompare(normTimeStr_(b.r['NextFollowUpTime'])); });
    return {
      today: today,
      total: list.length,
      items: list.slice(0, limit * 2).map(function (x) {
        var o = botTrimRow_(x.r, ['CompanyName', 'Contact', 'Phone', 'Urgency', 'NextFollowUpNote'], 200);
        o.NextFollowUpDate = x.d;
        var t = normTimeStr_(x.r['NextFollowUpTime']);
        if (t) o.NextFollowUpTime = t;
        o.status = x.d < today ? '已逾期' : x.d === today ? '今天' : '之後';
        return o;
      }),
    };
  }

  if (action === 'cases') {
    botNeed_(ctx, 'cases', 'view');
    var ckws = botKws_(params.keyword);
    var status = String(params.status || '');
    var crows = sheetToObjects(SHEET_CASES).rows.filter(function (r) {
      if (status === '進行中' ? r['Status'] === '已結案' : status && r['Status'] !== status) return false;
      return !ckws.length || botMatch_(r, ['CaseID', 'CustomerName', 'Salesperson', 'FAE', 'ProductApplication', 'TestObject'], ckws);
    });
    return { total: crows.length, items: crows.slice(0, limit).map(function (r) { return botTrimRow_(r, ['CaseID', 'CustomerName', 'Status', 'Urgency', 'Salesperson', 'FAE', 'ProductApplication', 'TestObject', 'CreatedDate'], 80); }) };
  }

  if (action === 'case') {
    botNeed_(ctx, 'cases', 'view');
    var cid = String(params.caseId || '').trim();
    var c = findCase(cid);
    if (!c) {
      var like = sheetToObjects(SHEET_CASES).rows.filter(function (r) { return String(r['CaseID']).toLowerCase().indexOf(cid.toLowerCase()) > -1; }).slice(0, 5).map(function (r) { return r['CaseID']; });
      throw new Error('找不到案件「' + cid + '」' + (like.length ? '，你是不是要找：' + like.join('、') : ''));
    }
    var co = botTrimRow_(c, BOT_CASE_KEYS, 600);
    co.CCD = getCcdRequirementsForCase(String(c['CaseID'])).map(function (x) { return botTrimRow_(x, ['CcdIndex', 'Description', 'FovLengthMm', 'FovWidthMm', 'WdMm', 'AccuracyUm', 'FlyingSpeedMmS', 'InspectionSpeedPs', 'LightingNote'], 120); });
    return co;
  }

  if (action === 'products') {
    botNeed_(ctx, 'products', 'view');
    var pkws = botKws_(params.keyword);
    var prows = readProductsLite_().rows.filter(function (r) { return !pkws.length || botMatch_(r, ['InternalModel', 'SupplierModel', 'Brand', 'Category', 'Supplier', 'Notes'], pkws); });
    return {
      total: prows.length,
      items: prows.slice(0, Math.min(limit, 15)).map(function (r) {
        var o = botTrimRow_(r, BOT_PRODUCT_KEYS, 120);
        if (!botStaffCfg_().hidePrice) {
          o.Supplier = r['Supplier'] || undefined;
          o.RefPrice = r['RefPrice'] || undefined; // 底價：有「產品與詢價」查看權限的人才看得到（跟網站一樣），管理員也可以全部隱藏
        }
        return o;
      }),
    };
  }

  if (action === 'calcCatalog') {
    botNeed_(ctx, 'products', 'view');
    return botCalcCatalog_(null);
  }

  if (action === 'product') {
    botNeed_(ctx, 'products', 'view');
    var pf = botFindProduct_(params.internalModel);
    if (!pf.obj) throw new Error('找不到產品「' + String(params.internalModel || '').trim() + '」' + (pf.near.length ? '，你是不是要找：' + pf.near.join('、') : ''));
    var hide = botStaffCfg_().hidePrice;
    var po = botTrimRow_(pf.obj, BOT_PRODUCT_KEYS.concat(['CompatibleGroup', 'Origin']), 300);
    if (!hide) {
      ['Supplier', 'SupplierContact', 'SupplierContactEmail', 'RefPrice'].forEach(function (k) { if (pf.obj[k] !== '' && pf.obj[k] != null) po[k] = pf.obj[k]; }); // 供應商與底價：跟網站一樣有「產品與詢價」查看權限才看得到
    }
    var pout = { product: po };
    var grp = String(pf.obj['CompatibleGroup'] || '');
    if (grp) pout.compatible = readProductsLite_().rows.filter(function (r) { return r['CompatibleGroup'] === grp && r['InternalModel'] !== pf.obj['InternalModel']; }).slice(0, 10).map(function (r) { return botTrimRow_(r, ['InternalModel', 'SupplierModel', 'Brand', 'Category'], 80); });
    if (!hide) {
      var hist = handleGetPriceHistory({ internalModel: pf.obj['InternalModel'] }).history || [];
      pout.priceCount = hist.length;
      pout.priceHistory = hist.slice(0, 5).map(botPriceOut_);
    }
    return pout;
  }

  if (action === 'priceHistory') {
    botNeed_(ctx, 'products', 'view');
    if (botStaffCfg_().hidePrice) throw new Error('管理員設定助理不顯示價格與供應商資料');
    var ph = botFindProduct_(params.internalModel);
    var phm = ph.obj ? ph.obj['InternalModel'] : String(params.internalModel || '').trim();
    var phist = handleGetPriceHistory({ internalModel: phm }).history || [];
    if (!ph.obj && !phist.length) throw new Error('找不到產品「' + phm + '」' + (ph.near.length ? '，你是不是要找：' + ph.near.join('、') : ''));
    return { internalModel: phm, total: phist.length, items: phist.slice(0, limit).map(botPriceOut_) };
  }

  if (action === 'inquiryDraft') {
    botNeed_(ctx, 'products', 'view');
    if (botStaffCfg_().hidePrice) throw new Error('管理員設定助理不顯示價格與供應商資料');
    var iq = botFindProduct_(params.internalModel);
    if (!iq.obj) throw new Error('找不到產品「' + String(params.internalModel || '').trim() + '」' + (iq.near.length ? '，你是不是要找：' + iq.near.join('、') : ''));
    var ihist = handleGetPriceHistory({ internalModel: iq.obj['InternalModel'] }).history || [];
    var itext = inquiryText_(iq.obj, ihist.length ? ihist[0] : null, params.quantity);
    return { to: iq.obj['SupplierContactEmail'] || '', supplier: iq.obj['Supplier'] || '', subject: itext.subject, body: itext.body, note: '這只是文字草稿，還沒有建立 Gmail 草稿；要建立請用 create_inquiry_draft（會先請同事確認）' };
  }

  if (action === 'kbChunks') return botStaffKnowledge_(); // 公司知識庫：每位已開通的同事都能查（客服能看的，同事一定也能看）
  if (action === 'kbVectors') return csVectors_({ after: params.after, limit: params.limit }, 'staff');

  if (action === 'copyPosts') {
    botNeed_(ctx, 'copy', 'view');
    var cps = sheetToObjects(SHEET_COPY_POSTS).rows.map(copyPostOut_);
    var cstatus = String(params.status || '');
    var ckw = botKws_(params.keyword);
    cps = cps.filter(function (x) { return (!cstatus || x.status === cstatus) && (!ckw.length || botMatch_({ t: x.topic, k: x.keywords, c: x.content, p: x.platform }, ['t', 'k', 'c', 'p'], ckw)); });
    cps.sort(function (a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); });
    return { total: cps.length, items: cps.slice(0, Math.min(limit, 15)).map(function (x) { return { id: x.id, platform: x.platform, topic: x.topic, status: x.status, scheduled_for: x.scheduled_for, tone: x.tone, content: String(x.content).slice(0, 400) }; }) };
  }

  if (action === 'copyStyle') {
    botNeed_(ctx, 'copy', 'view');
    var st = copyStyle_();
    return {
      platforms: COPY_PLATFORMS,
      style: st.enabled ? st.profile : '',
      library: sheetToObjects(SHEET_COPY_LIB).rows.map(copyLibOut_).filter(function (x) { return x.enabled; }).slice(0, 30).map(function (x) { return { kind: x.kind, name: x.name, text: String(x.text).slice(0, 300), platform: x.platform }; }),
    };
  }

  if (action === 'cards') {
    botNeed_(ctx, 'customers', 'view');
    var cstatus = ['pending', 'saved', 'discarded', 'all'].indexOf(String(params.status)) > -1 ? String(params.status) : 'pending';
    if (String(params.note || '').trim()) {
      botNeed_(ctx, 'customers', 'edit');
      botCardSetNote_(ctx, String(params.note));
    }
    var mineCards = botCardRows_().filter(function (c) { return c.owner === ctx.ownerKey && (cstatus === 'all' || c.status === cstatus); });
    var shownCards = mineCards.slice(-40);
    return { total: mineCards.length, batchNote: botCardNote_(ctx), items: shownCards.map(function (c) { return botCardOut_(c); }) };
  }

  if (action === 'logs') {
    botNeed_(ctx, 'customers', 'view');
    var cn = String(params.companyName || '').trim();
    var lrows = sheetToObjects(SHEET_CONTACT_LOGS).rows.filter(function (r) { return !cn || normCompanyName_(r['CompanyName']).indexOf(normCompanyName_(cn)) > -1; });
    return {
      total: lrows.length,
      items: lrows.slice(-limit).reverse().map(function (r) { return { Date: dateKey_(r['Date']), Company: r['CompanyName'], Method: r['Method'], Contact: r['Contact'], Summary: String(r['Summary'] || '').slice(0, 200), Salesperson: r['Salesperson'] }; }),
    };
  }

  if (action === 'memos') {
    var me = ctx.username;
    var mctx = wsShareCtx_(me);
    var mrows = sheetToObjects(SHEET_MEMOS).rows.map(function (r, i) { r.RowIndex = i + 2; return r; }).filter(function (r) {
      var need = String(r['NeedBlock'] || '');
      if (need && botLevel_(ctx, need) === 'none') return false;
      return (me && r['Owner'] === me) || (me && wsVisible_(r, me, mctx.myGroups));
    });
    return { total: mrows.length, items: mrows.slice(-limit).reverse().map(function (r) { return { ref: r['Owner'] === me && !r['LinkType'] ? r.RowIndex : undefined, Title: r['Title'], Content: String(r['Content'] || '').slice(0, 200), Shared: wsMode_(r) !== 'self', Mine: r['Owner'] === me, Owner: r['Owner'] === me ? undefined : r['OwnerName'] || r['Owner'], Date: dateKey_(r['LastUpdated']) }; }) };
  }

  if (action === 'calendar') {
    if (!ctx.username) throw new Error('行事曆是每個帳號各自的，請先把你的 LINE 綁定到網站帳號');
    var cdays = botInt_(params.days, 1, 30, 7);
    var evs = wsEventsFor_(ctx.username, todayStr(), addDaysStr(todayStr(), cdays - 1), 'all');
    return { today: today, total: evs.length, items: evs.slice(0, 30).map(wsEventBrief_) };
  }

  if (action === 'todos') {
    if (!ctx.username) throw new Error('工作清單是每個帳號各自的，請先把你的 LINE 綁定到網站帳號');
    var tl = wsTodosFor_(ctx.username, String(params.scope || 'all'), String(params.status || 'open'));
    return { today: today, total: tl.length, items: tl.slice(0, limit * 2).map(wsTodoBrief_) };
  }

  if (action === 'overview') {
    var ov = { today: today, weekday: '日一二三四五六'.charAt(new Date(today + 'T12:00:00+08:00').getDay()) };
    if (botLevel_(ctx, 'customers') !== 'none') {
      var fu = botStaffCallRun_(ctx, 'followups', { days: 3, limit: 10 });
      ov.followups = { total: fu.total, items: fu.items.slice(0, 15) };
    }
    if (botLevel_(ctx, 'cases') !== 'none') {
      var open = sheetToObjects(SHEET_CASES).rows.filter(function (r) { return r['Status'] !== '已結案'; });
      var byStatus = {};
      open.forEach(function (r) { byStatus[r['Status']] = (byStatus[r['Status']] || 0) + 1; });
      ov.openCases = { total: open.length, byStatus: byStatus, high: open.filter(function (r) { return r['Urgency'] === '高'; }).slice(0, 5).map(function (r) { return botTrimRow_(r, ['CaseID', 'CustomerName', 'Status'], 60); }) };
    }
    try {
      if (ctx.username) {
      var ovEv = wsEventsFor_(ctx.username, today, addDaysStr(today, 1), 'all').filter(function (e) { return e.source !== 'followup'; });
      if (ovEv.length) ov.events = ovEv.slice(0, 10).map(wsEventBrief_);
      var ovTodo = wsTodosFor_(ctx.username, 'all', 'open').filter(function (t) { return t.dueDate && t.dueDate <= addDaysStr(today, 1); });
      if (ovTodo.length) ov.todos = ovTodo.slice(0, 10).map(wsTodoBrief_);
      }
    } catch (e) {
      // 沒有日曆權限就略過
    }
    return ov;
  }
  throw new Error('未知的查詢：' + action);
}

// ------------------------------------------------------------
// 新增 / 修改（白名單；AI 只能提出，本人確認才寫入）
// ------------------------------------------------------------
var BOT_STAFF_WRITES = {
  addMemo: { block: '', label: '新增備忘錄' },
  logFollowUp: { block: 'customers', label: '記錄追蹤 / 改下次追蹤' },
  updateCustomer: { block: 'customers', label: '修改客戶資料' },
  addCustomer: { block: 'customers', label: '新增客戶' },
  createCase: { block: 'cases', label: '建立案件' },
  updateCaseStatus: { block: 'cases', label: '修改案件狀態 / 緊急程度' },
  updateCase: { block: 'cases', label: '修改案件內容（聯絡人 / 需求說明 / 評估結果…）' },
  addContact: { block: 'customers', label: '新增客戶聯絡窗口' },
  addPriceRecord: { block: 'products', label: '記錄報價（價格紀錄）' },
  addProduct: { block: 'products', label: '新增產品' },
  updateProduct: { block: 'products', label: '修改產品資料' },
  createInquiryDraft: { block: 'products', label: '建立詢價信 Gmail 草稿（不會寄出）' },
  saveCopyPost: { block: 'copy', label: '儲存文案草稿' },
  deleteCustomer: { block: 'customers', del: true, label: '🗑️ 刪除客戶（網站帳號有刪除權限才能用）' },
  deleteContact: { block: 'customers', del: true, label: '🗑️ 刪除客戶聯絡窗口' },
  deleteCase: { block: 'cases', del: true, label: '🗑️ 刪除案件' },
  deleteProduct: { block: 'products', del: true, label: '🗑️ 刪除產品' },
  deletePriceRecord: { block: 'products', del: true, label: '🗑️ 刪除報價紀錄' },
  deleteCopyPost: { block: 'copy', del: true, label: '🗑️ 刪除文案' },
  deleteEvent: { block: '', del: true, label: '🗑️ 刪除行事曆行程（自己的）' },
  deleteTodo: { block: '', del: true, label: '🗑️ 刪除工作清單項目（自己的）' },
  deleteMemo: { block: '', del: true, label: '🗑️ 刪除備忘錄（自己的）' },
  saveCards: { block: 'customers', label: '名片：把收件匣的名片整批存成客戶 / 聯絡窗口' },
  discardCards: { block: 'customers', label: '名片：丟棄收件匣裡的名片（不存入客戶）' },
  addEvent: { block: '', label: '新增行事曆行程（自己的）' },
  addTodo: { block: '', label: '新增工作清單項目（自己的）' },
  completeTodo: { block: '', label: '完成 / 重開工作清單項目（自己的）' },
  remember: { block: '', label: '記住（長期記憶）' },
};
var BOT_PRICE_WRITES = ['addPriceRecord', 'createInquiryDraft', 'deletePriceRecord']; // 管理員設定「助理不顯示價格」時，這些也不開放
var BOT_CASE_EDITABLE = { ProjectContact: '專案聯絡人', ContactPhone: '聯絡電話', EndCustomerName: '終端客戶', Salesperson: '業務', FAE: 'FAE', RequirementDetails: '需求說明', EvaluationResult: '評估結果' };
var BOT_PRODUCT_EDITABLE = { SupplierModel: '供應商型號', Brand: '品牌', Category: '類別', Interface: '介面', Resolution: '解析度', PixelSize: '像素尺寸', SensorSize: '靶面', FPS: '幀率', Mount: '接口', FocalLength: '焦距', Magnification: '倍率', WD: '工作距離', DOF: '景深', FocusWD: '對焦距離', EffectivePixels: '有效像素', CompatibleGroup: '相容群組', Origin: '產地', Notes: '備註' };
var BOT_PRODUCT_PRICEY = { Supplier: '供應商', SupplierContact: '供應商聯絡人', SupplierContactEmail: '供應商 Email', RefPrice: '參考底價' }; // 有價格權限（沒被隱藏）才能改
var BOT_CUSTOMER_EDITABLE = { CustomerType: '類型（一般使用者 / 設備商）', Level: '等級（2～8）', Contact: '聯絡人', Phone: '聯繫人電話', Email: 'Email', CompanyPhone: '公司電話', Address: '地址', TaxId: '統一編號', Website: '公司網址', Category: '分類', Urgency: '急迫性', Notes: '客戶備註' };

function botWritableOps_(ctx) {
  var allowed = botStaffCfg_().writes;
  return Object.keys(BOT_STAFF_WRITES).filter(function (k) {
    if (allowed.indexOf(k) < 0) return false;
    if (k === 'remember') return botStaffCfg_().memory.enabled;
    if (botStaffCfg_().hidePrice && BOT_PRICE_WRITES.indexOf(k) > -1) return false;
    if (BOT_STAFF_WRITES[k].del && BOT_STAFF_WRITES[k].block && !ctx.access.canDelete) return false; // 系統資料的刪除：要有刪除權限
    if (BOT_STAFF_WRITES[k].del && !BOT_STAFF_WRITES[k].block && !ctx.username) return false; // 自己的行事曆 / 工作 / 備忘錄：要綁定網站帳號
    var b = BOT_STAFF_WRITES[k].block;
    return !b || botLevel_(ctx, b) === 'edit';
  });
}

function botFindCustomerRow_(name) {
  var key = normCompanyName_(name);
  var rows = sheetToObjects(SHEET_CUSTOMERS).rows;
  for (var i = 0; i < rows.length; i++) if (normCompanyName_(rows[i]['CompanyName']) === key) return { row: i + 2, obj: rows[i] };
  return null;
}

/** 檢查一筆要寫入的操作並產生給本人確認的說明（不寫入）。回傳 { line }。 */
function botWriteCheck_(ctx, w) {
  var spec = BOT_STAFF_WRITES[w.action];
  if (!spec) throw new Error('不能執行：' + w.action);
  if (botStaffCfg_().writes.indexOf(w.action) < 0) throw new Error('管理員沒有開放「' + spec.label + '」給助理使用');
  if (spec.block) botNeed_(ctx, spec.block, 'edit');
  if (spec.del && spec.block && !ctx.access.canDelete) throw new Error('刪除需要網站帳號有刪除權限（只有系統管理員），你的帳號不能用助理刪除這類資料');
  if (spec.del && !spec.block && !ctx.username) throw new Error('請先把你的 LINE 綁定到網站帳號，才能刪除自己的行事曆 / 工作 / 備忘錄');
  var d = w.data || {};
  var s = function (k) { return String(d[k] == null ? '' : d[k]).trim(); };
  if (w.action === 'remember') {
    if (!botStaffCfg_().memory.enabled) throw new Error('長期記憶沒有開啟');
    if (!s('content')) throw new Error('要記住的內容不能空白');
    if (d.scope === 'all' && !(botStaffCfg_().memory.canShared || blocksCanShare_(ctx))) throw new Error('你不能新增全公司的記憶');
    return { line: '🧠 記住' + (d.scope === 'all' ? '（全公司）' : '') + '：' + s('content').slice(0, 80) };
  }
  if (w.action === 'addMemo') {
    if (!s('title') && !s('content')) throw new Error('備忘錄標題或內容至少要填一個');
    return { line: '📝 新增備忘錄：' + (s('title') || s('content').slice(0, 30)) + (s('content') && s('title') ? '（' + s('content').slice(0, 60) + '）' : '') };
  }
  if (w.action === 'logFollowUp') {
    var c = botFindCustomerRow_(s('company'));
    if (!c) throw new Error('找不到客戶「' + s('company') + '」，請先確認公司名稱（或先新增客戶）');
    if (!s('summary') && !s('nextDate') && !s('nextNote') && d.stop !== true) throw new Error('請提供這次聯繫的內容，或要改的下次追蹤日 / 洽談內容');
    if (s('nextDate') && !isDateStr(s('nextDate'))) throw new Error('下次追蹤日要是 YYYY-MM-DD');
    if (s('nextTime') && !normTimeStr_(s('nextTime'))) throw new Error('預約時間要是 HH:mm');
    if (s('caseId') && !findCase(s('caseId'))) throw new Error('找不到案件「' + s('caseId') + '」');
    var parts = [];
    if (s('summary')) parts.push('聯繫（' + (s('method') || '其他') + '）：' + s('summary').slice(0, 80));
    if (d.stop === true) parts.push('不再追蹤');
    else if (s('nextDate')) parts.push('下次追蹤 ' + s('nextDate') + (s('nextTime') ? ' ' + normTimeStr_(s('nextTime')) : '') + (s('nextNote') ? '：' + s('nextNote').slice(0, 60) : ''));
    return { line: '📞 ' + c.obj['CompanyName'] + ' → ' + parts.join('；') };
  }
  if (w.action === 'updateCustomer') {
    var cu = botFindCustomerRow_(s('company'));
    if (!cu) throw new Error('找不到客戶「' + s('company') + '」');
    var ch = [];
    Object.keys(d.fields || {}).forEach(function (k) {
      if (!BOT_CUSTOMER_EDITABLE[k]) throw new Error('不能用助理修改這個欄位：' + k + '（只能改 ' + Object.keys(BOT_CUSTOMER_EDITABLE).join('、') + '；公司名稱請到網站改）');
      ch.push(BOT_CUSTOMER_EDITABLE[k] + '：' + String(d.fields[k]).slice(0, 60));
    });
    if (!ch.length) throw new Error('沒有要修改的欄位');
    return { line: '✏️ 修改客戶「' + cu.obj['CompanyName'] + '」：' + ch.join('、') };
  }
  if (w.action === 'addCustomer') {
    if (!s('companyName')) throw new Error('公司名稱不能空白');
    var dup = findDuplicateCustomerRow_(s('companyName'), 0);
    if (dup) throw new Error('已經有「' + s('companyName') + '」這間客戶了');
    if (s('customerType') && CUST_TYPES.indexOf(s('customerType')) < 0) throw new Error('類型只能是：' + CUST_TYPES.join('、'));
    if (s('level') && custLevelNum_(s('level')) < 2) throw new Error('客戶等級要是 2～8');
    return { line: '🏢 新增客戶：' + s('companyName') + (s('contact') ? '（聯絡人 ' + s('contact') + (s('phone') ? ' ' + s('phone') : '') + '）' : '') };
  }
  if (w.action === 'createCase') {
    if (!botFindCustomerRow_(s('customerName'))) throw new Error('案件要掛在已存在的客戶底下，找不到客戶「' + s('customerName') + '」');
    var miss = [];
    if (!s('softwareName')) miss.push('使用軟體名稱');
    if (!s('testObject')) miss.push('待測物件');
    if (!s('productApplication')) miss.push('產品應用');
    if (miss.length) throw new Error('建立案件還缺：' + miss.join('、') + '（這三項會組成案件編號）');
    return { line: '📁 建立案件：' + s('customerName') + '｜' + s('softwareName') + '｜' + s('testObject') + '｜' + s('productApplication') };
  }
  if (w.action === 'updateCaseStatus') {
    var cs = findCase(s('caseId'));
    if (!cs) throw new Error('找不到案件「' + s('caseId') + '」');
    var ps = [];
    if (s('status')) {
      if (BOT_CASE_STATUSES.indexOf(s('status')) < 0) throw new Error('案件狀態只能是：' + BOT_CASE_STATUSES.join('、'));
      ps.push('狀態：' + cs['Status'] + ' → ' + s('status'));
    }
    if (s('urgency')) {
      if (['高', '中', '低'].indexOf(s('urgency')) < 0) throw new Error('緊急程度只能是 高 / 中 / 低');
      ps.push('緊急程度：' + (cs['Urgency'] || '中') + ' → ' + s('urgency'));
    }
    if (!ps.length) throw new Error('請提供要改的狀態或緊急程度');
    return { line: '📁 案件「' + cs['CaseID'] + '」' + ps.join('；') };
  }
  if (w.action === 'updateCase') {
    var uc = findCase(s('caseId'));
    if (!uc) throw new Error('找不到案件「' + s('caseId') + '」');
    var ucs = [];
    Object.keys(d.fields || {}).forEach(function (k) {
      if (!BOT_CASE_EDITABLE[k]) throw new Error('不能用助理修改這個欄位：' + k + '（只能改 ' + Object.keys(BOT_CASE_EDITABLE).join('、') + '；狀態請用 update_case，案件編號 / 客戶請到網站改）');
      ucs.push(BOT_CASE_EDITABLE[k] + '：' + String(d.fields[k]).slice(0, 60));
    });
    if (!ucs.length) throw new Error('沒有要修改的欄位');
    return { line: '📁 修改案件「' + uc['CaseID'] + '」：' + ucs.join('、') };
  }
  if (w.action === 'addContact') {
    var ac = botFindCustomerRow_(s('company'));
    if (!ac) throw new Error('找不到客戶「' + s('company') + '」，請先確認公司名稱');
    if (!s('contactName')) throw new Error('聯絡人姓名不能空白');
    var acn = String(ac.obj['CompanyName']);
    if (sheetToObjects(SHEET_CUSTOMER_CONTACTS).rows.some(function (r) { return String(r['CompanyName']) === acn && String(r['ContactName']).trim() === s('contactName'); })) throw new Error(acn + ' 已經有聯絡人「' + s('contactName') + '」了');
    return { line: '👤 ' + acn + ' 新增聯絡窗口：' + s('contactName') + (s('title') ? '（' + s('title') + '）' : '') + (s('phone') ? ' ' + s('phone') : '') + (s('email') ? ' ' + s('email') : '') };
  }
  if (w.action === 'addPriceRecord') {
    if (botStaffCfg_().hidePrice) throw new Error('管理員設定助理不處理價格資料');
    var ap = botFindProduct_(s('internalModel'));
    if (!ap.obj) throw new Error('找不到產品「' + s('internalModel') + '」' + (ap.near.length ? '，你是不是要找：' + ap.near.join('、') : '') + '（要先有這個產品才能記報價）');
    var price = Number(String(d.price == null ? '' : d.price).replace(/,/g, ''));
    if (!(price > 0)) throw new Error('價格要是大於 0 的數字');
    var cur = (s('currency') || 'TWD').toUpperCase();
    if (!/^[A-Z]{3}$/.test(cur)) throw new Error('幣別要是 3 碼代號，例如 TWD、USD、CNY');
    if (s('caseId') && !findCase(s('caseId'))) throw new Error('找不到案件「' + s('caseId') + '」');
    return { line: '💲 記錄報價：' + ap.obj['InternalModel'] + '｜' + (s('supplier') || ap.obj['Supplier'] || '（供應商未填）') + '｜' + price + ' ' + cur + (s('caseId') ? '｜案件 ' + s('caseId') : '') };
  }
  if (w.action === 'addProduct') {
    if (!s('internalModel')) throw new Error('內部型號不能空白');
    if (botFindProduct_(s('internalModel')).obj) throw new Error('內部型號「' + s('internalModel') + '」已經存在，要改請用修改產品');
    var apf = [];
    Object.keys(d.fields || {}).forEach(function (k) {
      if (!BOT_PRODUCT_EDITABLE[k] && !BOT_PRODUCT_PRICEY[k]) throw new Error('不能設定這個欄位：' + k + '（可設 ' + Object.keys(BOT_PRODUCT_EDITABLE).join('、') + '）');
      if (BOT_PRODUCT_PRICEY[k] && botStaffCfg_().hidePrice) throw new Error('管理員設定助理不處理價格與供應商資料：' + BOT_PRODUCT_PRICEY[k]);
      apf.push((BOT_PRODUCT_EDITABLE[k] || BOT_PRODUCT_PRICEY[k]) + '：' + String(d.fields[k]).slice(0, 40));
    });
    return { line: '📦 新增產品：' + s('internalModel') + (apf.length ? '（' + apf.join('、') + '）' : '') };
  }
  if (w.action === 'updateProduct') {
    var up = botFindProduct_(s('internalModel'));
    if (!up.obj) throw new Error('找不到產品「' + s('internalModel') + '」' + (up.near.length ? '，你是不是要找：' + up.near.join('、') : ''));
    var ups = [];
    Object.keys(d.fields || {}).forEach(function (k) {
      if (!BOT_PRODUCT_EDITABLE[k] && !BOT_PRODUCT_PRICEY[k]) throw new Error('不能用助理修改這個欄位：' + k + '（內部型號請到網站改；可改 ' + Object.keys(BOT_PRODUCT_EDITABLE).join('、') + '）');
      if (BOT_PRODUCT_PRICEY[k] && botStaffCfg_().hidePrice) throw new Error('管理員設定助理不處理價格與供應商資料：' + BOT_PRODUCT_PRICEY[k]);
      ups.push((BOT_PRODUCT_EDITABLE[k] || BOT_PRODUCT_PRICEY[k]) + '：' + String(d.fields[k]).slice(0, 60));
    });
    if (!ups.length) throw new Error('沒有要修改的欄位');
    return { line: '✏️ 修改產品「' + up.obj['InternalModel'] + '」：' + ups.join('、') };
  }
  if (w.action === 'createInquiryDraft') {
    if (botStaffCfg_().hidePrice) throw new Error('管理員設定助理不處理價格與供應商資料');
    var cd = botFindProduct_(s('internalModel'));
    if (!cd.obj) throw new Error('找不到產品「' + s('internalModel') + '」' + (cd.near.length ? '，你是不是要找：' + cd.near.join('、') : ''));
    if (!String(cd.obj['SupplierContactEmail'] || '').trim()) throw new Error('「' + cd.obj['InternalModel'] + '」沒有填供應商 Email，沒辦法建立詢價信草稿');
    return { line: '✉️ 建立詢價信草稿（只存草稿、不寄出）：' + cd.obj['InternalModel'] + ' → ' + cd.obj['SupplierContactEmail'] + (s('quantity') ? '｜數量 ' + s('quantity') : '') };
  }
  if (w.action === 'saveCards' || w.action === 'discardCards') {
    var targets = botCardTargets_(ctx, d);
    if (!targets.length) throw new Error('名片收件匣裡沒有符合的待整理名片（先傳名片照片給我，或用 list_cards 查編號）');
    if (w.action === 'discardCards') return { line: '🗑️ 丟棄 ' + targets.length + ' 張名片：' + targets.slice(0, 8).map(function (c) { return c.name || c.company || '#' + c.id; }).join('、') + (targets.length > 8 ? '…' : '') + '（不會存進客戶資料）' };
    var plan = botCardPlan_(targets, d.overrides || {}, d.category);
    var counts = { newCustomer: 0, addContact: 0, skip: 0 };
    plan.forEach(function (x) { counts[x.kind]++; });
    return {
      line: '📇 名片整批存入（新增客戶 ' + counts.newCustomer + ' 間、補聯絡窗口 ' + counts.addContact + ' 位' + (counts.skip ? '、略過 ' + counts.skip + ' 張' : '') + '）：\n' +
        plan.map(function (x) { return '  ' + x.text; }).join('\n'),
    };
  }
  if (w.action === 'addEvent' || w.action === 'addTodo' || w.action === 'completeTodo') {
    if (!ctx.username) throw new Error('行事曆與工作清單是每個帳號各自的，請先把你的 LINE 綁定到網站帳號');
  }
  if (w.action === 'addEvent') {
    var ec = wsCleanEvent_({ title: s('title'), startDate: s('date'), startTime: s('time'), endDate: s('endDate'), endTime: s('endTime'), allDay: d.allDay === true, location: s('location'), notes: s('notes') });
    return { line: '📅 新增行程：' + ec.startDate + (ec.allDay ? '（全天）' : ' ' + ec.startTime + '–' + ec.endTime) + ' ' + ec.title + (ec.location ? '＠' + ec.location : '') + (d.shareAll === true ? '｜分享給全部同事（只能看）' : '') };
  }
  if (w.action === 'addTodo') {
    var tc = wsCleanTodo_({ title: s('title'), notes: s('notes'), dueDate: s('dueDate'), priority: s('priority') });
    return { line: '✅ 新增工作：' + tc.title + (tc.dueDate ? '｜期限 ' + tc.dueDate : '') + '｜' + tc.priority + (d.shareAll === true ? '｜分享給全部同事（只能看）' : '') };
  }
  if (w.action === 'completeTodo') {
    var ct = wsFindById_(SHEET_TODOS, d.id);
    if (!ct) throw new Error('找不到工作 #' + d.id);
    if (String(ct.row['Owner']) !== ctx.username) throw new Error('這不是你的工作，只有擁有者可以改');
    var tto = d.reopen === true ? 'todo' : 'done';
    return { line: (tto === 'done' ? '☑️ 完成工作：' : '↩️ 重開工作：') + ct.row['Title'] };
  }
  if (w.action === 'deleteCustomer') {
    var dc = botFindCustomerRow_(s('company'));
    if (!dc) throw new Error('找不到客戶「' + s('company') + '」');
    var dcn = String(dc.obj['CompanyName']);
    var dcases = sheetToObjects(SHEET_CASES).rows.filter(function (r) { return String(r['CustomerName']).trim() === dcn; }).length;
    if (dcases && d.force !== true) throw new Error('「' + dcn + '」底下還有 ' + dcases + ' 個案件，刪除客戶後這些案件會找不到客戶資料。要連同刪除請跟同事再確認一次，確定後把 force 設為 true');
    return { line: '🗑️ ⚠️ 刪除客戶「' + dcn + '」' + (dcases ? '（底下還有 ' + dcases + ' 個案件）' : '') + '（無法復原）' };
  }
  if (w.action === 'deleteContact') {
    var dct = botFindCustomerRow_(s('company'));
    if (!dct) throw new Error('找不到客戶「' + s('company') + '」');
    var dctn = String(dct.obj['CompanyName']);
    var dctRow = sheetToObjects(SHEET_CUSTOMER_CONTACTS).rows.filter(function (r) { return String(r['CompanyName']) === dctn && String(r['ContactName']).trim() === s('contactName'); }).length;
    if (!dctRow) throw new Error(dctn + ' 沒有叫「' + s('contactName') + '」的聯絡窗口');
    return { line: '🗑️ ⚠️ 刪除 ' + dctn + ' 的聯絡窗口「' + s('contactName') + '」（無法復原）' };
  }
  if (w.action === 'deleteCase') {
    var dcs = findCase(s('caseId'));
    if (!dcs) throw new Error('找不到案件「' + s('caseId') + '」');
    return { line: '🗑️ ⚠️ 刪除案件「' + dcs['CaseID'] + '」（連同 CCD 需求與相關公司，無法復原）' };
  }
  if (w.action === 'deleteProduct') {
    var dpf = botFindProduct_(s('internalModel'));
    if (!dpf.obj) throw new Error('找不到產品「' + s('internalModel') + '」' + (dpf.near.length ? '，你是不是要找：' + dpf.near.join('、') : ''));
    return { line: '🗑️ ⚠️ 刪除產品「' + dpf.obj['InternalModel'] + '」（無法復原）' };
  }
  if (w.action === 'deletePriceRecord') {
    if (botStaffCfg_().hidePrice) throw new Error('管理員設定助理不處理價格資料');
    var dpr = botPriceMatch_(s('internalModel'), s('date'), d.price);
    return { line: '🗑️ ⚠️ 刪除報價紀錄：' + dpr.model + '｜' + dateKey_(dpr.row['Date']) + '｜' + dpr.row['Price'] + ' ' + (dpr.row['Currency'] || 'TWD') + '（無法復原）' };
  }
  if (w.action === 'deleteCopyPost') {
    var dcp = copyFindRow_(SHEET_COPY_POSTS, d.id);
    if (!dcp) throw new Error('找不到這篇文案 #' + d.id);
    return { line: '🗑️ ⚠️ 刪除文案 #' + d.id + '：' + String(dcp.row['Topic'] || dcp.row['Content'] || '').slice(0, 30) + '（無法復原）' };
  }
  if (w.action === 'deleteEvent') {
    var dev = wsFindById_(SHEET_CAL, d.id);
    if (!dev) throw new Error('找不到行程 #' + d.id);
    if (String(dev.row['Owner']) !== ctx.username) throw new Error('這不是你的行程，只有擁有者可以刪除');
    return { line: '🗑️ 刪除行程：' + dateKey_(dev.row['StartDate']) + ' ' + dev.row['Title'] };
  }
  if (w.action === 'deleteTodo') {
    var dtd = wsFindById_(SHEET_TODOS, d.id);
    if (!dtd) throw new Error('找不到工作 #' + d.id);
    if (String(dtd.row['Owner']) !== ctx.username) throw new Error('這不是你的工作，只有擁有者可以刪除');
    return { line: '🗑️ 刪除工作：' + dtd.row['Title'] };
  }
  if (w.action === 'deleteMemo') {
    var dmm = botMemoOwn_(ctx, d.rowIndex, s('title'));
    return { line: '🗑️ 刪除備忘錄：' + (dmm['Title'] || String(dmm['Content'] || '').slice(0, 20)) };
  }
  if (w.action === 'saveCopyPost') {
    if (!s('content') && !s('topic')) throw new Error('主題與內文至少要填一個');
    if (s('platform') && COPY_PLATFORMS.indexOf(s('platform')) < 0) throw new Error('平台只能是：' + COPY_PLATFORMS.join('、'));
    if (s('scheduledFor') && !isDateStr(s('scheduledFor'))) throw new Error('預排日期要是 YYYY-MM-DD');
    if (d.id && !copyFindRow_(SHEET_COPY_POSTS, d.id)) throw new Error('找不到這篇文案 #' + d.id);
    return { line: '📣 ' + (d.id ? '修改' : '儲存') + '文案草稿（' + (s('platform') || 'Threads') + '）：' + (s('topic') || s('content').slice(0, 30)) + (s('scheduledFor') ? '｜預排 ' + s('scheduledFor') : '') };
  }
  throw new Error('不能執行：' + w.action);
}

function botStage_(id, body) {
  var ctx = botStaffCtx_(id);
  if (!ctx.ok) throw new Error(ctx.problem || '這個帳號還沒開通');
  var ops = Array.isArray(body.ops) ? body.ops : [];
  if (!ops.length) throw new Error('沒有要寫入的內容');
  if (ops.length > 10) throw new Error('一次最多 10 項修改');
  var lines = ops.map(function (w) { return botWriteCheck_(ctx, w).line; });
  var token = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  var summary = lines.join('\n');
  botCachePut_('linep:' + id, { token: token, ops: ops, summary: summary, at: botNow_() }, BOT_PENDING_SECONDS);
  return { token: token, summary: summary };
}

function botCommit_(id, body) {
  var ctx = botStaffCtx_(id);
  if (!ctx.ok) throw new Error(ctx.problem || '這個帳號還沒開通');
  var p = botPendingGet_(id);
  if (!p) throw new Error('沒有等待確認的修改（可能已經超過 15 分鐘，請重新說一次）');
  if (body.token && String(body.token) !== p.token) throw new Error('這不是最新一筆等待確認的修改，請用最新的確認按鈕');
  var results = [];
  botCacheRemove_(['linep:' + id]); // 先清掉，避免按兩次寫兩次
  var lines = String(p.summary).split('\n');
  withLock_(function () {
    p.ops.forEach(function (w, i) {
      var isDel = String(w.action).indexOf('delete') === 0;
      try {
        botWriteCheck_(ctx, w); // 確認當下再檢查一次權限與資料
        results.push(botWriteRun_(ctx, w));
      } catch (e) {
        botAudit_(ctx, 'denied', '確認後執行失敗：' + (lines[i] || w.action) + '（' + e.message + '）');
        throw e;
      }
      botAudit_(ctx, isDel ? 'delete' : 'write', '已執行：' + (lines[i] || w.action));
    });
  });
  return { summary: p.summary, count: results.length, results: results };
}

function botUserFor_(ctx) {
  return { username: ctx.username || ctx.name || 'LINE', displayName: ctx.name || ctx.username || 'LINE' };
}

function botWriteRun_(ctx, w) {
  var d = w.data || {};
  var s = function (k) { return String(d[k] == null ? '' : d[k]).trim(); };
  var user = botUserFor_(ctx);
  WS_ACTOR_ = ctx.username || '';
  if (w.action === 'remember') {
    botMemoryWrite_(ctx, { mode: 'add', scope: d.scope === 'all' ? 'all' : 'user', category: s('category'), content: s('content'), importance: d.importance });
    return { action: w.action, ok: true };
  }
  if (w.action === 'addMemo') {
    var today = todayStr();
    appendObjectRow(SHEET_MEMOS, { Owner: ctx.username || user.username, OwnerName: user.displayName, Title: s('title'), Content: s('content'), Shared: d.shared === true ? '是' : '', ShareMode: d.shared === true ? 'all' : 'self', ShareWith: '[]', CreatedDate: today, LastUpdated: today });
    return { action: w.action, ok: true };
  }
  if (w.action === 'logFollowUp') {
    var c = botFindCustomerRow_(s('company'));
    var fields = {};
    if (d.stop === true) {
      fields.NextFollowUpDate = '';
      fields.NextFollowUpNote = '';
    } else {
      if (s('nextDate')) fields.NextFollowUpDate = s('nextDate');
      if (s('nextTime')) fields.NextFollowUpTime = s('nextTime');
      if (s('nextNote')) fields.NextFollowUpNote = s('nextNote');
    }
    var res = handleSaveFollowUp({
      _user: user,
      rowIndex: c.row,
      companyName: c.obj['CompanyName'],
      fields: fields,
      caseId: s('caseId'),
      log: s('summary') ? { method: s('method') || '其他', contact: s('contact'), summary: s('summary'), caseId: s('caseId') } : undefined,
    });
    if (!res.success) throw new Error(res.message);
    return { action: w.action, ok: true, company: c.obj['CompanyName'] };
  }
  if (w.action === 'updateCustomer') {
    var cu = botFindCustomerRow_(s('company'));
    var r2 = handleUpdateCustomer({ _user: user, rowIndex: cu.row, companyName: cu.obj['CompanyName'], fields: d.fields });
    if (!r2.success) throw new Error(r2.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'addCustomer') {
    var r3 = handleAddCustomer({ _user: user, companyName: s('companyName'), contact: s('contact'), phone: s('phone'), email: s('email'), category: s('category') || '一般客戶', customerType: s('customerType'), level: s('level'), urgency: s('urgency') || '中', notes: s('notes') });
    if (!r3.success) throw new Error(r3.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'createCase') {
    var r4 = handleCreateCase({ _user: user, customerName: botFindCustomerRow_(s('customerName')).obj['CompanyName'], projectContact: s('projectContact'), contactPhone: s('contactPhone'), salesperson: s('salesperson') || ctx.name, productApplication: s('productApplication'), testObject: s('testObject'), softwareName: s('softwareName'), requirementDetails: s('requirementDetails'), urgency: s('urgency') });
    if (!r4.success) throw new Error(r4.message);
    return { action: w.action, ok: true, caseId: r4.caseId };
  }
  if (w.action === 'updateCaseStatus') {
    var f = {};
    if (s('status')) f.Status = s('status');
    if (s('urgency')) f.Urgency = s('urgency');
    var r5 = handleUpdateCase({ _user: user, caseId: s('caseId'), fields: f });
    if (!r5.success) throw new Error(r5.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'updateCase') {
    var r6 = handleUpdateCase({ _user: user, caseId: s('caseId'), fields: d.fields });
    if (!r6.success) throw new Error(r6.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'addContact') {
    var r7 = handleAddCustomerContact({ _user: user, companyName: botFindCustomerRow_(s('company')).obj['CompanyName'], contactName: s('contactName'), title: s('title'), phone: s('phone'), email: s('email'), notes: s('notes') });
    if (!r7.success) throw new Error(r7.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'addPriceRecord') {
    var pp = botFindProduct_(s('internalModel')).obj;
    var r8 = handleAddPriceRecord({ _user: user, internalModel: pp['InternalModel'], supplier: s('supplier') || pp['Supplier'], price: Number(String(d.price).replace(/,/g, '')), currency: (s('currency') || 'TWD').toUpperCase(), caseId: s('caseId'), notes: s('notes') });
    if (!r8.success) throw new Error(r8.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'addProduct') {
    var fl = d.fields || {};
    var camel = function (k) { return k.charAt(0).toLowerCase() + k.slice(1); };
    var np = { _user: user, internalModel: s('internalModel') };
    Object.keys(fl).forEach(function (k) { np[k === 'FPS' ? 'fps' : k === 'WD' ? 'wd' : k === 'DOF' ? 'dof' : k === 'FocusWD' ? 'focusWd' : camel(k)] = fl[k]; });
    var r9 = handleAddProduct(np);
    if (!r9.success) throw new Error(r9.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'updateProduct') {
    var fp = botFindProduct_(s('internalModel'));
    var r10 = handleUpdateProduct({ _user: user, rowIndex: fp.row, fields: d.fields });
    if (!r10.success) throw new Error(r10.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'createInquiryDraft') {
    var ip = botFindProduct_(s('internalModel')).obj;
    var ih = handleGetPriceHistory({ internalModel: ip['InternalModel'] }).history || [];
    var tx = inquiryText_(ip, ih.length ? ih[0] : null, s('quantity'));
    var r11 = handleCreateGmailDraft({ _user: user, to: ip['SupplierContactEmail'], subject: tx.subject, body: tx.body });
    if (!r11.success) throw new Error(r11.message);
    return { action: w.action, ok: true, draftUrl: r11.draftUrl };
  }
  if (w.action === 'addEvent') {
    var er = handleCalSaveEvent({ _user: user, title: s('title'), startDate: s('date'), startTime: s('time'), endDate: s('endDate'), endTime: s('endTime'), allDay: d.allDay === true, location: s('location'), notes: s('notes'), shareMode: d.shareAll === true ? 'all' : 'self' });
    if (!er.success) throw new Error(er.message);
    return { action: w.action, ok: true, id: er.id };
  }
  if (w.action === 'addTodo') {
    var tr = handleTodoSave({ _user: user, title: s('title'), notes: s('notes'), dueDate: s('dueDate'), priority: s('priority'), shareMode: d.shareAll === true ? 'all' : 'self' });
    if (!tr.success) throw new Error(tr.message);
    return { action: w.action, ok: true, id: tr.id };
  }
  if (w.action === 'completeTodo') {
    var cr = handleTodoSetStatus({ _user: user, id: d.id, status: d.reopen === true ? 'todo' : 'done' });
    if (!cr.success) throw new Error(cr.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'saveCards' || w.action === 'discardCards') {
    return botCardsRun_(ctx, w, user);
  }
  if (w.action === 'deleteCustomer') {
    var dcr = botFindCustomerRow_(s('company'));
    var rdc = handleDeleteCustomer({ _user: user, rowIndex: dcr.row, companyName: dcr.obj['CompanyName'], force: d.force === true });
    if (!rdc.success) throw new Error(rdc.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteContact') {
    var dctn2 = String(botFindCustomerRow_(s('company')).obj['CompanyName']);
    var crow = 0;
    sheetToObjects(SHEET_CUSTOMER_CONTACTS).rows.forEach(function (r, i) { if (!crow && String(r['CompanyName']) === dctn2 && String(r['ContactName']).trim() === s('contactName')) crow = i + 2; });
    var rct = handleDeleteCustomerContact({ _user: user, rowIndex: crow, expect: { CompanyName: dctn2, ContactName: s('contactName') } });
    if (!rct.success) throw new Error(rct.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteCase') {
    var rcs = handleDeleteCase({ _user: user, caseId: findCase(s('caseId'))['CaseID'] });
    if (!rcs.success) throw new Error(rcs.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteProduct') {
    var rdp = handleDeleteProduct({ _user: user, rowIndex: botFindProduct_(s('internalModel')).row });
    if (!rdp.success) throw new Error(rdp.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deletePriceRecord') {
    var rpr = handleDeletePriceRecord({ _user: user, rowIndex: botPriceMatch_(s('internalModel'), s('date'), d.price).row.RowIndex });
    if (!rpr.success) throw new Error(rpr.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteCopyPost') {
    var rcp = handleCopyDeletePost({ _user: user, id: d.id });
    if (!rcp.success) throw new Error(rcp.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteEvent') {
    var rev = handleCalDeleteEvent({ _user: user, id: d.id });
    if (!rev.success) throw new Error(rev.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteTodo') {
    var rtd = handleTodoDelete({ _user: user, id: d.id });
    if (!rtd.success) throw new Error(rtd.message);
    return { action: w.action, ok: true };
  }
  if (w.action === 'deleteMemo') {
    botMemoOwn_(ctx, d.rowIndex, s('title'));
    var rmm = handleDeleteMemo({ _user: user, rowIndex: Number(d.rowIndex) });
    if (!rmm.success) throw new Error(rmm.message || '刪除失敗');
    return { action: w.action, ok: true };
  }
  if (w.action === 'saveCopyPost') {
    var post = { platform: s('platform') || 'Threads', topic: s('topic'), keywords: s('keywords'), tone: s('tone'), content: s('content'), status: s('scheduledFor') ? 'scheduled' : 'draft', scheduled_for: s('scheduledFor') };
    if (d.id) {
      var old = copyPostOut_(copyFindRow_(SHEET_COPY_POSTS, d.id).row);
      post = { platform: s('platform') || old.platform, topic: d.topic != null ? s('topic') : old.topic, keywords: d.keywords != null ? s('keywords') : old.keywords, tone: d.tone != null ? s('tone') : old.tone, content: d.content != null ? s('content') : old.content, status: s('scheduledFor') ? 'scheduled' : old.status, scheduled_for: s('scheduledFor') || old.scheduled_for, marketing: old.marketing, event: old.event, note: old.note };
    }
    var r12 = handleCopySavePost({ _user: user, id: d.id || 0, post: post });
    if (!r12.success) throw new Error(r12.message);
    return { action: w.action, ok: true, id: r12.id };
  }
  throw new Error('不能執行：' + w.action);
}

// ------------------------------------------------------------
// 名片收件匣：在 LINE 傳名片照片（單張或一次多張），機器人用視覺模型讀出欄位存進收件匣（BotCards），
// 同事說「整理名片」→ 助理列出清單 → 按確認才整批存成客戶 / 聯絡窗口。每個人的收件匣各自獨立。
// ------------------------------------------------------------
var BOT_CARD_FIELDS = { name: 'Name', title: 'Title', company: 'Company', phone: 'Phone', companyPhone: 'CompanyPhone', fax: 'Fax', email: 'Email', address: 'Address', taxId: 'TaxId', website: 'Website', note: 'Note' };
var BOT_CARD_MAX_INBOX = 300;

function botCardRows_() {
  return sheetToObjects(SHEET_BOT_CARDS).rows.map(function (r, i) {
    return { RowIndex: i + 2, id: Number(r['ID']) || 0, owner: String(r['Owner'] || ''), time: String(r['Time'] || ''), status: String(r['Status'] || 'pending'), batch: String(r['Batch'] || ''), name: String(r['Name'] || ''), title: String(r['Title'] || ''), company: String(r['Company'] || ''), phone: String(r['Phone'] || ''), companyPhone: String(r['CompanyPhone'] || ''), fax: String(r['Fax'] || ''), email: String(r['Email'] || ''), address: String(r['Address'] || ''), taxId: String(r['TaxId'] || ''), website: String(r['Website'] || ''), note: String(r['Note'] || ''), confidence: String(r['Confidence'] || ''), result: String(r['Result'] || '') };
  });
}

function botCardOut_(c) {
  var o = { id: c.id, status: c.status };
  ['name', 'title', 'company', 'phone', 'companyPhone', 'fax', 'email', 'address', 'taxId', 'website', 'note', 'batch', 'confidence', 'result'].forEach(function (k) { if (c[k]) o[k] = c[k]; });
  if (c.status === 'pending' && c.company) {
    var hit = botFindCustomerRow_(c.company);
    if (hit) o.existingCustomer = String(hit.obj['CompanyName']);
  }
  return o;
}

function botCardNote_(ctx) {
  return String(botCacheGet_('cardnote:' + ctx.ownerKey) || '');
}

/** 設定這批名片的註記（例如展會名稱），之後傳的名片都會帶上，也一併套用到收件匣裡待整理且還沒有註記的名片。 */
function botCardSetNote_(ctx, note) {
  note = botClip_(note, 60);
  botCachePut_('cardnote:' + ctx.ownerKey, note, 43200);
  withLock_(function () {
    botCardRows_().forEach(function (c) {
      if (c.owner === ctx.ownerKey && c.status === 'pending' && !c.batch) updateRowFields(SHEET_BOT_CARDS, c.RowIndex, { Batch: note });
    });
  });
  return note;
}

function botCardClean_(raw, field, n) {
  return botClip_(raw && raw[field], n).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

/** linebot 讀完名片照片後把結果丟進收件匣。body.cards = [{name,title,company,phone,companyPhone,fax,email,address,taxId,website,note,confidence}] */
function botStaffCardsOp_(id, body) {
  var ctx = botStaffCtx_(id);
  if (!ctx.ok) throw new Error(ctx.problem || '這個帳號還沒開通');
  botNeed_(ctx, 'customers', 'edit');
  var list = (Array.isArray(body.cards) ? body.cards : []).slice(0, 10);
  if (!list.length) return { added: [], pending: botCardRows_().filter(function (c) { return c.owner === ctx.ownerKey && c.status === 'pending'; }).length };
  var note = botCardNote_(ctx);
  var added = [];
  withLock_(function () {
    var rows = botCardRows_();
    var mine = rows.filter(function (c) { return c.owner === ctx.ownerKey; });
    if (mine.length >= BOT_CARD_MAX_INBOX) throw new Error('名片收件匣滿了（' + BOT_CARD_MAX_INBOX + ' 張），請先整理或丟棄舊的');
    var max = 0;
    rows.forEach(function (c) { max = Math.max(max, c.id); });
    list.forEach(function (raw) {
      var card = {};
      Object.keys(BOT_CARD_FIELDS).forEach(function (k) { card[k] = botCardClean_(raw, k, k === 'note' || k === 'address' ? 200 : 80); });
      if (!card.name && !card.company && !card.phone && !card.email) return; // 什麼都讀不到
      var row = { ID: ++max, Owner: ctx.ownerKey, Time: botNow_(), Status: 'pending', Batch: note, Confidence: botCardClean_(raw, 'confidence', 10), Result: '' };
      Object.keys(BOT_CARD_FIELDS).forEach(function (k) { row[BOT_CARD_FIELDS[k]] = card[k]; });
      // 收件匣裡已經有同一個人（Email 或 姓名 + 電話相同）→ 提醒重複，仍然收下（由同事決定）
      var dup = mine.filter(function (c) { return c.status === 'pending' && ((card.email && c.email.toLowerCase() === card.email.toLowerCase()) || (card.name && c.name === card.name && card.phone && c.phone === card.phone)); })[0];
      appendObjectRow(SHEET_BOT_CARDS, row);
      var out = { id: row.ID, name: card.name, title: card.title, company: card.company, phone: card.phone, email: card.email };
      if (dup) out.duplicateOf = dup.id;
      var hit = card.company ? botFindCustomerRow_(card.company) : null;
      if (hit) out.existingCustomer = String(hit.obj['CompanyName']);
      added.push(out);
      mine.push({ id: row.ID, status: 'pending', email: card.email, name: card.name, phone: card.phone });
    });
  });
  var pending = botCardRows_().filter(function (c) { return c.owner === ctx.ownerKey && c.status === 'pending'; }).length;
  botAudit_(ctx, 'write', '名片收件匣收下 ' + added.length + ' 張名片（待整理共 ' + pending + ' 張）');
  return { added: added, pending: pending, batchNote: note };
}

/** 這次要處理的名片：data.ids 有給就只處理那些，沒給就是這個人收件匣裡全部待整理的（最多 40 張）。 */
function botCardTargets_(ctx, d) {
  var want = null;
  if (Array.isArray(d.ids) && d.ids.length) {
    want = {};
    d.ids.forEach(function (i) { want[Number(i)] = true; });
  }
  return botCardRows_().filter(function (c) { return c.owner === ctx.ownerKey && c.status === 'pending' && (!want || want[c.id]); }).slice(0, 40);
}

function botCardMerge_(card, ov) {
  var m = Object.assign({}, card);
  Object.keys(BOT_CARD_FIELDS).forEach(function (k) {
    if (ov && ov[k] !== undefined && ov[k] !== null) m[k] = botClip_(ov[k], k === 'note' || k === 'address' ? 200 : 80);
  });
  return m;
}

/** 每張名片要怎麼處理：公司不存在 → 新增客戶；公司已存在（含這次前面剛要新增的）→ 新增聯絡窗口；沒有公司名稱 → 略過。 */
function botCardPlan_(cards, overrides, category) {
  var planned = {};
  var plan = [];
  cards.forEach(function (c) {
    var m = botCardMerge_(c, overrides[String(c.id)] || overrides[c.id]);
    var label = (m.name || '（無姓名）') + (m.title ? ' ' + m.title : '');
    if (!m.company) {
      plan.push({ id: c.id, kind: 'skip', card: m, text: '⚠️ #' + c.id + ' ' + label + '：名片上沒有公司名稱，略過（請告訴我公司名稱，或丟棄）' });
      return;
    }
    var key = normCompanyName_(m.company);
    var hit = botFindCustomerRow_(m.company);
    if (hit || planned[key]) {
      var cname = hit ? String(hit.obj['CompanyName']) : planned[key];
      var exists = hit && (normCompanyName_(hit.obj['Contact']) === normCompanyName_(m.name) || sheetToObjects(SHEET_CUSTOMER_CONTACTS).rows.some(function (r) { return String(r['CompanyName']) === cname && String(r['ContactName']).trim() === m.name; }));
      if (!m.name) {
        plan.push({ id: c.id, kind: 'skip', card: m, text: '⚠️ #' + c.id + ' ' + cname + '：名片上沒有姓名，略過' });
      } else if (exists) {
        plan.push({ id: c.id, kind: 'skip', card: m, text: '・#' + c.id + ' ' + cname + ' 已經有聯絡人「' + m.name + '」，略過' });
      } else {
        plan.push({ id: c.id, kind: 'addContact', company: cname, card: m, text: '・#' + c.id + ' ' + cname + ' 已是客戶 → 新增聯絡窗口 ' + label + (m.phone ? ' ' + m.phone : '') + (m.email ? ' ' + m.email : '') });
      }
      return;
    }
    planned[key] = m.company;
    plan.push({ id: c.id, kind: 'newCustomer', company: m.company, card: m, category: category, text: '・#' + c.id + ' 新增客戶 ' + m.company + '（' + label + (m.phone ? ' ' + m.phone : '') + (m.email ? ' ' + m.email : '') + '）' });
  });
  return plan;
}

function botCardNotes_(m, batch) {
  return [m.title ? '職稱：' + m.title : '', m.website ? '網站：' + m.website : '', m.fax ? '傳真：' + m.fax : '', m.note, '名片登入' + (batch ? '（' + batch + '）' : '') + ' ' + todayStr()].filter(Boolean).join('；');
}

function botCardsRun_(ctx, w, user) {
  var d = w.data || {};
  var targets = botCardTargets_(ctx, d);
  if (!targets.length) throw new Error('名片收件匣裡沒有符合的待整理名片');
  if (w.action === 'discardCards') {
    targets.forEach(function (c) { updateRowFields(SHEET_BOT_CARDS, c.RowIndex, { Status: 'discarded', Result: '已丟棄 ' + todayStr() }); });
    return { action: w.action, ok: true, discarded: targets.length };
  }
  var plan = botCardPlan_(targets, d.overrides || {}, d.category);
  var byId = {};
  targets.forEach(function (c) { byId[c.id] = c; });
  var done = { newCustomers: 0, contacts: 0, skipped: 0, failed: [] };
  plan.forEach(function (x) {
    var m = x.card;
    var batch = byId[x.id].batch;
    var result = '';
    try {
      if (x.kind === 'newCustomer') {
        var r1 = handleAddCustomer({ _user: user, companyName: m.company, contact: m.name, phone: m.phone, email: m.email, companyPhone: m.companyPhone, address: m.address, taxId: m.taxId, website: m.website, category: x.category || '一般客戶', urgency: '中', notes: botCardNotes_(m, batch), customerType: d.customerType || '', level: 2, fromProspect: d.fromProspect || null });
        if (!r1.success) throw new Error(r1.message);
        done.newCustomers++;
        result = '新增客戶 ' + m.company;
      } else if (x.kind === 'addContact') {
        var r2 = handleAddCustomerContact({ _user: user, companyName: x.company, contactName: m.name, title: m.title, phone: m.phone, email: m.email, notes: botCardNotes_({ website: m.website, fax: m.fax, note: m.note }, batch) });
        if (!r2.success) throw new Error(r2.message);
        done.contacts++;
        result = '新增聯絡窗口 → ' + x.company;
      } else {
        done.skipped++;
        return; // 略過的留在收件匣，請同事補資料或丟棄
      }
      updateRowFields(SHEET_BOT_CARDS, byId[x.id].RowIndex, { Status: 'saved', Result: result + ' ' + todayStr(), Company: m.company, Name: m.name, Title: m.title, Phone: m.phone, CompanyPhone: m.companyPhone, Email: m.email, Address: m.address, TaxId: m.taxId, Website: m.website, Fax: m.fax, Note: m.note });
    } catch (e) {
      done.failed.push('#' + x.id + '：' + e.message);
    }
  });
  if (done.failed.length) throw new Error('有 ' + done.failed.length + ' 張存入失敗（' + done.failed.join('；') + '）；已成功的 ' + (done.newCustomers + done.contacts) + ' 張不會重複存入');
  return { action: w.action, ok: true, newCustomers: done.newCustomers, contactsAdded: done.contacts, skipped: done.skipped };
}

// ------------------------------------------------------------
// 名片客戶專區（網頁 nameCards.html）：同一個收件匣（BotCards）的網頁版，每個人看自己的名片。
// 列表一次看完整欄位 → 編輯修正 → 登入成客戶（公司已是客戶就新增為聯絡窗口）/ 建立案件 / 新增聯繫行事曆 / 刪除。
// LINE 傳來的名片要先把 LINE 綁定到網站帳號（BOT 設定 → 員工助理），名片才會歸到這個帳號底下。
// ------------------------------------------------------------
function nameCardMine_(body, id) {
  var me = body._user.username;
  var card = botCardRows_().filter(function (c) { return c.owner === me && c.id === Number(id); })[0];
  if (!card) throw new Error('找不到這張名片（可能已經被刪除）');
  return card;
}

function nameCardOut_(c, customerNames) {
  var o = { id: c.id, status: c.status, time: c.time, batch: c.batch, confidence: c.confidence, result: c.result };
  Object.keys(BOT_CARD_FIELDS).forEach(function (k) { o[k] = c[k]; });
  if (c.company) o.existingCustomer = customerNames[normCompanyName_(c.company)] || '';
  return o;
}

function handleGetNameCards(body) {
  var me = body._user.username;
  var names = {};
  sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (r) { names[normCompanyName_(r['CompanyName'])] = String(r['CompanyName']); });
  var rows = botCardRows_().filter(function (c) { return c.owner === me && (c.status === 'pending' || c.status === 'saved'); });
  rows.sort(function (a, b) { return b.id - a.id; });
  return {
    success: true,
    pending: rows.filter(function (c) { return c.status === 'pending'; }).length,
    saved: rows.filter(function (c) { return c.status === 'saved'; }).length,
    cards: rows.slice(0, 300).map(function (c) { return nameCardOut_(c, names); }),
  };
}

/** 手動修正名片欄位（辨識錯的地方）。只改這張名片的紀錄，不會動已經登入的客戶資料。 */
function handleCardUpdate(body) {
  return withLock_(function () {
    var card;
    try {
      card = nameCardMine_(body, body.id);
    } catch (e) {
      return { success: false, message: e.message };
    }
    if (card.status !== 'pending' && card.status !== 'saved') return { success: false, message: '這張名片已經不在專區裡了' };
    var f = body.fields || {};
    var patch = {};
    Object.keys(BOT_CARD_FIELDS).forEach(function (k) {
      if (f[k] === undefined || f[k] === null) return;
      var v = botCardClean_(f, k, k === 'note' || k === 'address' ? 200 : 80);
      if (k === 'email') v = v.toLowerCase();
      patch[BOT_CARD_FIELDS[k]] = v;
    });
    if (!Object.keys(patch).length) return { success: false, message: '沒有要修改的欄位' };
    var merged = { name: card.name, company: card.company, phone: card.phone, email: card.email };
    Object.keys(BOT_CARD_FIELDS).forEach(function (k) { if (patch[BOT_CARD_FIELDS[k]] !== undefined) merged[k] = patch[BOT_CARD_FIELDS[k]]; });
    if (!merged.name && !merged.company && !merged.phone && !merged.email) return { success: false, message: '姓名、公司、電話、Email 至少要留一項' };
    patch.Confidence = 'edited';
    updateRowFields(SHEET_BOT_CARDS, card.RowIndex, patch);
    return { success: true };
  });
}

/** 登入成客戶：公司還不是客戶 → 新增客戶；已經是客戶 → 新增為聯絡窗口。回傳這次做了什麼，前端據此提示。 */
function handleCardToCustomer(body) {
  var card;
  try {
    card = nameCardMine_(body, body.id);
  } catch (e) {
    return { success: false, message: e.message };
  }
  if (card.status === 'saved') return { success: false, message: '這張名片已經登入過了（' + card.result + '）' };
  if (card.status !== 'pending') return { success: false, message: '這張名片已經不在專區裡了' };
  var ov = {};
  if (body.company) ov.company = String(body.company);
  var ovAll = {};
  ovAll[card.id] = ov;
  var plan = botCardPlan_([card], ovAll, body.category)[0];
  if (plan.kind === 'skip') {
    return { success: false, needCompany: !botCardMerge_(card, ov).company, message: plan.text.replace(/^[⚠️・\s]+#\d+\s*/, '') };
  }
  var ctx = { ownerKey: body._user.username };
  try {
    botCardsRun_(ctx, { action: 'saveCards', data: { ids: [card.id], overrides: ovAll, category: body.category, customerType: body.customerType || '', fromProspect: body.fromProspect || null } }, body._user);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var after = nameCardMine_(body, card.id);
  return { success: true, kind: plan.kind, company: after.company, result: after.result };
}

// ---- 依公司彙整名片：同一家公司的名片放在一起，看得到跟對方誰接觸過、是哪位同事收到的（全公司的名片，唯讀）----
/** 名片收件人（Owner）→ 顯示名稱：網站帳號用 Users 的姓名；沒綁定網站帳號的 LINE 成員用 LINE 名稱。 */
function cardOwnerNames_() {
  var names = {};
  sheetToObjects(SHEET_USERS).rows.forEach(function (u) { names[String(u['Username'])] = String(u['DisplayName'] || u['Username']); });
  try {
    botMemberRows_().forEach(function (m) {
      var id = String(m['LineUserId'] || '');
      if (id && !names[id]) names[id] = String(m['DisplayName'] || '') + '（LINE）';
    });
  } catch (e) {
    // 沒有員工助理成員表就略過
  }
  return names;
}

/**
 * 回傳 { companies: [{ key, company, names:[名片上出現過的寫法], customer, prospect, people:[...], collectors:[{ owner, name, count }], count, lastTime }] }。
 * body.company 有給 → 只回那一家（用公司名稱比對，「XX股份有限公司」「XX公司」視為同一家）；body.q 關鍵字篩選。
 * 只算待登入與已登入的名片（丟棄的不算）；沒有公司名稱的名片不列入。
 */
function handleCardCompanies(body) {
  var me = String(body._user.username);
  var ownerNames = cardOwnerNames_();
  var custIdx = psCustomerIndex_();
  var want = String(body.company || '').trim() ? psNameKey_(body.company) : '';
  var q = String(body.q || '').trim().toLowerCase();
  var groups = {};
  botCardRows_().forEach(function (c) {
    if (c.status !== 'pending' && c.status !== 'saved') return;
    if (!c.company) return;
    var key = psNameKey_(c.company);
    if (!key || (want && key !== want)) return;
    var g = groups[key] || (groups[key] = { key: key, names: {}, people: [], collectors: {}, lastTime: '', taxId: '' });
    g.names[c.company] = (g.names[c.company] || 0) + 1;
    if (c.taxId && !g.taxId) g.taxId = c.taxId;
    g.people.push({ id: c.id, name: c.name, title: c.title, phone: c.phone, companyPhone: c.companyPhone, email: c.email, owner: c.owner, ownerName: ownerNames[c.owner] || c.owner, mine: c.owner === me, time: c.time, batch: c.batch, status: c.status, result: c.result });
    g.collectors[c.owner] = (g.collectors[c.owner] || 0) + 1;
    if (String(c.time) > g.lastTime) g.lastTime = String(c.time);
  });
  // 開發名單比對（名稱或統編）：一次讀兩欄
  var psIdx = {};
  var sh = psSheet_(false);
  if (sh && sh.getLastRow() >= 2) {
    var n = sh.getLastRow() - 1;
    var pnames = psColVals_(sh, psCol_('Name'), n);
    var ptax = psColVals_(sh, psCol_('TaxId'), n);
    for (var i = 0; i < n; i++) {
      psIdx['n:' + psNameKey_(pnames[i])] = pnames[i];
      if (ptax[i]) psIdx['t:' + ptax[i]] = pnames[i];
    }
  }
  var list = Object.keys(groups).map(function (k) {
    var g = groups[k];
    var names = Object.keys(g.names).sort(function (a, b) { return g.names[b] - g.names[a] || b.length - a.length; });
    g.people.sort(function (a, b) { return String(b.time).localeCompare(String(a.time)); });
    var out = {
      key: k,
      company: names[0],
      names: names,
      customer: psCustomerOf_(custIdx, { Name: names[0], TaxId: g.taxId }),
      prospect: (g.taxId && psIdx['t:' + g.taxId]) || psIdx['n:' + k] || '',
      people: g.people,
      collectors: Object.keys(g.collectors).map(function (o) { return { owner: o, name: ownerNames[o] || o, count: g.collectors[o], mine: o === me }; }).sort(function (a, b) { return b.count - a.count; }),
      count: g.people.length,
      lastTime: g.lastTime,
    };
    return out;
  }).filter(function (g) {
    if (!q) return true;
    return [g.company, g.names.join(' '), g.people.map(function (p) { return [p.name, p.title, p.phone, p.email, p.ownerName, p.batch].join(' '); }).join(' ')].join(' ').toLowerCase().indexOf(q) > -1;
  });
  list.sort(function (a, b) { return b.count - a.count || String(b.lastTime).localeCompare(String(a.lastTime)); });
  return { success: true, companies: list.slice(0, 500), total: list.length };
}

function handleCardDelete(body) {
  return withLock_(function () {
    var card;
    try {
      card = nameCardMine_(body, body.id);
    } catch (e) {
      return { success: false, message: e.message };
    }
    getSheet(SHEET_BOT_CARDS).deleteRow(card.RowIndex);
    return { success: true };
  });
}

// ------------------------------------------------------------
// 長期記憶：個人的（只有本人的助理知道）與全公司的（每個人的助理都知道）
// ------------------------------------------------------------
function botMemoryAll_() {
  return sheetToObjects(SHEET_BOT_MEMORY).rows.map(function (r, i) {
    return { RowIndex: i + 2, id: Number(r['ID']) || 0, scope: r['Scope'] === 'all' ? 'all' : 'user', owner: String(r['Owner'] || ''), category: String(r['Category'] || ''), content: String(r['Content'] || ''), importance: botInt_(r['Importance'], 1, 5, 3), updatedAt: String(r['UpdatedAt'] || '') };
  });
}

/** 這個人的助理帶著的記憶：全公司 + 自己的，依重要度、最近修改排序（上限 maxItems）。 */
function botMemoryFor_(ctx) {
  var max = botStaffCfg_().memory.maxItems;
  var items = botMemoryAll_().filter(function (m) { return m.scope === 'all' || m.owner === ctx.ownerKey; });
  items.sort(function (a, b) { return b.importance - a.importance || String(b.updatedAt).localeCompare(String(a.updatedAt)); });
  return items.slice(0, Math.max(max, 1) * 3 > 300 ? 300 : max * 3).map(function (m) { return { id: m.id, scope: m.scope, category: m.category, content: m.content, importance: m.importance, updatedAt: m.updatedAt }; });
}

function botMemoryNextId_() {
  var max = 0;
  botMemoryAll_().forEach(function (m) { max = Math.max(max, m.id); });
  return max + 1;
}

/** 新增 / 修改 / 刪除一筆記憶（個人的只能動自己的；全公司的要有權限）。 */
function botMemoryWrite_(ctx, op) {
  var mode = String(op.mode || 'add');
  var scope = op.scope === 'all' ? 'all' : 'user';
  var cfg = botStaffCfg_().memory;
  if (scope === 'all' && !(cfg.canShared || blocksCanShare_(ctx))) throw new Error('只有有「BOT 設定」編輯權限的人（或管理員開放後）可以新增 / 修改全公司的記憶');
  var content = botClip_(op.content, 300);
  var category = BOT_MEMORY_CATEGORIES.indexOf(op.category) > -1 ? op.category : '其他';
  var importance = botInt_(op.importance, 1, 5, 3);
  if (mode === 'add') {
    if (!content) throw new Error('記憶內容不能空白');
    var mine = botMemoryAll_().filter(function (m) { return m.scope === scope && (scope === 'all' || m.owner === ctx.ownerKey); });
    if (mine.some(function (m) { return m.content === content; })) return { id: 0, duplicate: true };
    if (mine.length >= 200) throw new Error('記憶太多了（上限 200 筆），請先刪掉不需要的');
    var id = botMemoryNextId_();
    appendObjectRow(SHEET_BOT_MEMORY, { ID: id, Scope: scope, Owner: scope === 'all' ? '' : ctx.ownerKey, Category: category, Content: content, Importance: importance, UpdatedAt: botNow_() });
    return { id: id, content: content };
  }
  var target = botMemoryAll_().filter(function (m) { return m.id === Number(op.id); })[0];
  if (!target) throw new Error('找不到這筆記憶');
  if (target.scope === 'user' && target.owner !== ctx.ownerKey) throw new Error('這是別人的個人記憶');
  if (target.scope === 'all' && !(cfg.canShared || blocksCanShare_(ctx))) throw new Error('沒有權限修改全公司的記憶');
  if (mode === 'delete') {
    getSheet(SHEET_BOT_MEMORY).deleteRow(target.RowIndex);
    return { id: target.id, deleted: true };
  }
  if (!content) throw new Error('記憶內容不能空白');
  updateRowFields(SHEET_BOT_MEMORY, target.RowIndex, { Category: category, Content: content, Importance: importance, UpdatedAt: botNow_() });
  return { id: target.id, content: content };
}

// ------------------------------------------------------------
// BOT 設定頁（員工助理）
// ------------------------------------------------------------
function handleBotGetStaff(body) {
  var cfg = botStaffCfg_();
  var accounts = sheetToObjects(SHEET_USERS).rows.map(function (u) { return { username: String(u['Username']), name: String(u['DisplayName'] || u['Username']) }; });
  var names = {};
  accounts.forEach(function (a) { names[a.username] = a.name; });
  var members = botMemberRows_().map(function (m) {
    return {
      LineUserId: String(m['LineUserId']),
      DisplayName: String(m['DisplayName'] || ''),
      PictureUrl: String(m['PictureUrl'] || ''),
      Status: String(m['Status'] || BOT_STAFF_STATUS.PENDING),
      Role: String(m['Role'] || 'viewer'),
      PermsObj: cleanPerms_(m['Perms']),
      LinkedUsername: String(m['LinkedUsername'] || ''),
      LinkedName: m['LinkedUsername'] ? names[m['LinkedUsername']] || '（帳號已不存在）' : '',
      Note: String(m['Note'] || ''),
      PushDaily: m['PushDaily'] === true || String(m['PushDaily']).toUpperCase() === 'TRUE',
      IsFollowing: !(m['IsFollowing'] === false || String(m['IsFollowing']).toUpperCase() === 'FALSE'),
      FollowedAt: String(m['FollowedAt'] || ''),
      LastSeenAt: String(m['LastSeenAt'] || ''),
      ApprovedBy: String(m['ApprovedBy'] || ''),
    };
  });
  return {
    success: true,
    config: cfg,
    members: members,
    accounts: accounts,
    me: body._user.username,
    canLinkOthers: accessOf_(findUserRow_(body._user.username)).isAdmin,
    memory: botMemoryAll_(),
    memoryCategories: BOT_MEMORY_CATEGORIES,
    blocks: PERM_BLOCKS,
    writes: Object.keys(BOT_STAFF_WRITES).map(function (k) { return { key: k, label: BOT_STAFF_WRITES[k].label, block: BOT_STAFF_WRITES[k].block }; }),
  };
}

function handleBotSaveStaff(body) {
  return withLock_(function () {
    var cur = botCfg_('staff', {}) || {};
    var c = body.config || {};
    var next = Object.assign({}, cur);
    ['enabled', 'webEnabled'].forEach(function (k) { if (c[k] !== undefined) next[k] = c[k] === true; });
    ['welcome', 'pendingText', 'prompt'].forEach(function (k) { if (c[k] !== undefined) next[k] = String(c[k]).slice(0, 4000); });
    if (c.ceiling) next.ceiling = botStaffCeiling_(c.ceiling);
    if (Array.isArray(c.writes)) next.writes = botStaffWrites_(c.writes);
    if (c.hidePrice !== undefined) next.hidePrice = c.hidePrice === true;
    if (c.audit) next.audit = { enabled: c.audit.enabled !== false, reads: c.audit.reads !== false };
    if (c.push) next.push = Object.assign({}, cur.push || {}, { enabled: c.push.enabled === true, hour: botInt_(c.push.hour, 0, 23, 8) });
    if (c.memory) {
      var m = c.memory;
      next.memory = { enabled: m.enabled !== false, maxItems: botInt_(m.maxItems, 5, 100, 30), confirm: m.confirm !== false, canShared: m.canShared === true, auto: m.auto === true, autoEvery: botInt_(m.autoEvery, 2, 30, 6) };
    }
    botCfgSet_('staff', next);
    if (next.push && next.push.enabled) botInstallPushTrigger_();
    return { success: true, config: botStaffCfg_() };
  });
}

/** 儲存成員設定：{ lineUserId, status, role, perms, linkedUsername, note, pushDaily }（沒帶的欄位不改）。 */
function handleBotMemberSave(body) {
  return withLock_(function () {
    var m = botMemberFind_(String(body.lineUserId || ''));
    if (!m) return { success: false, message: '找不到這位成員' };
    var patch = {};
    if (body.status !== undefined) {
      var statuses = Object.keys(BOT_STAFF_STATUS).map(function (k) { return BOT_STAFF_STATUS[k]; });
      if (statuses.indexOf(body.status) < 0) return { success: false, message: '狀態不正確' };
      patch.Status = body.status;
      if (body.status === BOT_STAFF_STATUS.ACTIVE && m['Status'] !== BOT_STAFF_STATUS.ACTIVE) {
        patch.ApprovedBy = body._user.displayName || body._user.username;
        patch.ApprovedAt = botNow_();
      }
    }
    if (body.role !== undefined) {
      if (['editor', 'viewer', 'limited'].indexOf(body.role) < 0) return { success: false, message: '角色要是 編輯者 / 查看 / 特定' };
      patch.Role = body.role;
      var perms = body.role === 'limited' ? cleanPerms_(body.perms !== undefined ? body.perms : m['Perms']) : {};
      if (body.role === 'limited' && !Object.keys(perms).length) return { success: false, message: '「特定」至少要開放一個功能區塊' };
      patch.Perms = body.role === 'limited' ? JSON.stringify(perms) : '';
    }
    if (body.linkedUsername !== undefined) {
      var link = String(body.linkedUsername || '');
      if (link !== String(m['LinkedUsername'] || '')) {
        if (link && !findUserRow_(link)) return { success: false, message: '找不到網站帳號' };
        // 綁定別人的帳號 = 看得到那個人的個人備忘錄：只有系統管理員可以；其他人只能綁定自己的
        if (link && link !== body._user.username && !accessOf_(findUserRow_(body._user.username)).isAdmin) return { success: false, message: '🔐 只有系統管理員可以綁定其他人的網站帳號（你只能綁定自己的）' };
        patch.LinkedUsername = link;
      }
    }
    if (body.note !== undefined) patch.Note = botClip_(body.note, 300);
    if (body.pushDaily !== undefined) patch.PushDaily = body.pushDaily === true;
    updateRowFields(SHEET_BOT_MEMBERS, m.RowIndex, patch);
    // 開通 / 停用後，「新成員」通知就算處理完了
    if (patch.Status && patch.Status !== BOT_STAFF_STATUS.PENDING) botMemoDone_('botMember', m['LineUserId']);
    return { success: true };
  });
}

function botMemoDone_(linkType, linkId) {
  var sheet = getSheet(SHEET_MEMOS);
  var data = sheet.getDataRange().getValues();
  var h = data[0];
  var lt = h.indexOf('LinkType');
  var li = h.indexOf('LinkId');
  if (lt < 0 || li < 0) return;
  for (var i = data.length - 1; i >= 1; i--) if (data[i][lt] === linkType && String(data[i][li]) === String(linkId)) sheet.deleteRow(i + 1);
}

function handleBotMemberRemove(body) {
  return withLock_(function () {
    var m = botMemberFind_(String(body.lineUserId || ''));
    if (!m) return { success: false, message: '找不到這位成員' };
    getSheet(SHEET_BOT_MEMBERS).deleteRow(m.RowIndex);
    botMemoDone_('botMember', m['LineUserId']);
    botCacheRemove_([botStaffHistKey_(String(m['LineUserId'])), 'linep:' + m['LineUserId']]);
    return { success: true };
  });
}

function handleBotMemorySave(body) {
  var ctx = { ownerKey: body._user.username, access: accessOf_(findUserRow_(body._user.username)) };
  var d = body.data || {};
  try {
    // 後台新增的個人記憶歸「這個帳號」；全公司的不限
    var res = withLock_(function () { return botMemoryWrite_(ctx, d); });
    return { success: true, result: res };
  } catch (e) {
    return { success: false, message: e.message };
  }
}

function handleBotMemoryDelete(body) {
  var all = botMemoryAll_();
  var ids = {};
  (body.ids || []).forEach(function (x) { ids[Number(x)] = true; });
  return withLock_(function () {
    var n = 0;
    all.slice().sort(function (a, b) { return b.RowIndex - a.RowIndex; }).forEach(function (m) {
      if (ids[m.id]) {
        getSheet(SHEET_BOT_MEMORY).deleteRow(m.RowIndex);
        n++;
      }
    });
    return { success: true, deleted: n };
  });
}

// ------------------------------------------------------------
// 每日早報：每小時檢查一次，到設定的時間（台灣時間）通知機器人伺服器推播給勾了「每天推播早報」的成員
// ------------------------------------------------------------
function botInstallPushTrigger_() {
  var exists = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'botPushTick'; });
  if (!exists) ScriptApp.newTrigger('botPushTick').timeBased().everyHours(1).create();
}

function botPushTick() {
  var cfg = botStaffCfg_();
  if (!cfg.enabled || !cfg.push.enabled) return;
  var now = new Date();
  var hour = Number(Utilities.formatDate(now, 'GMT+8', 'H'));
  var today = todayStr();
  if (hour !== cfg.push.hour || cfg.push.last === today) return;
  var c = botCfg_('staff', {}) || {};
  c.push = Object.assign({}, c.push || {}, { last: today });
  botCfgSet_('staff', c);
  botPushRequest_();
}

function botPushRequest_() {
  var url = botGeneral_().botUrl;
  var secret = botKey_('staff');
  if (!url || !secret) throw new Error('還沒有設定機器人網址或 Bot 金鑰');
  var res = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/api/push', { method: 'post', contentType: 'application/json', headers: { 'x-bot-secret': secret }, muteHttpExceptions: true, payload: '{}' });
  return { code: res.getResponseCode(), body: String(res.getContentText()).slice(0, 300) };
}

/** 按「立即推播一次」：馬上請機器人伺服器推播早報給勾選的成員（測試用）。 */
function handleBotPushNow(body) {
  try {
    var r = botPushRequest_();
    if (r.code < 200 || r.code >= 300) return { success: false, message: '機器人伺服器回應 ' + r.code + '：' + r.body };
    return { success: true, message: r.body };
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/** linebot 的 pushTargets：要推早報的成員編號。 */
function botPushTargets_() {
  return botMemberRows_()
    .filter(function (m) { return m['Status'] === BOT_STAFF_STATUS.ACTIVE && (m['PushDaily'] === true || String(m['PushDaily']).toUpperCase() === 'TRUE') && !(m['IsFollowing'] === false || String(m['IsFollowing']).toUpperCase() === 'FALSE'); })
    .map(function (m) { return String(m['LineUserId']); });
}

// ------------------------------------------------------------
// 網站智能助理（右下角）：同一個機器人，用登入帳號本人的權限
//   網站 → 這裡驗證登入、記下「W 編號 → 帳號」10 分鐘 → 轉給機器人伺服器 /api/web；機器人拿不到登入權杖，
//   只能用 W 編號回頭查詢（權限 = 這個網站帳號）。
// ------------------------------------------------------------
function handleBotAssistInfo(body) {
  var cfg = botStaffCfg_();
  var reason = '';
  if (!cfg.enabled) reason = '員工助理還沒有啟用';
  else if (!cfg.webEnabled) reason = '網站智能助理沒有開放';
  else if (!botGeneral_().botUrl) reason = '機器人伺服器（Vercel）還沒有連線';
  else if (!botKey_('staff')) reason = '還沒有產生員工助理金鑰';
  return { success: true, enabled: !reason, reason: reason };
}

function handleBotAssist(body) {
  var cfg = botStaffCfg_();
  if (!cfg.enabled || !cfg.webEnabled) return { success: false, message: '網站智能助理沒有開放' };
  var url = botGeneral_().botUrl;
  var secret = botKey_('staff');
  if (!url || !secret) return { success: false, message: '機器人還沒連線：請系統管理員到「BOT 設定 → 連線與設定」完成設定' };
  var id = botWebId_(body._user.username);
  botCachePut_('webid:' + id, body._user.username, 600);
  var payload = { secret: secret, id: id, text: String(body.text || '').slice(0, 1500), confirm: body.confirm === true ? true : body.confirm === false ? false : undefined, token: body.token || '', reset: body.reset === true, displayName: body._user.displayName || body._user.username };
  var res;
  try {
    res = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/api/web', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(payload) });
  } catch (e) {
    return { success: false, message: '連不上機器人伺服器，請稍後再試' };
  }
  var json = {};
  try {
    json = JSON.parse(res.getContentText() || '{}');
  } catch (e) {
    return { success: false, message: '機器人伺服器回應格式錯誤（' + res.getResponseCode() + '）' };
  }
  if (res.getResponseCode() !== 200) return { success: false, message: json.error || '機器人伺服器錯誤（' + res.getResponseCode() + '）' };
  return { success: true, reply: json.reply || '', choices: json.choices || [], pending: json.pending || null };
}

// ============================================================
// ===== 以下來自 Copy.gs =====
// ============================================================
/**
 * ============================================================
 * Copy.gs - 文案製作（選用模組）
 * ------------------------------------------------------------
 * 社群 / 長文文案：選平台與主題 → 確認提示詞 → AI 產生 → 套用、改寫、儲存。
 * 提示詞在瀏覽器組好（讓使用者看過、可微調才送出），這裡只負責：
 *   - 存文案（CopyPosts）、素材庫（CopyLibrary：人設 / 發文風格 / 固定結尾）、AI 學習風格與文案專用 AI 模型（CopyConfig）
 *   - 呼叫 AI（文案專用模型依序備援；沒設定就沿用「BOT 設定 → AI 模型」）
 *   - 匯入 CetusSalesAgent 發文助手的 settings.json / data.json
 * AI 的呼叫函式在 Bot.gs（botCallAi_），所以要跟 Bot.gs 一起貼上。
 * 權限區塊 copy：查看 = 看文案 / 素材（可複製）；編輯 = 產生、儲存、改素材；刪除只有系統管理員。
 * ============================================================
 */

var SHEET_COPY_POSTS = 'CopyPosts';
var SHEET_COPY_LIB = 'CopyLibrary';
var SHEET_COPY_CFG = 'CopyConfig';

var COPY_PLATFORMS = ['Threads', 'Instagram', 'Facebook', 'X', 'LINE', 'YouTube', '方格子'];
var COPY_STATUS = ['draft', 'scheduled', 'posted'];
var COPY_KINDS = ['prompt', 'style', 'ending'];
var COPY_EVENT_FIELDS = ['theme', 'host', 'cohost', 'address', 'landmark', 'promo'];
var COPY_MAX_PROMPT = 40000;
var COPY_CELL_MAX = 49000;

function copySchema_() {
  return {
    schema: {
      CopyPosts: ['ID', 'Platform', 'Topic', 'Keywords', 'Tone', 'Marketing', 'EventJson', 'Content', 'Note', 'Status', 'ScheduledFor', 'Liked', 'CreatedBy', 'CreatedAt', 'UpdatedAt'],
      CopyLibrary: ['ID', 'Kind', 'Name', 'Text', 'Platform', 'Enabled'],
      CopyConfig: ['Key', 'Value'],
    },
    text: { CopyPosts: ['ScheduledFor'], CopyLibrary: [], CopyConfig: [] },
  };
}

function copyPerms_() {
  return {
    copyGetData: ['copy', 'r'],
    copySavePost: ['copy', 'w'], copySetLiked: ['copy', 'w'], copyGenerate: ['copy', 'w'], copySaveLib: ['copy', 'w'], copyToggleLib: ['copy', 'w'],
    copyImport: ['copy', 'w'], copySaveStyle: ['copy', 'w'], copySaveModels: ['copy', 'w'], copyTestModel: ['copy', 'w'],
    copyDeletePost: ['copy', 'd'], copyDeleteLib: ['copy', 'd'],
  };
}

function copyRoutes_() {
  return {
    copyGetData: { auth: true, fn: handleCopyGetData },
    copySavePost: { auth: true, fn: handleCopySavePost },
    copySetLiked: { auth: true, fn: handleCopySetLiked },
    copyDeletePost: { auth: true, fn: handleCopyDeletePost },
    copyGenerate: { auth: true, fn: handleCopyGenerate },
    copySaveLib: { auth: true, fn: handleCopySaveLib },
    copyToggleLib: { auth: true, fn: handleCopyToggleLib },
    copyDeleteLib: { auth: true, fn: handleCopyDeleteLib },
    copyImport: { auth: true, fn: handleCopyImport },
    copySaveStyle: { auth: true, fn: handleCopySaveStyle },
    copySaveModels: { auth: true, fn: handleCopySaveModels },
    copyTestModel: { auth: true, fn: handleCopyTestModel },
  };
}

// ------------------------------------------------------------
// 小工具
// ------------------------------------------------------------
function copyNow_() {
  return Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd HH:mm:ss');
}

function copyClip_(v, n) {
  var t = String(v == null ? '' : v);
  return t.length > n ? t.slice(0, n) : t;
}

function copyIsTrue_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

function copyCfgGet_(key, def) {
  var rows = sheetToObjects(SHEET_COPY_CFG).rows;
  for (var i = 0; i < rows.length; i++) {
    if (rows[i]['Key'] === key) {
      try {
        var v = JSON.parse(String(rows[i]['Value'] || 'null'));
        return v === null || v === undefined ? def : v;
      } catch (e) {
        return def;
      }
    }
  }
  return def;
}

function copyCfgSet_(key, value) {
  withLock_(function () {
    var sheet = getSheet(SHEET_COPY_CFG);
    var data = sheet.getDataRange().getValues();
    var json = JSON.stringify(value);
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === key) {
        sheet.getRange(i + 1, 2).setValue(json);
        return;
      }
    }
    appendObjectRow(SHEET_COPY_CFG, { Key: key, Value: json });
  });
}

function copyNextId_(sheetName) {
  var max = 0;
  sheetToObjects(sheetName).rows.forEach(function (r) {
    max = Math.max(max, Number(r['ID']) || 0);
  });
  return max + 1;
}

// ------------------------------------------------------------
// 文案
// ------------------------------------------------------------
function copyCleanEvent_(input) {
  var raw = input && typeof input === 'object' ? input : {};
  var schedule = (Array.isArray(raw.schedule) ? raw.schedule : [])
    .map(function (r) { return { date: copyClip_((r || {}).date, 40), time: copyClip_((r || {}).time, 40) }; })
    .slice(0, 31);
  var out = { schedule: schedule.length ? schedule : [{ date: '', time: '' }] };
  COPY_EVENT_FIELDS.forEach(function (k) { out[k] = copyClip_(raw[k], 200); });
  return out;
}

/** 整理一篇文案的輸入；回傳要寫進試算表的欄位。 */
function copyCleanPost_(p) {
  p = p || {};
  var platform = COPY_PLATFORMS.indexOf(p.platform) > -1 ? p.platform : 'Threads';
  var status = COPY_STATUS.indexOf(p.status) > -1 ? p.status : 'draft';
  var when = String(p.scheduled_for || '').slice(0, 10);
  var marketing = (Array.isArray(p.marketing) ? p.marketing : []).map(String).filter(function (k) { return /^[a-z]{2,12}$/.test(k); }).slice(0, 20);
  return {
    Platform: platform,
    Topic: copyClip_(p.topic, 2000),
    Keywords: copyClip_(p.keywords, 300),
    Tone: copyClip_(p.tone, 40),
    Marketing: marketing.join(','),
    EventJson: JSON.stringify(copyCleanEvent_(p.event)),
    Content: copyClip_(p.content, COPY_CELL_MAX),
    Note: copyClip_(p.note, 300),
    Status: status,
    ScheduledFor: /^\d{4}-\d{2}-\d{2}$/.test(when) ? when : '',
  };
}

function copyPostOut_(r) {
  var ev;
  try {
    ev = copyCleanEvent_(JSON.parse(String(r['EventJson'] || '{}')));
  } catch (e) {
    ev = copyCleanEvent_({});
  }
  return {
    id: Number(r['ID']) || 0,
    platform: String(r['Platform'] || 'Threads'),
    topic: String(r['Topic'] || ''),
    keywords: String(r['Keywords'] || ''),
    tone: String(r['Tone'] || ''),
    marketing: String(r['Marketing'] || '').split(',').filter(Boolean),
    event: ev,
    content: String(r['Content'] || ''),
    note: String(r['Note'] || ''),
    status: COPY_STATUS.indexOf(r['Status']) > -1 ? r['Status'] : 'draft',
    scheduled_for: String(r['ScheduledFor'] || '').slice(0, 10),
    liked: copyIsTrue_(r['Liked']),
    created_by: String(r['CreatedBy'] || ''),
    created_at: String(r['CreatedAt'] || ''),
    updated_at: String(r['UpdatedAt'] || ''),
  };
}

function copyFindRow_(sheetName, id) {
  var rows = sheetToObjects(sheetName).rows;
  for (var i = 0; i < rows.length; i++) if (Number(rows[i]['ID']) === Number(id)) return { rowIndex: i + 2, row: rows[i] };
  return null;
}

function copyLibOut_(r) {
  return {
    id: Number(r['ID']) || 0,
    kind: COPY_KINDS.indexOf(r['Kind']) > -1 ? r['Kind'] : 'prompt',
    name: String(r['Name'] || ''),
    text: String(r['Text'] || ''),
    platform: String(r['Platform'] || ''),
    enabled: !(r['Enabled'] === false || String(r['Enabled']).toUpperCase() === 'FALSE'),
  };
}

function copyStyle_() {
  var s = copyCfgGet_('style', {}) || {};
  return { profile: String(s.profile || ''), enabled: s.enabled !== false, updatedAt: String(s.updatedAt || '') };
}

function handleCopyGetData(body) {
  var posts = sheetToObjects(SHEET_COPY_POSTS).rows.map(copyPostOut_);
  posts.sort(function (a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); });
  var models = copyMaskedModels_();
  var botAvailable = typeof botAiList_ === 'function';
  var botUsing = botAvailable ? botAiList_().length : 0;
  return {
    success: true,
    posts: posts.slice(0, 300),
    total: posts.length,
    library: sheetToObjects(SHEET_COPY_LIB).rows.map(copyLibOut_),
    style: copyStyle_(),
    models: models,
    providers: typeof BOT_AI_PROVIDERS !== 'undefined' ? BOT_AI_PROVIDERS : {},
    aiReady: copyAiList_().length > 0,
    usingBotModels: models.length === 0 && botUsing > 0,
    botAvailable: botAvailable,
    today: todayStr(),
  };
}

function handleCopySavePost(body) {
  return withLock_(function () {
    var clean = copyCleanPost_(body.post);
    if (!clean.Content.trim() && !clean.Topic.trim()) return { success: false, message: '主題與內文都是空的' };
    var now = copyNow_();
    var id = Number(body.id) || 0;
    if (id) {
      var found = copyFindRow_(SHEET_COPY_POSTS, id);
      if (!found) return { success: false, message: '找不到這篇文案（可能已被刪除）' };
      clean.UpdatedAt = now;
      updateRowFields(SHEET_COPY_POSTS, found.rowIndex, clean);
      return { success: true, id: id };
    }
    id = copyNextId_(SHEET_COPY_POSTS);
    appendObjectRow(SHEET_COPY_POSTS, Object.assign({ ID: id, Liked: false, CreatedBy: body._user.username, CreatedAt: now, UpdatedAt: now }, clean));
    return { success: true, id: id };
  });
}

function handleCopySetLiked(body) {
  return withLock_(function () {
    var found = copyFindRow_(SHEET_COPY_POSTS, body.id);
    if (!found) return { success: false, message: '找不到這篇文案' };
    var liked = body.liked === true;
    if (liked && !String(found.row['Content'] || '').trim()) return { success: false, message: '內文是空的' };
    updateRowFields(SHEET_COPY_POSTS, found.rowIndex, { Liked: liked, UpdatedAt: copyNow_() });
    return { success: true, liked: liked };
  });
}

function handleCopyDeletePost(body) {
  return withLock_(function () {
    var found = copyFindRow_(SHEET_COPY_POSTS, body.id);
    if (!found) return { success: false, message: '找不到這篇文案' };
    getSheet(SHEET_COPY_POSTS).deleteRow(found.rowIndex);
    return { success: true };
  });
}

// ------------------------------------------------------------
// 素材庫
// ------------------------------------------------------------
function copyCleanLib_(it) {
  it = it || {};
  var kind = COPY_KINDS.indexOf(it.kind) > -1 ? it.kind : '';
  var name = copyClip_(String(it.name || '').trim(), 60);
  var text = copyClip_(String(it.text || '').trim(), 6000);
  if (!kind) throw new Error('素材類型不正確');
  if (!name) throw new Error('請輸入名稱');
  if (!text) throw new Error('內容不能空白');
  var platform = String(it.platform || '').trim();
  if (platform && platform !== '@social' && COPY_PLATFORMS.indexOf(platform) < 0) platform = '';
  return { Kind: kind, Name: name, Text: text, Platform: platform, Enabled: it.enabled !== false };
}

function handleCopySaveLib(body) {
  return withLock_(function () {
    var clean;
    try {
      clean = copyCleanLib_(body.item);
    } catch (e) {
      return { success: false, message: e.message };
    }
    var id = Number(body.id) || 0;
    if (id) {
      var found = copyFindRow_(SHEET_COPY_LIB, id);
      if (!found) return { success: false, message: '找不到這個素材' };
      updateRowFields(SHEET_COPY_LIB, found.rowIndex, clean);
      return { success: true, id: id };
    }
    id = copyNextId_(SHEET_COPY_LIB);
    appendObjectRow(SHEET_COPY_LIB, Object.assign({ ID: id }, clean));
    return { success: true, id: id };
  });
}

function handleCopyToggleLib(body) {
  return withLock_(function () {
    var found = copyFindRow_(SHEET_COPY_LIB, body.id);
    if (!found) return { success: false, message: '找不到這個素材' };
    updateRowFields(SHEET_COPY_LIB, found.rowIndex, { Enabled: body.enabled === true });
    return { success: true };
  });
}

function handleCopyDeleteLib(body) {
  return withLock_(function () {
    var found = copyFindRow_(SHEET_COPY_LIB, body.id);
    if (!found) return { success: false, message: '找不到這個素材' };
    getSheet(SHEET_COPY_LIB).deleteRow(found.rowIndex);
    return { success: true };
  });
}

/** 匯入發文助手的檔案：settings.json（prompts / styles / endings）或 data.json（文案陣列） */
function handleCopyImport(body) {
  return withLock_(function () {
    var text = String(body.json || '');
    if (!text) return { success: false, message: '沒有內容' };
    if (text.length > 5000000) return { success: false, message: '檔案太大（上限 5MB）' };
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { success: false, message: '檔案不是正確的 JSON' };
    }
    var now = copyNow_();
    if (Array.isArray(data)) {
      var rows = data.filter(function (p) { return p && typeof p === 'object' && (String(p.content || '').trim() || String(p.topic || '').trim()); }).slice(0, 500);
      if (!rows.length) return { success: false, message: '檔案裡沒有可匯入的文案' };
      var id = copyNextId_(SHEET_COPY_POSTS);
      rows.forEach(function (p) {
        var when = String(p.when || '').slice(0, 10);
        var clean = copyCleanPost_({ platform: p.platform, topic: p.topic, keywords: p.keywords, tone: p.tone, marketing: p.marketing, event: p.event, content: p.content, note: p.note, status: p.status, scheduled_for: when });
        appendObjectRow(SHEET_COPY_POSTS, Object.assign({ ID: id++, Liked: false, CreatedBy: body._user.username, CreatedAt: now, UpdatedAt: now }, clean));
      });
      return { success: true, message: '已匯入 ' + rows.length + ' 篇文案', count: rows.length };
    }
    if (!data || typeof data !== 'object' || (!data.prompts && !data.styles && !data.endings)) {
      return { success: false, message: '看不出這是發文助手的檔案（要有 prompts／styles／endings，或是文案陣列）' };
    }
    var have = {};
    sheetToObjects(SHEET_COPY_LIB).rows.forEach(function (r) { have[r['Kind'] + '|' + r['Name']] = true; });
    var nid = copyNextId_(SHEET_COPY_LIB);
    var added = 0;
    [['prompts', 'prompt'], ['styles', 'style'], ['endings', 'ending']].forEach(function (pair) {
      (Array.isArray(data[pair[0]]) ? data[pair[0]] : []).forEach(function (it) {
        if (added >= 200) return;
        var c;
        try {
          c = copyCleanLib_({ kind: pair[1], name: it && it.name, text: it && it.text, platform: it && it.platform, enabled: true });
        } catch (e) {
          return; // 格式不對的項目略過
        }
        if (have[c.Kind + '|' + c.Name]) return;
        have[c.Kind + '|' + c.Name] = true;
        appendObjectRow(SHEET_COPY_LIB, Object.assign({ ID: nid++ }, c));
        added++;
      });
    });
    if (!added) return { success: false, message: '沒有新的素材可匯入（名稱相同的會略過）' };
    return { success: true, message: '已匯入 ' + added + ' 個素材', count: added };
  });
}

// ------------------------------------------------------------
// AI 學習風格 / AI 模型
// ------------------------------------------------------------
function handleCopySaveStyle(body) {
  var s = copyStyle_();
  if (body.profile !== undefined) s.profile = copyClip_(body.profile, 3000);
  if (body.enabled !== undefined) s.enabled = body.enabled === true;
  s.updatedAt = copyNow_();
  copyCfgSet_('style', s);
  return { success: true, style: s };
}

function copyStoredModels_() {
  var m = copyCfgGet_('models', []);
  return Array.isArray(m) ? m : [];
}

function copyMaskedModels_() {
  if (typeof BOT_AI_PROVIDERS === 'undefined') return [];
  return copyStoredModels_().filter(function (m) { return aiEntryKeys_(m).length; }).map(aiEntryMask_);
}

/** 文案專用的各組（含金鑰）。 */
function copyEntries_() {
  if (typeof BOT_AI_PROVIDERS === 'undefined') return [];
  return copyStoredModels_().map(function (m) { return aiEntryNorm_(m, 'copy'); }).filter(Boolean);
}

/** 文案專用 AI 嘗試順序（含金鑰，只在伺服器內部用；多模型、多金鑰同 BOT 設定）；沒設定就沿用 BOT 設定的 AI。 */
function copyAiList_() {
  if (typeof BOT_AI_PROVIDERS === 'undefined') return [];
  var out = aiChain_(copyEntries_());
  if (!out.length && typeof botAiList_ === 'function') return botAiList_('copy');
  return out;
}

function handleCopySaveModels(body) {
  if (typeof BOT_AI_PROVIDERS === 'undefined') return { success: false, message: '需要同時貼上 Bot.gs（AI 呼叫在那裡）' };
  return withLock_(function () {
    var old = copyStoredModels_().filter(function (m) { return aiEntryKeys_(m).length; }); // 跟畫面拿到的清單同一個編號
    var models = [];
    (Array.isArray(body.models) ? body.models : []).slice(0, 5).forEach(function (m, i) {
      if (!m) return;
      var e = aiEntryFromInput_(m, old, i);
      if (e) models.push(e);
    });
    copyCfgSet_('models', models);
    return { success: true, models: copyMaskedModels_() };
  });
}

/** 測試文案專用的第 index 組（每個模型 × 每支金鑰）；沒有文案專用的組就測 BOT 設定那份的第 index 個。 */
function handleCopyTestModel(body) {
  var i = Number(body.index) || 0;
  var entries = copyEntries_();
  if (entries.length) return entries[i] ? aiTestEntry_(entries[i]) : { success: false, message: '沒有第 ' + (i + 1) + ' 個 AI 模型' };
  var list = copyAiList_();
  if (!list.length) return { success: false, message: '還沒有設定 AI（或金鑰是空的）' };
  if (!list[i]) return { success: false, message: '沒有第 ' + (i + 1) + ' 個 AI 模型' };
  var c = list[i];
  return aiTestEntry_({ provider: c.provider, apiKeys: [c.apiKey], models: [c.model], endpoint: c.endpoint, source: c.source, name: c.name });
}

/** 送出瀏覽器組好（使用者確認過）的提示詞給 AI；依序備援，回傳文字與用到的模型。 */
function handleCopyGenerate(body) {
  var prompt = String(body.prompt || '').trim();
  if (!prompt) return { success: false, message: '缺少提示詞' };
  if (prompt.length > COPY_MAX_PROMPT) return { success: false, message: '提示詞太長（上限 ' + COPY_MAX_PROMPT + ' 字）' };
  if (typeof botCallAi_ !== 'function') return { success: false, message: '需要同時貼上 Bot.gs（AI 呼叫在那裡）' };
  var list = copyAiList_();
  if (!list.length) return { success: false, message: '還沒有設定 AI 模型：請到「文案製作 → AI 模型」（或「BOT 設定 → AI 模型」）填入 API Key' };
  var system = '你是專業的文案寫手。嚴格依照使用者提示詞的格式與限制輸出，使用繁體中文。';
  var failures = [];
  for (var i = 0; i < list.length; i++) {
    try {
      var text = botCallAi_(list[i], system, [{ role: 'user', text: prompt }], { maxTokens: 8000 });
      return { success: true, text: text, model: BOT_AI_PROVIDERS[list[i].provider].name + '／' + list[i].model, failures: failures };
    } catch (e) {
      failures.push(e.message);
    }
  }
  return { success: false, message: 'AI 都失敗了：' + failures.join('；').slice(0, 500) };
}

// ============================================================
// 開發名單庫（Prospects）
// 從政府公開資料（經濟部生產中工廠名錄等）、展覽名錄、自己整理的 CSV 匯入大量「潛在客戶」，
// 依產業分類 / 來源 / 縣市 / 開發狀態篩選，標記誰在開發。
// 資料量很大（單一來源就超過 10 萬筆），所以放在獨立的試算表「AOI開發名單庫」（ID 存在指令碼屬性 PROSPECT_SSID，
// 第一次匯入時自動建立），不佔用主資料庫的 1,000 萬格上限。
// 匯入由網頁把 CSV 切成小批（每批約 2,000 筆）送來；篩選、分頁、統計都在這裡做。
// ============================================================
var PS_SHEET = 'Prospects';
// 前 7 欄是「篩選用」：Source〜Has 連續放在一起，一次讀就好；Search 只有關鍵字搜尋時才讀。
var PS_COLS = ['Key', 'Source', 'City', 'CatCodes', 'Stage', 'Has', 'Search', 'Name', 'TaxId', 'RegNo', 'Address', 'Owner', 'Category', 'Products', 'Status', 'Org', 'Website', 'Phone', 'Email', 'Contact', 'Notes', 'Optout', 'AssignedTo', 'ImportedAt', 'UpdatedAt', 'Enriched', 'EnrichedAt', 'EnrichNote', 'ExtraContacts', 'NextFollowUp', 'LastContactAt', 'Hidden', 'HiddenAt', 'HiddenBy', 'ConvertedTo', 'ConvertedAt', 'Type', 'MailSubject', 'MailBody', 'MailAt', 'MailSentAt', 'Peer', 'Contacts', 'Tags'];
var PS_LOG_SHEET = 'ProspectLogs';
var PS_SAMPLE_SHEET = 'MailSamples';
var PS_SAMPLE_COLS = ['ID', 'Time', 'User', 'Kind', 'Company', 'Subject', 'Body', 'Before'];
var PS_SAMPLE_MAX = 300; // 最多留幾封學習範例，超過刪最舊的
var PS_SAMPLE_USE = 4; // 寫信時參考幾封
var PS_LOG_COLS = ['ID', 'Key', 'Time', 'User', 'Method', 'Content', 'Stage', 'NextFollowUp'];
var PS_LOG_METHODS = ['電話', 'Email', '拜訪', 'LINE', '展覽', '其他'];
var PS_STAGES = ['未處理', '開發中', '已聯絡', '有興趣', '無意願', '已轉客戶', '其他業務已開發', '同業不開發', '無效']; // 其他業務已開發 / 同業不開發：使用者 12-10 要求跟「無效」分開
var PS_MERGE_FIELDS = ['Address', 'Owner', 'Category', 'Products', 'Status', 'Org', 'Website', 'Phone', 'Email', 'Contact', 'Type'];
var PS_IMPORT_MAX = 3000;
var PS_EXPORT_MAX = 5000;
var PS_CITIES = ['臺北市', '新北市', '桃園市', '臺中市', '臺南市', '高雄市', '基隆市', '新竹市', '嘉義市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義縣', '屏東縣', '宜蘭縣', '花蓮縣', '臺東縣', '澎湖縣', '金門縣', '連江縣'];
// 行政院主計總處「行業統計分類」製造業中類（經濟部工廠登記的產業類別就是這個代碼）
var PS_INDUSTRY = {
  '08': '食品製造業', '09': '飲料製造業', '10': '菸草製造業', '11': '紡織業', '12': '成衣及服飾品製造業', '13': '皮革、毛皮及其製品製造業',
  '14': '木竹製品製造業', '15': '紙漿、紙及紙製品製造業', '16': '印刷及資料儲存媒體複製業', '17': '石油及煤製品製造業', '18': '化學材料及肥料製造業',
  '19': '其他化學製品製造業', '20': '藥品及醫用化學製品製造業', '21': '橡膠製品製造業', '22': '塑膠製品製造業', '23': '非金屬礦物製品製造業',
  '24': '基本金屬製造業', '25': '金屬製品製造業', '26': '電子零組件製造業', '27': '電腦、電子產品及光學製品製造業', '28': '電力設備及配備製造業',
  '29': '機械設備製造業', '30': '汽車及其零件製造業', '31': '其他運輸工具及其零件製造業', '32': '家具製造業', '33': '其他製造業', '34': '產業用機械設備維修及安裝業',
};

function prospectPerms_() {
  return {
    prospectStatus: ['prospects', 'r'], prospectQuery: ['prospects', 'r'], prospectExport: ['prospects', 'r'],
    prospectUpdate: ['prospects', 'w'], prospectBulk: ['prospects', 'w'], prospectImport: ['prospects', 'w'],
    prospectEnrichPlan: ['prospects', 'w'], prospectEnrich: ['prospects', 'w'],
    prospectLogs: ['prospects', 'r'], prospectLogAdd: ['prospects', 'w'], workAgenda: ['customers', 'r'], prospectImportCheck: ['prospects', 'w'],
    prospectClear: ['admin', 'd'],
    prospectMailCfg: ['prospects', 'r'], prospectMailCfgSave: ['admin', 'w'], prospectMailPreview: ['prospects', 'w'], prospectMailSend: ['prospects', 'w'], prospectMailBulk: ['prospects', 'w'], prospectMailRewrite: ['prospects', 'w'],
    prospectToCustomer: ['prospects', 'w'], prospectDelete: ['prospects', 'd'], prospectLookup: ['customers', 'r'],
    prospectRename: ['prospects', 'w'],
    prospectMailSamples: ['prospects', 'r'], prospectMailSampleDelete: ['prospects', 'w'],
  };
}

function prospectRoutes_() {
  return {
    prospectStatus: { auth: true, fn: handleProspectStatus },
    prospectQuery: { auth: true, fn: handleProspectQuery },
    prospectExport: { auth: true, fn: handleProspectExport },
    prospectUpdate: { auth: true, fn: handleProspectUpdate },
    prospectBulk: { auth: true, fn: handleProspectBulk },
    prospectImport: { auth: true, fn: handleProspectImport },
    prospectEnrichPlan: { auth: true, fn: handleProspectEnrichPlan },
    prospectEnrich: { auth: true, fn: handleProspectEnrich },
    prospectLogs: { auth: true, fn: handleProspectLogs },
    workAgenda: { auth: true, fn: handleWorkAgenda },
    prospectImportCheck: { auth: true, fn: handleProspectImportCheck },
    prospectLogAdd: { auth: true, fn: handleProspectLogAdd },
    prospectClear: { auth: true, fn: handleProspectClear },
    prospectMailCfg: { auth: true, fn: handleProspectMailCfg },
    prospectMailCfgSave: { auth: true, fn: handleProspectMailCfgSave },
    prospectMailPreview: { auth: true, fn: handleProspectMailPreview },
    prospectMailSend: { auth: true, fn: handleProspectMailSend },
    prospectMailBulk: { auth: true, fn: handleProspectMailBulk },
    prospectMailRewrite: { auth: true, fn: handleProspectMailRewrite },
    prospectToCustomer: { auth: true, fn: handleProspectToCustomer },
    prospectDelete: { auth: true, fn: handleProspectDelete },
    prospectLookup: { auth: true, fn: handleProspectLookup },
    prospectRename: { auth: true, fn: handleProspectRename },
    prospectMailSamples: { auth: true, fn: handleProspectMailSamples },
    prospectMailSampleDelete: { auth: true, fn: handleProspectMailSampleDelete },
    claudeApi: { auth: false, fn: handleClaudeApi }, // Claude 專用金鑰（不用登入，用金鑰驗證；見檔尾）
  };
}

// ---------- 儲存 ----------
function psSs_(create) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('PROSPECT_SSID');
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (e) {
      if (!create) throw new Error('開發名單庫試算表打不開（可能被刪除或沒有權限）');
    }
  }
  if (!create) return null;
  var ss = SpreadsheetApp.create('AOI開發名單庫');
  props.setProperty('PROSPECT_SSID', ss.getId());
  return ss;
}

/** 取得名單分頁；create = true 時沒有就建立（含標題列、全欄純文字）。沒建立過又 create = false → null。 */
function psSheet_(create) {
  var ss = psSs_(create);
  if (!ss) return null;
  var sh = ss.getSheetByName(PS_SHEET);
  if (sh) return psEnsureShape_(sh);
  if (!create) return null;
  ['工作表1', 'Sheet1'].forEach(function (n) {
    var d = ss.getSheetByName(n);
    if (!sh && d && d.getLastRow() === 0) {
      d.setName(PS_SHEET);
      sh = d;
    }
  });
  if (!sh) sh = ss.insertSheet(PS_SHEET);
  if (sh.getMaxColumns() < PS_COLS.length) sh.insertColumnsAfter(sh.getMaxColumns(), PS_COLS.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, PS_COLS.length).setValues([PS_COLS]).setFontWeight('bold').setBackground('#eef2f7');
  sh.setFrozenRows(1);
  // 統編、電話、登記編號都要純文字，不然開頭的 0 會被吃掉
  sh.getRange(1, 1, sh.getMaxRows(), PS_COLS.length).setNumberFormat('@');
  return sh;
}

/** 舊版建立的名單分頁（欄位比現在少）：補上新欄位的標題、欄數、純文字格式，已經匯入的資料不動。 */
function psEnsureShape_(sh) {
  var have = sh.getLastColumn();
  if (have >= PS_COLS.length) return sh;
  if (sh.getMaxColumns() < PS_COLS.length) sh.insertColumnsAfter(sh.getMaxColumns(), PS_COLS.length - sh.getMaxColumns());
  var missing = PS_COLS.slice(have);
  sh.getRange(1, have + 1, 1, missing.length).setValues([missing]).setFontWeight('bold').setBackground('#eef2f7');
  sh.getRange(1, have + 1, sh.getMaxRows(), missing.length).setNumberFormat('@');
  if (missing.indexOf('Type') > -1) psMigrateType_(sh);
  return sh;
}

function psCol_(name) {
  return PS_COLS.indexOf(name) + 1;
}

function psObj_(arr) {
  var o = {};
  PS_COLS.forEach(function (c, i) {
    o[c] = arr[i] == null ? '' : arr[i];
  });
  return o;
}

function psArr_(o) {
  return PS_COLS.map(function (c) {
    return o[c] == null ? '' : o[c];
  });
}

function psColVals_(sh, col, n) {
  return n < 1 ? [] : sh.getRange(2, col, n, 1).getValues().map(function (r) {
    return String(r[0]);
  });
}

/** 讀指定的列（列號陣列）。相鄰的列合併成一次讀取；太分散就整段一次讀。回傳 { 列號: 值陣列 }。 */
function psReadRows_(sh, rows) {
  var sorted = rows.slice().sort(function (a, b) { return a - b; }).filter(function (r, i, a) { return i === 0 || r !== a[i - 1]; });
  var out = {};
  if (!sorted.length) return out;
  var runs = [];
  sorted.forEach(function (r) {
    var last = runs[runs.length - 1];
    if (last && r - last.end <= 30) last.end = r;
    else runs.push({ start: r, end: r });
  });
  if (runs.length > 200) runs = [{ start: sorted[0], end: sorted[sorted.length - 1] }];
  var want = {};
  sorted.forEach(function (r) { want[r] = true; });
  runs.forEach(function (run) {
    var vals = sh.getRange(run.start, 1, run.end - run.start + 1, PS_COLS.length).getValues();
    vals.forEach(function (v, i) {
      if (want[run.start + i]) out[run.start + i] = v;
    });
  });
  return out;
}

// ---------- 欄位清理 / 衍生欄位 ----------
function psClean_(v, max, keepNewline) {
  var s = v == null ? '' : String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u200B\uFEFF]/g, '');
  s = keepNewline ? s.replace(/[ \t\u3000]+/g, ' ').replace(/\r\n?/g, '\n').trim() : s.replace(/[\s\u3000]+/g, ' ').trim();
  return s.slice(0, max || 200);
}

/** 統一編號：8 碼數字（Excel 吃掉開頭 0 變 7 碼會補回）；不是就當作沒有。 */
function psTaxId_(v) {
  var s = String(v == null ? '' : v).replace(/\D/g, '');
  if (s.length === 7) s = '0' + s;
  return s.length === 8 ? s : '';
}

function psWebsite_(v) {
  var s = psClean_(v, 200).replace(/\s/g, '');
  if (!s) return '';
  if (/^[a-z][a-z0-9+.\-]*:/i.test(s) && !/^https?:\/\//i.test(s)) return ''; // javascript: 之類的不收
  return s;
}

function psEmail_(v) {
  var s = psClean_(v, 120).split(/[;,，；\s]+/)[0].toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
}

function psCityOf_(address) {
  var a = String(address || '').replace(/^\d{3,6}\s*/, '').replace(/台/g, '臺').replace(/^桃園縣/, '桃園市');
  for (var i = 0; i < PS_CITIES.length; i++) if (a.indexOf(PS_CITIES[i]) === 0) return PS_CITIES[i];
  return '';
}

/** 產業類別文字 → [{code, name}]。工廠登記的格式是「29機械設備製造業、25金屬製品製造業」（代碼 2 碼開頭，名稱裡也可能有頓號）；其他來源是自由文字，用符號切開。 */
function psCatParse_(s) {
  s = String(s || '').replace(/\u3000/g, ' ').trim();
  var out = [];
  var add = function (code, name) {
    if (code && out.every(function (o) { return o.code !== code; })) out.push({ code: code, name: name });
  };
  if (/^\d{2}/.test(s)) {
    (s.match(/\d{2}[^\d]*/g) || []).forEach(function (t) {
      add(t.slice(0, 2), t.slice(2).replace(/[、,，;；\s]+$/, '').trim());
    });
  } else {
    s.split(/[、,，;；\/／|]/).forEach(function (t) {
      t = t.trim().slice(0, 30);
      add(t, t);
    });
  }
  return out;
}

function psKey_(r) {
  if (r.RegNo) return 'R:' + r.RegNo;
  if (r.TaxId) return 'T:' + r.TaxId;
  return 'N:' + String(r.Name || '').toLowerCase();
}

/** 補齊衍生欄位：縣市、產業代碼、有無聯絡方式、搜尋文字、Key。 */
// ---- 其他聯絡人（Contacts 欄：JSON [{ name, title, phone, email }]，最多 10 位；主要聯絡人仍是 Contact / Phone / Email）----
var PS_CONTACTS_MAX = 10;

/** 文字裡所有合法的 Email（可以用逗號、分號、空白、頓號分開，也能從「信箱：a@x.com、b@y.com｜電話…」這種文字裡挑出來），去重，最多 10 個。 */
function psEmailList_(v) {
  var out = [];
  (String(v == null ? '' : v).match(/[^\s@,;，；、：:｜|<>()（）"']+@[^\s@,;，；、：:｜|<>()（）"']+/g) || []).forEach(function (x) {
    var e = psEmail_(x);
    if (e && out.indexOf(e) < 0 && out.length < PS_CONTACTS_MAX) out.push(e);
  });
  return out;
}

/** 整理其他聯絡人：陣列或 JSON 字串都可以；strict = true 時 Email 格式錯就丟錯誤（手動編輯用），否則丟掉那個 Email。 */
function psContactsClean_(raw, strict) {
  var arr = raw;
  if (typeof raw === 'string') {
    try {
      arr = raw ? JSON.parse(raw) : [];
    } catch (e) {
      arr = [];
    }
  }
  var out = [];
  (Array.isArray(arr) ? arr : []).forEach(function (c) {
    c = c || {};
    var em = String(c.email || '').trim();
    var x = { name: psClean_(c.name, 60), title: psClean_(c.title, 40), phone: psClean_(c.phone, 60), email: psEmail_(em) };
    if (em && !x.email && strict) throw new Error('其他聯絡人的 Email 格式不正確：' + em.slice(0, 60));
    if (!x.name && !x.phone && !x.email) return;
    if (out.length >= PS_CONTACTS_MAX) {
      if (strict) throw new Error('其他聯絡人最多 ' + PS_CONTACTS_MAX + ' 位');
      return;
    }
    out.push(x);
  });
  return out;
}

/** 這家的收件信箱：主要 Email + 其他聯絡人的 Email（不含查官網時另外找到、放在「其他聯絡方式」的）。 */
function psMailTo_(o) {
  var out = [];
  [o.Email].concat(psContactsClean_(o.Contacts).map(function (c) { return c.email; })).forEach(function (e) {
    e = psEmail_(e);
    if (e && out.indexOf(e) < 0) out.push(e);
  });
  return out;
}

/** 把新的聯絡人併進既有的（只新增：同一個 Email、或沒有 Email 但同名的不重複加；主要聯絡人也不重複）。回傳有沒有新增。 */
function psContactsMerge_(o, incoming) {
  var cur = psContactsClean_(o.Contacts);
  var seen = {};
  if (o.Email) seen['e:' + String(o.Email).toLowerCase()] = true;
  if (o.Contact) seen['n:' + o.Contact] = true;
  cur.forEach(function (c) {
    if (c.email) seen['e:' + c.email] = true;
    if (c.name) seen['n:' + c.name] = true;
  });
  var added = false;
  psContactsClean_(incoming).forEach(function (c) {
    if (cur.length >= PS_CONTACTS_MAX) return;
    if (c.email ? seen['e:' + c.email] : seen['n:' + c.name]) return;
    cur.push(c);
    if (c.email) seen['e:' + c.email] = true;
    if (c.name) seen['n:' + c.name] = true;
    added = true;
  });
  if (added) o.Contacts = JSON.stringify(cur);
  return added;
}

function psDerive_(r) {
  r.City = psCityOf_(r.Address) || r.City || '';
  r.CatCodes = psCatParse_(r.Category).map(function (c) { return c.code; }).join('|');
  var others = psContactsClean_(r.Contacts);
  r.Has = (r.Phone || others.some(function (c) { return c.phone; }) ? 'P' : '') + (psMailTo_(r).length ? 'E' : '') + (r.Website ? 'W' : '') + (r.Enriched ? 'C' : '') + (r.Hidden ? 'H' : '') + psTypeLetter_(r.Type); // C = 已經查過官網 / 聯絡方式；H = 隱藏；D / U = 設備商 / 一般使用者
  r.Search = [r.Name, r.TaxId, r.Owner, r.Products, r.Address, r.Phone, r.Email, r.Website, r.Contact].concat(others.map(function (c) { return [c.name, c.title, c.phone, c.email].join(' '); })).join(' ').toLowerCase().replace(/台/g, '臺').replace(/\s+/g, ' ').slice(0, 400);
  r.Key = psKey_(r);
  return r;
}

/** 匯入的一筆（前端已經把欄位對好英文名稱）→ 清理後的名單物件。沒有名稱就丟掉（回 null）。 */
function psIncoming_(o, source) {
  var r = {
    Name: psClean_(o.Name, 120), TaxId: psTaxId_(o.TaxId), RegNo: psClean_(o.RegNo, 30).replace(/\s/g, ''), Address: psClean_(o.Address, 200),
    Owner: psClean_(o.Owner, 60), Category: psClean_(o.Category, 300), Products: psClean_(o.Products, 400), Status: psClean_(o.Status, 40), Org: psClean_(o.Org, 40),
    Website: psWebsite_(o.Website), Phone: psClean_(o.Phone, 60), Email: psEmail_(o.Email), Contact: psClean_(o.Contact, 80), Notes: psClean_(o.Notes, 500, true),
    Source: source, Stage: '', Optout: '', AssignedTo: '',
    MailSubject: psClean_(o.MailSubject, 120), MailBody: psClean_(o.MailBody, 4000, true),
    Peer: psClean_(o.Peer, 120),
  };
  if (!r.Name) return null;
  r.Contacts = JSON.stringify(psContactsClean_(o.Contacts));
  if (r.Contacts === '[]') r.Contacts = '';
  if (r.MailBody) r.MailAt = nowStr();
  else r.MailSubject = '';
  r.Type = psTypeOf_(o.Type) || psGuessType_(r);
  return r;
}

/** 把新資料合併進既有的一筆：預設只補「原本是空的」欄位；update = true 時有差異的欄位也更新。開發狀態 / 備註 / 指派 / 拒絕聯絡一律不動。回傳有沒有改變。 */
function psMergeInto_(ex, inc, update) {
  var changed = false;
  PS_MERGE_FIELDS.forEach(function (f) {
    if (inc[f] && (!ex[f] || (update && ex[f] !== inc[f]))) {
      ex[f] = inc[f];
      changed = true;
    }
  });
  if (!ex.RegNo && inc.RegNo) {
    ex.RegNo = inc.RegNo;
    changed = true;
  }
  if (!ex.TaxId && inc.TaxId) {
    ex.TaxId = inc.TaxId;
    changed = true;
  }
  if (update && inc.Name && ex.Name !== inc.Name && (!ex.RegNo || ex.RegNo === inc.RegNo)) {
    ex.Name = inc.Name;
    changed = true;
  }
  if (inc.Contacts && psContactsMerge_(ex, inc.Contacts)) changed = true;
  if (!ex.Notes && inc.Notes) {
    ex.Notes = inc.Notes;
    changed = true;
  }
  if (inc.Tags) {
    var mt = psTags_([ex.Tags, inc.Tags].join('、'));
    if (mt !== String(ex.Tags || '')) {
      ex.Tags = mt;
      changed = true;
    }
  }
  if (!ex.Peer && inc.Peer) {
    ex.Peer = inc.Peer; // 可能是同業的說明：只補空白
    changed = true;
  }
  if (!ex.MailBody && inc.MailBody) {
    // 匯入的信件內容：只在還沒有草稿時寫入（已有草稿、已寄出的都不覆蓋）
    ex.MailSubject = inc.MailSubject || '鑫堡 AOI 檢測方案｜' + ex.Name;
    ex.MailBody = inc.MailBody;
    ex.MailAt = inc.MailAt || nowStr();
    changed = true;
  }
  var srcs = String(ex.Source || '').split('、').filter(Boolean);
  if (srcs.indexOf(inc.Source) < 0) {
    srcs.push(inc.Source);
    ex.Source = srcs.join('、');
    changed = true;
  }
  return changed;
}

// ---------- 匯入 ----------
/** 官網比對用的網域（www 與子網域都去掉，例如 chs.chienshern.com.tw → chienshern.com.tw）；社群、黃頁、電商這類共用網站不算。 */
function psSiteKey_(v) {
  var host = psHost_(psNormalizeSite_(v));
  return host ? psBaseDomain_(host) : '';
}

function psSiteMapAdd_(map, website, row, tax) {
  var d = psSiteKey_(website);
  if (d && !map[d]) map[d] = { row: row, tax: String(tax || '') };
}

/** 統編、登記編號、名稱都對不到時，用官網網域找同一家（兩邊都有統編但不同 = 不同公司，不算）。 */
function psSiteMatch_(map, rec) {
  var hit = map[psSiteKey_(rec.Website)];
  if (!hit || (rec.TaxId && hit.tax && hit.tax !== rec.TaxId)) return 0;
  return hit.row;
}

function handleProspectImport(body) {
  var rows = body.rows;
  if (!Array.isArray(rows) || !rows.length) return { success: false, message: '沒有要匯入的資料' };
  if (rows.length > PS_IMPORT_MAX) return { success: false, message: '一次最多匯入 ' + PS_IMPORT_MAX + ' 筆，請分批送' };
  var source = psClean_(body.source, 60).replace(/[、|]/g, ',');
  if (!source) return { success: false, message: '請填「來源」（例如：經濟部生產中工廠名錄）' };
  var update = !!body.update;
  var tags = psTags_(body.tags); // 這批名單一起加上的自訂分類
  return withLock_(function () {
    var sh = psSheet_(true);
    var last = sh.getLastRow();
    var n = Math.max(0, last - 1);
    var keyCol = psColVals_(sh, 1, n);
    var taxCol = psColVals_(sh, psCol_('TaxId'), n);
    var regCol = psColVals_(sh, psCol_('RegNo'), n);
    var nameCol = psColVals_(sh, psCol_('Name'), n);
    var siteCol = psColVals_(sh, psCol_('Website'), n);
    var keyMap = {};
    var taxFirst = {};
    var taxNoReg = {};
    var nameMap = {}; // 沒有統編的資料用公司名稱比對（跟匯入前檢查一致）
    var siteMap = {}; // 官網網域比對：同一家用英文名、中文名各匯入一次時抓得到
    for (var i = 0; i < n; i++) {
      psSiteMapAdd_(siteMap, siteCol[i], i + 2, taxCol[i]);
      keyMap[keyCol[i]] = i + 2;
      var t = taxCol[i];
      if (t) {
        if (!taxFirst[t]) taxFirst[t] = i + 2;
        if (!regCol[i] && !taxNoReg[t]) taxNoReg[t] = i + 2;
      }
      var nk0 = psNameKey_(nameCol[i]);
      if (nk0 && !nameMap[nk0]) nameMap[nk0] = i + 2;
    }
    var now = nowStr();
    var nextRow = last + 1;
    var firstNew = nextRow;
    var steps = []; // { row, rec, isNew }
    var invalid = 0;
    rows.forEach(function (o) {
      var rec = psIncoming_(o || {}, source);
      if (!rec) {
        invalid++;
        return;
      }
      if (tags) rec.Tags = tags;
      psDerive_(rec);
      var target = keyMap[rec.Key];
      if (!target && rec.TaxId) target = rec.RegNo ? taxNoReg[rec.TaxId] : taxFirst[rec.TaxId];
      if (!target && !rec.TaxId && !rec.RegNo) target = nameMap[psNameKey_(rec.Name)];
      if (!target) target = psSiteMatch_(siteMap, rec);
      if (target) {
        steps.push({ row: target, rec: rec, isNew: false, forceUpdate: !!(o && o._update), unhide: !!(o && o._unhide) });
        return;
      }
      var row = nextRow++;
      keyMap[rec.Key] = row;
      var nk1 = psNameKey_(rec.Name);
      if (nk1 && !nameMap[nk1]) nameMap[nk1] = row;
      psSiteMapAdd_(siteMap, rec.Website, row, rec.TaxId);
      if (rec.TaxId) {
        if (!taxFirst[rec.TaxId]) taxFirst[rec.TaxId] = row;
        if (!rec.RegNo && !taxNoReg[rec.TaxId]) taxNoReg[rec.TaxId] = row;
      }
      rec.ImportedAt = now;
      rec.UpdatedAt = now;
      steps.push({ row: row, rec: rec, isNew: true });
    });

    // 需要合併的既有列：一次讀進來
    var existingRows = steps.filter(function (s) { return !s.isNew && s.row < firstNew; }).map(function (s) { return s.row; });
    var read = psReadRows_(sh, existingRows);
    var objs = {};
    var added = 0;
    var merged = 0;
    var same = 0;
    var dupInBatch = 0;
    var hiddenSkipped = 0;
    var hiddenSeen = {};
    var changedRows = {};
    steps.forEach(function (s) {
      if (s.isNew) {
        objs[s.row] = s.rec;
        added++;
        return;
      }
      if (!objs[s.row]) objs[s.row] = psObj_(read[s.row]);
      var ex = objs[s.row];
      var unhid = false;
      if (ex.Hidden) {
        if (!s.unhide) {
          if (!hiddenSeen[s.row]) hiddenSkipped++;
          hiddenSeen[s.row] = true;
          return; // 隱藏名單：不新增、不更新
        }
        ex.Hidden = '';
        ex.HiddenAt = '';
        ex.HiddenBy = '';
        unhid = true;
      }
      var changed = psMergeInto_(ex, s.rec, update || s.forceUpdate) || unhid;
      if (changed) {
        ex.UpdatedAt = now;
        psDerive_(ex);
      }
      if (s.row >= firstNew) {
        dupInBatch++; // 同一批裡重複的列：合併進同批的新列，最後一起寫，不算新增也不算更新
      } else if (changed) {
        if (!changedRows[s.row]) merged++;
        changedRows[s.row] = true;
      } else if (!changedRows[s.row]) {
        same++;
      }
    });

    if (nextRow > firstNew) {
      var data = [];
      for (var r = firstNew; r < nextRow; r++) data.push(psArr_(objs[r]));
      ensureRows_(sh, nextRow - 1);
      var range = sh.getRange(firstNew, 1, data.length, PS_COLS.length);
      range.setNumberFormat('@');
      range.setValues(data);
    }
    // 改過的既有列：相鄰的合併成一次寫入
    var rowsChanged = Object.keys(changedRows).map(Number).sort(function (a, b) { return a - b; });
    var i2 = 0;
    while (i2 < rowsChanged.length) {
      var j = i2;
      while (j + 1 < rowsChanged.length && rowsChanged[j + 1] === rowsChanged[j] + 1) j++;
      var block = [];
      for (var k = i2; k <= j; k++) block.push(psArr_(objs[rowsChanged[k]]));
      sh.getRange(rowsChanged[i2], 1, block.length, PS_COLS.length).setValues(block);
      i2 = j + 1;
    }
    PropertiesService.getScriptProperties().setProperty('PS_LAST_IMPORT', JSON.stringify({ time: now, source: source, by: (body._user && body._user.username) || '' }));
    return { success: true, added: added, merged: merged, same: same, invalid: invalid, duplicateInBatch: dupInBatch, hiddenSkipped: hiddenSkipped, total: Math.max(0, sh.getLastRow() - 1) };
  });
}

// ---------- 篩選 ----------
function psList_(v, max) {
  return (Array.isArray(v) ? v : []).map(function (x) { return String(x); }).filter(Boolean).slice(0, max || 60);
}

function psFilter_(b) {
  b = b || {};
  var q = String(b.q || '').toLowerCase().replace(/台/g, '臺').split(/\s+/).filter(Boolean).slice(0, 6);
  var has = String(b.has || '').replace(/[^PEW]/g, '');
  var assigned = b.assigned === 'me' || b.assigned === 'none' ? b.assigned : '';
  var site = b.site === 'unchecked' || b.site === 'checked' ? b.site : '';
  var follow = b.follow === 'due' || b.follow === 'planned' || b.follow === 'none' ? b.follow : '';
  var dueBy = isDateStr(b.dueBy) ? String(b.dueBy) : '';
  var hidden = b.hidden === 'only' ? 'only' : '';
  var ptypes = psList_(b.ptypes, 3).filter(function (x) { return x === 'D' || x === 'U' || x === 'N'; });
  return { hidden: hidden, ptypes: ptypes, q: q, tags: psList_(b.tags), imps: psList_(b.imps), sources: psList_(b.sources), cities: psList_(b.cities), cats: psList_(b.cats), stages: psList_(b.stages), has: has, assigned: assigned, site: site, follow: follow, dueBy: dueBy };
}

function psSet_(arr) {
  var o = {};
  arr.forEach(function (x) { o[x] = true; });
  return o;
}

/**
 * 篩選 + 統計。scan = Source〜Has 五欄的值；search = 搜尋欄（沒有關鍵字就不用讀）；asg = 指派欄（沒用到就不用讀）。
 * 每個分面（來源 / 縣市 / 產業 / 狀態 / 聯絡方式）的數字 = 「套用其他所有條件、不含自己」的筆數，
 * 所以選了某個產業後，來源與縣市的數字會跟著變，但產業清單仍看得到其他產業有幾筆可選。
 * 一個迴圈、每列算 6 個條件：全過 → 計入所有分面；只有 1 個沒過 → 只計入那個沒過的分面。
 */
function psRun_(scan, search, asg, f, me, fol, today, tagCol, impCol) {
  var sSet = psSet_(f.sources), cSet = psSet_(f.cities), kSet = psSet_(f.cats), tSet = psSet_(f.stages), ySet = psSet_(f.ptypes || []);
  var gSet = psSet_(f.tags || []), iSet = psSet_(f.imps || []);
  var fac = { source: {}, city: {}, cat: {}, stage: {}, has: {}, ptype: {}, tag: {}, imp: {} };
  var hits = [];
  var hiddenN = 0;
  var bump = function (m, k) { m[k] = (m[k] || 0) + 1; };
  for (var i = 0; i < scan.length; i++) {
    var r = scan[i];
    var hid = String(r[4]).indexOf('H') > -1;
    if (hid) hiddenN++;
    if (f.hidden === 'only' ? !hid : hid) continue; // 隱藏名單：平常不出現、不計入任何統計
    var srcs = String(r[0]).split('、');
    var city = String(r[1]) || '未知';
    var cats = String(r[2]).split('|');
    var stage = String(r[3]) || PS_STAGES[0];
    var has = String(r[4]);
    var ptype = has.indexOf('D') > -1 ? 'D' : has.indexOf('U') > -1 ? 'U' : 'N';
    var tags = tagCol ? psTagList_(tagCol[i]) : [];
    var imp = impCol ? String(impCol[i] || '').slice(0, 10) || '未知' : '未知';
    var fl = [true, true, true, true, true, true, true, true, true]; // source, city, cat, stage, has, other(q / assigned), type, tag, imp
    if (f.sources.length) fl[0] = srcs.some(function (x) { return sSet[x]; });
    if (f.cities.length) fl[1] = !!cSet[city];
    if (f.cats.length) fl[2] = cats.some(function (x) { return kSet[x]; });
    if (f.stages.length) fl[3] = !!tSet[stage];
    if (f.ptypes && f.ptypes.length) fl[6] = !!ySet[ptype];
    if (f.tags && f.tags.length) fl[7] = f.tags.indexOf('（未分類）') > -1 && !tags.length ? true : tags.some(function (x) { return gSet[x]; });
    if (f.imps && f.imps.length) fl[8] = !!iSet[imp];
    if (f.has) for (var h = 0; h < f.has.length; h++) if (has.indexOf(f.has.charAt(h)) < 0) fl[4] = false;
    if (f.site === 'unchecked' && has.indexOf('C') > -1) fl[4] = false;
    if (f.site === 'checked' && has.indexOf('C') < 0) fl[4] = false;
    if (f.q.length) {
      var text = String(search[i]);
      for (var t = 0; t < f.q.length; t++) if (text.indexOf(f.q[t]) < 0) fl[5] = false;
    }
    if (f.assigned && fl[5]) {
      var who = String(asg[i]);
      fl[5] = f.assigned === 'me' ? who === me : !who;
    }
    if (f.follow && fl[5]) {
      var nd = String(fol[i] || '');
      fl[5] = f.follow === 'due' ? !!nd && nd <= today : f.follow === 'planned' ? nd > today : !nd;
    }
    var miss = 0, which = -1;
    for (var k = 0; k < 9; k++) if (!fl[k]) { miss++; which = k; }
    if (miss > 1 || (miss === 1 && which === 5)) continue;
    if (miss === 0) hits.push(i);
    if (miss === 0 || which === 0) srcs.forEach(function (x) { if (x) bump(fac.source, x); });
    if (miss === 0 || which === 1) bump(fac.city, city);
    if (miss === 0 || which === 2) cats.forEach(function (x) { if (x) bump(fac.cat, x); });
    if (miss === 0 || which === 3) bump(fac.stage, stage);
    if (miss === 0 || which === 4) for (var p = 0; p < has.length; p++) if ('HDU'.indexOf(has.charAt(p)) < 0) bump(fac.has, has.charAt(p));
    if (miss === 0 || which === 6) bump(fac.ptype, ptype);
    if (miss === 0 || which === 7) (tags.length ? tags : ['（未分類）']).forEach(function (x) { bump(fac.tag, x); });
    if (miss === 0 || which === 8) bump(fac.imp, imp);
  }
  return { hits: hits, facets: fac, hidden: hiddenN };
}

function psFacetList_(m, order) {
  var list = Object.keys(m).map(function (k) { return { v: k, n: m[k] }; });
  if (order) list.sort(function (a, b) { return order.indexOf(a.v) - order.indexOf(b.v); });
  else list.sort(function (a, b) { return b.n - a.n || (a.v < b.v ? -1 : 1); });
  return list;
}

/** 依篩選條件讀表、算出符合的列（陣列索引，0 = 第 2 列）與各分面統計。 */
function psMatch_(sh, body) {
  var f = psFilter_(body);
  var n = Math.max(0, sh.getLastRow() - 1);
  if (!n) return { f: f, n: 0, hits: [], hidden: 0, facets: { source: {}, city: {}, cat: {}, stage: {}, has: {}, ptype: {}, tag: {}, imp: {} } };
  var scan = sh.getRange(2, 2, n, 5).getValues();
  var search = f.q.length ? psColVals_(sh, psCol_('Search'), n) : null;
  var me = String((body._user && body._user.username) || '');
  var asg = f.assigned ? psColVals_(sh, psCol_('AssignedTo'), n) : null;
  var fol = f.follow ? psColVals_(sh, psCol_('NextFollowUp'), n) : null;
  var today = f.dueBy || todayStr();
  var tagCol = psColVals_(sh, psCol_('Tags'), n);
  var impCol = psColVals_(sh, psCol_('ImportedAt'), n);
  var res = psRun_(scan, search, asg, f, me, fol, today, tagCol, impCol);
  // 看「待追蹤 / 已排定」時，依追蹤日期排序（最早要聯繫的在最前面）
  if (fol && f.follow !== 'none') res.hits.sort(function (a, b) { return fol[a] < fol[b] ? -1 : fol[a] > fol[b] ? 1 : a - b; });
  res.f = f;
  res.n = n;
  return res;
}

function psOut_(arr, rowNum) {
  var o = psObj_(arr);
  delete o.Search;
  o.HasMail = o.MailBody ? 1 : 0;
  delete o.MailBody; // 信件全文只在「預覽 / 寄信」時才讀
  o.RowIndex = rowNum;
  o.Stage = o.Stage || PS_STAGES[0];
  return o;
}

// ---------- 查詢 / 狀態 ----------
function handleProspectStatus(body) {
  var sh = psSheet_(false);
  var last = {};
  try {
    last = JSON.parse(PropertiesService.getScriptProperties().getProperty('PS_LAST_IMPORT') || '{}');
  } catch (e) {
    last = {};
  }
  var eq = psEnrichQuota_();
  var out = { success: true, ready: !!sh, total: sh ? Math.max(0, sh.getLastRow() - 1) : 0, stages: PS_STAGES, industry: PS_INDUSTRY, last: last, enrich: { source: psEnrichSource_(), limit: eq.limit, used: eq.used } };
  try {
    var u = sh && body._user ? findUserRow_(body._user.username) : null;
    if (u && u['Role'] === 'admin' && sh.getParent) out.url = sh.getParent().getUrl(); // 只給系統管理員看試算表連結
  } catch (e) {
    // 取不到連結不影響狀態查詢
  }
  return out;
}

function handleProspectQuery(body) {
  var sh = psSheet_(false);
  var empty = { success: true, ready: !!sh, total: 0, all: 0, hidden: 0, page: 1, pages: 1, rows: [], facets: { source: [], city: [], cat: [], stage: [], has: [], ptype: [], tag: [], imp: [] }, industry: PS_INDUSTRY, stages: PS_STAGES };
  if (!sh || sh.getLastRow() < 2) return empty;
  var res = psMatch_(sh, body);
  var size = Math.min(100, Math.max(10, Math.floor(Number(body.size)) || 30));
  var pages = Math.max(1, Math.ceil(res.hits.length / size));
  var page = Math.min(pages, Math.max(1, Math.floor(Number(body.page)) || 1));
  var rowNums = res.hits.slice((page - 1) * size, page * size).map(function (i) { return i + 2; });
  var read = psReadRows_(sh, rowNums);
  return {
    success: true, ready: true, all: res.n, hidden: res.hidden, total: res.hits.length, page: page, pages: pages, size: size,
    rows: psMarkCustomers_(rowNums.map(function (r) { return psOut_(read[r], r); })),
    facets: {
      source: psFacetList_(res.facets.source),
      city: psFacetList_(res.facets.city),
      cat: psFacetList_(res.facets.cat).sort(function (a, b) { return a.v < b.v ? -1 : a.v > b.v ? 1 : 0; }),
      stage: psFacetList_(res.facets.stage, PS_STAGES),
      has: psFacetList_(res.facets.has),
      ptype: psFacetList_(res.facets.ptype || {}),
      tag: psFacetList_(res.facets.tag || {}),
      imp: psFacetList_(res.facets.imp || {}).sort(function (a, b) { return a.v === '未知' ? 1 : b.v === '未知' ? -1 : a.v < b.v ? 1 : a.v > b.v ? -1 : 0; }),
    },
    industry: PS_INDUSTRY, stages: PS_STAGES,
  };
}

function handleProspectExport(body) {
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
  var res = psMatch_(sh, body);
  var take = res.hits.slice(0, PS_EXPORT_MAX).map(function (i) { return i + 2; });
  var read = psReadRows_(sh, take);
  return { success: true, total: res.hits.length, exported: take.length, truncated: res.hits.length > take.length, rows: take.map(function (r) { return psOut_(read[r], r); }) };
}

// ---------- 修改 ----------
/** 負責業務：前端送 '@me' 代表「我」，由伺服器換成登入帳號（畫面上的顯示名稱不一定等於帳號）。 */
function psAssignee_(v, body) {
  var s = psClean_(v, 40);
  return s === '@me' ? String((body._user && body._user.username) || '') : s;
}

var PS_EDITABLE = { Tags: 1, Contacts: 1, Stage: 1, Notes: 1, Website: 1, Phone: 1, Email: 1, Contact: 1, Optout: 1, AssignedTo: 1, NextFollowUp: 1, Type: 1 };

function psCheckStage_(v) {
  var s = psClean_(v, 20);
  if (s && PS_STAGES.indexOf(s) < 0) throw new Error('開發狀態只能是：' + PS_STAGES.join('、'));
  return s === PS_STAGES[0] ? '' : s;
}

function handleProspectUpdate(body) {
  var f = body.fields || {};
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh) return { success: false, message: '名單庫還是空的' };
    var key = String(body.key || '');
    if (!key) return { success: false, message: '缺少名單編號' };
    var row = Math.floor(Number(body.row)) || 0;
    var arr = row >= 2 ? psReadRows_(sh, [row])[row] : null;
    if (!arr || String(arr[0]) !== key) {
      // 列號可能因為別人刪除 / 排序而變了：用 Key 重新找
      var n = Math.max(0, sh.getLastRow() - 1);
      var idx = psColVals_(sh, 1, n).indexOf(key);
      if (idx < 0) return { success: false, message: '找不到這筆名單（可能已被刪除），請重新整理' };
      row = idx + 2;
      arr = psReadRows_(sh, [row])[row];
    }
    var o = psObj_(arr);
    try {
      Object.keys(f).forEach(function (k) {
        if (!PS_EDITABLE[k]) return;
        var v = f[k];
        if (k === 'Stage') o.Stage = psCheckStage_(v);
        else if (k === 'Notes') o.Notes = psClean_(v, 500, true);
        else if (k === 'Website') o.Website = psWebsite_(v);
        else if (k === 'Email') {
          var em = String(v || '').trim();
          o.Email = psEmail_(em);
          if (em && !o.Email) throw new Error('Email 格式不正確');
        } else if (k === 'Optout') o.Optout = v ? 'Y' : '';
        else if (k === 'AssignedTo') o.AssignedTo = psAssignee_(v, body);
        else if (k === 'NextFollowUp') o.NextFollowUp = psDate_(v);
        else if (k === 'Type') o.Type = psTypeStrict_(v);
        else if (k === 'Tags') o.Tags = psTags_(v);
        else if (k === 'Contacts') {
          var cs = psContactsClean_(v, true);
          o.Contacts = cs.length ? JSON.stringify(cs) : '';
        }
        else o[k] = psClean_(v, k === 'Phone' ? 60 : 80);
      });
    } catch (e) {
      return { success: false, message: e.message };
    }
    o.UpdatedAt = nowStr();
    psDerive_(o);
    sh.getRange(row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
    return { success: true, row: psOut_(psArr_(o), row) };
  });
}

/** 一次改很多筆（勾選的，或是「符合目前篩選的全部」）的開發狀態 / 指派 / 拒絕聯絡。用整欄讀寫，十萬筆也只要幾秒。 */
function handleProspectBulk(body) {
  var set = body.set || {};
  var upd = {};
  try {
    if (set.Stage !== undefined) upd.Stage = psCheckStage_(set.Stage);
    if (set.AssignedTo !== undefined) upd.AssignedTo = psAssignee_(set.AssignedTo, body);
    if (set.Optout !== undefined) upd.Optout = set.Optout ? 'Y' : '';
    if (set.Hidden !== undefined) {
      upd.Hidden = set.Hidden ? 'Y' : '';
      upd.HiddenAt = set.Hidden ? nowStr() : '';
      upd.HiddenBy = set.Hidden ? String((body._user && body._user.username) || '') : '';
    }
    if (set.Type !== undefined) upd.Type = psTypeStrict_(set.Type);
    var tagAdd = psTagList_(set.TagsAdd);
    var tagDel = psTagList_(set.TagsRemove);
    if (tagAdd.length || tagDel.length) upd.Tags = { add: tagAdd, del: tagDel };
  } catch (e) {
    return { success: false, message: e.message };
  }
  if (!Object.keys(upd).length) return { success: false, message: '沒有要修改的欄位' };
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
    var n = sh.getLastRow() - 1;
    var hits;
    if (Array.isArray(body.keys)) {
      var keys = psSet_(psList_(body.keys, 3000));
      hits = [];
      psColVals_(sh, 1, n).forEach(function (k, i) {
        if (keys[k]) hits.push(i);
      });
    } else {
      var fb = Object.assign({}, body.filter || {}, { _user: body._user });
      hits = psMatch_(sh, fb).hits;
    }
    if (!hits.length) return { success: true, count: 0 };
    var stamp = nowStr();
    var cols = Object.keys(upd).concat(['UpdatedAt']);
    if (upd.Hidden !== undefined || upd.Type !== undefined) cols.push('Has'); // 隱藏、類型記號也寫在 Has（H / D / U），篩選時不用多讀一欄
    cols.forEach(function (c) {
      var range = sh.getRange(2, psCol_(c), n, 1);
      var vals = range.getValues();
      hits.forEach(function (i) {
        if (c === 'Has') {
          var hv = String(vals[i][0]);
          if (upd.Hidden !== undefined) hv = hv.replace(/H/g, '') + (upd.Hidden ? 'H' : '');
          if (upd.Type !== undefined) hv = hv.replace(/[DU]/g, '') + psTypeLetter_(upd.Type);
          vals[i][0] = hv;
        } else if (c === 'Tags') {
          var cur = psTagList_(vals[i][0]).filter(function (t) { return upd.Tags.del.indexOf(t) < 0; });
          vals[i][0] = psTags_(cur.concat(upd.Tags.add).join('、'));
        } else vals[i][0] = c === 'UpdatedAt' ? stamp : upd[c];
      });
      range.setValues(vals);
    });
    return { success: true, count: hits.length };
  });
}

// ---------- 自訂分類（名單與客戶共用）----------
var PS_TAG_MAX = 10;

/** 自訂分類文字或陣列 → 清單：逗號、頓號、分號都可以分開；每個最多 20 字、最多 10 個、去重。 */
function psTagList_(v) {
  var raw = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[,，、;；|\n]/);
  var out = [];
  raw.forEach(function (t) {
    t = psClean_(t, 20);
    if (t && t !== '（未分類）' && out.indexOf(t) < 0 && out.length < PS_TAG_MAX) out.push(t);
  });
  return out;
}

/** 存檔用：以「、」連接。 */
function psTags_(v) {
  return psTagList_(v).join('、');
}

/**
 * 改名：field = Source（來源）或 Tags（自訂分類）；from → to。
 * 來源不能改成空白；分類改成空白 = 從所有名單移除這個分類。同名合併（不會出現兩個一樣的）。
 */
function handleProspectRename(body) {
  var field = body.field === 'Tags' ? 'Tags' : body.field === 'Source' ? 'Source' : '';
  if (!field) return { success: false, message: '只能改來源或自訂分類' };
  var from = String(body.from || '').trim();
  var to = field === 'Source' ? psClean_(body.to, 60).replace(/[、|]/g, ',') : psClean_(body.to, 20).replace(/[,，、;；|]/g, ' ');
  if (!from) return { success: false, message: '缺少原本的名稱' };
  if (field === 'Source' && !to) return { success: false, message: '來源名稱不能空白' };
  if (to === from) return { success: true, count: 0 };
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
    var n = sh.getLastRow() - 1;
    var range = sh.getRange(2, psCol_(field), n, 1);
    var vals = range.getValues();
    var count = 0;
    vals.forEach(function (r) {
      var list = field === 'Tags' ? psTagList_(r[0]) : String(r[0] || '').split('、').filter(Boolean);
      if (list.indexOf(from) < 0) return;
      var out = [];
      list.forEach(function (x) {
        var y = x === from ? to : x;
        if (y && out.indexOf(y) < 0) out.push(y);
      });
      r[0] = out.join('、');
      count++;
    });
    if (count) range.setValues(vals);
    if (field === 'Source') {
      var props = PropertiesService.getScriptProperties();
      try {
        var last = JSON.parse(props.getProperty('PS_LAST_IMPORT') || '{}');
        if (last.source === from) {
          last.source = to;
          props.setProperty('PS_LAST_IMPORT', JSON.stringify(last));
        }
      } catch (e) {
        // 讀不到最後匯入紀錄就略過
      }
    }
    return { success: true, count: count };
  });
}

/** 客戶表第一次用到自訂分類時補上 Tags 欄（只檢查一次）。 */
var CUST_TAGS_OK_ = false;
function custTagsEnsure_() {
  if (CUST_TAGS_OK_) return;
  var sheet = getSheet(SHEET_CUSTOMERS);
  var header = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0].map(String);
  if (header.indexOf('Tags') < 0) ensureSheet_(getDb_(false), SHEET_CUSTOMERS, SCHEMA[SHEET_CUSTOMERS], TEXT_COLUMNS[SHEET_CUSTOMERS] || [], []);
  CUST_TAGS_OK_ = true;
}

function handleProspectClear(body) {
  if (String(body.confirm || '') !== 'CLEAR') return { success: false, message: '請輸入確認文字 CLEAR' };
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh || sh.getLastRow() < 2) return { success: true, removed: 0 };
    var removed = sh.getLastRow() - 1;
    sh.getRange(2, 1, removed, PS_COLS.length).clearContent();
    var keep = 21;
    if (sh.getMaxRows() > keep) sh.deleteRows(keep + 1, sh.getMaxRows() - keep);
    PropertiesService.getScriptProperties().deleteProperty('PS_LAST_IMPORT');
    return { success: true, removed: removed };
  });
}

// ------------------------------------------------------------
// 找官網 + 抓聯絡方式
// 流程（每家公司）：沒有官網 → 用 Google Places（有設金鑰）或 Gemini 搜尋找 → 打開首頁確認真的是這家公司 →
// 看 robots.txt 允許才爬 → 首頁 + 最多 3 個「聯絡我們 / 關於我們」頁面 → 抓公開的 Email 與電話 → 寫回名單。
// 只讀公開頁面，不登入、不填表單、不繞過任何限制；人工填過的 Email / 電話 / 官網不會被覆蓋。
// 設定（指令碼屬性，可在 Apps Script「專案設定」修改）：
//   GOOGLE_PLACES_API_KEY  有的話優先用 Google Places 找官網（比較準，同時給電話）；沒有就用 Gemini 搜尋
//   PS_ENRICH_DAILY        每天最多查幾家（預設 1500，0 = 不限）
// ------------------------------------------------------------
var PS_ENRICH_DAILY_DEFAULT = 1500;
var PS_ENRICH_BATCH_MS = 22000; // 一次請求最多處理這麼久，剩下的交給前端下一次
var PS_FETCH_UA = 'Mozilla/5.0 (compatible; AOI-Sales-Research/1.0; public-contact-lookup)';
var PS_SITE_BLOCKLIST = ['facebook.com', 'instagram.com', 'linkedin.com', 'youtube.com', 'twitter.com', 'x.com', 'line.me', '104.com.tw', '1111.com.tw', 'yes123.com.tw', '518.com.tw', 'pcsc.com.tw', 'twincn.com', 'findcompany.com.tw', 'opencorporates.com', 'biznet.com.tw', 'taiwanyellowpages.com', 'yellowpages.com.tw', 'google.com', 'goo.gl', 'wikipedia.org', 'twse.com.tw', 'gcis.nat.gov.tw', 'moea.gov.tw', 'taiwantrade.com', 'alibaba.com', 'made-in-china.com', 'globalsources.com', 'ec21.com', 'kompass.com', 'mobile01.com', 'ptt.cc', 'pixnet.net', 'blogspot.com', 'wordpress.com', 'shopee.tw', 'ruten.com.tw', 'momoshop.com.tw'];
var PS_EMAIL_JUNK_DOMAINS = ['example.com', 'example.org', 'domain.com', 'email.com', 'yourdomain.com', 'yoursite.com', 'sentry.io', 'wixpress.com', 'schema.org', 'w3.org', 'googleusercontent.com', 'gstatic.com'];
var PS_EMAIL_ROLE_RE = /^(sales|info|service|contact|support|marketing|business|order|cs|inquiry|enquiry|hello|office|rfq|quote)/i;
// 不適合寄業務開發信的信箱：人資、福委會、投資人關係、個資、系統信 → 排到最後
var PS_EMAIL_AVOID_RE = /(^|[._\-])(hr|job|jobs|recruit|career|careers|welfare|ir|invest|investor|invset|stock|privacy|dpo|abuse|noreply|no-reply|donotreply|webmaster|postmaster)([._\-]|@|$)/i;

/** 公司名稱去掉「股份有限公司、工廠、一廠」之類，剩下用來比對網頁內容的核心字。太短就用原名。 */
function psCoreName_(name) {
  var s = String(name || '').replace(/[（(][^）)]*[）)]/g, '').replace(/[一二三四五六七八九十\d]+廠$/, '');
  s = s.replace(/股份有限公司|有限責任|有限公司|無限公司|股份|企業社|工業社|實業社|商行|工廠|公司/g, '').replace(/[廠行社]$/, '').trim();
  return s.length >= 2 ? s : String(name || '').trim();
}

var PS_FREEMAIL = ['gmail.com', 'yahoo.com', 'yahoo.com.tw', 'hotmail.com', 'outlook.com', 'msn.com', 'hinet.net', 'seed.net.tw', 'icloud.com'];

/** 主網域：a.b.example.com.tw → example.com.tw；a.example.com → example.com（台灣與常見國碼的 .com.tw / .co.jp 這類取三段）。 */
function psBaseDomain_(host) {
  var parts = String(host || '').toLowerCase().replace(/^www\./, '').split('.');
  if (parts.length <= 2) return parts.join('.');
  var sld = parts[parts.length - 2];
  var take = parts[parts.length - 1].length === 2 && /^(com|org|net|edu|gov|co|ac|or|ne|idv)$/.test(sld) ? 3 : 2;
  return parts.slice(-take).join('.');
}

function psHost_(url) {
  var m = String(url || '').match(/^https?:\/\/([^\/?#:]+)/i);
  return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
}

/** 搜尋結果的網址 → 官網首頁（只留 http(s) 與網域）；是目錄 / 社群 / 電商 / 政府網站就回空字串。 */
function psNormalizeSite_(url) {
  var s = String(url || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) {
    if (/^[a-z][a-z0-9+.\-]*:/i.test(s)) return '';
    s = 'http://' + s;
  }
  var m = s.match(/^(https?:\/\/[^\/?#]+)/i);
  if (!m) return '';
  var host = psHost_(m[1]);
  if (!host || host.indexOf('.') < 0) return '';
  if (PS_SITE_BLOCKLIST.some(function (b) { return host === b || host.slice(-b.length - 1) === '.' + b; })) return '';
  return m[1].toLowerCase();
}

function psDecodeEntities_(t) {
  return String(t || '')
    .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCharCode(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(Number(d)); })
    .replace(/&nbsp;/gi, ' ').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&amp;/gi, '&');
}

function psHtmlText_(html) {
  return psDecodeEntities_(String(html || '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/[ \t\r\n\u00A0]+/g, ' ');
}

/** Cloudflare 的「電子郵件保護」：data-cfemail="十六進位" 用第一個位元組當金鑰 XOR。 */
function psCfDecode_(hex) {
  var key = parseInt(hex.substr(0, 2), 16);
  var out = '';
  for (var i = 2; i + 1 < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.substr(i, 2), 16) ^ key);
  return out;
}

function psEmailOk_(e) {
  if (e.length > 80 || e.length < 6) return false;
  var at = e.lastIndexOf('@');
  var local = e.slice(0, at);
  var domain = e.slice(at + 1);
  if (/\.(png|jpe?g|gif|svg|webp|css|js|ico|woff2?|ttf)$/i.test(domain)) return false;
  if (PS_EMAIL_JUNK_DOMAINS.some(function (d) { return domain === d || domain.slice(-d.length - 1) === '.' + d; })) return false;
  if (/^(your|name|user|email|username|example|test|xxx+|abc)$/i.test(local)) return false;
  // 名稱裡有 % 的多半是網址編碼殘留（實測東台精機的 usr%40file...），不收
  return /^[a-z0-9._+\-]+$/.test(local) && /^[a-z0-9.\-]+\.[a-z]{2,}$/.test(domain);
}

/** 從網頁抓公開的 Email：mailto 連結、一般文字、[at] 寫法、Cloudflare 保護。回傳小寫、去重的陣列。 */
function psExtractEmails_(html) {
  var h = String(html || '').slice(0, 400000);
  var found = [];
  var add = function (e) {
    e = String(e || '').toLowerCase().replace(/^mailto:/, '').replace(/[.,;:)>\]]+$/, '');
    if (psEmailOk_(e) && found.indexOf(e) < 0) found.push(e);
  };
  (h.match(/data-cfemail="([0-9a-f]+)"/gi) || []).forEach(function (m) {
    add(psCfDecode_(m.replace(/.*"([0-9a-f]+)"/i, '$1')));
  });
  var text = psDecodeEntities_(h.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' '));
  text = text.replace(/[＠]/g, '@').replace(/\s*[\[\(（]\s*(?:at|AT|@)\s*[\]\)）]\s*/g, '@').replace(/\s*[\[\(（]\s*(?:dot|DOT)\s*[\]\)）]\s*/g, '.');
  (text.match(/mailto:\s*([^"'?\s<>]+)/gi) || []).forEach(function (m) { add(decodeURIComponent(m.replace(/^mailto:\s*/i, '')).split(',')[0]); });
  (text.match(/[a-z0-9._%+\-]+@[a-z0-9\-]+(?:\.[a-z0-9\-]+)*\.[a-z]{2,}/gi) || []).forEach(add);
  return found;
}

/** 台灣電話格式化：手機 09xx-xxx-xxx；市話 02 / 03 / 04… 區碼 + 號碼；0800 免付費。不合規格回空字串。 */
function psPhoneFormat_(raw) {
  var d = String(raw || '').replace(/\D/g, '');
  if (/^886/.test(d)) d = '0' + d.slice(3).replace(/^0/, '');
  if (/^09\d{8}$/.test(d)) return d.slice(0, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7);
  if (/^0800\d{6}$/.test(d)) return d.slice(0, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7);
  // 市話：02、04 可以是 8 碼號碼（共 10 碼），其他區碼（03、05、06、07、08、037、049…）共 9 碼
  if (/^0[2-8]\d{7}$/.test(d) || /^0[24]\d{8}$/.test(d)) return d.slice(0, 2) + '-' + d.slice(2);
  return '';
}

/** 從網頁文字抓台灣電話（略過傳真）。tel: 連結優先。回傳格式化、去重的陣列。 */
function psExtractPhones_(html) {
  var h = String(html || '').slice(0, 400000);
  var out = [];
  var add = function (raw) {
    var f = psPhoneFormat_(raw);
    if (f && out.indexOf(f) < 0) out.push(f);
  };
  (h.match(/href=["']tel:([^"']+)["']/gi) || []).forEach(function (m) {
    add(decodeURIComponent(m.replace(/^href=["']tel:/i, '').replace(/["']$/, '')));
  });
  var text = psHtmlText_(h);
  var re = /(?<![\d])(?:\+886[-\s]?\(?0?\)?|\(?0)\d[\d\-\s()]{6,14}\d(?![\d])/g;
  var m;
  while ((m = re.exec(text))) {
    var before = text.slice(Math.max(0, m.index - 8), m.index);
    if (/傳真|傳 真|fax|FAX|Fax|F\s*[:：]/.test(before)) continue; // 傳真不是電話
    add(m[0]);
  }
  return out;
}

/** 頁面裡的連結 → [{url, score}]：同網域、看起來是「聯絡我們 / 關於我們」的才留下，分數高的優先。 */
function psContactLinks_(html, origin) {
  var host = psHost_(origin);
  var seen = {};
  var out = [];
  var re = /<a\s[^>]*?href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  var m;
  var h = String(html || '').slice(0, 400000);
  while ((m = re.exec(h))) {
    var href = psDecodeEntities_(m[1]).trim();
    var label = psHtmlText_(m[2]).trim().slice(0, 40);
    if (/^(mailto|tel|javascript):/i.test(href) || /\.(pdf|jpe?g|png|gif|zip|docx?|xlsx?|pptx?)(\?|$)/i.test(href)) continue;
    var url;
    if (/^https?:\/\//i.test(href)) url = href;
    else if (href.indexOf('//') === 0) url = 'http:' + href;
    else if (href.charAt(0) === '/') url = origin + href;
    else url = origin + '/' + href.replace(/^\.\//, '');
    if (psHost_(url) !== host) continue;
    var score = 0;
    if (/contact|聯絡|聯繫|聯係|連絡/i.test(href + ' ' + label)) score += 3;
    if (/about|關於|公司簡介|company|inquiry|詢價|詢問|客服|support|據點|location/i.test(href + ' ' + label)) score += 1;
    if (!score) continue;
    var key = url.replace(/\/+$/, '').toLowerCase();
    if (seen[key]) continue;
    seen[key] = true;
    out.push({ url: url, score: score });
  }
  return out.sort(function (a, b) { return b.score - a.score; });
}

/** robots.txt：這個站允不允許爬這些路徑。解析 User-agent: * 的 Disallow / Allow（最長比對優先）。 */
function psRobotsAllows_(robotsTxt, path) {
  var lines = String(robotsTxt || '').split(/\r?\n/);
  var applies = false;
  var rules = [];
  var inGroup = false;
  lines.forEach(function (ln) {
    ln = ln.replace(/#.*/, '').trim();
    var m = ln.match(/^([A-Za-z\-]+)\s*:\s*(.*)$/);
    if (!m) return;
    var k = m[1].toLowerCase();
    var v = m[2].trim();
    if (k === 'user-agent') {
      if (!inGroup) applies = false;
      if (v === '*') applies = true;
      inGroup = true;
    } else {
      inGroup = false;
      if (applies && (k === 'disallow' || k === 'allow')) rules.push({ allow: k === 'allow', path: v });
    }
  });
  var best = null;
  rules.forEach(function (r) {
    if (!r.path) return;
    if (path.indexOf(r.path) === 0 && (!best || r.path.length >= best.path.length)) best = r;
  });
  return best ? best.allow : true;
}

/** 讀網頁文字：優先 UTF-8；老網站常見 Big5（標頭或 meta 有寫）就用 Big5 解。失敗回 null。 */
function psFetchPage_(url) {
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': PS_FETCH_UA, 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.5' } });
    return psPageFromResponse_(res);
  } catch (e) {
    return null;
  }
}

function psPageFromResponse_(res) {
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) return null;
  var text = res.getContentText();
  var head = String(text || '').slice(0, 3000);
  var ct = '';
  try {
    ct = String((res.getHeaders() || {})['Content-Type'] || '');
  } catch (e) {
    ct = '';
  }
  if ((/big5/i.test(ct) || /<meta[^>]+charset=["']?big5/i.test(head)) && typeof res.getContent === 'function') {
    try {
      return Utilities.newBlob(res.getContent()).getDataAsString('Big5');
    } catch (e) {
      // 解不開就用原本的文字
    }
  }
  return text;
}

/** 用 Google Places（Text Search）找官網與電話。回傳 { url, phone, name } 或 null；API 錯誤丟出。 */
function psPlacesFind_(rec, key) {
  var q = String(rec.Name) + ' ' + String(rec.Address || rec.City || '');
  var res = UrlFetchApp.fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.websiteUri,places.nationalPhoneNumber' },
    payload: JSON.stringify({ textQuery: q.slice(0, 200), languageCode: 'zh-TW', regionCode: 'TW', maxResultCount: 3 }),
  });
  var code = res.getResponseCode();
  var body = {};
  try { body = JSON.parse(res.getContentText() || '{}'); } catch (e) { body = {}; }
  if (code < 200 || code >= 300) throw new Error('Google Places 錯誤：' + String((body.error && body.error.message) || 'HTTP ' + code).split(key).join('••••').slice(0, 200));
  var core = psCoreName_(rec.Name);
  var places = body.places || [];
  for (var i = 0; i < places.length; i++) {
    var p = places[i];
    var title = String((p.displayName && p.displayName.text) || '');
    if (title && (title.indexOf(core) > -1 || core.indexOf(psCoreName_(title)) > -1) && p.websiteUri) {
      return { url: p.websiteUri, phone: p.nationalPhoneNumber || '', name: title };
    }
  }
  return null;
}

/** 用 Gemini + Google 搜尋找官網。回傳網址字串（可能是空字串）；沒有可用的 Gemini 設定或 API 錯誤丟出。 */
function psGeminiFind_(rec) {
  var cfg = botAiList_().filter(function (m) { return m.provider === 'gemini'; })[0];
  if (!cfg) throw new Error('找官網需要 Google Places 金鑰（指令碼屬性 GOOGLE_PLACES_API_KEY），或在「BOT 設定 → AI 模型」設定 Gemini');
  var prompt = '請用 Google 搜尋，找出台灣這家公司的「官方網站」：\n公司名稱：' + rec.Name + (rec.TaxId ? '\n統一編號：' + rec.TaxId : '') + (rec.Address ? '\n地址：' + rec.Address : '') + (rec.Products ? '\n主要產品：' + String(rec.Products).slice(0, 80) : '') +
    '\n\n只能回答公司自己的網站首頁（不要人力銀行、黃頁、公司資料庫、社群網站、電商平台）。找不到或不確定就回空字串，不要猜。\n只輸出一行 JSON：{"website":"https://...","reason":"一句話"}';
  var url = String(cfg.endpoint).replace(/\/+$/, '') + '/models/' + encodeURIComponent(cfg.model) + ':generateContent';
  var res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': cfg.apiKey }, payload: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }] }) });
  var code = res.getResponseCode();
  var body = {};
  try { body = JSON.parse(res.getContentText() || '{}'); } catch (e) { body = {}; }
  if (code < 200 || code >= 300) throw new Error('Gemini 搜尋錯誤：' + String((body.error && body.error.message) || 'HTTP ' + code).split(cfg.apiKey).join('••••').slice(0, 200));
  var text = ((((body.candidates || [])[0] || {}).content || {}).parts || []).map(function (p) { return p.text || ''; }).join('');
  var m = text.match(/\{[\s\S]*?\}/);
  if (!m) return '';
  try {
    return String(JSON.parse(m[0]).website || '');
  } catch (e) {
    return '';
  }
}

/** 今天（台灣時間）已查幾家 / 上限。每天自動歸零。 */
function psEnrichQuota_() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty('PS_ENRICH_DAILY');
  var limit = raw === null || raw === '' ? PS_ENRICH_DAILY_DEFAULT : Math.max(0, Math.floor(Number(raw)) || 0);
  var day = todayStr();
  var used = 0;
  try {
    var o = JSON.parse(props.getProperty('PS_ENRICH_USED') || '{}');
    if (o.day === day) used = Number(o.n) || 0;
  } catch (e) {
    used = 0;
  }
  return { limit: limit, used: used, day: day, left: limit === 0 ? Infinity : Math.max(0, limit - used) };
}

function psEnrichCount_(n) {
  var q = psEnrichQuota_();
  PropertiesService.getScriptProperties().setProperty('PS_ENRICH_USED', JSON.stringify({ day: q.day, n: q.used + n }));
}

/**
 * 查一家公司，回傳要寫回的欄位與結果摘要（不碰試算表）。
 * rec = 目前這一列的物件。結果 status：ok（有官網且抓到聯絡方式）/ nocontact（有官網但沒抓到）/ nosite（找不到或不確定是官網）/ blocked（網站不讓爬）/ error（網路或 API 錯誤）。
 */
function psEnrichCompany_(rec) {
  var out = { status: 'nosite', note: '', website: '', emails: [], phones: [], fill: {}, pageText: '' };
  var key = PropertiesService.getScriptProperties().getProperty('GOOGLE_PLACES_API_KEY');
  var site = psNormalizeSite_(rec.Website);
  var trustedByPlaces = false;
  var placesPhone = '';
  var hadSite = !!site;
  try {
    if (!site && !key && psEnrichSource_() === 'none') {
      out.note = '還沒有設定搜尋方式（BOT 設定裡的 Gemini，或指令碼屬性 GOOGLE_PLACES_API_KEY），沒有官網的公司無法自動找';
      return out;
    }
    if (!site) {
      if (key) {
        var p = psPlacesFind_(rec, key);
        if (p) {
          site = psNormalizeSite_(p.url);
          trustedByPlaces = !!site;
          placesPhone = p.phone;
        }
      } else {
        site = psNormalizeSite_(psGeminiFind_(rec));
      }
      if (!site) {
        out.note = '搜尋沒有找到可信的官網';
        return out;
      }
    }
    var host = psHost_(site);
    // robots.txt：不允許就不爬
    var robots = psFetchPage_(site + '/robots.txt');
    if (robots !== null && !psRobotsAllows_(robots, '/')) {
      out.status = 'blocked';
      out.note = '網站 robots.txt 不允許自動讀取：' + host;
      if (!hadSite && trustedByPlaces) out.fill.Website = site;
      return out;
    }
    var home = psFetchPage_(site + '/');
    if (home === null) home = psFetchPage_(site);
    if (home === null) {
      out.status = 'error';
      out.note = '打不開網站：' + host;
      return out;
    }
    // 確認是這家公司（找官網的來源是搜尋時才需要；原本就有的官網是人填的，直接信任）
    var homeText = psHtmlText_(home).toLowerCase();
    var core = psCoreName_(rec.Name).toLowerCase();
    var verified = hadSite || trustedByPlaces || homeText.indexOf(core) > -1 || (rec.TaxId && homeText.indexOf(String(rec.TaxId)) > -1);
    if (!verified) {
      out.note = '疑似官網但頁面沒有出現公司名稱，未採用：' + site;
      return out;
    }
    if (!hadSite) out.fill.Website = site;
    out.website = site;
    // 聯絡頁（最多 3 個），平行讀取
    var pages = [home];
    var links = psContactLinks_(home, site).filter(function (l) { return psRobotsAllows_(robots || '', l.url.replace(/^https?:\/\/[^\/]+/i, '') || '/'); }).slice(0, 3);
    if (links.length) {
      try {
        UrlFetchApp.fetchAll(links.map(function (l) { return { url: l.url, muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': PS_FETCH_UA } }; })).forEach(function (r) {
          var t = psPageFromResponse_(r);
          if (t) pages.push(t);
        });
      } catch (e) {
        // 聯絡頁讀不到就只用首頁
      }
    }
    var emails = [];
    var phones = placesPhone ? [psPhoneFormat_(placesPhone) || placesPhone] : [];
    pages.forEach(function (pg) {
      psExtractEmails_(pg).forEach(function (e) { if (emails.indexOf(e) < 0) emails.push(e); });
      psExtractPhones_(pg).forEach(function (t) { if (phones.indexOf(t) < 0) phones.push(t); });
    });
    // 排序：同網域的信箱優先，其次是 sales / info 這類業務窗口
    emails.sort(function (a, b) {
      var sa = (psHost_('http://' + a.split('@')[1]) === host ? 2 : 0) + (PS_EMAIL_ROLE_RE.test(a) ? 1 : 0) - (PS_EMAIL_AVOID_RE.test(a) ? 5 : 0);
      var sb = (psHost_('http://' + b.split('@')[1]) === host ? 2 : 0) + (PS_EMAIL_ROLE_RE.test(b) ? 1 : 0) - (PS_EMAIL_AVOID_RE.test(b) ? 5 : 0);
      return sb - sa;
    });
    // 電話：公司總機（市話）優先，其次免付費，手機最後（手機常是個人的）
    var phoneRank = function (t) { return /^09/.test(t) ? 2 : /^0800/.test(t) ? 1 : 0; };
    phones = phones.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) { return phoneRank(a.t) - phoneRank(b.t) || a.i - b.i; }).map(function (x) { return x.t; });
    // 有本公司網域（或免費信箱）的信箱時，其他公司網域的不要（實測：代理商 / 經銷商的信箱會混進來）
    var base = psBaseDomain_(host);
    var own = emails.filter(function (e) {
      var d = e.split('@')[1];
      return psBaseDomain_(d) === base || PS_FREEMAIL.some(function (f) { return d === f || d.slice(-f.length - 1) === '.' + f; });
    });
    if (own.length) emails = own;
    out.emails = emails.slice(0, PS_CONTACTS_MAX);
    out.phones = phones.slice(0, 3);
    out.pageText = pages.map(function (pg) { return psHtmlText_(pg); }).join('\n').replace(/\s+/g, ' ').slice(0, PS_MAIL_TEXT_MAX);
    out.status = out.emails.length || out.phones.length ? 'ok' : 'nocontact';
    out.note = (hadSite ? '' : (trustedByPlaces ? 'Google Places 找到：' : '搜尋找到：')) + host + '（讀了 ' + pages.length + ' 頁）' + (out.status === 'nocontact' ? '，沒有找到公開的 Email 或電話' : '');
    return out;
  } catch (e) {
    out.status = 'error';
    out.note = String(e.message || e).slice(0, 160);
    return out;
  }
}

/** 把查詢結果套到名單物件：只補空白欄位（人工填過的 Email / 電話 / 官網不動），其餘信箱電話放「其他聯絡方式」。 */
function psApplyEnrich_(o, res) {
  if (res.fill.Website && !o.Website) o.Website = res.fill.Website;
  var extraE = res.emails.slice();
  var extraP = res.phones.slice();
  if (!o.Email && extraE.length) o.Email = extraE.shift();
  else extraE = extraE.filter(function (e) { return e !== o.Email; });
  // 同一家抓到多個信箱：全部加進「其他聯絡人」，寄開發信時一起寄（人資、投資人、noreply 這類不是業務窗口的不加，只留在其他聯絡方式）
  psContactsMerge_(o, extraE.filter(function (e) { return !PS_EMAIL_AVOID_RE.test(e); }).map(function (e) { return { email: e }; }));
  if (!o.Phone && extraP.length) o.Phone = extraP.shift();
  else extraP = extraP.filter(function (p) { return p !== o.Phone; });
  var parts = [];
  if (extraE.length) parts.push('信箱：' + extraE.join('、'));
  if (extraP.length) parts.push('電話：' + extraP.join('、'));
  if (parts.length) o.ExtraContacts = parts.join('｜').slice(0, 300);
  o.Enriched = res.status;
  o.EnrichedAt = nowStr();
  o.EnrichNote = res.note.slice(0, 200);
  o.UpdatedAt = o.EnrichedAt;
  psDerive_(o);
  return o;
}

function psEnrichSource_() {
  if (PropertiesService.getScriptProperties().getProperty('GOOGLE_PLACES_API_KEY')) return 'places';
  return botAiList_().some(function (m) { return m.provider === 'gemini'; }) ? 'gemini' : 'none';
}

/** 規劃要查哪些：勾選的（keys）或符合篩選的全部（filter），預設只查「還沒查過」的、排除拒絕聯絡的。回傳 [{key,row,name}]。 */
function handleProspectEnrichPlan(body) {
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
  var n = sh.getLastRow() - 1;
  var onlyNew = body.onlyNew !== false;
  var limit = Math.min(500, Math.max(1, Math.floor(Number(body.limit)) || 100));
  var hits;
  if (Array.isArray(body.keys)) {
    var want = psSet_(psList_(body.keys, 3000));
    var keysCol = psColVals_(sh, 1, n);
    var hasCol = sh.getRange(2, psCol_('Has'), n, 1).getValues();
    hits = [];
    keysCol.forEach(function (k, i) {
      var hv = String(hasCol[i][0]);
      if (want[k] && hv.indexOf('H') < 0 && !(onlyNew && hv.indexOf('C') > -1)) hits.push(i);
    });
  } else {
    var f = Object.assign({}, body.filter || {}, { _user: body._user });
    if (onlyNew) f.site = 'unchecked';
    hits = psMatch_(sh, f).hits;
  }
  var total = hits.length;
  var rowNums = hits.slice(0, limit * 2).map(function (i) { return i + 2; });
  var read = psReadRows_(sh, rowNums);
  var items = [];
  rowNums.forEach(function (r) {
    var o = psObj_(read[r]);
    if (o.Optout || items.length >= limit) return;
    items.push({ key: o.Key, row: r, name: o.Name });
  });
  var q = psEnrichQuota_();
  return { success: true, items: items, matched: total, source: psEnrichSource_(), quota: { limit: q.limit, used: q.used, left: q.left === Infinity ? -1 : q.left } };
}

/** 實際查一小批（前端每次送 3 家左右）；單次請求有時間上限，沒處理完的回 remaining 讓前端再送。 */
function handleProspectEnrich(body) {
  var items = (Array.isArray(body.items) ? body.items : []).slice(0, 10);
  if (!items.length) return { success: false, message: '沒有要查的公司' };
  var src = psEnrichSource_();
  var t0 = Date.now();
  var results = [];
  var i = 0;
  for (; i < items.length; i++) {
    if (i > 0 && Date.now() - t0 > PS_ENRICH_BATCH_MS) break;
    var q = psEnrichQuota_();
    if (q.left <= 0) return { success: true, results: results, remaining: items.slice(i), quotaReached: true, quota: { limit: q.limit, used: q.used } };
    var it = items[i];
    var row = Math.floor(Number(it.row)) || 0;
    var arr = row >= 2 ? psReadRows_(psSheet_(false), [row])[row] : null;
    if (!arr || String(arr[0]) !== String(it.key)) {
      results.push({ key: it.key, name: it.name, status: 'error', note: '找不到這筆名單（可能已被刪除或列號變了），請重新整理' });
      continue;
    }
    var rec = psObj_(arr);
    var res = psEnrichCompany_(rec); // 網路請求在鎖外面做，不卡住其他人
    psEnrichCount_(1);
    // 寫回時重新讀一次（這段時間別人可能改過），只補空白欄位
    var wrote = null;
    withLock_(function () {
      var sh = psSheet_(false);
      var cur = psReadRows_(sh, [row])[row];
      if (!cur || String(cur[0]) !== String(it.key)) return;
      var o = psApplyEnrich_(psObj_(cur), res);
      sh.getRange(row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
      wrote = o;
      results.push({ key: o.Key, name: o.Name, status: res.status, note: res.note, website: o.Website, email: o.Email, phone: o.Phone, extra: o.ExtraContacts });
    });
    // 同時產生寄信內容：讀到官網文字、沒標拒絕聯絡、還沒有草稿才寫（沒有信箱也寫，可以貼到官網聯絡表單；AI 呼叫在鎖外面）
    if (wrote && body.mail && res.pageText && !wrote.Optout && !wrote.MailBody) {
      var last = results[results.length - 1];
      try {
        var d = psMailDraft_(wrote, res.pageText);
        psMailSaveDraft_(row, it.key, d);
        last.mail = 'ok';
        last.mailAngle = d.angle;
      } catch (e2) {
        last.mail = 'fail';
        last.mailNote = String(e2.message || e2).slice(0, 120);
      }
    }
  }
  var q2 = psEnrichQuota_();
  return { success: true, results: results, remaining: items.slice(i), source: src, quota: { limit: q2.limit, used: q2.used } };
}

// ------------------------------------------------------------
// 開發名單：開發信（讀完官網後，依對方的能力與鑫堡可合作的項目，寫出預設信件；預覽後直接寄出）
// 設定存在指令碼屬性 PS_MAIL_CFG（JSON）：公司簡介、寫信原則、署名、寄件人名稱、附件（Google Drive 檔案連結或 ID）。
// 附件一定要放在 Google Drive：Apps Script 跑在 Google 的伺服器，讀不到你電腦上的 D:\ 路徑。
// ------------------------------------------------------------
var PS_MAIL_TEXT_MAX = 6000;
var PS_MAIL_DEFAULTS = {
  sender: 'Austin',
  fromName: '鑫堡股份有限公司 CETUS',
  signature: 'Best Regards,\nAustin (0972259172)\n鑫堡股份有限公司 CETUS\n公司官網：https://www.cetus.tw/',
  attach: '',
  attachUser: '',
  attachSupplier: '',
  attachMotion: '',
  learn: 'on', // 寫信時參考業務改過的信（學習範例）
  // 鑫堡技術與能力清單：AI 寫開發信時先比對對方官網，從這裡挑最合適的 2～4 項推薦（寄信設定可改；格式：能力 → 適合的對象 / 用途）
  capabilities: '【AOI 視覺檢測（主要業務；可先用對方樣品做取像測試）】\n・外觀瑕疵檢測（刮傷、髒污、缺料）→ 有外觀品質要求的產線：金屬件、塑膠件、電子零組件、包裝\n・尺寸量測 → 有公差要求的加工件、精密零件\n・定位辨識／對位 → 自動化組裝、取放、點膠、雷射加工等需要對位的設備\n・異物檢測 → 食品、藥品、包材等清潔度要求高的產品\n・OCR／條碼辨識 → 需要追溯、讀碼、防混料的產線\n・多角度影像檢查 → 多面或立體要檢查的工件\n・自動化分選 → 要自動分出良品、不良品的產線\n・視覺演算法與客製化檢測軟體 → 標準方案做不到、需要客製的檢測\n【先進封裝（FAU、CPO）】\n・FAU 光纖端面檢測（刮傷、髒污、崩缺、研磨品質）→ 光通訊、FAU／光纖陣列製造商\n・FAU 光纖間距／位置量測（V-groove 間距、偏移、高低差）→ FAU 製造商、光通訊模組廠\n・CPO 光纖對位（主動／被動對位，FAU 與矽光子晶片對準）→ CPO／矽光子封裝廠、封裝設備商\n・CPO 封裝外觀檢測（晶片、Bump、膠量、異物）→ 先進封裝廠、半導體封裝設備商\n【視覺零組件】\n・工業相機、鏡頭、光源（選型、替代料評估）→ 同業、自己做視覺的設備商\n【運動控制】\n・運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動 → 設備商、自動化廠、同業的機台\n【GIVI Misure（鑫堡為台灣代理）】\n・光學尺、磁力尺、Encoder、數位顯示器（DRO）→ 工具機、量測設備、需要位置回授與精度的機台',
  intro: '鑫堡股份有限公司（CETUS）主要從事工業機器視覺及 AOI 檢測系統整合，提供工業相機、鏡頭、光源、視覺演算法及客製化檢測軟體開發；另外也提供運動控制相關產品，包含運動控制卡、EtherCAT 控制器、線性馬達及伺服驅動等；也是 GIVI Misure 台灣代理商，提供光學尺、磁力尺、Encoder 與數位顯示器（DRO）。AOI 可處理的項目包含：外觀瑕疵檢測、尺寸量測、定位辨識、異物檢測、OCR／條碼辨識、多角度影像檢查及自動化分選。',
  strategy: '如果評估後發現對方與鑫堡在機械設備、運動控制、技術整合或專案配合上沒有明確的互補合作機會，就不勉強尋找合作切入點，直接以 AOI 生產線瑕疵檢測作為主要推廣方向。\n依照以下原則撰寫：\n1. 有明確合作互補性：主打雙方技術整合、機械設備合作、運動控制或客戶轉介。\n2. 對方本身是設備商或自動化廠商：主打 AOI 作為設備選配模組，協助客戶增加視覺檢測功能。\n3. 對方是製造商或工廠：直接推廣 AOI 生產線檢測，包含外觀瑕疵、尺寸量測、異物檢測、OCR／條碼辨識及自動化分選。\n4. 雙方沒有明確合作關聯：不硬談合作，直接介紹鑫堡的 AOI 檢測方案，爭取產線檢測需求。\n核心原則：以實際商業機會為主，不為了談合作而談合作；AOI 是主要業務，優先爭取檢測設備導入機會。',
};

// 開發信模板（4 款）：依名單「同業 / 設備商 / 一般使用者 / 其他」自動選一款。
// {公司} = 對方公司簡稱（去掉「股份有限公司」）、{寄件人} = 寄信設定的自我介紹名字、{產品} = 名單上的產品（沒有就寫「相關產品」）。
// 署名不寫在模板裡，系統會自動接在最後。AI 寫信時以模板為骨架、依官網內容個人化；沒有 AI 或 AI 失敗時直接套模板。
var PS_MAIL_TPLS = [
  { key: 'peer', label: '同業（推機台應用、GIVI 光學尺、磁力尺）' },
  { key: 'equip', label: '設備商（AOI、運動控制、光學尺都推，以合作切入）' },
  { key: 'user', label: '一般客戶（介紹視覺可以做到的事）' },
  { key: 'other', label: '其他（公版）' },
];
var PS_MAIL_TPL_DEFAULTS = {
  peer: {
    subject: '鑫堡 CETUS｜機台運動控制與 GIVI 光學尺、磁力尺合作',
    body: '{公司}團隊您好：\n\n我是鑫堡股份有限公司的 {寄件人}，來信是希望能跟貴公司在設備專案上合作，由鑫堡配合以下項目：\n\n・機台應用：運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動\n・GIVI 光學尺、磁力尺（鑫堡為 GIVI Misure 台灣代理）：位置回授與精度量測\n・相機、鏡頭、光源：協助選型與替代料評估\n\n專案上有相關需求，歡迎提供規格讓我們評估報價，期待有機會合作，謝謝！',
  },
  equip: {
    subject: '鑫堡 CETUS｜設備 AOI 視覺、運動控制與光學尺配套合作',
    body: '{公司}團隊您好：\n\n我是鑫堡股份有限公司的 {寄件人}，來信是希望與貴公司合作，為設備提供以下配套：\n\n・AOI 視覺檢測：作為設備選配模組，做瑕疵檢測、尺寸量測、定位對位、讀碼\n・運動控制：運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動\n・GIVI 光學尺、磁力尺：設備的位置回授與精度量測\n\n附件為公司簡介，方便的話想約個時間與您交流，謝謝！',
  },
  user: {
    subject: '鑫堡 CETUS｜產線 AOI 視覺檢測',
    body: '{公司}團隊您好：\n\n我是鑫堡股份有限公司的 {寄件人}，來信是想提供貴公司產線 AOI 視覺檢測，可以協助：\n\n・外觀瑕疵檢測：刮傷、髒污、缺料、異物\n・尺寸量測與定位對位\n・OCR／條碼辨識、混料防呆\n\n可以先用貴公司的樣品做取像測試，確認可行再提方案。有想改善的檢測項目歡迎回信交流，謝謝！',
  },
  other: {
    subject: '鑫堡 CETUS｜AOI 視覺檢測與運動控制合作',
    body: '{公司}團隊您好：\n\n我是鑫堡股份有限公司的 {寄件人}，來信是希望有機會與貴公司合作，鑫堡可以配合：\n\n・AOI 視覺檢測：瑕疵檢測、尺寸量測、定位辨識、OCR／條碼\n・運動控制：運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動\n・GIVI 光學尺、磁力尺\n\n附件為公司簡介，若有相關需求歡迎回信交流，謝謝！',
  },
};

// 開發信的寫法規定（寫死在程式裡，不受寄信設定影響；系統 AI 與本機撈客戶工具共用這一份）
// 使用者原話（2026-12-10）：「應該直接說明我們目的跟配合項目最後問候即可」「不需要介紹他們公司，只要知道他們有甚麼可以配合上就好」
var PS_MAIL_RULES = [
  '1. 正文只有四個部分：①「{公司}團隊您好：」②一句話：我是鑫堡股份有限公司的寄件人，說明來信目的（以合作為目的切入）③條列 2～4 項鑫堡可以配合的項目，每項一行、用「・」開頭：只能從【鑫堡技術與能力清單】挑，依對方官網的產品、設備、製程選最用得上的，寫成「能力：對對方的用途」（例如「・尺寸量測：出貨前自動檢查加工件公差」），清單裡沒有的能力不可寫 ④一句邀約或問候結尾。',
  '2. 不要介紹對方公司：不寫「從官網了解到」「貴公司是…」「貴公司專精於…」，也不要複述對方的產品、規模、歷史。官網內容只用來判斷要推哪幾項、條列項目怎麼寫得貼近對方的設備或產品。',
  '3. 不要另外寫一段鑫堡的公司介紹或完整產品線（例如「鑫堡專注於…提供…也提供…」）；鑫堡的能力直接寫在條列項目裡。',
  '4. 不要客套贅詞與空泛形容（例如「深耕」「領先」「完整解決方案」「多一項賣點」「創造價值」「誠摯」），不要編造案例、客戶、數字或優惠。',
  '5. 正文（不含署名）約 80～180 字；結尾問候只寫一句（署名裡已經有 Best Regards），不要寫署名與聯絡方式。',
].join('\n');
// 各類對象推什麼（使用者原話：「遇到同業就推機台應台、GIVI光學尺、磁力尺等、遇到設備商就都推，主要是用合作當目的切入」）
var PS_MAIL_PUSH = {
  peer: '對方是同業（本身也做視覺 / AOI / 檢測），不要推 AOI 檢測本身。以合作為目的，推：機台應用（運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動）、GIVI 光學尺、磁力尺（鑫堡是 GIVI Misure 台灣代理，也有 Encoder、數位顯示器）；需要時可加相機、鏡頭、光源零組件供應。',
  equip: '對方是設備商 / 自動化廠商，以合作為目的，鑫堡的產品都可以推：AOI 視覺檢測當設備選配模組、運動控制（運動控制卡、EtherCAT 控制器、線性馬達、伺服驅動）、GIVI 光學尺 / 磁力尺；依對方的設備挑最相關的 2～4 項。',
  user: '對方是製造商 / 工廠，推 AOI 產線檢測（外觀瑕疵、尺寸量測、定位辨識、異物、OCR／條碼、自動分選），挑對方產品最可能用到的 2～4 項。',
  other: '先依官網判斷對方是同業、設備商還是工廠，再照對應的做法推；判斷不了就推 AOI 視覺檢測與運動控制、GIVI 光學尺 / 磁力尺。',
};
/** 給 AI 的寫法規定全文（kind = peer / equip / user / other）。 */
function psMailRulesText_(kind) {
  return '【寫法規定（一定要遵守；跟範本、寫信原則或範例衝突時，以這裡為準）】\n' + PS_MAIL_RULES + '\n6. 這類對象推什麼：' + (PS_MAIL_PUSH[kind] || PS_MAIL_PUSH.other);
}
// 存在寄信設定裡的欄位名稱：tplPeerSubject / tplPeerBody …
function psTplField_(key, part) {
  return 'tpl' + key.charAt(0).toUpperCase() + key.slice(1) + (part === 'subject' ? 'Subject' : 'Body');
}
PS_MAIL_TPLS.forEach(function (t) {
  PS_MAIL_DEFAULTS[psTplField_(t.key, 'subject')] = PS_MAIL_TPL_DEFAULTS[t.key].subject;
  PS_MAIL_DEFAULTS[psTplField_(t.key, 'body')] = PS_MAIL_TPL_DEFAULTS[t.key].body;
});

/** 這家用哪一款模板：標了同業 → peer；設備商 → equip；一般使用者 → user；其他 → other。 */
function psMailTplKind_(o) {
  if (o && o.Peer) return 'peer';
  var t = psTypeLetter_(o && o.Type);
  return t === 'D' ? 'equip' : t === 'U' ? 'user' : 'other';
}

/** 前端指定的模板款式（peer / equip / user / other），不合法回空字串。 */
function psMailTplPick_(k) {
  k = String(k || '');
  return PS_MAIL_TPLS.some(function (t) { return t.key === k; }) ? k : '';
}

/** 模板套上這家的資料，回 { kind, label, subject, body（不含署名） }。kind 有指定（業務手動切換）就用指定的，否則依名單自動選。 */
function psMailTplFor_(cfg, o, kind) {
  kind = psMailTplPick_(kind) || psMailTplKind_(o);
  var name = String((o && o.Name) || '').replace(/(股份)?有限公司$/, '') || '貴公司';
  var prod = String((o && o.Products) || '').split(/[\n,，、;；]/)[0].trim().slice(0, 30) || '相關產品';
  var fill = function (s) {
    return String(s || '').replace(/\{公司\}/g, name).replace(/\{寄件人\}/g, cfg.sender).replace(/\{產品\}/g, prod);
  };
  var label = PS_MAIL_TPLS.filter(function (t) { return t.key === kind; })[0].label;
  return { kind: kind, label: label, subject: fill(cfg[psTplField_(kind, 'subject')]), body: fill(cfg[psTplField_(kind, 'body')]) };
}

function psMailCfg_() {
  var o = {};
  try {
    o = JSON.parse(PropertiesService.getScriptProperties().getProperty('PS_MAIL_CFG') || '{}') || {};
  } catch (e) {
    o = {};
  }
  var out = {};
  Object.keys(PS_MAIL_DEFAULTS).forEach(function (k) {
    var v = typeof o[k] === 'string' ? o[k].trim() : '';
    out[k] = v || (k.indexOf('attach') === 0 ? '' : PS_MAIL_DEFAULTS[k]);
  });
  return out;
}

/** Google Drive 連結或純 ID → 檔案 ID；認不出來回空字串。 */
function psDriveId_(v) {
  var s = String(v || '').trim();
  if (!s) return '';
  var m = s.match(/\/d\/([A-Za-z0-9_-]{15,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{15,})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{15,}$/.test(s) ? s : '';
}

// 四種附件（寄信時選一個）：key = 寄信時指定的代號，field = 設定裡存連結的欄位（attach 沿用舊版的單一附件）
var PS_MAIL_ATTACHES = [
  { key: 'equip', field: 'attach', label: '設備商推 AOI' },
  { key: 'user', field: 'attachUser', label: '一般客戶 AOI' },
  { key: 'supplier', field: 'attachSupplier', label: '供應廠商' },
  { key: 'motion', field: 'attachMotion', label: '運動控制客戶' },
];

/** 四種附件各自的狀態：[{ key, label, configured, ok, name, message }]。 */
function psMailAttachList_(cfg) {
  return PS_MAIL_ATTACHES.map(function (a) {
    var st = psMailAttachOf_(cfg[a.field]);
    return { key: a.key, label: a.label, configured: !!cfg[a.field], ok: st.ok, name: st.name, message: st.message };
  });
}

/** 這家預設帶哪個附件：同業 → 供應廠商、設備商 → 設備商推 AOI、其他 → 一般客戶 AOI；沒設定的就往下找有設定的，都沒有 → 不附。 */
function psMailAttachDefault_(cfg, o, kind) {
  kind = psMailTplPick_(kind);
  var want = kind ? { peer: 'supplier', equip: 'equip', user: 'user', other: 'user' }[kind] : o && o.Peer ? 'supplier' : psTypeLetter_(o && o.Type) === 'D' ? 'equip' : 'user';
  var order = [want, 'equip', 'user', 'supplier', 'motion'];
  for (var i = 0; i < order.length; i++) {
    var a = PS_MAIL_ATTACHES.filter(function (x) { return x.key === order[i]; })[0];
    if (cfg[a.field]) return a.key;
  }
  return 'none';
}

/** 寄信 / 草稿 / 測試寄出共用：依 body.attachKey（none = 不附；沒給就沿用舊版的 noAttach + 單一附件）組 GmailApp 參數。 */
function psMailOpts_(cfg, body) {
  var opts = { name: cfg.fromName };
  var key = body.attachKey;
  var link = '';
  if (key === undefined || key === null || key === '') link = body.noAttach === true ? '' : cfg.attach;
  else if (key !== 'none') {
    var a = PS_MAIL_ATTACHES.filter(function (x) { return x.key === key; })[0];
    if (!a) return { ok: false, message: '附件種類不正確' };
    link = cfg[a.field];
    if (!link) return { ok: false, message: '「' + a.label + '」還沒有設定附件（到「⚙️ 寄信設定」貼 Google Drive 連結，或選「不附檔案」）' };
  }
  if (!link) return { ok: true, opts: opts, attName: '' };
  var att = psMailAttachOf_(link);
  if (!att.ok) return { ok: false, message: '附件讀取失敗：' + att.message + '（可以先在「寄信設定」修正，或選「不附檔案」）' };
  opts.attachments = [DriveApp.getFileById(att.id).getBlob()];
  return { ok: true, opts: opts, attName: att.name };
}

/** 舊版單一附件的狀態（= 設備商推 AOI 那一欄）：回 { ok, id, name, size, message }。 */
function psMailAttach_(cfg) {
  return psMailAttachOf_(cfg.attach);
}

/** 一個 Drive 連結 / ID 的狀態：回 { ok, id, name, size, message }；沒設定 ok=false、id=''。 */
function psMailAttachOf_(link) {
  var cfg = { attach: link || '' };
  var id = psDriveId_(cfg.attach);
  if (!cfg.attach) return { ok: false, id: '', name: '', message: '' };
  if (!id) return { ok: false, id: '', name: '', message: '附件不是有效的 Google Drive 連結或檔案 ID' };
  try {
    var f = DriveApp.getFileById(id);
    return { ok: true, id: id, name: f.getName(), size: f.getSize ? f.getSize() : 0, message: '' };
  } catch (e) {
    return { ok: false, id: id, name: '', message: '讀不到這個附件（檔案不存在，或部署這個系統的 Google 帳號沒有權限）' };
  }
}

function handleProspectMailCfg(body) {
  var cfg = psMailCfg_();
  var att = psMailAttach_(cfg);
  return { success: true, cfg: cfg, defaults: PS_MAIL_DEFAULTS, tpls: PS_MAIL_TPLS, attach: att, attaches: psMailAttachList_(cfg) };
}

function handleProspectMailCfgSave(body) {
  var inc = body.cfg || {};
  var next = {};
  var lim = { sender: 40, fromName: 60, signature: 600, attach: 300, attachUser: 300, attachSupplier: 300, attachMotion: 300, intro: 1500, capabilities: 4000, strategy: 2500, learn: 3 };
  PS_MAIL_TPLS.forEach(function (t) {
    lim[psTplField_(t.key, 'subject')] = 120;
    lim[psTplField_(t.key, 'body')] = 3000;
  });
  Object.keys(lim).forEach(function (k) {
    next[k] = typeof inc[k] === 'string' ? psClean_(inc[k], lim[k], k === 'signature' || k === 'intro' || k === 'capabilities' || k === 'strategy' || /^tpl.*Body$/.test(k)) : '';
  });
  next.learn = inc.learn === 'off' || inc.learn === false ? 'off' : 'on';
  var badAtt = PS_MAIL_ATTACHES.filter(function (a) { return next[a.field] && !psDriveId_(next[a.field]); })[0];
  if (badAtt) return { success: false, message: '「' + badAtt.label + '」附件請貼 Google Drive 的檔案連結（或檔案 ID）；電腦上的路徑（例如 D:\\...）Apps Script 讀不到' };
  PropertiesService.getScriptProperties().setProperty('PS_MAIL_CFG', JSON.stringify(next));
  var cfg = psMailCfg_();
  return { success: true, cfg: cfg, attach: psMailAttach_(cfg), attaches: psMailAttachList_(cfg) };
}

var PS_MAIL_TYPE_TEXT = { D: '設備商 / 自動化廠商', U: '一般使用者（製造商 / 工廠）' };

/** 依官網文字寫一封開發信，回 { subject, body（已含署名）, angle, model }。失敗丟出錯誤。 */
var PS_MAIL_KIND_TEXT = { peer: '同業（本身也做視覺 / 檢測相關，我們以零組件供應與合作為主）', equip: '設備商 / 自動化廠商', user: '一般使用者（製造商 / 工廠）' };

/** opts：{ extra: 這次業務額外交代, prevBody: 原本的草稿（重寫時參考裡面對方的資訊） } */
function psMailDraft_(rec, pageText, kind, opts) {
  opts = opts || {};
  var list = botAiList_();
  if (!list.length) throw new Error('還沒有設定 AI 模型：請到「BOT 設定 → AI 模型」填入 API Key');
  var cfg = psMailCfg_();
  var typeLetter = psTypeLetter_(rec.Type);
  var system = '你是鑫堡股份有限公司的業務開發信寫手。使用繁體中文（台灣用語），開門見山：直接說明來信目的與可以配合的項目，不介紹對方公司、不寫贅詞。文字裡沒有的事一律不要編造。';
  var tpl = psMailTplFor_(cfg, rec, kind);
  var typeText = (psMailTplPick_(kind) && PS_MAIL_KIND_TEXT[kind]) || PS_MAIL_TYPE_TEXT[typeLetter] || '未分類（請依官網內容判斷是設備商還是製造商）';
  var samples = cfg.learn === 'off' ? [] : psMailSamples_(tpl.kind, PS_SAMPLE_USE);
  var learnText = samples.length ? '\n\n' + psMailSamplesText_(samples) : '';
  var shortName = String(rec.Name).replace(/(股份)?有限公司$/, '');
  var shape = samples.length
    ? '語氣與用詞比照上面「業務親自改寫後寄出的信」，結構與長度照寫法規定；'
    : '以「' + shortName + '團隊您好：」開頭；第二句「我是鑫堡股份有限公司的 ' + cfg.sender + '，…（來信目的）」；';
  var prev = String(opts.prevBody || '').replace(cfg.signature, '').trim();
  var extra = String(opts.extra || '').trim();
  var prompt = '【鑫堡簡介】\n' + cfg.intro +
    '\n\n【鑫堡技術與能力清單】（推薦項目只能從這裡挑；「→」後面是適合的對象 / 用途，用來比對對方）\n' + cfg.capabilities +
    '\n\n【寫信原則】\n' + cfg.strategy +
    '\n\n【這類對象的信件範本：' + tpl.label + '】（參考它的重點與語氣；依對方的設備 / 產品挑要條列的配合項目）\n主旨：' + tpl.subject + '\n正文：\n' + tpl.body +
    '\n\n【對方資料】\n公司名稱：' + rec.Name + '\n類型：' + typeText +
    (rec.Products ? '\n登記產品：' + String(rec.Products).slice(0, 200) : '') + (rec.Category ? '\n產業類別：' + String(rec.Category).slice(0, 120) : '') +
    '\n\n【對方官網文字（節錄；只用來判斷推哪幾項，不要在信裡介紹對方）】\n' + (String(pageText || '').slice(0, PS_MAIL_TEXT_MAX) || '（讀不到官網，只依上面的名單資料與原本的草稿判斷）') +
    (prev ? '\n\n【原本的草稿（業務不滿意，要照新的寫法重寫；只參考裡面跟對方有關的資訊）】\n' + prev.slice(0, 2000) : '') +
    learnText +
    '\n\n' + psMailRulesText_(tpl.kind) +
    (extra ? '\n\n【這次業務額外交代（優先照做，但不可違反「不編造」）】\n' + extra : '') +
    '\n\n【輸出格式】只輸出一行 JSON，不要加說明或 markdown：{"angle":"collab|equipment|factory|aoi","reason":"推薦理由","subject":"信件主旨","body":"信件正文"}\n' +
    'reason：給業務看、不放進信裡，1～2 句說明「對方是做什麼的（依官網／名單）→ 所以挑了能力清單的哪幾項」；資料不足判斷不了就照實說。\n' +
    'angle：collab = 有明確合作互補；equipment = 對方是設備商，主打 AOI 選配模組；factory = 對方是製造商 / 工廠，主打產線檢測；aoi = 沒有明確關聯，直接介紹 AOI 方案。\n' +
    '正文要求：' + shape + '照上面的寫法規定；段落之間空一行，條列項目之間不空行；主旨簡短寫出合作項目（不要放對方公司介紹）；可以提一句「附件為公司簡介」。';
  var failures = [];
  for (var i = 0; i < list.length; i++) {
    try {
      var text = botCallAi_(list[i], system, [{ role: 'user', text: prompt }], { maxTokens: 3000 });
      var m = String(text || '').match(/\{[\s\S]*\}/);
      var o = null;
      try { o = m ? JSON.parse(m[0]) : null; } catch (e) { o = null; }
      var bodyText = o && o.body ? String(o.body) : String(text || '');
      bodyText = bodyText.replace(/^```[a-z]*\s*|```\s*$/g, '').trim();
      if (!bodyText) throw new Error('AI 沒有產生內容');
      var subject = psClean_(o && o.subject ? o.subject : '鑫堡 AOI 檢測方案｜' + rec.Name, 120);
      var angle = o && /^(collab|equipment|factory|aoi)$/.test(String(o.angle)) ? String(o.angle) : 'aoi';
      return { subject: subject, body: psClean_(bodyText, 4000, true) + '\n\n' + cfg.signature, angle: angle, reason: psClean_(o && o.reason ? o.reason : '', 300), model: (BOT_AI_PROVIDERS[list[i].provider] || {}).name + '／' + list[i].model };
    } catch (e) {
      failures.push(e.message);
    }
  }
  throw new Error('AI 都失敗了：' + failures.join('；').slice(0, 300));
}

/** 把草稿寫進名單（重新讀一次那一列，只動信件欄位）。 */
function psMailSaveDraft_(row, key, d) {
  withLock_(function () {
    var sh = psSheet_(false);
    var found = psFindRow_(sh, key, row);
    if (!found) return;
    var o = found.obj;
    o.MailSubject = d.subject;
    o.MailBody = d.body;
    o.MailAt = nowStr();
    sh.getRange(found.row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
  });
}

/** 沒有 pageText 時（沒在查官網時一起產生過），現場讀官網首頁與最多 2 個「關於 / 聯絡」頁。 */
function psMailSiteText_(rec) {
  var site = psNormalizeSite_(rec.Website);
  if (!site) return '';
  var robots = psFetchPage_(site + '/robots.txt');
  if (robots !== null && !psRobotsAllows_(robots, '/')) return '';
  var home = psFetchPage_(site + '/');
  if (home === null) home = psFetchPage_(site);
  if (home === null) return '';
  var texts = [psHtmlText_(home)];
  psContactLinks_(home, site).filter(function (l) { return psRobotsAllows_(robots || '', l.url.replace(/^https?:\/\/[^\/]+/i, '') || '/'); }).slice(0, 2).forEach(function (l) {
    var t = psFetchPage_(l.url);
    if (t) texts.push(psHtmlText_(t));
  });
  return texts.join('\n').replace(/\s+/g, ' ').slice(0, PS_MAIL_TEXT_MAX);
}

/**
 * 預覽：回傳這家的信件。開啟預覽不會呼叫 AI；按「一鍵生成文案」（regen = true）才讀官網、用 AI 寫一封並存成草稿。
 * 還沒有草稿時回空白信件（只有署名）與 hasDraft = false；生成失敗仍回成功，保留原本內容並說明原因。
 */
function handleProspectMailPreview(body) {
  var key = String(body.key || '');
  if (!key) return { success: false, message: '缺少名單編號' };
  var sh = psSheet_(false);
  if (!sh) return { success: false, message: '名單庫還是空的' };
  var found = psFindRow_(sh, key, body.row);
  if (!found) return { success: false, message: '找不到這筆名單（可能已被刪除），請重新整理' };
  var o = found.obj;
  if (o.Optout) return { success: false, message: '這家標了「拒絕聯絡」，不能寄信' };
  var cfg = psMailCfg_();
  var genError = '';
  var generated = false;
  var hasDraft = !!o.MailBody;
  var pick = psMailTplPick_(body.tpl);
  var fromSite = false;
  var reason = '';
  if (body.regen === true) {
    try {
      var text = '';
      try { text = psMailSiteText_(o); } catch (e0) { text = ''; }
      // 參考原本的草稿：視窗裡目前的內容（業務可能改過）優先，沒有就用存著的草稿
      var prevBody = psClean_(body.prevBody, 8000, true) || o.MailBody || '';
      if (!text && !prevBody && !o.Products && !o.Category) throw new Error(o.Website ? '讀不到官網內容（網站打不開，或 robots.txt 不允許讀取），名單也沒有產品資料可以參考' : '這家還沒有官網，名單也沒有產品資料可以參考（可以先用「找官網與聯絡方式」，或直接在下面手寫）');
      var d = psMailDraft_(o, text, pick, { extra: psClean_(body.extra, 500, true), prevBody: prevBody });
      fromSite = !!text;
      reason = d.reason || '';
      psMailSaveDraft_(found.row, key, d);
      o.MailSubject = d.subject;
      o.MailBody = d.body;
      generated = true;
      hasDraft = true;
    } catch (e) {
      genError = String(e.message || e).slice(0, 200);
    }
  }
  var tplUsed = '';
  if (!o.MailBody || (pick && body.regen !== true)) {
    // 沒有草稿（還沒產生或 AI 失敗）：直接套這類對象的模板，讓人改了就能寄；業務手動切換模板也走這裡（只回傳，不存）
    var t0 = psMailTplFor_(cfg, o, pick);
    o.MailSubject = t0.subject;
    o.MailBody = t0.body + '\n\n' + cfg.signature;
    tplUsed = t0.label;
  }
  var att = psMailAttach_(cfg);
  var toList = psMailTo_(o);
  var more = psEmailList_(o.ExtraContacts).filter(function (x) { return toList.indexOf(x) < 0; });
  return { success: true, to: toList.join(', '), moreEmails: more, name: o.Name, subject: o.MailSubject, body: o.MailBody, generated: generated, fromSite: fromSite, reason: reason, hasDraft: hasDraft, genError: genError, template: tplUsed, tplKind: pick || psMailTplKind_(o), tpls: PS_MAIL_TPLS, website: o.Website || '', draftAt: o.MailAt || '', sentAt: o.MailSentAt || '', attach: { configured: !!cfg.attach, ok: att.ok, name: att.name, message: att.message }, attaches: psMailAttachList_(cfg), attachDefault: psMailAttachDefault_(cfg, o, pick), peer: o.Peer || '', myEmail: psMyEmail_(body), fromName: cfg.fromName };
}

/** 登入者自己的 Email（測試寄出的預設收件人）。 */
function psMyEmail_(body) {
  try {
    var u = body._user ? findUserRow_(body._user.username) : null;
    return u && validEmail_(u['Email']) ? String(u['Email']).trim() : '';
  } catch (e) {
    return '';
  }
}

/** 寄出（使用者已預覽、可編輯內容）：寄信 → 記錄到聯繫紀錄（Email）→ 開發狀態從「未處理」變「已聯絡」。 */
function handleProspectMailSend(body) {
  var key = String(body.key || '');
  var rc = psRecipients_(body.to);
  var toList = rc.list;
  var to = toList.join(',');
  var subject = psClean_(body.subject, 200);
  var text = psClean_(body.body, 8000, true);
  if (!key) return { success: false, message: '缺少名單編號' };
  if (rc.bad) return { success: false, message: '這個收件人格式不對：' + rc.bad };
  if (!toList.length) return { success: false, message: '收件人 Email 格式不對（多個信箱用逗號分開）' };
  if (!subject) return { success: false, message: '請填寫主旨' };
  if (text.length < 20) return { success: false, message: '信件內容太短' };
  var sh = psSheet_(false);
  if (!sh) return { success: false, message: '名單庫還是空的' };
  var found = psFindRow_(sh, key, body.row);
  if (!found) return { success: false, message: '找不到這筆名單（可能已被刪除），請重新整理' };
  if (found.obj.Optout) return { success: false, message: '這家標了「拒絕聯絡」，不能寄信' };
  if (body.draftOnly === true) return psMailToDraft_(key, found, to, subject, text, body);
  if (body.test === true) return psMailTest_(body, subject, text);
  var cache = CacheService.getScriptCache();
  var dupKey = 'psmail:' + key;
  if (cache.get(dupKey)) return { success: false, message: '剛剛已經寄出過這封信，請稍候再寄（避免重複寄送）' };
  var cfg = psMailCfg_();
  var mo = psMailOpts_(cfg, body);
  if (!mo.ok) return { success: false, message: mo.message + '，信沒有寄出' };
  var opts = mo.opts;
  var attName = mo.attName;
  try {
    GmailApp.sendEmail(to, subject, text, opts);
  } catch (e) {
    return { success: false, message: '寄信失敗：' + String(e.message || e).slice(0, 160) };
  }
  cache.put(dupKey, '1', 30);
  var now = nowStr();
  withLock_(function () {
    var f2 = psFindRow_(psSheet_(false), key, found.row);
    if (!f2) return;
    var o2 = f2.obj;
    o2.MailSubject = subject;
    o2.MailBody = text;
    o2.MailSentAt = now;
    psSheet_(false).getRange(f2.row, 1, 1, PS_COLS.length).setValues([psArr_(o2)]);
  });
  var learned = psMailLearn_(found.obj, subject, text, body);
  var logged = handleProspectLogAdd({ _user: body._user, key: key, row: found.row, method: 'Email', content: '寄出開發信：「' + subject + '」→ ' + toList.join('、') + (attName ? '（附件：' + attName + '）' : '（沒有附件）'), nextFollowUp: found.obj.NextFollowUp || '', stage: psMailStage_(found.obj) });
  return { success: true, learned: learned, sentAt: now, attach: attName, row: logged && logged.success ? logged.row : null, logError: logged && logged.success ? '' : (logged && logged.message) || '' };
}

// ---- 學習範例：業務改過再寄出（或存成 Gmail 草稿）的信，AI 之後寫信照著學 ----
function psSampleSheet_(create) {
  var ss = psSs_(create);
  if (!ss) return null;
  var sh = ss.getSheetByName(PS_SAMPLE_SHEET);
  if (sh || !create) return sh;
  sh = ss.insertSheet(PS_SAMPLE_SHEET);
  sh.getRange(1, 1, 1, PS_SAMPLE_COLS.length).setValues([PS_SAMPLE_COLS]).setFontWeight('bold').setBackground('#eef2f7');
  sh.setFrozenRows(1);
  sh.getRange(1, 1, sh.getMaxRows(), PS_SAMPLE_COLS.length).setNumberFormat('@');
  return sh;
}

/** 信件正文去掉最後的署名、統一空白（比對與當範例用）。 */
function psMailCore_(text, sig) {
  var t = String(text || '').replace(/\r\n?/g, '\n').trim();
  var g = String(sig || '').replace(/\r\n?/g, '\n').trim();
  if (g && t.slice(-g.length) === g) t = t.slice(0, -g.length).trim();
  return t;
}

function psSameText_(a, b) {
  var n = function (x) { return String(x || '').replace(/\s+/g, ''); };
  return n(a) === n(b);
}

/**
 * 業務按「寄出」或「存成 Gmail 草稿」時：內容跟系統原本給的（AI 草稿或模板）不一樣，就是業務改過的 → 存成學習範例。
 * 沒改的不存（避免把 AI 自己寫的當成範例）。回傳有沒有存。失敗不影響寄信。
 */
function psMailLearn_(o, subject, text, body) {
  try {
    var cfg = psMailCfg_();
    var kind = psMailTplPick_(body.tpl) || psMailTplKind_(o);
    var before = o.MailBody ? o.MailBody : psMailTplFor_(cfg, o, kind).body;
    var after = psMailCore_(text, cfg.signature);
    if (after.length < 40 || psSameText_(psMailCore_(before, cfg.signature), after)) return false;
    var sh = psSampleSheet_(true);
    var last = sh.getLastRow();
    var maxId = 0;
    if (last >= 2) psColVals_(sh, 1, last - 1).forEach(function (v) { maxId = Math.max(maxId, Number(v) || 0); });
    var row = { ID: String(maxId + 1), Time: nowStr(), User: String((body._user && body._user.username) || ''), Kind: kind, Company: String(o.Name || ''), Subject: psClean_(subject, 200), Body: after.slice(0, 4000), Before: psMailCore_(before, cfg.signature).slice(0, 4000) };
    ensureRows_(sh, last + 1);
    var r = sh.getRange(last + 1, 1, 1, PS_SAMPLE_COLS.length);
    r.setNumberFormat('@');
    r.setValues([PS_SAMPLE_COLS.map(function (c) { return row[c]; })]);
    var extra = sh.getLastRow() - 1 - PS_SAMPLE_MAX;
    if (extra > 0) sh.deleteRows(2, extra);
    return true;
  } catch (e) {
    return false;
  }
}

function psSampleRows_() {
  var sh = psSampleSheet_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, PS_SAMPLE_COLS.length).getValues().map(function (v) {
    var o = {};
    PS_SAMPLE_COLS.forEach(function (c, i) { o[c] = v[i] == null ? '' : String(v[i]); });
    return o;
  });
}

/** 寫信要參考的範例：最新的優先，同一款（同業 / 設備商 / 一般客戶 / 公版）先挑，不夠再用其他款補。kind 空白 = 不分款。 */
function psMailSamples_(kind, n) {
  var rows = psSampleRows_().reverse();
  var same = kind ? rows.filter(function (r) { return r.Kind === kind; }) : rows;
  var pick = same.slice(0, n);
  rows.forEach(function (r) { if (pick.length < n && pick.indexOf(r) < 0) pick.push(r); });
  return pick.map(function (r) { return { kind: r.Kind, company: r.Company, subject: r.Subject, body: String(r.Body).slice(0, 1500) }; });
}

function psMailSamplesText_(samples) {
  return '【業務親自改寫後寄出的信（最重要，請學這些信的寫法）】\n' +
    '下面是業務把 AI 草稿改過之後真正寄出的信，代表業務要的樣子。請模仿它們的語氣、長度、段落結構、用詞、開頭結尾與重點取捨；範本只當骨架參考，兩者衝突時以這些信為準。不要照抄裡面的公司名稱、人名或對方的細節。\n\n' +
    samples.map(function (x, i) {
      var label = (PS_MAIL_TPLS.filter(function (t) { return t.key === x.kind; })[0] || {}).label || x.kind;
      return '— 範例 ' + (i + 1) + '（' + label + '，寄給 ' + x.company + '）—\n主旨：' + x.subject + '\n' + x.body;
    }).join('\n\n');
}

function handleProspectMailSamples(body) {
  var rows = psSampleRows_().reverse().slice(0, 100);
  return { success: true, learn: psMailCfg_().learn !== 'off', total: psSampleRows_().length, samples: rows.map(function (r) { return { id: r.ID, time: r.Time, user: r.User, kind: r.Kind, company: r.Company, subject: r.Subject, body: r.Body, before: r.Before }; }), tpls: PS_MAIL_TPLS };
}

/** 刪掉不想讓 AI 學的範例（例如寫壞的、特殊情況的）。 */
function handleProspectMailSampleDelete(body) {
  var id = String(body.id || '');
  if (!id) return { success: false, message: '缺少範例編號' };
  return withLock_(function () {
    var sh = psSampleSheet_(false);
    if (!sh || sh.getLastRow() < 2) return { success: false, message: '找不到這個範例' };
    var ids = psColVals_(sh, 1, sh.getLastRow() - 1);
    var i = ids.indexOf(id);
    if (i < 0) return { success: false, message: '找不到這個範例（可能已被刪除）' };
    sh.deleteRow(i + 2);
    return { success: true };
  });
}

/** 寄出開發信後的開發狀態：還沒處理的變「開發中」（「已聯絡」留給雙方真的聯繫上）；已經往後走的不動（回 null）。 */
function psMailStage_(o) {
  return !o.Stage || o.Stage === PS_STAGES[0] ? '開發中' : null;
}

// ---- 批次重寫開發信：勾選的公司用 AI 照新的寫法重寫草稿（讀官網＋原本的草稿＋這次額外交代） ----
var PS_REWRITE_MAX = 10; // 一次請求最多幾家（每家要讀官網＋AI，約 10～30 秒；前端分批送）
var PS_REWRITE_MS = 200000; // 一次請求最多跑這麼久，剩下的回 later 讓前端再送（Apps Script 單次上限 6 分鐘）

/**
 * body.keys：要重寫的公司；body.extra：這次額外交代（例如「主旨都改成…」，可空白）；body.tpl：指定款式（空白＝依每家類型）。
 * 已寄出、拒絕聯絡、隱藏的略過；讀不到官網時改用名單資料與原本的草稿寫，連這些都沒有才略過（nosource）。
 * 回 { results: [{ key, name, status: ok | sent | optout | hidden | nosource | error | later | notfound, message }] }。
 */
function handleProspectMailRewrite(body) {
  if (body.plan === true) return psRewritePlan_(body);
  var keys = psList_(body.keys, PS_REWRITE_MAX + 1);
  if (!keys.length) return { success: false, message: '沒有勾選任何公司' };
  if (keys.length > PS_REWRITE_MAX) return { success: false, message: '一次最多 ' + PS_REWRITE_MAX + ' 家，請分批送' };
  if (!botAiList_().length) return { success: false, message: '還沒有設定 AI 模型：請到「BOT 設定 → AI 模型」填入 API Key' };
  var extra = psClean_(String(body.extra || ''), 500, true);
  var pick = psMailTplPick_(body.tpl);
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
  var t0 = Date.now();
  var results = keys.map(function (key) {
    var found = psFindRow_(sh, key);
    if (!found) return { key: key, name: '', status: 'notfound' };
    var o = found.obj;
    var out = { key: o.Key, name: o.Name };
    if (o.Hidden) return (out.status = 'hidden'), out;
    if (o.Optout) return (out.status = 'optout'), out;
    if (o.MailSentAt) return (out.status = 'sent'), out;
    if (Date.now() - t0 > PS_REWRITE_MS) return (out.status = 'later'), out;
    try {
      var text = '';
      try { text = psMailSiteText_(o); } catch (e) { text = ''; }
      if (!text && !o.MailBody && !o.Products && !o.Category) return (out.status = 'nosource'), out;
      var d = psMailDraft_(o, text, pick, { extra: extra, prevBody: o.MailBody });
      psMailSaveDraft_(found.row, o.Key, d);
      out.status = 'ok';
      out.subject = d.subject;
      out.fromSite = !!text;
      out.reason = d.reason || '';
    } catch (e) {
      out.status = 'error';
      out.message = String(e.message || e).slice(0, 160);
    }
    return out;
  });
  return { success: true, results: results };
}

/**
 * 「符合條件的全部」要重寫時：照目前的篩選，取前 PS_REWRITE_PLAN_MAX 家可以重寫的（沒寄過、沒標拒絕聯絡；隱藏的篩選本來就不含）。
 * body.since（yyyy-MM-dd HH:mm）：跳過這個時間之後已重寫過的（接續上一批用）。
 * 回 { keys, matched: 符合篩選的總數, eligible: 其中還要重寫的總數, skipped: { sent, optout, done }, now: 伺服器現在時間 }。
 */
var PS_REWRITE_PLAN_MAX = 200;
function psRewritePlan_(body) {
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
  var res = psMatch_(sh, Object.assign({}, body.filter || {}, { _user: body._user }));
  var n = sh.getLastRow() - 1;
  var keyCol = psColVals_(sh, 1, n);
  var optCol = psColVals_(sh, psCol_('Optout'), n);
  var sentCol = psColVals_(sh, psCol_('MailSentAt'), n);
  var since = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(body.since || '')) ? String(body.since) : '';
  var atCol = since ? psColVals_(sh, psCol_('MailAt'), n) : null;
  var keys = [];
  var eligible = 0;
  var skipped = { sent: 0, optout: 0, done: 0 };
  res.hits.forEach(function (i) {
    if (optCol[i]) return skipped.optout++;
    if (sentCol[i]) return skipped.sent++;
    if (atCol && atCol[i] >= since) return skipped.done++; // 上一批（since 之後）已經重寫過的
    eligible++;
    if (keys.length < PS_REWRITE_PLAN_MAX) keys.push(keyCol[i]);
  });
  return { success: true, keys: keys, matched: res.hits.length, eligible: eligible, skipped: skipped, max: PS_REWRITE_PLAN_MAX, now: nowStr() };
}

// ---- 批次寄信：勾選的公司各自寄出名單上存好的開發信 ----
var PS_MAIL_BULK_MAX = 100; // 一次請求最多幾家（前端分批送）
var PS_MAIL_BULK_MS = 240000; // 一次請求最多寄這麼久，剩下的回 later 讓前端再送

function psMailQuota_() {
  try {
    return MailApp.getRemainingDailyQuota();
  } catch (e) {
    return -1; // 查不到額度就不擋，讓 Gmail 自己回錯誤
  }
}

/** 這家能不能批次寄：回空字串 = 可以，否則是略過原因代號。 */
function psMailBulkWhy_(o, resend) {
  if (o.Hidden) return 'hidden';
  if (o.Optout) return 'optout';
  if (!psMailTo_(o).length) return 'noemail';
  if (!o.MailBody) return 'nodraft';
  if (o.MailSentAt && !resend) return 'sent';
  // 第二階段重寄：只寄給狀態還是「未處理 / 開發中」的（寄過、還沒回）；回信的客戶業務手動改成已聯絡、有興趣、無意願…就不再寄
  if (o.MailSentAt && resend && o.Stage && o.Stage !== PS_STAGES[0] && o.Stage !== '開發中') return 'moved';
  return '';
}

/**
 * 批次寄信：body.keys（最多 PS_MAIL_BULK_MAX）每家寄出自己存好的主旨 / 內容；
 * attachKey：auto（預設，依每家類型帶附件）/ equip / user / supplier / motion / none。
 * dryRun = true 只統計（可寄幾家、各種略過原因、今天剩下的寄信額度），不寄。
 * 沒有信箱、沒有草稿、拒絕聯絡、隱藏、已經寄過（resend = true 才重寄）一律略過。寄出後跟單封寄信一樣記聯繫紀錄。
 */
function handleProspectMailBulk(body) {
  var keys = psList_(body.keys, PS_MAIL_BULK_MAX + 1);
  if (!keys.length) return { success: false, message: '沒有勾選任何公司' };
  if (keys.length > PS_MAIL_BULK_MAX) return { success: false, message: '一次最多 ' + PS_MAIL_BULK_MAX + ' 家，請分批送' };
  var ak = String(body.attachKey || 'auto');
  if (ak !== 'auto' && ak !== 'none' && !PS_MAIL_ATTACHES.some(function (a) { return a.key === ak; })) return { success: false, message: '附件種類不正確' };
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: false, message: '名單庫還是空的' };
  var n = sh.getLastRow() - 1;
  var want = psSet_(keys);
  var rows = [];
  psColVals_(sh, 1, n).forEach(function (k, i) { if (want[k]) rows.push(i + 2); });
  var read = psReadRows_(sh, rows);
  var plan = rows.map(function (r) {
    var o = psObj_(read[r]);
    return { row: r, o: o, why: psMailBulkWhy_(o, body.resend === true) };
  });
  var count = { ok: 0, hidden: 0, optout: 0, noemail: 0, nodraft: 0, sent: 0, moved: 0, notfound: keys.length - rows.length };
  plan.forEach(function (p) { count[p.why || 'ok']++; });
  var quota = psMailQuota_();
  var cfg = psMailCfg_();
  if (body.dryRun === true) return { success: true, count: count, quota: quota, attaches: psMailAttachList_(cfg) };

  var cache = CacheService.getScriptCache();
  var optsByKey = {};
  var t0 = Date.now();
  var results = [];
  plan.forEach(function (p) {
    var o = p.o;
    var out = { key: o.Key, name: o.Name };
    results.push(out);
    if (p.why) return (out.status = p.why);
    if (Date.now() - t0 > PS_MAIL_BULK_MS) return (out.status = 'later');
    var toList = psMailTo_(o);
    if (quota === 0 || (quota > 0 && quota < toList.length)) return (out.status = 'quota'); // 一封寄給 3 個人算 3 位收件人
    var key = ak === 'auto' ? psMailAttachDefault_(cfg, o) : ak;
    if (!optsByKey[key]) optsByKey[key] = psMailOpts_(cfg, { attachKey: key });
    var mo = optsByKey[key];
    if (!mo.ok) {
      out.status = 'error';
      out.message = mo.message;
      return;
    }
    if (cache.get('psmail:' + o.Key)) return (out.status = 'dup');
    var to = toList.join(',');
    var subject = psClean_(o.MailSubject || '鑫堡 AOI 檢測方案｜' + o.Name, 200);
    try {
      GmailApp.sendEmail(to, subject, o.MailBody, mo.opts);
    } catch (e) {
      out.status = 'error';
      out.message = String(e.message || e).slice(0, 160);
      if (/too many times|quota|額度/i.test(out.message)) quota = 0; // Gmail 額度用完：剩下的都不寄
      return;
    }
    cache.put('psmail:' + o.Key, '1', 30);
    if (quota > 0) quota = Math.max(0, quota - toList.length);
    var now = nowStr();
    withLock_(function () {
      var f2 = psFindRow_(sh, o.Key, p.row);
      if (!f2) return;
      f2.obj.MailSentAt = now;
      sh.getRange(f2.row, 1, 1, PS_COLS.length).setValues([psArr_(f2.obj)]);
    });
    handleProspectLogAdd({ _user: body._user, key: o.Key, row: p.row, method: 'Email', content: '寄出開發信（批次）：「' + subject + '」→ ' + toList.join('、') + (mo.attName ? '（附件：' + mo.attName + '）' : '（沒有附件）'), nextFollowUp: o.NextFollowUp || '', stage: psMailStage_(o) });
    out.status = 'ok';
    out.to = to;
    out.attach = mo.attName;
  });
  return { success: true, results: results, quota: quota };
}

/** 收件人欄 → { list: 合法信箱（去重，最多 10 個）, bad: 第一個格式不對的（沒有就空字串） }。逗號、分號、頓號、空白都可以分隔。 */
function psRecipients_(raw) {
  var list = [];
  var bad = '';
  String(raw == null ? '' : raw).split(/[,;，；、\s]+/).forEach(function (x) {
    if (!x) return;
    var e = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? psEmail_(x) : '';
    if (!e) {
      if (!bad) bad = x.slice(0, 60);
      return;
    }
    if (list.indexOf(e) < 0 && list.length < PS_CONTACTS_MAX) list.push(e);
  });
  return { list: list, bad: bad };
}

/** 測試寄出：把同一封信（含選的附件）寄到 testTo，看客戶收到的樣子；不記聯繫紀錄、不改開發狀態、不算已寄出、不存草稿。 */
function psMailTest_(body, subject, text) {
  var trc = psRecipients_(body.testTo);
  if (trc.bad) return { success: false, message: '測試收件信箱格式不對：' + trc.bad };
  if (!trc.list.length) return { success: false, message: '測試收件信箱格式不對' };
  var testTo = trc.list.join(',');
  var cache = CacheService.getScriptCache();
  var k = 'psmailtest:' + String((body._user && body._user.username) || '');
  var n = Number(cache.get(k) || 0);
  if (n >= 20) return { success: false, message: '測試寄出太頻繁了（每人每小時 20 封），請稍後再試' };
  var mo = psMailOpts_(psMailCfg_(), body);
  if (!mo.ok) return { success: false, message: mo.message + '，測試信沒有寄出' };
  try {
    GmailApp.sendEmail(testTo, subject, text, mo.opts);
  } catch (e) {
    return { success: false, message: '測試寄出失敗：' + String(e.message || e).slice(0, 160) };
  }
  cache.put(k, String(n + 1), 3600);
  return { success: true, test: true, to: testTo, attach: mo.attName };
}

/** 存成 Gmail 草稿（不寄出）：建立草稿、把修改過的主旨 / 內容存回名單；不記聯繫紀錄、不改開發狀態。 */
function psMailToDraft_(key, found, to, subject, text, body) {
  var cfg = psMailCfg_();
  var mo = psMailOpts_(cfg, body);
  if (!mo.ok) return { success: false, message: mo.message + '，沒有建立草稿' };
  var learned = psMailLearn_(found.obj, subject, text, body);
  var opts = mo.opts;
  var attName = mo.attName;
  var draft;
  try {
    draft = GmailApp.createDraft(to, subject, text, opts);
  } catch (e) {
    return { success: false, message: '建立 Gmail 草稿失敗：' + String(e.message || e).slice(0, 160) };
  }
  withLock_(function () {
    var sh = psSheet_(false);
    var f2 = psFindRow_(sh, key, found.row);
    if (!f2) return;
    f2.obj.MailSubject = subject;
    f2.obj.MailBody = text;
    f2.obj.MailAt = nowStr();
    sh.getRange(f2.row, 1, 1, PS_COLS.length).setValues([psArr_(f2.obj)]);
  });
  var id = '';
  try {
    id = draft.getMessage().getId();
  } catch (e2) {
    id = '';
  }
  return { success: true, learned: learned, draft: true, attach: attName, draftUrl: id ? 'https://mail.google.com/mail/u/0/#drafts?compose=' + id : 'https://mail.google.com/mail/u/0/#drafts' };
}

// ------------------------------------------------------------
// 開發名單：聯繫紀錄（每次打電話 / 寄信 / 拜訪記一筆）與下次追蹤日
// 紀錄存在同一份名單試算表的「ProspectLogs」分頁；名單本身記「最後聯繫時間」「下次追蹤日」方便篩選與排序。
// ------------------------------------------------------------
/** 日期欄位：只收 yyyy-MM-dd，空字串 = 清除；格式不對丟錯誤。 */
function psDate_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (!isDateStr(s)) throw new Error('日期格式要是 yyyy-MM-dd');
  return s;
}

function psLogSheet_(create) {
  var ss = psSs_(create);
  if (!ss) return null;
  var sh = ss.getSheetByName(PS_LOG_SHEET);
  if (sh || !create) return sh;
  sh = ss.insertSheet(PS_LOG_SHEET);
  sh.getRange(1, 1, 1, PS_LOG_COLS.length).setValues([PS_LOG_COLS]).setFontWeight('bold').setBackground('#eef2f7');
  sh.setFrozenRows(1);
  sh.getRange(1, 1, sh.getMaxRows(), PS_LOG_COLS.length).setNumberFormat('@');
  return sh;
}

/** 找名單列：先用前端給的列號，Key 對不上再整欄找。回傳 { row, obj } 或 null。 */
function psFindRow_(sh, key, row) {
  row = Math.floor(Number(row)) || 0;
  var arr = row >= 2 ? psReadRows_(sh, [row])[row] : null;
  if (!arr || String(arr[0]) !== String(key)) {
    var n = Math.max(0, sh.getLastRow() - 1);
    var idx = psColVals_(sh, 1, n).indexOf(String(key));
    if (idx < 0) return null;
    row = idx + 2;
    arr = psReadRows_(sh, [row])[row];
  }
  return { row: row, obj: psObj_(arr) };
}

/** 一家公司的聯繫紀錄，新的在前。 */
function handleProspectLogs(body) {
  var key = String(body.key || '');
  if (!key) return { success: false, message: '缺少名單編號' };
  var sh = psLogSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: true, logs: [], methods: PS_LOG_METHODS };
  var n = sh.getLastRow() - 1;
  var keys = psColVals_(sh, 2, n);
  var rows = [];
  keys.forEach(function (k, i) { if (k === key) rows.push(i + 2); });
  var logs = rows.map(function (r) {
    var v = sh.getRange(r, 1, 1, PS_LOG_COLS.length).getValues()[0];
    var o = {};
    PS_LOG_COLS.forEach(function (c, j) { o[c] = v[j] == null ? '' : String(v[j]); });
    return o;
  });
  logs.sort(function (a, b) { return a.Time < b.Time ? 1 : a.Time > b.Time ? -1 : Number(b.ID) - Number(a.ID); });
  return { success: true, logs: logs, methods: PS_LOG_METHODS };
}

/**
 * 新增一筆聯繫紀錄：同時更新名單的最後聯繫時間、下次追蹤日、開發狀態（有給才改）；
 * 這家還沒有負責業務的話，記錄的人自動成為負責人。
 */
function handleProspectLogAdd(body) {
  var key = String(body.key || '');
  if (!key) return { success: false, message: '缺少名單編號' };
  var method = String(body.method || '').trim();
  if (PS_LOG_METHODS.indexOf(method) < 0) return { success: false, message: '聯繫方式只能是：' + PS_LOG_METHODS.join('、') };
  var content = psClean_(body.content, 1000, true);
  if (!content) return { success: false, message: '請填寫這次聯繫的內容' };
  var next, stage;
  try {
    next = psDate_(body.nextFollowUp);
    stage = body.stage === undefined || body.stage === null || body.stage === '' ? null : psCheckStage_(body.stage);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var me = String((body._user && body._user.username) || '');
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh) return { success: false, message: '名單庫還是空的' };
    var found = psFindRow_(sh, key, body.row);
    if (!found) return { success: false, message: '找不到這筆名單（可能已被刪除），請重新整理' };
    var o = found.obj;
    var now = nowStr();
    var lsh = psLogSheet_(true);
    var last = lsh.getLastRow();
    var maxId = 0;
    if (last >= 2) psColVals_(lsh, 1, last - 1).forEach(function (v) { maxId = Math.max(maxId, Number(v) || 0); });
    var log = { ID: String(maxId + 1), Key: key, Time: now, User: me, Method: method, Content: content, Stage: stage === null ? '' : stage || PS_STAGES[0], NextFollowUp: next };
    ensureRows_(lsh, last + 1);
    var r = lsh.getRange(last + 1, 1, 1, PS_LOG_COLS.length);
    r.setNumberFormat('@');
    r.setValues([PS_LOG_COLS.map(function (c) { return log[c]; })]);
    o.LastContactAt = now;
    o.NextFollowUp = next;
    if (stage !== null) o.Stage = stage;
    else if (!o.Stage) o.Stage = '已聯絡'; // 第一次聯繫：從「未處理」自動變「已聯絡」
    if (!o.AssignedTo) o.AssignedTo = me;
    o.UpdatedAt = now;
    psDerive_(o);
    sh.getRange(found.row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
    return { success: true, log: log, row: psOut_(psArr_(o), found.row) };
  });
}

// ------------------------------------------------------------
// 業務工作台（業務行事曆頁）：把「開發名單追蹤」「公司官網對照」「某天的開發名單聯繫紀錄」一次給前端，
// 跟行程、客戶追蹤、工作清單合併成「今天要做的事」。
// ------------------------------------------------------------
var WORK_SITE_MAX = 5000;

/** 公司名稱 → 官網：客戶資料的官網優先，其次開發名單裡有官網的公司。 */
function workSites_() {
  var sites = {};
  try {
    sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (c) {
      var w = psSafeSite_(c['Website']);
      if (w && c['CompanyName']) sites[String(c['CompanyName'])] = w;
    });
  } catch (e) {
    // 沒有客戶表就略過
  }
  var sh = psSheet_(false);
  if (sh && sh.getLastRow() >= 2) {
    var n = sh.getLastRow() - 1;
    var names = psColVals_(sh, psCol_('Name'), n);
    var webs = psColVals_(sh, psCol_('Website'), n);
    var count = 0;
    for (var i = 0; i < n && count < WORK_SITE_MAX; i++) {
      var w = psSafeSite_(webs[i]);
      if (w && names[i] && !sites[names[i]]) {
        sites[names[i]] = w;
        count++;
      }
    }
  }
  return sites;
}

/** 可以點的官網網址：只允許 http(s)；沒寫協定的補 http://；其他回空字串。 */
function psSafeSite_(v) {
  var s = String(v || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.\-]*:/i.test(s)) return '';
  return 'http://' + s;
}

/**
 * body.days：看今天起幾天內要追蹤的（0 = 今天與逾期；預設 0；all = 不限）。
 * body.reportDate：工作日報要哪一天的開發名單聯繫紀錄（預設今天）。
 */
function handleWorkAgenda(body) {
  var me = String(body._user.username);
  var today = todayStr();
  var dueBy = body.days === 'all' ? '9999-12-31' : addDaysStr(today, Math.max(0, Math.min(366, Math.floor(Number(body.days)) || 0)));
  var prospects = [];
  var meRow = findUserRow_(me);
  var canProspects = !meRow || accessFor_(body).blocks.prospects !== 'none'; // 沒開放開發名單的帳號不回傳開發名單（找不到帳號 = 內部呼叫，正式請求一定先過權限檢查）
  var sh = canProspects ? psSheet_(false) : null;
  if (sh && sh.getLastRow() >= 2 && !body.logsOnly) {
    var res = psMatch_(sh, { _user: body._user, follow: 'due', assigned: 'me', dueBy: dueBy });
    var rowNums = res.hits.slice(0, 300).map(function (i) { return i + 2; });
    var read = psReadRows_(sh, rowNums);
    prospects = psMarkCustomers_(rowNums.map(function (r) { return psOut_(read[r], r); }));
  }
  var reportDate = isDateStr(body.reportDate) ? String(body.reportDate) : today;
  var plogs = [];
  var lsh = canProspects ? psLogSheet_(false) : null;
  if (lsh && lsh.getLastRow() >= 2) {
    var vals = lsh.getRange(2, 1, lsh.getLastRow() - 1, PS_LOG_COLS.length).getValues();
    var keyName = {};
    vals.forEach(function (v) {
      var o = {};
      PS_LOG_COLS.forEach(function (c, j) { o[c] = v[j] == null ? '' : String(v[j]); });
      if (String(o.Time).slice(0, 10) === reportDate) plogs.push(o);
    });
    if (plogs.length && sh) {
      var n2 = sh.getLastRow() - 1;
      var keys = psColVals_(sh, 1, n2);
      var names = psColVals_(sh, psCol_('Name'), n2);
      keys.forEach(function (k, i) { keyName[k] = names[i]; });
      plogs.forEach(function (l) { l.Company = keyName[l.Key] || ''; });
    }
    plogs.sort(function (a, b) { return a.Time < b.Time ? -1 : a.Time > b.Time ? 1 : Number(a.ID) - Number(b.ID); });
  }
  // 我負責追蹤的客戶（客戶追蹤行程的擁有者是我）：行事曆頁預設只顯示這些，避免新帳號看到別人的追蹤
  var myFollow = [];
  sheetToObjects(SHEET_CAL).rows.forEach(function (r) {
    if (String(r['Source']) === 'followup' && String(r['Owner']) === me && myFollow.indexOf(String(r['RefKey'])) < 0) myFollow.push(String(r['RefKey']));
  });
  var u = findUserRow_(me);
  return { success: true, today: today, dueBy: dueBy, me: me, myName: String((u && u['DisplayName']) || me), myFollowups: myFollow, prospects: prospects, prospectLogs: plogs, sites: body.logsOnly ? {} : workSites_() };
}

// ------------------------------------------------------------
// 開發名單：跟客戶資料比對（已是客戶的不是陌生開發）、匯入前檢查重複
// ------------------------------------------------------------
var PS_DIFF_FIELDS = [['Type', '類型'], ['Name', '公司名稱'], ['TaxId', '統一編號'], ['Address', '地址'], ['Owner', '負責人'], ['Category', '產業分類'], ['Products', '主要產品'], ['Website', '官網'], ['Phone', '電話'], ['Email', 'Email'], ['Contact', '聯絡人'], ['Notes', '備註']];

/** 公司名稱比對用：全形半形、台/臺、空白、括號裡的字都拿掉，再去掉「股份有限公司」等字尾。 */
function psNameKey_(name) {
  var s = String(name || '').replace(/[\s\u3000]/g, '').replace(/台/g, '臺').replace(/[（(]股[）)]/g, '股份').toLowerCase();
  return psCoreName_(s);
}

/** 客戶資料索引：{ tax: {統編: 公司名}, name: {名稱鍵: 公司名} }。 */
function psCustomerIndex_() {
  var idx = { tax: {}, name: {} };
  try {
    sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (c) {
      var n = String(c['CompanyName'] || '');
      if (!n) return;
      idx.name[psNameKey_(n)] = n;
      var t = psTaxId_(c['TaxId']);
      if (t) idx.tax[t] = n;
    });
  } catch (e) {
    // 沒有客戶表就當作沒有客戶
  }
  return idx;
}

function psCustomerOf_(idx, rec) {
  if (rec.TaxId && idx.tax[rec.TaxId]) return idx.tax[rec.TaxId];
  return idx.name[psNameKey_(rec.Name)] || '';
}

/** 名單列加上 IsCustomer（已經是客戶的公司，不是陌生開發）。 */
function psMarkCustomers_(rows) {
  if (!rows.length) return rows;
  var idx = psCustomerIndex_();
  rows.forEach(function (r) {
    var c = psCustomerOf_(idx, r);
    r.IsCustomer = c ? c : '';
  });
  return rows;
}

function psSameVal_(a, b, field) {
  var x = String(a == null ? '' : a).trim();
  var y = String(b == null ? '' : b).trim();
  if (field === 'Website') {
    x = x.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();
    y = y.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();
  } else if (field === 'Phone') {
    x = x.replace(/\D/g, '');
    y = y.replace(/\D/g, '');
  } else if (field === 'Email') {
    x = x.toLowerCase();
    y = y.toLowerCase();
  } else {
    x = x.replace(/[\s\u3000]+/g, ' ').replace(/台/g, '臺');
    y = y.replace(/[\s\u3000]+/g, ' ').replace(/台/g, '臺');
  }
  return x === y;
}

/**
 * 匯入前檢查：每一列回報 new（新的）/ same（已存在且資料相同）/ diff（已存在但有欄位不同，附差異）/
 * customer（名單沒有，但客戶資料裡已經有這家）/ dup（跟同一批前面的列重複）/ invalid（沒有公司名稱）。
 * 只讀不寫。比對方式跟實際匯入相同（工廠登記編號 → 統編 → 公司名稱），另外也用名稱比對名單裡沒有統編的公司。
 */
function handleProspectImportCheck(body) {
  var rows = body.rows;
  if (!Array.isArray(rows) || !rows.length) return { success: false, message: '沒有要檢查的資料' };
  if (rows.length > PS_IMPORT_MAX) return { success: false, message: '一次最多檢查 ' + PS_IMPORT_MAX + ' 筆' };
  var sh = psSheet_(false);
  var n = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
  var keyMap = {}, taxFirst = {}, taxNoReg = {}, nameMap = {}, siteMap = {};
  if (n) {
    var keyCol = psColVals_(sh, 1, n);
    var taxCol = psColVals_(sh, psCol_('TaxId'), n);
    var regCol = psColVals_(sh, psCol_('RegNo'), n);
    var nameCol = psColVals_(sh, psCol_('Name'), n);
    var siteCol = psColVals_(sh, psCol_('Website'), n);
    for (var i = 0; i < n; i++) {
      psSiteMapAdd_(siteMap, siteCol[i], i + 2, taxCol[i]);
      keyMap[keyCol[i]] = i + 2;
      var t = taxCol[i];
      if (t) {
        if (!taxFirst[t]) taxFirst[t] = i + 2;
        if (!regCol[i] && !taxNoReg[t]) taxNoReg[t] = i + 2;
      }
      var nk = psNameKey_(nameCol[i]);
      if (nk && !nameMap[nk]) nameMap[nk] = i + 2;
    }
  }
  var cust = psCustomerIndex_();
  var seen = {};
  var plan = [];
  var need = [];
  rows.forEach(function (o, idx) {
    var rec = psIncoming_(o || {}, '-');
    if (!rec) {
      plan.push({ i: idx, status: 'invalid' });
      return;
    }
    psDerive_(rec);
    if (seen[rec.Key] !== undefined || seen['n:' + psNameKey_(rec.Name)] !== undefined) {
      plan.push({ i: idx, status: 'dup', of: seen[rec.Key] !== undefined ? seen[rec.Key] : seen['n:' + psNameKey_(rec.Name)] });
      return;
    }
    seen[rec.Key] = idx;
    seen['n:' + psNameKey_(rec.Name)] = idx;
    var target = keyMap[rec.Key];
    if (!target && rec.TaxId) target = rec.RegNo ? taxNoReg[rec.TaxId] : taxFirst[rec.TaxId];
    if (!target && !rec.TaxId && !rec.RegNo) target = nameMap[psNameKey_(rec.Name)];
    if (!target) target = psSiteMatch_(siteMap, rec);
    if (target) {
      plan.push({ i: idx, status: 'exist', row: target, rec: rec });
      need.push(target);
      return;
    }
    var c = psCustomerOf_(cust, rec);
    plan.push(c ? { i: idx, status: 'customer', customer: c } : { i: idx, status: 'new' });
  });
  var read = n ? psReadRows_(sh, need) : {};
  var out = plan.map(function (p) {
    if (p.status !== 'exist') return p;
    var ex = psObj_(read[p.row]);
    if (ex.Hidden) return { i: p.i, status: 'hidden', key: ex.Key, name: ex.Name, hiddenAt: String(ex.HiddenAt || ''), hiddenBy: String(ex.HiddenBy || ''), stage: ex.Stage || PS_STAGES[0] };
    var diffs = [];
    PS_DIFF_FIELDS.forEach(function (f) {
      var nv = p.rec[f[0]];
      if (!nv) return; // 新資料沒有填的欄位不算差異
      if (!psSameVal_(ex[f[0]], nv, f[0])) diffs.push({ field: f[0], label: f[1], old: String(ex[f[0]] || ''), now: String(nv) });
    });
    var c = psCustomerOf_(cust, ex);
    var r = { i: p.i, status: diffs.length ? 'diff' : 'same', key: ex.Key, name: ex.Name, stage: ex.Stage || PS_STAGES[0] };
    if (diffs.length) r.diffs = diffs;
    if (c) r.customer = c;
    return r;
  });
  var count = { new: 0, same: 0, diff: 0, customer: 0, dup: 0, invalid: 0, hidden: 0 };
  out.forEach(function (r) { count[r.status]++; });
  return { success: true, results: out, count: count };
}

// ------------------------------------------------------------
// 開發名單：轉成正式客戶、隱藏（不是客戶，之後匯入也不會再加進來）、刪除、新增客戶時比對名單、名片加入開發名單
// ------------------------------------------------------------
var PS_CUSTOMER_CATS = ['AOI同業資料', '器材原廠', '機構合作設備商', '一般客戶'];

/** 找到要轉的名單列：{ key, row } → { sh, found } 或 null。 */
function psConvertSource_(ref) {
  if (!ref || !ref.key) return null;
  var sh = psSheet_(false);
  if (!sh) return null;
  var found = psFindRow_(sh, ref.key, ref.row);
  return found ? { sh: sh, found: found } : null;
}

function psProspectNotes_(o) {
  return ['由開發名單轉入（來源：' + (o.Source || '—') + '，' + todayStr() + '）', o.Products ? '主要產品：' + o.Products : '', o.Category ? '產業：' + o.Category : '', o.Notes].filter(Boolean).join('；').slice(0, 1000);
}

/** 新增客戶的表單沒填的欄位，用名單的資料補上（使用者填的優先）。 */
function psFillFromProspect_(body, o) {
  var b = Object.assign({}, body);
  if (!b.contact) b.contact = o.Contact;
  if (!b.companyPhone && !b.phone) b.companyPhone = o.Phone;
  if (!b.email) b.email = o.Email;
  if (!b.taxId) b.taxId = o.TaxId;
  if (!b.address) b.address = o.Address;
  if (!b.website && o.Website && cleanWebsite_(o.Website) !== null) b.website = o.Website;
  if (!b.nextFollowUpDate && o.NextFollowUp) b.nextFollowUpDate = o.NextFollowUp;
  if (!b.customerType && o.Type) b.customerType = o.Type;
  b.tags = psTags_([b.tags, o.Tags].join('、'));
  var pn = psProspectNotes_(o);
  b.notes = b.notes ? String(b.notes) + '\n' + pn : pn;
  return b;
}

/** 名單的聯繫紀錄複製到客戶的聯繫紀錄（保留原本日期），回傳筆數。 */
function psCopyLogsToCustomer_(key, companyName) {
  var lsh = psLogSheet_(false);
  if (!lsh || lsh.getLastRow() < 2) return 0;
  var vals = lsh.getRange(2, 1, lsh.getLastRow() - 1, PS_LOG_COLS.length).getValues();
  var logs = [];
  vals.forEach(function (v) {
    var o = {};
    PS_LOG_COLS.forEach(function (c, j) { o[c] = v[j] == null ? '' : String(v[j]); });
    if (o.Key === key) logs.push(o);
  });
  logs.sort(function (a, b) { return a.Time < b.Time ? -1 : a.Time > b.Time ? 1 : Number(a.ID) - Number(b.ID); });
  logs.forEach(function (l) {
    appendObjectRow(SHEET_CONTACT_LOGS, { Date: String(l.Time).slice(0, 10), CreatedAt: l.Time, CompanyName: companyName, Contact: '', Method: l.Method, Summary: '【開發名單】' + l.Content + (l.Stage ? '（狀態：' + l.Stage + '）' : ''), Salesperson: l.User, CaseID: '', Changes: '' });
  });
  return logs.length;
}

/** 名單標成「已轉客戶」：記下客戶名稱、取消隱藏、清掉名單的追蹤日（之後在客戶管理追蹤），聯繫紀錄複製過去。 */
function psFinishConvert_(src, customerName, user) {
  return withLock_(function () {
    var found = psFindRow_(src.sh, src.found.obj.Key, src.found.row) || src.found;
    var o = found.obj;
    var copied = o.ConvertedTo ? 0 : psCopyLogsToCustomer_(o.Key, customerName);
    var now = nowStr();
    o.Stage = '已轉客戶';
    o.ConvertedTo = customerName;
    o.ConvertedAt = now;
    o.Hidden = '';
    o.HiddenAt = '';
    o.HiddenBy = '';
    o.NextFollowUp = '';
    if (!o.AssignedTo && user) o.AssignedTo = String(user.username || '');
    o.UpdatedAt = now;
    psDerive_(o);
    src.sh.getRange(found.row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
    return { logsCopied: copied, row: psOut_(psArr_(o), found.row) };
  });
}

/** 一鍵轉客戶：客戶管理還沒有這家就用名單資料新增；已經有了就只把名單標成已轉客戶。 */
function handleProspectToCustomer(body) {
  var src = psConvertSource_({ key: body.key, row: body.row });
  if (!src) return { success: false, message: '找不到這筆名單（可能已被刪除），請重新整理' };
  var o = src.found.obj;
  if (o.ConvertedTo) return { success: false, message: '這家已經轉成客戶了（客戶名稱：' + o.ConvertedTo + '）' };
  var exName = psCustomerOf_(psCustomerIndex_(), o);
  if (!exName) {
    var dupRow = findDuplicateCustomerRow_(o.Name, 0);
    if (dupRow) exName = String(getSheet(SHEET_CUSTOMERS).getRange(dupRow, 1).getValue());
  }
  var created = false;
  if (!exName) {
    var cat = PS_CUSTOMER_CATS.indexOf(String(body.category || '')) > -1 ? String(body.category) : '一般客戶';
    var r = handleAddCustomer({ _user: body._user, companyName: o.Name, category: cat, urgency: '中', customerType: body.customerType || o.Type, level: body.level || 2, fromProspect: { key: o.Key, row: src.found.row } });
    if (!r.success) return r;
    var after = psConvertSource_({ key: o.Key, row: src.found.row });
    return { success: true, created: true, customer: o.Name, logsCopied: r.logsCopied || 0, row: after ? psOut_(psArr_(after.found.obj), after.found.row) : null };
  }
  var done = psFinishConvert_(src, exName, body._user);
  return { success: true, created: created, customer: exName, logsCopied: done.logsCopied, row: done.row };
}

/** 新增客戶前比對：開發名單（含隱藏名單）裡有沒有這家（統編或名稱相同，還沒轉過客戶的）。 */
function handleProspectLookup(body) {
  var name = psClean_(body.name, 120);
  var tax = psTaxId_(body.taxId);
  if (!name && !tax) return { success: true, matches: [] };
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: true, matches: [] };
  var n = sh.getLastRow() - 1;
  var names = psColVals_(sh, psCol_('Name'), n);
  var taxes = psColVals_(sh, psCol_('TaxId'), n);
  var nk = name ? psNameKey_(name) : '';
  var rows = [];
  for (var i = 0; i < n && rows.length < 5; i++) {
    if ((tax && taxes[i] === tax) || (nk && psNameKey_(names[i]) === nk)) rows.push(i + 2);
  }
  var read = psReadRows_(sh, rows);
  var matches = [];
  rows.forEach(function (r) {
    var o = psObj_(read[r]);
    if (o.ConvertedTo) return;
    matches.push({ key: o.Key, row: r, name: o.Name, type: o.Type, stage: o.Stage || PS_STAGES[0], hidden: !!o.Hidden, hiddenAt: String(o.HiddenAt || ''), source: o.Source, taxId: o.TaxId, phone: o.Phone, email: o.Email, website: o.Website, contact: o.Contact, address: o.Address, assignedTo: o.AssignedTo });
  });
  return { success: true, matches: matches };
}

/** 刪除名單（勾選的 keys，或 all = true 時刪除符合目前篩選的全部），連同聯繫紀錄。刪掉的之後可以再匯入；不想再出現請用「隱藏」。 */
function handleProspectDelete(body) {
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh || sh.getLastRow() < 2) return { success: true, count: 0 };
    var n = sh.getLastRow() - 1;
    var keysCol = psColVals_(sh, 1, n);
    var hits;
    if (Array.isArray(body.keys)) {
      var want = psSet_(psList_(body.keys, 3000));
      hits = [];
      keysCol.forEach(function (k, i) { if (want[k]) hits.push(i); });
    } else if (body.all === true) {
      hits = psMatch_(sh, Object.assign({}, body.filter || {}, { _user: body._user })).hits.slice().sort(function (a, b) { return a - b; });
    } else {
      return { success: false, message: '沒有指定要刪除哪些名單' };
    }
    if (!hits.length) return { success: true, count: 0 };
    var del = psSet_(hits.map(String));
    var gone = {};
    hits.forEach(function (i) { gone[keysCol[i]] = true; });
    // 連續的列一次刪；太分散就整張重寫
    var runs = [];
    hits.forEach(function (i) {
      var last = runs[runs.length - 1];
      if (last && i === last.end + 1) last.end = i;
      else runs.push({ start: i, end: i });
    });
    if (runs.length <= 50 && hits.length < n) {
      for (var k = runs.length - 1; k >= 0; k--) sh.deleteRows(runs[k].start + 2, runs[k].end - runs[k].start + 1);
    } else {
      var vals = sh.getRange(2, 1, n, PS_COLS.length).getValues();
      var keep = vals.filter(function (v, i) { return !del[String(i)]; });
      sh.getRange(2, 1, n, PS_COLS.length).clearContent();
      if (keep.length) sh.getRange(2, 1, keep.length, PS_COLS.length).setValues(keep);
    }
    // 聯繫紀錄
    var lsh = psLogSheet_(false);
    var logsRemoved = 0;
    if (lsh && lsh.getLastRow() >= 2) {
      var ln = lsh.getLastRow() - 1;
      var lv = lsh.getRange(2, 1, ln, PS_LOG_COLS.length).getValues();
      var lkeep = lv.filter(function (v) { return !gone[String(v[1])]; });
      logsRemoved = ln - lkeep.length;
      if (logsRemoved) {
        lsh.getRange(2, 1, ln, PS_LOG_COLS.length).clearContent();
        if (lkeep.length) lsh.getRange(2, 1, lkeep.length, PS_LOG_COLS.length).setValues(lkeep);
      }
    }
    return { success: true, count: hits.length, logsRemoved: logsRemoved };
  });
}

/** 名片加入開發名單（陌生開發）：來源標「名片」，負責業務是自己；公司在隱藏名單裡要使用者確認（unhide = true）才恢復。 */
function handleCardToProspect(body) {
  var card;
  try {
    card = nameCardMine_(body, body.id);
  } catch (e) {
    return { success: false, message: e.message };
  }
  if (card.status === 'saved') return { success: false, message: '這張名片已經登入過了（' + card.result + '）' };
  if (card.status !== 'pending') return { success: false, message: '這張名片已經不在專區裡了' };
  var m = botCardMerge_(card, body.company ? { company: String(body.company) } : {});
  if (!m.company) return { success: false, needCompany: true, message: '名片上沒有公司名稱' };
  var hit = botFindCustomerRow_(m.company);
  if (hit) return { success: false, message: '「' + hit.obj['CompanyName'] + '」已經是客戶了，請用「登入成客戶」把這位新增為聯絡窗口' };
  var me = String(body._user.username);
  var source = '名片' + (card.batch ? '（' + psClean_(card.batch, 40) + '）' : '');
  var notes = botCardNotes_(m, card.batch) + (m.phone && m.companyPhone && m.phone !== m.companyPhone ? '；聯絡人電話：' + m.phone : '');
  var row = { Name: m.company, Type: psTypeStrict_(body.customerType), TaxId: m.taxId, Address: m.address, Website: m.website, Phone: m.companyPhone || m.phone, Email: m.email, Contact: [m.name, m.title].filter(Boolean).join(' '), Notes: notes, _unhide: !!body.unhide };
  return withLock_(function () {
    var r = handleProspectImport({ _user: body._user, source: source, rows: [row] });
    if (!r.success) return r;
    if (r.hiddenSkipped) return { success: false, hidden: true, message: '「' + m.company + '」在隱藏名單裡（之前標記為不是客戶）' };
    // 負責業務：名片是誰的就給誰（已經有人負責就不改）
    var sh = psSheet_(false);
    var look = handleProspectLookup({ name: m.company, taxId: m.taxId });
    var t = look.matches && look.matches[0];
    if (sh && t && !t.assignedTo) {
      var f = psFindRow_(sh, t.key, t.row);
      if (f) {
        f.obj.AssignedTo = me;
        f.obj.UpdatedAt = nowStr();
        psDerive_(f.obj);
        sh.getRange(f.row, 1, 1, PS_COLS.length).setValues([psArr_(f.obj)]);
      }
    }
    var result = (r.added ? '加入開發名單（陌生開發）' : '併入開發名單既有的') + ' ' + m.company + ' ' + todayStr();
    updateRowFields(SHEET_BOT_CARDS, card.RowIndex, { Status: 'saved', Result: result, Company: m.company });
    return { success: true, added: r.added, company: m.company, source: source, result: result };
  });
}

// ------------------------------------------------------------
// 客戶分級：類型（一般使用者 / 設備商）各自 8 級
//   1 陌生開發名單（= 開發名單庫裡的公司）→ 2 有興趣 → 3 有需求 → 4 已經拜訪過 → 5 需要追蹤 → 6 樣品測試評估 → 7 成案 → 8 已經成交
// 客戶管理裡的公司是 2～8 級；等級不會自動改，系統只在記錄拜訪、建立案件、案件完成訂單時詢問業務要不要升級。
// ------------------------------------------------------------
var CUST_LEVELS = ['', '陌生開發名單', '有興趣', '有需求', '已經拜訪過', '需要追蹤', '樣品測試評估', '成案', '已經成交'];
var CUST_TYPES = ['一般使用者', '設備商'];

/** 等級：數字（'6'）、名稱（'樣品測試評估'）或「6 樣品測試評估」都可以；看不懂回 0。 */
function custLevelNum_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return 0;
  var m = s.match(/^(\d)/);
  if (m) {
    var n = Number(m[1]);
    return n >= 1 && n <= 8 ? n : 0;
  }
  var idx = CUST_LEVELS.indexOf(s);
  return idx > 0 ? idx : 0;
}

function custLevelLabel_(v) {
  var n = custLevelNum_(v);
  return n ? n + ' ' + CUST_LEVELS[n] : '（未設定）';
}

/**
 * 第一次用到分級時：客戶表補上「類型 / 等級」欄位，並設定現有客戶的初始等級（只做一次）：
 * 有評估中的案件（還沒結案或已完成訂單）→ 6 樣品測試評估，其他 → 2 有興趣；
 * 類型先依原本分類推：機構合作設備商 → 設備商、一般客戶 → 一般使用者，其他留空。
 */
var CUST_LEVEL_OK_ = false;
function custLevelEnsure_() {
  if (CUST_LEVEL_OK_) return;
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('CUST_LEVEL_INIT') === '1') {
    CUST_LEVEL_OK_ = true;
    return;
  }
  withLock_(function () {
    if (props.getProperty('CUST_LEVEL_INIT') === '1') return;
    var ss = getDb_(false);
    ensureSheet_(ss, SHEET_CUSTOMERS, SCHEMA[SHEET_CUSTOMERS], TEXT_COLUMNS[SHEET_CUSTOMERS] || [], []);
    var sheet = getSheet(SHEET_CUSTOMERS);
    var last = sheet.getLastRow();
    if (last >= 2) {
      var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
      var col = function (n) { return header.indexOf(n); };
      var data = sheet.getRange(2, 1, last - 1, header.length).getValues();
      var evaluating = {};
      try {
        sheetToObjects(SHEET_CASES).rows.forEach(function (c) {
          if (String(c['Status']) === '已結案' && String(c['CloseResult'] || '') === '取消') return;
          evaluating[normCompanyName_(c['CustomerName'])] = true;
        });
      } catch (e) {
        // 沒有案件表就全部當作還沒開始評估
      }
      var now = nowStr();
      var lv = data.map(function (r) { return [String(r[col('Level')] || '')]; });
      var ty = data.map(function (r) { return [String(r[col('CustomerType')] || '')]; });
      var at = data.map(function (r) { return [String(r[col('LevelAt')] || '')]; });
      data.forEach(function (r, i) {
        if (!String(r[col('CompanyName')] || '').trim()) return;
        if (!custLevelNum_(lv[i][0])) {
          lv[i][0] = evaluating[normCompanyName_(r[col('CompanyName')])] ? '6' : '2';
          at[i][0] = now;
        }
        if (!ty[i][0]) {
          var cat = String(r[col('Category')] || '');
          ty[i][0] = cat === '機構合作設備商' ? '設備商' : cat === '一般客戶' ? '一般使用者' : '';
        }
      });
      sheet.getRange(2, col('Level') + 1, lv.length, 1).setNumberFormat('@').setValues(lv);
      sheet.getRange(2, col('CustomerType') + 1, ty.length, 1).setValues(ty);
      sheet.getRange(2, col('LevelAt') + 1, at.length, 1).setValues(at);
    }
    props.setProperty('CUST_LEVEL_INIT', '1');
  });
  CUST_LEVEL_OK_ = true;
}

/** 一間客戶目前的等級與類型（升級詢問用）。 */
function handleCustomerLevel(body) {
  custLevelEnsure_();
  var name = String(body.companyName || '').trim();
  if (!name) return { success: false, message: '缺少公司名稱' };
  var hit = botFindCustomerRow_(name);
  if (!hit) return { success: true, found: false };
  return { success: true, found: true, name: String(hit.obj['CompanyName']), rowIndex: hit.row, level: custLevelNum_(hit.obj['Level']) || 2, type: String(hit.obj['CustomerType'] || '') };
}

/** 分級總覽：每個類型（一般使用者 / 設備商 / 未設定）各等級幾家；1 級 = 開發名單裡的公司（不含隱藏、已轉客戶）。 */
function handleLevelSummary(body) {
  custLevelEnsure_();
  var keys = CUST_TYPES.concat(['']);
  var out = {};
  keys.forEach(function (t) { out[t] = [0, 0, 0, 0, 0, 0, 0, 0, 0]; });
  sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (c) {
    if (!String(c['CompanyName'] || '').trim()) return;
    var t = CUST_TYPES.indexOf(String(c['CustomerType'] || '')) > -1 ? String(c['CustomerType']) : '';
    out[t][custLevelNum_(c['Level']) || 2]++;
  });
  var sh = psSheet_(false);
  if (sh && sh.getLastRow() >= 2) {
    sh.getRange(2, 2, sh.getLastRow() - 1, 5).getValues().forEach(function (r) {
      var has = String(r[4]);
      if (has.indexOf('H') > -1 || String(r[3]) === '已轉客戶') return;
      out[has.indexOf('D') > -1 ? '設備商' : has.indexOf('U') > -1 ? '一般使用者' : ''][1]++;
    });
  }
  return { success: true, levels: CUST_LEVELS, types: CUST_TYPES, counts: { user: out['一般使用者'], maker: out['設備商'], none: out[''] } };
}

// ---- 開發名單的類型 ----
function psTypeLetter_(t) {
  return t === '設備商' ? 'D' : t === '一般使用者' ? 'U' : '';
}

/** 匯入檔案裡寫的類型：寬鬆辨識（設備 → 設備商；使用者 / 終端 / end user → 一般使用者）。 */
function psTypeOf_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (/設備|machine|maker|oem/i.test(s)) return '設備商';
  if (/使用者|終端|用戶|客戶|end\s*user|user|工廠/i.test(s)) return '一般使用者';
  return '';
}

/** 手動設定的類型：只能是一般使用者 / 設備商 / 空白。 */
function psTypeStrict_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (CUST_TYPES.indexOf(s) < 0) throw new Error('類型只能是：' + CUST_TYPES.join('、'));
  return s;
}

/** 沒寫類型時從產業分類 / 備註猜（展覽名單都有寫「設備商」）。猜不到留空。 */
function psGuessType_(r) {
  return /設備商/.test(String(r.Category || '') + ' ' + String(r.Notes || '')) ? '設備商' : '';
}

/** 舊名單第一次補上 Type 欄位：依產業 / 備註推類型，寫進 Type 與 Has。 */
function psMigrateType_(sh) {
  var n = sh.getLastRow() - 1;
  if (n < 1) return;
  var cat = psColVals_(sh, psCol_('Category'), n);
  var notes = psColVals_(sh, psCol_('Notes'), n);
  var hasR = sh.getRange(2, psCol_('Has'), n, 1);
  var has = hasR.getValues();
  var types = [];
  for (var i = 0; i < n; i++) {
    var t = psGuessType_({ Category: cat[i], Notes: notes[i] });
    types.push([t]);
    if (t) has[i][0] = String(has[i][0]).replace(/[DU]/g, '') + psTypeLetter_(t);
  }
  sh.getRange(2, psCol_('Type'), n, 1).setValues(types);
  hasR.setValues(has);
}

// ============================================================
// Claude 專用金鑰：讓使用者電腦上的 Claude Code（用使用者自己的 Claude 訂閱額度，不用 BOT 設定的 AI 金鑰）
// 讀「未處理」名單、把查到的官網 / 聯絡方式 / 開發信草稿寫回、直接匯入新名單。
// 這把金鑰只能「新增、只補空白」：不能刪除、不能寄信、不能改開發狀態、不能覆蓋已經有的資料。
// 產生：在 Apps Script 編輯器選 claudeKeyGenerate 按「執行」，執行紀錄會顯示金鑰（只顯示這一次，系統只存雜湊值）。
// 重新執行 = 換新金鑰、舊的立刻失效；執行 claudeKeyRevoke = 停用。
// ============================================================
var CLAUDE_KEY_PROP = 'CLAUDE_KEY_HASH';
var CLAUDE_OPS = ['ping', 'list', 'index', 'mailCfg', 'importCheck', 'import', 'fill', 'redraft', 'drafts', 'productIndex', 'priceImport', 'jobUpdate', 'mailState', 'pricePending'];
var CLAUDE_FILL_FIELDS = ['Website', 'Phone', 'Email', 'Contact', 'Products'];
var CLAUDE_ENRICH_STATUS = ['ok', 'nocontact', 'nosite', 'blocked', 'error'];
var CLAUDE_LIST_MAX = 200;
var CLAUDE_FILL_MAX = 200;

function claudeKeyGenerate() {
  var key = 'ck_' + botRandomKey_();
  PropertiesService.getScriptProperties().setProperty(CLAUDE_KEY_PROP, sha256('claude:' + key));
  Logger.log('Claude 專用金鑰（只顯示這一次，請複製交給 Claude Code；重新執行會換新、舊的失效）：' + key);
  return key;
}

function claudeKeyRevoke() {
  PropertiesService.getScriptProperties().deleteProperty(CLAUDE_KEY_PROP);
  Logger.log('Claude 專用金鑰已停用');
}

function handleClaudeApi(body) {
  var fail = function (msg, code) {
    return { success: false, message: msg, code: code };
  };
  var hash = PropertiesService.getScriptProperties().getProperty(CLAUDE_KEY_PROP);
  if (!hash) return fail('Claude 專用金鑰尚未啟用：請在 Apps Script 編輯器執行 claudeKeyGenerate', 'CLAUDE_OFF');
  // 比對雜湊值：長度固定，不會因為比對到第幾個字才不同而洩漏金鑰
  if (sha256('claude:' + String(body.secret || '')) !== hash) return fail('Claude 專用金鑰錯誤', 'CLAUDE_AUTH');
  var op = String(body.op || '');
  if (CLAUDE_OPS.indexOf(op) < 0) return fail('這把金鑰不能做這個操作：' + op);
  try {
    if (op === 'ping') return { success: true, ops: CLAUDE_OPS };
    if (op === 'list') return claudeList_(body);
    if (op === 'index') return claudeIndex_();
    if (op === 'mailCfg') {
      var cfg = psMailCfg_();
      var tpls = PS_MAIL_TPLS.map(function (t) {
        return { key: t.key, label: t.label, subject: cfg[psTplField_(t.key, 'subject')], body: cfg[psTplField_(t.key, 'body')] };
      });
      var rules = {};
      PS_MAIL_TPLS.forEach(function (t) { rules[t.key] = psMailRulesText_(t.key); });
      return { success: true, cfg: { sender: cfg.sender, intro: cfg.intro, capabilities: cfg.capabilities, strategy: cfg.strategy, signature: cfg.signature, templates: tpls, rules: rules, learn: cfg.learn !== 'off', samples: cfg.learn === 'off' ? [] : psMailSamples_('', 6) } };
    }
    if (op === 'importCheck') return handleProspectImportCheck({ rows: body.rows });
    if (op === 'import') return claudeImport_(body);
    if (op === 'redraft') return claudeRedraft_(body);
    if (op === 'drafts') return claudeDrafts_(body);
    if (op === 'productIndex') return claudeProductIndex_();
    if (op === 'priceImport') return claudePriceImport_(body);
    if (op === 'jobUpdate') return claudeJobUpdate_(body); // 以下三個：雲端工作用（見檔尾「雲端工作」）
    if (op === 'mailState') return claudeMailState_();
    if (op === 'pricePending') return claudePricePending_(body);
    return claudeFill_(body);
  } catch (e) {
    return fail(e.message);
  }
}

/** 未處理（開發狀態空白或「未處理」）、沒隱藏的名單，分頁。type = D 只要設備商 / U 只要一般使用者；noMail = true 只要還沒有草稿的。 */
function claudeList_(body) {
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: true, total: 0, offset: 0, rows: [] };
  var n = sh.getLastRow() - 1;
  var head = sh.getRange(2, 1, n, psCol_('Has')).getValues();
  var stageI = psCol_('Stage') - 1;
  var hasI = psCol_('Has') - 1;
  var type = body.type === 'D' || body.type === 'U' ? body.type : '';
  var mailCol = body.noMail ? psColVals_(sh, psCol_('MailBody'), n) : null; // 要看信件欄位才知道有沒有草稿：只讀那一欄
  var hits = [];
  head.forEach(function (r, i) {
    var st = String(r[stageI] || '');
    var has = String(r[hasI] || '');
    if ((st && st !== PS_STAGES[0]) || has.indexOf('H') > -1) return;
    if (type && has.indexOf(type) < 0) return;
    if (mailCol && mailCol[i]) return;
    hits.push(i + 2);
  });
  var offset = Math.max(0, Math.floor(Number(body.offset)) || 0);
  var limit = Math.min(CLAUDE_LIST_MAX, Math.max(1, Math.floor(Number(body.limit)) || 50));
  var slice = hits.slice(offset, offset + limit);
  var read = psReadRows_(sh, slice);
  var rows = slice.map(function (row) {
    var o = psObj_(read[row]);
    return {
      key: o.Key, row: row, name: o.Name, taxId: o.TaxId, type: o.Type, category: o.Category, products: o.Products, address: o.Address,
      website: o.Website, phone: o.Phone, email: o.Email, contact: o.Contact, extraContacts: o.ExtraContacts, source: o.Source, notes: o.Notes,
      optout: !!o.Optout, enriched: o.Enriched, hasMail: !!o.MailBody, mailSent: !!o.MailSentAt,
    };
  });
  return { success: true, total: hits.length, offset: offset, rows: rows };
}

/** 全部名單（含已聯絡、隱藏）的名稱與官網網域：匯入前比對用（之前有用英文名匯入的，只比名稱會漏）。只讀這兩欄。 */
function claudeIndex_() {
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: true, rows: [] };
  var n = sh.getLastRow() - 1;
  var names = psColVals_(sh, psCol_('Name'), n);
  var webs = psColVals_(sh, psCol_('Website'), n);
  var taxes = psColVals_(sh, psCol_('TaxId'), n);
  return { success: true, rows: names.map(function (nm, i) { return [nm, webs[i], taxes[i]]; }) };
}

// ------------------------------------------------------------
// 價格信件匯入（本機「讀價格信.bat」用）：信裡寫的是「牌價」，系統規則 牌價 = 底價 × 2，所以底價 = 牌價 ÷ 2。
// 已有的型號：加一筆價格紀錄（供應商沿用產品原本的）＋ 底價改成新的（使用者 2026-12-04 同意這把金鑰可以更新底價）；
// 沒有的型號：新增產品（供應商留空；規格、類別只填查到的，查不到留空，產品頁會顯示「尚未填寫規格 / 尚未分類」）。
// 同一封信（mailKey）同一個型號只會記一次，重跑不會重複。不能刪除、不能改其他欄位。
// ------------------------------------------------------------
var CLAUDE_PRICE_MAX = 100;
var PRODUCT_CATEGORIES = ['相機', '鏡頭', '調光器', '光源', '線材', '工業主機', '軟體包', '其他'];
var CLAUDE_PRICE_SPEC_FIELDS = ['Brand', 'Interface', 'Resolution', 'PixelSize', 'SensorSize', 'FPS', 'Mount', 'FocalLength', 'Magnification', 'WD', 'DOF', 'FocusWD', 'EffectivePixels'];

/** 型號比對用：去前後空白、不分大小寫、連續空白當一個。 */
function claudeModelKey_(s) {
  return String(s == null ? '' : s).trim().toLowerCase().replace(/\s+/g, ' ');
}

/** 幣別統一寫法：NT / NT$ / NTD / 台幣 → TWD；其他取英文代碼，認不得就 TWD。 */
function claudeCurrency_(s) {
  var c = String(s || '').trim().toUpperCase().replace(/\$/g, '');
  if (!c || c === 'NT' || c === 'NTD' || c === 'TWD' || /台幣|新台幣/.test(s)) return 'TWD';
  if (c === 'US' || c === 'USD' || /美/.test(s)) return 'USD';
  if (c === 'RMB' || c === 'CNY' || /人民幣/.test(s)) return 'CNY';
  if (c === 'JPY' || /日/.test(s)) return 'JPY';
  if (c === 'EUR' || /歐/.test(s)) return 'EUR';
  return /^[A-Z]{3}$/.test(c) ? c : 'TWD';
}

/** 全部產品的型號、供應商型號、供應商、類別、底價、品牌（比對信裡的型號用）。 */
function claudeProductIndex_() {
  var latest = claudeLatestMailPrice_();
  var rows = readProductsLite_().rows.map(function (r) {
    return [r['InternalModel'], r['SupplierModel'], r['Supplier'], r['Category'], r['RefPrice'], r['Brand'], latest[claudeModelKey_(r['InternalModel'])] || ''];
  });
  return { success: true, rows: rows };
}

/** 每個型號最新一筆「信件牌價」（台幣）的日期 { 型號鍵: 'yyyy-mm-dd' }：同型號分次報價以最新的為主，比它舊的信不改底價 */
function claudeLatestMailPrice_() {
  var latest = {};
  sheetToObjects(SHEET_PRICE_HISTORY).rows.forEach(function (h) {
    if (!/#mail:[0-9a-z]+/.test(String(h['Notes'] || '')) || claudeCurrency_(h['Currency']) !== 'TWD') return;
    var k = claudeModelKey_(h['ProductInternalModel']);
    var d = String(h['Date'] || '');
    if (k && d && (!latest[k] || d > latest[k])) latest[k] = d;
  });
  return latest;
}

/**
 * items：[{ model, listPrice, currency, date, subject, mailKey, supplierModel, category, specs{Brand…}, specsAll{}, sourceUrl, notes }]
 * 回傳每一筆的結果：added（新增產品）/ updated（已有產品）/ older（比已記的信件牌價舊：只加價格紀錄、不改底價）/ dup（這封信已記過）/ invalid（缺型號或價格）。
 * 同型號分次報價以信件日期最新的為主（同一天的以後送的為主），跟送進來的順序無關。
 */
function claudePriceImport_(body) {
  var items = body.items;
  if (!Array.isArray(items) || !items.length) return { success: false, message: '沒有要寫入的價格' };
  if (items.length > CLAUDE_PRICE_MAX) return { success: false, message: '一次最多寫入 ' + CLAUDE_PRICE_MAX + ' 筆' };
  return withLock_(function () {
    var prods = readProductsLite_().rows;
    var byModel = {};
    var bySupplierModel = {};
    prods.forEach(function (r, i) {
      r.RowIndex = i + 2;
      var k = claudeModelKey_(r['InternalModel']);
      if (k && !byModel[k]) byModel[k] = r;
      var sk = claudeModelKey_(r['SupplierModel']);
      if (sk && !bySupplierModel[sk]) bySupplierModel[sk] = r;
    });
    var seen = {};
    sheetToObjects(SHEET_PRICE_HISTORY).rows.forEach(function (h) {
      var m = String(h['Notes'] || '').match(/#mail:([0-9a-z]+)/);
      if (m) seen[m[1] + '|' + claudeModelKey_(h['ProductInternalModel'])] = true;
    });
    var latest = claudeLatestMailPrice_();
    var today = todayStr();
    var results = items.map(function (it, i) {
      it = it || {};
      var model = String(it.model || '').trim().slice(0, 80);
      var list = Number(String(it.listPrice == null ? '' : it.listPrice).replace(/[,\s]/g, ''));
      var mailKey = String(it.mailKey || '').toLowerCase().replace(/[^0-9a-z]/g, '').slice(0, 24);
      if (!model || !(list > 0)) return { i: i, model: model, status: 'invalid', message: !model ? '缺型號' : '價格不是正數' };
      var cur = claudeCurrency_(it.currency);
      var base = Math.round((list / 2) * 100) / 100;
      var mk = claudeModelKey_(model);
      var p = byModel[mk] || bySupplierModel[mk] || null;
      var im = p ? String(p['InternalModel']) : model;
      if (mailKey && seen[mailKey + '|' + claudeModelKey_(im)]) return { i: i, model: im, status: 'dup' };
      var date = isDateStr(it.date) ? it.date : today;
      var subject = String(it.subject || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      var out = { i: i, model: im, refPrice: base, currency: cur };
      var lk = claudeModelKey_(im);
      if (p) {
        out.status = 'updated';
        out.supplier = String(p['Supplier'] || '');
        out.oldRefPrice = p['RefPrice'];
        if (cur !== 'TWD') out.message = '幣別是 ' + cur + '，只加價格紀錄、不改底價（底價是台幣）';
        else if (latest[lk] && date < latest[lk]) {
          out.status = 'older';
          out.message = '這封信（' + date + '）比已記的報價（' + latest[lk] + '）舊，只加價格紀錄、底價維持最新的';
        } else {
          updateRowFields(SHEET_PRODUCTS, p.RowIndex, { RefPrice: base, LastUpdated: today });
          latest[lk] = date;
        }
      } else {
        var row = { InternalModel: model, SupplierModel: String(it.supplierModel || '').trim().slice(0, 80), Supplier: '', LastUpdated: today };
        var cat = String(it.category || '').trim();
        row.Category = PRODUCT_CATEGORIES.indexOf(cat) > -1 ? cat : '';
        if (cur === 'TWD') row.RefPrice = base;
        var specs = it.specs || {};
        CLAUDE_PRICE_SPEC_FIELDS.forEach(function (f) {
          var v = specs[f];
          if (v !== undefined && v !== null && String(v).trim()) row[f] = String(v).trim().slice(0, 80);
        });
        if (it.specsAll && typeof it.specsAll === 'object' && Object.keys(it.specsAll).length) row.Specs = JSON.stringify(it.specsAll).slice(0, 40000);
        var src = String(it.sourceUrl || '').trim();
        if (/^https?:\/\//i.test(src)) row.SourceUrl = src.slice(0, 500);
        row.Notes = ('讀價格信新增（' + date + ' ' + subject + '）' + (it.notes ? '\n' + String(it.notes).trim() : '')).slice(0, 500);
        row.RowIndex = appendObjectRow(SHEET_PRODUCTS, row); // 同一批後面再出現這個型號 → 當已有產品更新
        byModel[mk] = row;
        if (cur === 'TWD') latest[lk] = date;
        out.status = 'added';
        out.supplier = '';
        out.category = row.Category;
      }
      appendObjectRow(SHEET_PRICE_HISTORY, {
        Date: date,
        ProductInternalModel: im,
        Supplier: out.supplier,
        Price: base,
        Currency: cur,
        Notes: ('信件牌價 ' + (cur === 'TWD' ? 'NT ' : cur + ' ') + list.toLocaleString('en-US') + '（底價 = 牌價 ÷ 2）｜' + subject).slice(0, 300) + (mailKey ? ' #mail:' + mailKey : ''),
      });
      if (mailKey) seen[mailKey + '|' + claudeModelKey_(im)] = true;
      return out;
    });
    var count = function (st) {
      return results.filter(function (r) { return r.status === st; }).length;
    };
    return { success: true, added: count('added'), updated: count('updated'), older: count('older'), dup: count('dup'), invalid: count('invalid'), results: results };
  });
}

/** 匯入新名單：先跑匯入前檢查，只送「新的」和「已存在（只補空白）」；已是客戶、隱藏、同批重複、沒名稱的一律略過並回報。 */
function claudeImport_(body) {
  var rows = body.rows;
  var src = psClean_(body.source, 40);
  if (!src) return { success: false, message: '請填來源（例如：2026 自動化展）' };
  var check = handleProspectImportCheck({ rows: rows });
  if (!check.success) return check;
  var keep = [];
  var skipped = [];
  check.results.forEach(function (r) {
    var o = rows[r.i] || {};
    if (r.status === 'new' || r.status === 'same' || r.status === 'diff') {
      var c = {};
      Object.keys(o).forEach(function (k) {
        if (k.charAt(0) !== '_') c[k] = o[k]; // 不接受 _update（覆蓋）/ _unhide（取消隱藏）
      });
      keep.push(c);
    } else {
      skipped.push({ i: r.i, name: String(o.Name || ''), status: r.status, customer: r.customer || '' });
    }
  });
  if (!keep.length) return { success: true, added: 0, merged: 0, skipped: skipped, count: check.count };
  var res = handleProspectImport({ rows: keep, source: 'Claude代查：' + src, update: false });
  res.skipped = skipped;
  res.count = check.count;
  return res;
}

/** 把查到的資料寫回既有名單：官網 / 電話 / Email / 聯絡人 / 產品只補空白；草稿只在還沒有草稿時寫；不動開發狀態。 */
function claudeFill_(body) {
  var items = body.items;
  if (!Array.isArray(items) || !items.length) return { success: false, message: '沒有要寫回的資料' };
  if (items.length > CLAUDE_FILL_MAX) return { success: false, message: '一次最多寫回 ' + CLAUDE_FILL_MAX + ' 筆' };
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh) return { success: false, message: '名單庫還是空的' };
    var now = nowStr();
    var results = items.map(function (it) {
      it = it || {};
      var found = it.key ? psFindRow_(sh, it.key, it.row) : null;
      if (!found) return { key: it.key || '', status: 'notfound' };
      var o = found.obj;
      if (o.Hidden) return { key: o.Key, status: 'hidden' };
      var filled = [];
      CLAUDE_FILL_FIELDS.forEach(function (f) {
        if (o[f] || !it[f]) return;
        var v = f === 'Website' ? psWebsite_(it[f]) : f === 'Email' ? psEmail_(it[f]) : psClean_(it[f], f === 'Products' ? 400 : f === 'Phone' ? 60 : 80);
        if (v) {
          o[f] = v;
          filled.push(f);
        }
      });
      if (!o.Peer && it.Peer) {
        o.Peer = psClean_(it.Peer, 120);
        filled.push('Peer');
      }
      if (it.Contacts && psContactsMerge_(o, it.Contacts)) filled.push('Contacts');
      if (!o.ExtraContacts && it.ExtraContacts) {
        o.ExtraContacts = psClean_(it.ExtraContacts, 300);
        filled.push('ExtraContacts');
      }
      var enrich = CLAUDE_ENRICH_STATUS.indexOf(it.Enriched) > -1;
      if (enrich) {
        o.Enriched = it.Enriched;
        o.EnrichedAt = now;
        o.EnrichNote = psClean_('Claude 代查：' + String(it.EnrichNote || ''), 200);
      }
      var mail = '';
      var mb = psClean_(it.MailBody, 4000, true);
      if (mb) {
        if (o.MailBody) mail = 'kept';
        else {
          o.MailSubject = psClean_(it.MailSubject || '鑫堡 AOI 檢測方案｜' + o.Name, 120);
          o.MailBody = mb;
          o.MailAt = now;
          mail = 'saved';
        }
      }
      if (!filled.length && mail !== 'saved' && !enrich) return { key: o.Key, status: 'same', mail: mail };
      o.UpdatedAt = now;
      psDerive_(o);
      sh.getRange(found.row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
      return { key: o.Key, status: 'updated', filled: filled, mail: mail };
    });
    return { success: true, results: results };
  });
}

/**
 * 讀還沒寄出的草稿全文（只讀）：未處理、沒隱藏、有草稿、還沒寄出的名單，依列號分頁。
 * 給 Claude 挑出舊格式的信重寫（寫回仍用 redraft，已寄出的不動）。q = 內文要包含的文字（可空白）。
 */
function claudeDrafts_(body) {
  var sh = psSheet_(false);
  if (!sh || sh.getLastRow() < 2) return { success: true, total: 0, offset: 0, rows: [] };
  var n = sh.getLastRow() - 1;
  var head = sh.getRange(2, 1, n, psCol_('Has')).getValues();
  var stageI = psCol_('Stage') - 1;
  var hasI = psCol_('Has') - 1;
  var mailCol = psColVals_(sh, psCol_('MailBody'), n);
  var sentCol = psColVals_(sh, psCol_('MailSentAt'), n);
  var q = String(body.q || '');
  var hits = [];
  head.forEach(function (r, i) {
    var st = String(r[stageI] || '');
    if ((st && st !== PS_STAGES[0]) || String(r[hasI] || '').indexOf('H') > -1) return;
    if (!mailCol[i] || sentCol[i]) return;
    if (q && mailCol[i].indexOf(q) < 0) return;
    hits.push(i + 2);
  });
  var offset = Math.max(0, Math.floor(Number(body.offset)) || 0);
  var limit = Math.min(CLAUDE_LIST_MAX, Math.max(1, Math.floor(Number(body.limit)) || 50));
  var slice = hits.slice(offset, offset + limit);
  var read = psReadRows_(sh, slice);
  return {
    success: true, total: hits.length, offset: offset,
    rows: slice.map(function (row) {
      var o = psObj_(read[row]);
      return { key: o.Key, row: row, name: o.Name, type: o.Type, peer: o.Peer, website: o.Website, products: o.Products, category: o.Category, email: o.Email, subject: o.MailSubject, body: o.MailBody, mailAt: o.MailAt };
    }),
  };
}

/** 修正還沒寄出的草稿（使用者指定要改的，例如公司名稱寫錯）：只改主旨 / 內容；已寄出的一律不動。 */
function claudeRedraft_(body) {
  var items = body.items;
  if (!Array.isArray(items) || !items.length) return { success: false, message: '沒有要修正的草稿' };
  if (items.length > 50) return { success: false, message: '一次最多修正 50 封' };
  return withLock_(function () {
    var sh = psSheet_(false);
    if (!sh) return { success: false, message: '名單庫還是空的' };
    var now = nowStr();
    return {
      success: true,
      results: items.map(function (it) {
        it = it || {};
        var found = it.key ? psFindRow_(sh, it.key, it.row) : null;
        if (!found) return { key: it.key || '', status: 'notfound' };
        var o = found.obj;
        if (o.MailSentAt) return { key: o.Key, status: 'sent' };
        var mb = psClean_(it.MailBody, 4000, true);
        if (!mb) return { key: o.Key, status: 'empty' };
        o.MailSubject = psClean_(it.MailSubject || o.MailSubject || '鑫堡 AOI 檢測方案｜' + o.Name, 120);
        o.MailBody = mb;
        o.MailAt = now;
        o.UpdatedAt = now;
        sh.getRange(found.row, 1, 1, PS_COLS.length).setValues([psArr_(o)]);
        return { key: o.Key, status: 'updated' };
      }),
    };
  });
}

// ============================================================
// 案件進度與草稿助手（案件管理 → 點開案件 → 🧭 案件進度與草稿助手）
// 每次更新案件可以填三格：設備（設備商那邊）、客戶、公司軟體；存成一筆「更新紀錄」。
// 存檔後 AI 依全部更新紀錄＋案件資料整理「目前狀況」（存起來，打開案件直接看）。
// 之後輸入要做的事（例如「我要詢問設備開發狀態」），選對象（設備商／客戶）與格式（LINE／Email），
// AI 把目前狀況、更新紀錄、這個案件的聯繫紀錄、最近的草稿一起參考，寫成可以直接傳的正式說詞，草稿也會存下來。
// AI 沿用「文案製作 → AI 模型」的順序（沒設定就用 BOT 設定的 AI）。AI 失敗不影響更新紀錄的儲存。
// ============================================================
var SHEET_CASE_PROGRESS = 'CaseProgress';
var SHEET_CASE_SUMMARY = 'CaseSummary';
var SHEET_CASE_DRAFTS = 'CaseDrafts';
var CN_FIELD_MAX = 3000;       // 每一格最多字數
var CN_REQUEST_MAX = 1000;     // 草稿需求最多字數
var CN_CONTEXT_MAX = 30000;    // 送給 AI 的案件資料最多字數（太多先砍最舊的更新紀錄）
var CN_DRAFT_KEEP = 5;         // 寫草稿時參考最近幾份草稿
var CN_TARGETS = { equipment: '設備商', customer: '客戶' };
var CN_FORMATS = { line: 'LINE 訊息', email: 'Email' };
var CN_EXTRA_MAX = 200;        // 「其他要求」最多字數
// 產生草稿的勾選項：[顯示名稱, 給 AI 的指示]
var CN_DRAFT_OPTS = {
  noCustomer: ['不提客戶名稱', '不可寫出任何客戶或終端客戶的公司名稱、人名；資料裡的客戶名稱已換成【客戶】，需要指稱時寫「客戶端」或「這個案子」，也不要寫【客戶】這幾個字。'],
  concise: ['簡潔', '盡量精簡：只講這次要做的事和必要的背景，LINE 2～4 句，Email 內文 3～6 句。'],
  friendly: ['口語親切', '語氣口語、親切，像熟悉的合作窗口在聊天，但仍保持禮貌。'],
  bullets: ['條列重點', '要對方回覆或確認的事項用 1. 2. 3. 條列，方便對方逐項回答。'],
  nudge: ['委婉催促', '委婉帶出時程壓力，請對方盡快回覆，但不要有責備或不耐煩的語氣。'],
};

function caseNotesSchema_() {
  var schema = {};
  schema[SHEET_CASE_PROGRESS] = ['ID', 'CaseID', 'CreatedAt', 'User', 'Equipment', 'Customer', 'Software'];
  schema[SHEET_CASE_SUMMARY] = ['CaseID', 'Summary', 'UpdatedAt', 'Model', 'ProgressCount'];
  schema[SHEET_CASE_DRAFTS] = ['ID', 'CaseID', 'CreatedAt', 'User', 'Target', 'Format', 'Request', 'Draft', 'Model'];
  var text = {};
  text[SHEET_CASE_PROGRESS] = ['ID', 'CaseID', 'CreatedAt'];
  text[SHEET_CASE_SUMMARY] = ['CaseID', 'UpdatedAt'];
  text[SHEET_CASE_DRAFTS] = ['ID', 'CaseID', 'CreatedAt'];
  return { schema: schema, text: text };
}

function caseNotesPerms_() {
  return {
    caseNotesGet: ['cases', 'r'],
    caseProgressAdd: ['cases', 'w'], caseSummaryRefresh: ['cases', 'w'], caseDraft: ['cases', 'w'],
  };
}

function caseNotesRoutes_() {
  return {
    caseNotesGet: { auth: true, fn: handleCaseNotesGet },
    caseProgressAdd: { auth: true, fn: handleCaseProgressAdd },
    caseSummaryRefresh: { auth: true, fn: handleCaseSummaryRefresh },
    caseDraft: { auth: true, fn: handleCaseDraft },
  };
}

/** 還沒跑 setup 時自動補這三個分頁（可重跑，不動既有資料）。 */
function cnEnsureSheets_() {
  var ss = getDb_(false);
  var m = caseNotesSchema_();
  Object.keys(m.schema).forEach(function (name) {
    if (!ss.getSheetByName(name)) ensureSheet_(ss, name, m.schema[name], m.text[name] || [], []);
  });
}

function cnNow_() {
  return Utilities.formatDate(new Date(), 'GMT+8', 'yyyy-MM-dd HH:mm');
}

function cnClip_(v, n) {
  var t = String(v == null ? '' : v).trim();
  return t.length > n ? t.slice(0, n) : t;
}

function cnUserName_(body) {
  var u = body._user || {};
  return u.displayName || u.username || '';
}

function cnRowsFor_(sheetName, caseId) {
  return sheetToObjects(sheetName).rows.filter(function (r) { return String(r['CaseID']) === caseId; });
}

function cnProgressOut_(r) {
  return { id: String(r['ID']), createdAt: String(r['CreatedAt'] || ''), user: r['User'] || '', equipment: r['Equipment'] || '', customer: r['Customer'] || '', software: r['Software'] || '' };
}

function cnDraftOut_(r) {
  return { id: String(r['ID']), createdAt: String(r['CreatedAt'] || ''), user: r['User'] || '', target: r['Target'] || '', format: r['Format'] || '', request: r['Request'] || '', draft: r['Draft'] || '', model: r['Model'] || '' };
}

function cnSummaryRow_(caseId) {
  var rows = cnRowsFor_(SHEET_CASE_SUMMARY, caseId);
  return rows.length ? rows[rows.length - 1] : null;
}

function cnSummaryOut_(r) {
  if (!r) return null;
  return { text: r['Summary'] || '', updatedAt: String(r['UpdatedAt'] || ''), model: r['Model'] || '', progressCount: Number(r['ProgressCount']) || 0 };
}

/** 案件資料整理成給 AI 看的文字（案件欄位、CCD、相關公司、聯繫紀錄、更新紀錄、目前狀況、最近草稿）。 */
function cnCaseContext_(caseId, opts) {
  opts = opts || {};
  var c = findCase(caseId);
  if (!c) return null;
  var parts = [];
  var info = [
    ['案件編號', caseId], ['主要客戶', c.CustomerName], ['終端客戶', c.EndCustomerName], ['專案聯絡人', c.ProjectContact],
    ['業務', c.Salesperson], ['FAE', c.FAE], ['產品應用', c.ProductApplication], ['待測物件', c.TestObject],
    ['使用軟體', c.SoftwareName], ['軟體客製化', c.SoftwareCustomization ? c.SoftwareCustomization + (c.SoftwareCustomizationNote ? '（' + c.SoftwareCustomizationNote + '）' : '') : ''],
    ['案件狀態', c.Status], ['緊急程度', c.Urgency], ['需求細節', c.RequirementDetails],
  ].filter(function (x) { return String(x[1] || '').trim(); }).map(function (x) { return x[0] + '：' + String(x[1]).trim(); });
  parts.push('【案件資料】\n' + info.join('\n'));
  var companies = getCaseCompaniesForCase(caseId) || [];
  if (companies.length) parts.push('【相關公司】\n' + companies.map(function (x) { return '- ' + x.CompanyName + (x.Role ? '（' + x.Role + '）' : ''); }).join('\n'));
  var ccd = getCcdRequirementsForCase(caseId) || [];
  if (ccd.length) {
    parts.push('【檢測需求】\n' + ccd.map(function (x, i) {
      var f = [x.Description, x.FovLengthMm && x.FovWidthMm ? '視野 ' + x.FovLengthMm + '×' + x.FovWidthMm + 'mm' : '', x.WdMm ? 'WD ' + x.WdMm + 'mm' : '', x.AccuracyUm ? '精度 ' + x.AccuracyUm + 'µm' : '', x.LightingNote].filter(function (s) { return String(s || '').trim(); });
      return 'CCD' + (i + 1) + '：' + f.join('，');
    }).join('\n'));
  }
  var logs = sheetToObjects(SHEET_CONTACT_LOGS).rows.filter(function (r) {
    return String(r['CaseID']) === caseId && r['Method'] !== '資料修改' && r['Method'] !== '改期';
  }).slice(-15);
  if (logs.length) parts.push('【這個案件的聯繫紀錄（舊→新）】\n' + logs.map(function (r) { return '- ' + (r['Date'] || '') + ' ' + (r['Method'] || '') + (r['Contact'] ? '／' + r['Contact'] : '') + '：' + String(r['Summary'] || '').trim(); }).join('\n'));
  if (opts.summary !== false) {
    var s = cnSummaryRow_(caseId);
    if (s && s['Summary']) parts.push('【目前狀況（之前整理）】\n' + s['Summary']);
  }
  var prog = cnRowsFor_(SHEET_CASE_PROGRESS, caseId).map(function (r) {
    var f = [];
    if (r['Equipment']) f.push('設備：' + r['Equipment']);
    if (r['Customer']) f.push('客戶：' + r['Customer']);
    if (r['Software']) f.push('公司軟體：' + r['Software']);
    return '- ' + (r['CreatedAt'] || '') + (r['User'] ? '（' + r['User'] + '）' : '') + '\n  ' + f.join('\n  ');
  });
  if (opts.drafts) {
    var drafts = cnRowsFor_(SHEET_CASE_DRAFTS, caseId).slice(-CN_DRAFT_KEEP);
    if (drafts.length) parts.push('【最近寫過的草稿（舊→新）】\n' + drafts.map(function (r) { return '- ' + (r['CreatedAt'] || '') + ' 給' + (r['Target'] || '') + '（' + (r['Format'] || '') + '），需求：' + (r['Request'] || '') + '\n  ' + String(r['Draft'] || '').replace(/\n/g, '\n  '); }).join('\n'));
  }
  var head = parts.join('\n\n');
  // 更新紀錄最重要，放最後；太長就從最舊的開始砍
  var room = CN_CONTEXT_MAX - head.length - 40;
  var kept = [];
  var used = 0;
  for (var i = prog.length - 1; i >= 0; i--) {
    if (used + prog[i].length + 1 > room) break;
    kept.unshift(prog[i]);
    used += prog[i].length + 1;
  }
  if (kept.length) head += '\n\n【更新紀錄（舊→新' + (kept.length < prog.length ? '，較舊的 ' + (prog.length - kept.length) + ' 筆省略' : '') + '）】\n' + kept.join('\n');
  return { text: head, progressCount: prog.length, caseData: c };
}

/** 依序試 AI；成功回 { text, model }，全部失敗丟錯。 */
function cnCallAi_(system, prompt, maxTokens) {
  if (typeof botCallAi_ !== 'function') throw new Error('需要同時貼上 AI 呼叫的程式（botCallAi_）');
  var list = copyAiList_();
  if (!list.length) throw new Error('還沒有設定 AI 模型：請到「文案製作 → AI 模型」或「BOT 設定 → AI 模型」填入 API Key');
  var failures = [];
  for (var i = 0; i < list.length; i++) {
    try {
      var text = String(botCallAi_(list[i], system, [{ role: 'user', text: prompt }], { maxTokens: maxTokens || 4000 }) || '').trim();
      if (text) return { text: text, model: BOT_AI_PROVIDERS[list[i].provider].name + '／' + list[i].model };
      failures.push('回覆是空的');
    } catch (e) {
      failures.push(e.message);
    }
  }
  throw new Error('AI 都失敗了：' + failures.join('；').slice(0, 500));
}

var CN_SUMMARY_SYSTEM = [
  '你是 AOI（自動光學檢測）設備業務的案件助理，使用繁體中文（台灣用語）。',
  '依照提供的案件資料與「更新紀錄」，整理這個案件「現在」的狀況，給業務自己看。',
  '固定用這四段，每段 1～5 點條列，沒有資料的段落寫「（目前沒有紀錄）」：',
  '■ 設備（設備商那邊的進度、問題）',
  '■ 客戶（客戶的需求、回覆、顧慮）',
  '■ 公司軟體（我方軟體的開發、測試、問題）',
  '■ 待辦與卡關（下一步要做什麼、在等誰）',
  '較新的紀錄優先；前後矛盾時以最新為準，並在該點註明日期。只根據提供的資料，不可自己編造數字、日期或結論。',
].join('\n');

/** 重新整理目前狀況並存檔；回傳 summary 物件。 */
function cnRefreshSummary_(caseId) {
  var ctxObj = cnCaseContext_(caseId, { summary: false });
  if (!ctxObj) throw new Error('查無此案件');
  var r = cnCallAi_(CN_SUMMARY_SYSTEM, ctxObj.text + '\n\n請整理這個案件目前的狀況。', 3000);
  var now = cnNow_();
  withLock_(function () {
    var sheet = getSheet(SHEET_CASE_SUMMARY);
    var data = sheet.getDataRange().getValues();
    var header = data[0];
    var idCol = header.indexOf('CaseID');
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][idCol]) === caseId) {
        updateRowFields(SHEET_CASE_SUMMARY, i + 1, { Summary: r.text, UpdatedAt: now, Model: r.model, ProgressCount: ctxObj.progressCount });
        return;
      }
    }
    appendObjectRow(SHEET_CASE_SUMMARY, { CaseID: caseId, Summary: r.text, UpdatedAt: now, Model: r.model, ProgressCount: ctxObj.progressCount });
  });
  return { text: r.text, updatedAt: now, model: r.model, progressCount: ctxObj.progressCount };
}

function handleCaseNotesGet(body) {
  var caseId = String(body.caseId || '');
  if (!caseId || !findCase(caseId)) return { success: false, message: '查無此案件' };
  cnEnsureSheets_();
  var progress = cnRowsFor_(SHEET_CASE_PROGRESS, caseId).map(cnProgressOut_).reverse();
  var drafts = cnRowsFor_(SHEET_CASE_DRAFTS, caseId).map(cnDraftOut_).reverse().slice(0, 20);
  return { success: true, progress: progress, summary: cnSummaryOut_(cnSummaryRow_(caseId)), drafts: drafts };
}

/** 存一筆更新紀錄（三格至少一格有字），接著請 AI 重新整理目前狀況；AI 失敗只回 aiError，紀錄照存。 */
function handleCaseProgressAdd(body) {
  var caseId = String(body.caseId || '');
  if (!caseId || !findCase(caseId)) return { success: false, message: '查無此案件' };
  var rec = { Equipment: cnClip_(body.equipment, CN_FIELD_MAX), Customer: cnClip_(body.customer, CN_FIELD_MAX), Software: cnClip_(body.software, CN_FIELD_MAX) };
  if (!rec.Equipment && !rec.Customer && !rec.Software) return { success: false, message: '設備、客戶、公司軟體三格至少要填一格' };
  cnEnsureSheets_();
  var id = 'P' + new Date().getTime();
  appendObjectRow(SHEET_CASE_PROGRESS, Object.assign({ ID: id, CaseID: caseId, CreatedAt: cnNow_(), User: cnUserName_(body) }, rec));
  var out = { success: true, id: id };
  if (body.summarize !== false) {
    try {
      out.summary = cnRefreshSummary_(caseId);
    } catch (e) {
      out.aiError = e.message;
    }
  }
  return out;
}

function handleCaseSummaryRefresh(body) {
  var caseId = String(body.caseId || '');
  if (!caseId || !findCase(caseId)) return { success: false, message: '查無此案件' };
  cnEnsureSheets_();
  try {
    return { success: true, summary: cnRefreshSummary_(caseId) };
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/** 前端送來的勾選項整理成 { keys, labels, extra }。 */
function cnDraftOpts_(body) {
  var keys = (Array.isArray(body.options) ? body.options : []).map(String).filter(function (k, i, a) { return CN_DRAFT_OPTS[k] && a.indexOf(k) === i; });
  return { keys: keys, labels: keys.map(function (k) { return CN_DRAFT_OPTS[k][0]; }), extra: cnClip_(body.extra, CN_EXTRA_MAX) };
}

/** 把資料裡的客戶名稱（主要客戶、終端客戶、角色是客戶的相關公司）換成【客戶】。名稱長的先換，避免換到一半。 */
function cnMaskCustomers_(text, c, caseId) {
  var names = [c.CustomerName, c.EndCustomerName];
  (getCaseCompaniesForCase(caseId) || []).forEach(function (x) { if (/客戶/.test(String(x.Role || ''))) names.push(x.CompanyName); });
  names = names.map(function (n) { return String(n || '').trim(); }).filter(function (n, i, a) { return n.length >= 2 && a.indexOf(n) === i; });
  names.sort(function (a, b) { return b.length - a.length; });
  names.forEach(function (n) {
    text = text.split(n).join('【客戶】');
    var core = typeof psCoreName_ === 'function' ? psCoreName_(n) : '';
    if (core && core.length >= 2 && core !== n) text = text.split(core).join('【客戶】');
  });
  return text;
}

function cnDraftSystem_(target, format, opts) {
  var who = CN_TARGETS[target] || '對方';
  var lines = [
    '你是 AOI（自動光學檢測）設備公司的業務，使用繁體中文（台灣用語），要寫一段可以直接傳給「' + who + '」的訊息。',
    '依照提供的案件資料、目前狀況、更新紀錄與聯繫紀錄，把「這次要做的事」寫成正式、有禮貌、精簡的說詞，自然帶出之前討論過的重點（例如「根據之前討論到的…」），讓對方不用翻舊訊息也知道在說哪件事。',
    '只根據提供的資料，不可自己編造數字、日期、規格、承諾或結論；需要但資料裡沒有的內容，用【待補：…】標出來。',
    '不可寫出內部資訊：底價、進價、利潤、其他公司的報價或機密、內部對對方的評價。',
  ];
  if (target === 'equipment') lines.push('對象是合作的設備商（機構／設備製造），語氣是合作夥伴之間的詢問與協調。');
  if (target === 'customer') lines.push('對象是客戶，語氣專業、讓客戶安心，著重對客戶的影響與下一步。');
  if (format === 'email') lines.push('格式：第一行寫「主旨：…」，空一行後是信件內文（稱謂、內文分段、結尾敬語）；署名寫【署名】讓業務自己換。');
  else lines.push('格式：LINE 訊息，開頭「您好，」，3～6 句、不分段標題、不加主旨，不用 Markdown 符號，結尾不用署名。');
  (opts && opts.keys || []).forEach(function (k) { lines.push('【額外要求】' + CN_DRAFT_OPTS[k][1]); });
  if (opts && opts.extra) lines.push('【使用者的其他要求】' + opts.extra + '（若和上面的規則衝突，以「不可編造、不寫內部資訊」為準）');
  lines.push('只輸出訊息本身，不要加任何說明或前言。');
  return lines.join('\n');
}

/** 依目前狀況＋紀錄＋這次需求，寫一份給設備商／客戶的草稿並存檔。 */
function handleCaseDraft(body) {
  var caseId = String(body.caseId || '');
  if (!caseId || !findCase(caseId)) return { success: false, message: '查無此案件' };
  var target = CN_TARGETS[body.target] ? body.target : '';
  if (!target) return { success: false, message: '請選擇要給設備商還是客戶' };
  var format = CN_FORMATS[body.format] ? body.format : 'line';
  var request = cnClip_(body.request, CN_REQUEST_MAX);
  if (!request) return { success: false, message: '請輸入這次要做的事，例如「我要詢問設備開發狀態」' };
  cnEnsureSheets_();
  var opts = cnDraftOpts_(body);
  var ctxObj = cnCaseContext_(caseId, { drafts: true });
  var ctxText = ctxObj.text;
  var reqText = request + (opts.extra ? '\n（其他要求：' + opts.extra + '）' : '');
  if (opts.keys.indexOf('noCustomer') > -1) {
    ctxText = cnMaskCustomers_(ctxText, ctxObj.caseData, caseId);
    reqText = cnMaskCustomers_(reqText, ctxObj.caseData, caseId);
  }
  var r;
  try {
    r = cnCallAi_(cnDraftSystem_(target, format, opts), ctxText + '\n\n【這次要做的事】\n' + reqText + '\n\n請寫給' + CN_TARGETS[target] + '的' + CN_FORMATS[format] + '。', 3000);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var id = 'D' + new Date().getTime();
  var now = cnNow_();
  var tags = opts.labels.concat(opts.extra ? ['其他：' + opts.extra] : []);
  if (tags.length) request = cnClip_(request + '（' + tags.join('、') + '）', CN_REQUEST_MAX + CN_EXTRA_MAX + 60);
  appendObjectRow(SHEET_CASE_DRAFTS, { ID: id, CaseID: caseId, CreatedAt: now, User: cnUserName_(body), Target: CN_TARGETS[target], Format: CN_FORMATS[format], Request: request, Draft: r.text, Model: r.model });
  return { success: true, draft: { id: id, createdAt: now, user: cnUserName_(body), target: CN_TARGETS[target], format: CN_FORMATS[format], request: request, draft: r.text, model: r.model } };
}

// ============================================================
// 雲端工作：網頁（手機也行）按「雲端撈客戶」「更新價格信」→ 觸發 Claude Code 雲端排程任務（routine 的 API 觸發）
// → 雲端的 Claude Code 照 repo 的 .claude/skills/cloud-jobs/SKILL.md 做事，用 Claude 專用金鑰把結果寫回：
//   撈客戶：直接匯入開發名單（跟本機撈客戶一樣只新增、不覆蓋）；
//   價格信：先放「待確認」（CloudPrices），在網頁勾選確認後才寫入底價（跟本機讀價格信一樣要人確認）。
// 觸發網址與 token 只存在 Script Properties（cloudCfgSave，只有系統管理員能設；token 存了就讀不出來）。
// 官方說明：https://code.claude.com/docs/en/routines（API 觸發還在 research preview，標頭版本可能會變）。
// ============================================================
var SHEET_CLOUD_JOBS = 'CloudJobs';
var SHEET_CLOUD_PRICES = 'CloudPrices';
var SHEET_CLOUD_MAILS = 'CloudMails';
var CLOUD_KINDS = { prospect: '雲端撈客戶', price: '更新價格信' };
var CLOUD_URL_PROP = 'CLOUD_FIRE_URL';
var CLOUD_TOKEN_PROP = 'CLOUD_FIRE_TOKEN';
var CLOUD_LAST_READ_PROP = 'CLOUD_MAIL_LAST_READ';
var CLOUD_BETA = 'experimental-cc-routine-2026-04-01';
var CLOUD_URL_RE = /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/[A-Za-z0-9_-]+\/fire$/;
var CLOUD_STALE_MIN = 90; // 「執行中」超過這麼久沒回報就當作逾時，可以再送一次
var CLOUD_STATUSES = ['queued', 'running', 'done', 'error'];
var CLOUD_PENDING_MAX = 300; // 一次最多送幾筆待確認價格

function cloudSchema_() {
  var schema = {};
  schema[SHEET_CLOUD_JOBS] = ['ID', 'Kind', 'Params', 'Status', 'Message', 'SessionUrl', 'By', 'CreatedAt', 'UpdatedAt', 'Result'];
  schema[SHEET_CLOUD_PRICES] = ['ID', 'JobID', 'MailKey', 'MailDate', 'Subject', 'Model', 'ListPrice', 'Currency', 'Data', 'Status', 'DoneBy', 'DoneAt', 'Result'];
  schema[SHEET_CLOUD_MAILS] = ['MailKey', 'Date', 'Subject', 'Items', 'JobID', 'At'];
  var text = {};
  text[SHEET_CLOUD_JOBS] = ['ID', 'CreatedAt', 'UpdatedAt'];
  text[SHEET_CLOUD_PRICES] = ['ID', 'JobID', 'MailKey', 'MailDate', 'Model', 'DoneAt'];
  text[SHEET_CLOUD_MAILS] = ['MailKey', 'Date', 'JobID', 'At'];
  return { schema: schema, text: text };
}

function cloudPerms_() {
  return {
    cloudJobs: ['customers', 'r'], cloudJobStart: ['customers', 'w'], cloudCfgSave: ['admin', 'w'],
    cloudPrices: ['products', 'r'], cloudPriceConfirm: ['products', 'w'], cloudPriceSkip: ['products', 'w'],
  };
}

function cloudRoutes_() {
  return {
    cloudJobs: { auth: true, fn: handleCloudJobs },
    cloudJobStart: { auth: true, fn: handleCloudJobStart },
    cloudCfgSave: { auth: true, fn: handleCloudCfgSave },
    cloudPrices: { auth: true, fn: handleCloudPrices },
    cloudPriceConfirm: { auth: true, fn: handleCloudPriceConfirm },
    cloudPriceSkip: { auth: true, fn: handleCloudPriceSkip },
  };
}

/** 編號：時間 + 亂數（同一毫秒送兩筆也不會重複） */
function cloudId_(prefix) {
  return prefix + Date.now().toString(36) + Utilities.getUuid().replace(/-/g, '').slice(0, 6);
}

function cloudProps_() {
  return PropertiesService.getScriptProperties();
}

function cloudConfigured_() {
  var p = cloudProps_();
  return !!(p.getProperty(CLOUD_URL_PROP) && p.getProperty(CLOUD_TOKEN_PROP));
}

function cloudParse_(s, d) {
  try {
    var o = JSON.parse(String(s || ''));
    return o && typeof o === 'object' ? o : d;
  } catch (e) {
    return d;
  }
}

/** 「執行中／排隊中」而且還沒逾時 */
function cloudActive_(j) {
  if (j['Status'] !== 'running' && j['Status'] !== 'queued') return false;
  var t = Date.parse(String(j['UpdatedAt'] || j['CreatedAt'] || '').replace(' ', 'T') + ':00+08:00');
  return !(t && Date.now() - t > CLOUD_STALE_MIN * 60 * 1000);
}

function cloudJobOut_(j) {
  var active = cloudActive_(j);
  var status = j['Status'];
  if (!active && (status === 'running' || status === 'queued')) status = 'stale';
  return { id: j['ID'], kind: j['Kind'], label: CLOUD_KINDS[j['Kind']] || j['Kind'], params: cloudParse_(j['Params'], {}), status: status, message: j['Message'], sessionUrl: j['SessionUrl'], by: j['By'], createdAt: j['CreatedAt'], updatedAt: j['UpdatedAt'], result: cloudParse_(j['Result'], null) };
}

/** 最近的雲端工作（新到舊 20 筆）、有沒有設定好、待確認價格幾筆 */
function handleCloudJobs(body) {
  var jobs = sheetToObjects(SHEET_CLOUD_JOBS).rows.slice(-20).reverse().map(cloudJobOut_);
  var pending = sheetToObjects(SHEET_CLOUD_PRICES).rows.filter(function (r) { return r['Status'] === 'pending'; }).length;
  var out = { success: true, configured: cloudConfigured_(), kinds: CLOUD_KINDS, jobs: jobs, pendingPrices: pending };
  if (body && body._user && (findUserRow_(body._user.username) || {})['Role'] === 'admin') out.fireUrl = cloudProps_().getProperty(CLOUD_URL_PROP) || '';
  return out;
}

/** 系統管理員設定觸發網址與 token（token 留空 = 沿用；clear = true 清掉兩個） */
function handleCloudCfgSave(body) {
  var p = cloudProps_();
  if (body.clear === true) {
    p.deleteProperty(CLOUD_URL_PROP);
    p.deleteProperty(CLOUD_TOKEN_PROP);
    return { success: true, configured: false };
  }
  var url = String(body.fireUrl || '').trim();
  if (!CLOUD_URL_RE.test(url)) return { success: false, message: '觸發網址格式不對：要像 https://api.anthropic.com/v1/claude_code/routines/trig_.../fire' };
  var token = String(body.token || '').trim();
  if (!token && !p.getProperty(CLOUD_TOKEN_PROP)) return { success: false, message: '請貼上 token（第一次設定一定要填）' };
  if (token && !/^\S{20,400}$/.test(token)) return { success: false, message: 'token 格式不對' };
  p.setProperty(CLOUD_URL_PROP, url);
  if (token) p.setProperty(CLOUD_TOKEN_PROP, token);
  return { success: true, configured: true };
}

/** 檢查並整理工作參數；不合法回 { error } */
function cloudParams_(kind, p) {
  p = p || {};
  if (kind === 'prospect') {
    return {
      type: ['設備商', '一般使用者'].indexOf(p.type) > -1 ? p.type : '',
      keyword: String(p.keyword || '').trim().slice(0, 200),
      region: String(p.region || '').trim().slice(0, 60),
      extra: String(p.extra || '').trim().slice(0, 500),
      count: Math.min(30, Math.max(1, parseInt(p.count, 10) || 10)),
      mail: p.mail !== false,
    };
  }
  if (kind === 'price') {
    var since = String(p.since || '').trim();
    if (since && !isDateStr(since)) return { error: '起始日期格式要是 yyyy-MM-dd' };
    return { since: since, lookup: p.lookup !== false };
  }
  return { error: '不認得的工作種類：' + kind };
}

/** 給雲端 Claude 的工作說明（routine 本身的指示也寫「照 SKILL.md 做」，這裡帶工作編號與參數） */
function cloudJobText_(id, kind, params) {
  return '雲端工作 ' + id + '（' + CLOUD_KINDS[kind] + '）。照 repo 裡的 .claude/skills/cloud-jobs/SKILL.md 執行這個工作，做完用 jobUpdate 回報。\n' +
    '工作 JSON：' + JSON.stringify({ jobId: id, kind: kind, params: params });
}

/** 送出雲端工作：同一種工作還在跑就不能再送；觸發失敗會把工作標成 error 並回報原因 */
function handleCloudJobStart(body) {
  var kind = String(body.kind || '');
  if (!CLOUD_KINDS[kind]) return { success: false, message: '不認得的工作種類' };
  var params = cloudParams_(kind, body.params);
  if (params.error) return { success: false, message: params.error };
  if (!cloudConfigured_()) return { success: false, message: '還沒設定雲端觸發：請系統管理員在這頁的「雲端設定」貼上觸發網址與 token' };
  var id = cloudId_('cj');
  var now = nowStr();
  var by = (body._user && (body._user.displayName || body._user.username)) || '';
  var conflict = withLock_(function () {
    var busy = sheetToObjects(SHEET_CLOUD_JOBS).rows.filter(function (j) { return j['Kind'] === kind && cloudActive_(j); })[0];
    if (busy) return busy;
    appendObjectRow(SHEET_CLOUD_JOBS, { ID: id, Kind: kind, Params: JSON.stringify(params), Status: 'queued', By: by, CreatedAt: now, UpdatedAt: now });
    return null;
  });
  if (conflict) return { success: false, message: '上一個「' + CLOUD_KINDS[kind] + '」還在跑（' + conflict['CreatedAt'] + ' 由 ' + conflict['By'] + ' 送出），等它做完再送', job: cloudJobOut_(conflict) };
  var p = cloudProps_();
  var fields;
  try {
    var res = UrlFetchApp.fetch(p.getProperty(CLOUD_URL_PROP), {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + p.getProperty(CLOUD_TOKEN_PROP), 'anthropic-beta': CLOUD_BETA, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ text: cloudJobText_(id, kind, params) }),
      muteHttpExceptions: true,
    });
    var code = res.getResponseCode();
    var r = cloudParse_(res.getContentText(), {});
    if (code >= 200 && code < 300 && r.claude_code_session_url) fields = { Status: 'running', SessionUrl: String(r.claude_code_session_url), Message: '雲端已開始' };
    else fields = { Status: 'error', Message: '觸發失敗（HTTP ' + code + '）：' + String((r.error && r.error.message) || res.getContentText() || '').slice(0, 300) + (code === 401 ? '（token 錯誤或已失效：到 claude.ai/code/routines 重新產生後貼到雲端設定）' : '') };
  } catch (e) {
    fields = { Status: 'error', Message: '觸發失敗：' + e.message };
  }
  fields.UpdatedAt = nowStr();
  cloudUpdateJob_(id, fields);
  var job = cloudJobOut_(Object.assign({ ID: id, Kind: kind, Params: JSON.stringify(params), By: by, CreatedAt: now }, fields));
  return fields.Status === 'error' ? { success: false, message: fields.Message, job: job } : { success: true, job: job };
}

function cloudUpdateJob_(id, fields) {
  return withLock_(function () {
    var rows = sheetToObjects(SHEET_CLOUD_JOBS).rows;
    for (var i = rows.length - 1; i >= 0; i--) {
      if (rows[i]['ID'] === id) {
        updateRowFields(SHEET_CLOUD_JOBS, i + 2, fields);
        return true;
      }
    }
    return false;
  });
}

// ---------- Claude 專用金鑰（雲端 Claude 用）----------
/** 回報工作進度：status = running / done / error；result = 摘要（JSON，最多 20,000 字） */
function claudeJobUpdate_(body) {
  var id = String(body.jobId || '');
  var status = String(body.status || '');
  if (!id) return { success: false, message: '缺 jobId' };
  if (CLOUD_STATUSES.indexOf(status) < 0 || status === 'queued') return { success: false, message: 'status 要是 running / done / error' };
  var fields = { Status: status, Message: String(body.message || '').slice(0, 1000), UpdatedAt: nowStr() };
  if (body.result !== undefined) {
    var s = JSON.stringify(body.result);
    if (s.length > 20000) return { success: false, message: 'result 太長（最多 20,000 字）' };
    fields.Result = s;
  }
  return cloudUpdateJob_(id, fields) ? { success: true } : { success: false, message: '找不到工作 ' + id };
}

/** 雲端讀價格信的進度：上次讀到哪天、哪些信處理過（雲端主機不保留檔案，所以記在系統） */
function claudeMailState_() {
  var done = sheetToObjects(SHEET_CLOUD_MAILS).rows.map(function (r) { return String(r['MailKey']); }).filter(Boolean);
  return { success: true, lastRead: cloudProps_().getProperty(CLOUD_LAST_READ_PROP) || '', done: done };
}

/**
 * 雲端讀完的價格 → 待確認（不直接改底價）。mails = 這次處理的信 [{ key, date, subject, items }]（沒價格的信也要列，記成處理過）；
 * items = tools/price-mail/core.js toImportItem 的格式，另外可帶 view（畫面顯示用：已有型號、底價、較舊、查到的規格）。
 * 同一封信同一型號已經在待確認或確認過就略過。
 */
function claudePricePending_(body) {
  var items = Array.isArray(body.items) ? body.items : [];
  var mails = Array.isArray(body.mails) ? body.mails : [];
  if (items.length > CLOUD_PENDING_MAX) return { success: false, message: '一次最多 ' + CLOUD_PENDING_MAX + ' 筆' };
  if (body.lastRead && !isDateStr(String(body.lastRead))) return { success: false, message: 'lastRead 格式要是 yyyy-MM-dd' };
  var jobId = String(body.jobId || '').slice(0, 40);
  return withLock_(function () {
    var seen = {};
    sheetToObjects(SHEET_CLOUD_PRICES).rows.forEach(function (r) {
      if (r['Status'] !== 'skipped') seen[r['MailKey'] + '|' + claudeModelKey_(r['Model'])] = true;
    });
    var doneMail = {};
    sheetToObjects(SHEET_CLOUD_MAILS).rows.forEach(function (r) { doneMail[r['MailKey']] = true; });
    var added = 0, dup = 0, invalid = 0;
    items.forEach(function (it, i) {
      it = it || {};
      var model = String(it.model || '').trim();
      var key = String(it.mailKey || '').trim();
      if (!model || !key || !(Number(it.listPrice) > 0)) return invalid++;
      if (seen[key + '|' + claudeModelKey_(model)]) return dup++;
      seen[key + '|' + claudeModelKey_(model)] = true;
      appendObjectRow(SHEET_CLOUD_PRICES, { ID: cloudId_('cp'), JobID: jobId, MailKey: key, MailDate: String(it.date || ''), Subject: String(it.subject || '').slice(0, 200), Model: model, ListPrice: Number(it.listPrice), Currency: String(it.currency || 'TWD'), Data: JSON.stringify(it).slice(0, 30000), Status: 'pending' });
      added++;
    });
    var mailsDone = 0;
    mails.forEach(function (m) {
      var key = String((m && m.key) || '').trim();
      if (!key || doneMail[key]) return;
      doneMail[key] = true;
      appendObjectRow(SHEET_CLOUD_MAILS, { MailKey: key, Date: String(m.date || ''), Subject: String(m.subject || '').slice(0, 200), Items: Number(m.items) || 0, JobID: jobId, At: nowStr() });
      mailsDone++;
    });
    if (body.lastRead) cloudProps_().setProperty(CLOUD_LAST_READ_PROP, String(body.lastRead));
    return { success: true, added: added, dup: dup, invalid: invalid, mailsDone: mailsDone };
  });
}

// ---------- 網頁：待確認價格 ----------
function cloudPriceOut_(r) {
  var d = cloudParse_(r['Data'], {});
  return { id: r['ID'], jobId: r['JobID'], mailKey: r['MailKey'], date: r['MailDate'], subject: r['Subject'], model: r['Model'], listPrice: Number(r['ListPrice']), currency: r['Currency'], refPrice: Math.round((Number(r['ListPrice']) / 2) * 100) / 100, category: d.category || '', view: d.view || {}, notes: d.notes || '' };
}

function handleCloudPrices() {
  var rows = sheetToObjects(SHEET_CLOUD_PRICES).rows.filter(function (r) { return r['Status'] === 'pending'; });
  return { success: true, items: rows.map(cloudPriceOut_), categories: ['相機', '鏡頭', '調光器', '光源', '線材', '工業主機', '軟體包', '其他'] };
}

/** 勾選的待確認價格寫入系統（跟本機讀價格信同一個 claudePriceImport_：底價 = 牌價 ÷ 2）。categories = { id: 類別 } 手動選的類別。 */
function handleCloudPriceConfirm(body) {
  var ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
  if (!ids.length) return { success: false, message: '沒有勾選要寫入的價格' };
  if (ids.length > CLAUDE_PRICE_MAX) return { success: false, message: '一次最多寫入 ' + CLAUDE_PRICE_MAX + ' 筆' };
  var cats = body.categories && typeof body.categories === 'object' ? body.categories : {};
  var all = sheetToObjects(SHEET_CLOUD_PRICES).rows;
  var picked = [];
  all.forEach(function (r, i) {
    if (ids.indexOf(String(r['ID'])) > -1 && r['Status'] === 'pending') picked.push({ row: i + 2, r: r });
  });
  if (!picked.length) return { success: false, message: '勾選的價格已經處理過了，請重新整理' };
  var items = picked.map(function (p) {
    var d = cloudParse_(p.r['Data'], {});
    delete d.view;
    if (cats[p.r['ID']]) d.category = String(cats[p.r['ID']]);
    return d;
  });
  var res = claudePriceImport_({ items: items });
  if (!res.success) return res;
  var who = (body._user && (body._user.displayName || body._user.username)) || '';
  var now = nowStr();
  (res.results || []).forEach(function (x) {
    var p = picked[x.i];
    if (!p) return;
    var ok = ['added', 'updated', 'older', 'dup'].indexOf(x.status) > -1;
    updateRowFields(SHEET_CLOUD_PRICES, p.row, { Status: ok ? 'done' : 'pending', DoneBy: ok ? who : '', DoneAt: ok ? now : '', Result: x.status + (x.message ? '：' + x.message : '') });
  });
  return res;
}

function handleCloudPriceSkip(body) {
  var ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
  if (!ids.length) return { success: false, message: '沒有勾選' };
  var who = (body._user && (body._user.displayName || body._user.username)) || '';
  var now = nowStr();
  var n = 0;
  withLock_(function () {
    sheetToObjects(SHEET_CLOUD_PRICES).rows.forEach(function (r, i) {
      if (ids.indexOf(String(r['ID'])) > -1 && r['Status'] === 'pending') {
        updateRowFields(SHEET_CLOUD_PRICES, i + 2, { Status: 'skipped', DoneBy: who, DoneAt: now });
        n++;
      }
    });
  });
  return { success: true, skipped: n };
}

// ============================================================
// 知識投稿（開放訓練）：同事自己丟檔案進機器人的知識庫（RAG）
//   ・誰能投：網站帳號是系統管理員，或「帳號管理」勾了「可投稿」（Users.KbUpload = 是）
//   ・入口：網站「知識投稿」頁（登入即可）、LINE／網站客服視窗（先輸入綁定碼）、員工自己的 agent（API：綁定碼換個人投稿金鑰）
//   ・綁定碼：員工在「知識投稿」頁自己產生（系統管理員也能代產生），有期限、只能用一次；後台可隨時解除綁定
//   ・投進來的檔案切段、算向量，寫進 BotKnowledge（FileName = kbsub-編號，記投稿人）；可見對象由投稿人選
//   ・預設直接生效；BOT 設定可改成「需要審核」（先停用，審核通過才生效）；管理員可隨時停用、改對象、整份刪除
//   ・對外客服的每則回覆記下引用了哪幾段（BotMessages.Refs），投稿頁可以回頭檢查答得對不對
// ============================================================
var SHEET_KB_SUBS = 'KbSubmissions';
var SHEET_KB_BINDS = 'KbBinds';
var KT_BOT_OPS = ['kbStatus', 'kbBind', 'kbUnbind', 'kbSubmit'];
var KT_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
var KT_TEXT_MIN = 20;
var KT_TEXT_MAX = 120000;
var KT_FILE_MAX = 10 * 1024 * 1024;
var KT_HOUR_MAX = 30; // 每人每小時最多投幾份
var KT_CODE_DAYS = 180; // 綁定碼預設有效天數（使用者 2026-12-16 要求：改成天數，預設 180 天）
var KT_CODES_PROP = 'KT_CODES';
var KT_TEXT_EXT = ['txt', 'md', 'markdown', 'csv', 'json', 'html', 'htm', 'xml', 'log'];
var KT_CONVERT = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  rtf: 'application/rtf',
  odt: 'application/vnd.oasis.opendocument.text',
};
var KT_STATUS = { active: '生效中', pending: '待審核', off: '已停用', rejected: '已退回', deleted: '已刪除', error: '失敗' };

function trainSchema_() {
  var schema = {};
  schema[SHEET_KB_SUBS] = ['ID', 'Time', 'Username', 'DisplayName', 'Channel', 'FileName', 'Title', 'Audience', 'Status', 'Chunks', 'Chars', 'DocKey', 'Tags', 'Note', 'ReviewedBy', 'ReviewedAt', 'Receipt'];
  schema[SHEET_KB_BINDS] = ['ID', 'ExternalId', 'Channel', 'Username', 'Label', 'TokenHash', 'BoundAt', 'LastUsedAt', 'Active'];
  var text = {};
  text[SHEET_KB_SUBS] = ['ID', 'Time', 'Username', 'DocKey', 'ReviewedAt', 'Receipt'];
  text[SHEET_KB_BINDS] = ['ID', 'ExternalId', 'Username', 'TokenHash', 'BoundAt', 'LastUsedAt'];
  return { schema: schema, text: text };
}

function trainPerms_() {
  return {
    kbTrainInfo: ['*', 'r'], kbExtract: ['*', 'w'], kbAiSplit: ['*', 'w'], kbImageUpload: ['*', 'w'], kbBindCode: ['*', 'w'], kbUnbind: ['*', 'w'], kbSubmit: ['*', 'w'], kbSubChunks: ['*', 'r'], kbSubStatus: ['*', 'r'],
    kbSubAdmin: ['bot', 'r'], kbSubReview: ['bot', 'w'], kbTrainCfgSave: ['bot', 'w'], kbSubDelete: ['bot', 'd'],
  };
}

function trainRoutes_() {
  return {
    kbApi: { auth: false, fn: handleKbApi },
    kbTrainInfo: { auth: true, fn: handleKbTrainInfo },
    kbExtract: { auth: true, fn: handleKbExtract },
    kbAiSplit: { auth: true, fn: handleKbAiSplit },
    kbImageUpload: { auth: true, fn: handleKbImageUpload },
    kbBindCode: { auth: true, fn: handleKbBindCode },
    kbUnbind: { auth: true, fn: handleKbUnbind },
    kbSubmit: { auth: true, fn: handleKbSubmit },
    kbSubChunks: { auth: true, fn: handleKbSubChunks },
    kbSubStatus: { auth: true, fn: handleKbSubStatus },
    kbSubAdmin: { auth: true, fn: handleKbSubAdmin },
    kbSubReview: { auth: true, fn: handleKbSubReview },
    kbTrainCfgSave: { auth: true, fn: handleKbTrainCfgSave },
    kbSubDelete: { auth: true, fn: handleKbSubDelete },
  };
}

var KT_SCHEMA_VER = '2'; // 2026-12-23：KbSubmissions 加 Receipt（投稿收據碼）。每次加欄位就加 1，已部署的也會重補一次
/** 還沒跑 setup 時自動補分頁與新欄位（每個版本只做一次，可重跑）；舊投稿補上收據碼。 */
function ktEnsure_() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('KT_SCHEMA') === KT_SCHEMA_VER) return;
  var ss = getDb_(false);
  var all = allSchemas_();
  [SHEET_KB_SUBS, SHEET_KB_BINDS, SHEET_BOT_KB, SHEET_BOT_MSG, SHEET_USERS].forEach(function (n) {
    ensureSheet_(ss, n, all.schema[n], all.text[n] || [], []);
  });
  withLock_(function () {
    var rows = ktSubRows_();
    var used = {};
    rows.forEach(function (x) { if (x.receipt) used[x.receipt] = true; });
    rows.forEach(function (x) {
      if (!x.receipt) updateRowFields(SHEET_KB_SUBS, x.RowIndex, { Receipt: ktNewReceipt_(used) });
    });
  });
  props.setProperty('KT_SCHEMA', KT_SCHEMA_VER);
}

/**
 * 投稿收據碼：每份投稿一組隨機碼（KS- 加 12 碼），投稿成功時回給投稿人（Muse 存起來），之後用 kbSubStatus 查審核結果。
 * 只有投稿人本人（或有 BOT 設定權限的人）查得到，猜到別人的碼也看不到內容。used = 已經用過的碼（避免重複）。
 */
function ktNewReceipt_(used) {
  for (var i = 0; i < 20; i++) {
    var code = 'KS-' + Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
    if (!used[code]) {
      used[code] = true;
      return code;
    }
  }
  throw new Error('產生收據碼失敗，請再試一次');
}

function ktCfg_() {
  var c = botCfg_('train', {}) || {};
  var aud = botKbAudList_(botKbAudStore_(c.defaultAudience || ['staff']));
  return {
    // 2026-12-21 起一律要系統管理員核准才生效（使用者：「可以選擇內外客服，但是都要經過系統管理員同意才會正式進入」），不再有開關
    review: true,
    codeDays: botInt_(c.codeDays, 1, 365, KT_CODE_DAYS),
    chunkSize: botInt_(c.chunkSize, 200, 2000, 500),
    defaultAudience: aud.length ? aud : ['staff'],
    // 2026-12-17 投稿頁預設（系統管理員在投稿管理設定）：切段方式、預設大分類、可不可以用 AI 切段 / 附圖
    splitMode: KT_SPLIT_MODES.indexOf(c.splitMode) > -1 ? c.splitMode : 'normal',
    bigCategory: botClip_(c.bigCategory, 40) || '員工投稿',
    allowAi: c.allowAi !== false,
    allowImages: c.allowImages !== false,
  };
}

var KT_SPLIT_MODES = ['normal', 'ai', 'whole'];

/** 投稿時前端預先切好（可能手動改過）的段落：[{ content, title }] → 整理過的；沒帶回 null。 */
function ktCleanChunks_(raw) {
  if (!Array.isArray(raw) || !raw.length) return null;
  if (raw.length > 400) throw new Error('段落太多了（上限 400 段），請拆成幾份再投');
  var out = raw.map(function (c) {
    return { content: String((c && c.content) || '').replace(/\r\n?/g, '\n').trim().slice(0, 20000), title: botClip_(c && c.title, 40), overlap: 0 };
  }).filter(function (c) { return c.content; });
  return out.length ? out : null;
}

/** 網站帳號能不能投稿：系統管理員，或帳號管理勾了「可投稿」。 */
function ktUser_(username) {
  var u = username ? findUserRow_(String(username)) : null;
  if (!u) return null;
  var admin = u['Role'] === 'admin';
  return { username: String(u['Username']), displayName: String(u['DisplayName'] || u['Username']), isAdmin: admin, canUpload: admin || String(u['KbUpload'] || '') === '是' };
}

function ktChannelOf_(externalId) {
  var s = String(externalId);
  var c = s.charAt(0);
  return /^api:/.test(s) ? 'API' : c === 'U' ? 'LINE' : c === 'V' ? '網站視窗' : c === 'W' ? '網站助理' : '網站';
}

function ktBindRows_() {
  return sheetToObjects(SHEET_KB_BINDS).rows.map(function (r, i) {
    return { RowIndex: i + 2, id: Number(r['ID']) || 0, externalId: String(r['ExternalId'] || ''), channel: String(r['Channel'] || ''), username: String(r['Username'] || ''), label: String(r['Label'] || ''), tokenHash: String(r['TokenHash'] || ''), boundAt: String(r['BoundAt'] || ''), lastUsedAt: String(r['LastUsedAt'] || ''), active: String(r['Active'] || '') === 'Y' };
  });
}

function ktBindOut_(b, names) {
  return { id: b.id, channel: b.channel, label: b.label, username: b.username, name: (names && names[b.username]) || b.username, boundAt: b.boundAt, lastUsedAt: b.lastUsedAt };
}

function ktNextId_(rows) {
  var max = 0;
  rows.forEach(function (r) { max = Math.max(max, Number(r.id) || 0); });
  return max + 1;
}

/** 產生綁定碼（8 碼大寫英數，不含容易看錯的 0/O、1/I）。同一個人再產生一次，舊的那組作廢。 */
function ktNewCode_(username) {
  var cfg = ktCfg_();
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  var code = '';
  for (var i = 0; i < 8; i++) code += KT_CODE_CHARS.charAt((bytes[i] + 256) % KT_CODE_CHARS.length);
  var expiresAt = Date.now() + cfg.codeDays * 86400000;
  withLock_(function () {
    var all = ktCodes_();
    Object.keys(all).forEach(function (h) {
      if (all[h].u === username) delete all[h]; // 同一個人只留最新的一組
    });
    all[sha256('ktcode:' + code)] = { u: username, exp: expiresAt };
    ktCodesSave_(all);
  });
  return { code: code, days: cfg.codeDays, expiresAt: expiresAt };
}

/**
 * 還沒用的綁定碼：存在指令碼屬性 KT_CODES（{ sha256('ktcode:'+碼): { u: 帳號, exp: 到期毫秒 } }，只存雜湊值）。
 * 不放快取：Apps Script 快取最多只能存 6 小時，綁定碼預設要 180 天。讀的時候順便丟掉過期的。
 */
function ktCodes_() {
  var all = {};
  try {
    all = JSON.parse(PropertiesService.getScriptProperties().getProperty(KT_CODES_PROP) || '{}') || {};
  } catch (e) {
    all = {};
  }
  var now = Date.now();
  Object.keys(all).forEach(function (h) {
    if (!all[h] || !(Number(all[h].exp) > now)) delete all[h];
  });
  return all;
}

function ktCodesSave_(all) {
  PropertiesService.getScriptProperties().setProperty(KT_CODES_PROP, JSON.stringify(all));
}

/**
 * 用綁定碼綁定：externalId = LINE / 網站視窗的使用者編號，或 'api'（員工自己的 agent，另外發個人投稿金鑰）。
 * 錯誤次數有上限（每個編號每小時 10 次，API 全部合計每小時 60 次），避免被亂猜。回傳 { user, token }。
 */
function ktRedeem_(code, externalId, label) {
  var cache = botCache_();
  var attKey = 'ktatt:' + externalId + ':' + Math.floor(Date.now() / 3600000);
  var tries = Number(cache.get(attKey) || 0);
  if (tries >= (externalId === 'api' ? 60 : 10)) throw new Error('綁定碼輸入錯誤太多次，請一小時後再試');
  cache.put(attKey, String(tries + 1), 3700);
  code = String(code || '').toUpperCase().replace(/[\s-]/g, '');
  var hash = sha256('ktcode:' + code);
  var username = /^[A-Z0-9]{8}$/.test(code) ? withLock_(function () {
    var all = ktCodes_();
    var hit = all[hash];
    if (hit) {
      delete all[hash]; // 只能用一次
      ktCodesSave_(all);
    }
    return hit ? hit.u : null;
  }) : null;
  if (!username) throw new Error('綁定碼錯誤或已過期：請到網站「知識投稿」頁重新產生一組');
  var u = ktUser_(username);
  if (!u || !u.canUpload) throw new Error('這個帳號目前沒有投稿權限，請洽系統管理員');
  return withLock_(function () {
    var rows = ktBindRows_();
    var now = nowStr();
    label = botClip_(label, 40);
    if (externalId === 'api') {
      var token = 'kt_' + botRandomKey_();
      var id = ktNextId_(rows);
      appendObjectRow(SHEET_KB_BINDS, { ID: id, ExternalId: 'api:' + id, Channel: 'API', Username: u.username, Label: label || 'API', TokenHash: sha256('kt:' + token), BoundAt: now, Active: 'Y' });
      return { user: u, token: token };
    }
    var hit = rows.filter(function (b) { return b.externalId === externalId; })[0];
    if (hit) updateRowFields(SHEET_KB_BINDS, hit.RowIndex, { Username: u.username, Label: label || hit.label, BoundAt: now, Active: 'Y', Channel: ktChannelOf_(externalId) });
    else appendObjectRow(SHEET_KB_BINDS, { ID: ktNextId_(rows), ExternalId: externalId, Channel: ktChannelOf_(externalId), Username: u.username, Label: label, BoundAt: now, Active: 'Y' });
    return { user: u, token: '' };
  });
}

/** 這個 LINE／網站視窗編號綁到哪個帳號（解除綁定、帳號被刪、投稿權被拿掉都算沒綁）。 */
function ktBoundUser_(externalId) {
  var b = ktBindRows_().filter(function (x) { return x.active && x.externalId === externalId; })[0];
  if (!b) return null;
  var u = ktUser_(b.username);
  if (!u || !u.canUpload) return null;
  u.bind = b;
  return u;
}

function ktTouchBind_(b) {
  try {
    updateRowFields(SHEET_KB_BINDS, b.RowIndex, { LastUsedAt: nowStr() });
  } catch (e) {
    // 記不到最後使用時間不影響投稿
  }
}

function ktSubRows_() {
  return sheetToObjects(SHEET_KB_SUBS).rows.map(function (r, i) {
    return {
      RowIndex: i + 2, id: Number(r['ID']) || 0, time: String(r['Time'] || ''), username: String(r['Username'] || ''), displayName: String(r['DisplayName'] || ''),
      channel: String(r['Channel'] || ''), fileName: String(r['FileName'] || ''), title: String(r['Title'] || ''), audience: botKbAudList_(r['Audience']),
      status: String(r['Status'] || ''), chunks: Number(r['Chunks']) || 0, chars: Number(r['Chars']) || 0, docKey: String(r['DocKey'] || ''), tags: String(r['Tags'] || ''),
      note: String(r['Note'] || ''), reviewedBy: String(r['ReviewedBy'] || ''), reviewedAt: String(r['ReviewedAt'] || ''), receipt: String(r['Receipt'] || ''),
    };
  });
}

function ktSubOut_(s) {
  var o = Object.assign({}, s);
  delete o.RowIndex;
  o.statusText = KT_STATUS[s.status] || s.status;
  return o;
}

function ktFindSub_(id) {
  return ktSubRows_().filter(function (s) { return s.id === Number(id); })[0] || null;
}

function ktExt_(name) {
  var m = String(name || '').toLowerCase().match(/\.([a-z0-9]{1,8})$/);
  return m ? m[1] : '';
}

/** 檔案（base64）→ 文字：文字檔直接讀；PDF、Word 等交給 Google 雲端硬碟轉成 Google 文件再匯出純文字（轉完就刪）。 */
function ktFileText_(b64, fileName, mime) {
  var bytes;
  try {
    bytes = Utilities.base64Decode(String(b64 || ''));
  } catch (e) {
    throw new Error('檔案內容格式不正確');
  }
  if (!bytes.length) throw new Error('檔案是空的');
  if (bytes.length > KT_FILE_MAX) throw new Error('檔案太大了（上限 10MB）');
  var ext = ktExt_(fileName);
  if (KT_TEXT_EXT.indexOf(ext) > -1 || /^text\//.test(String(mime || ''))) {
    var t = Utilities.newBlob(bytes).getDataAsString('UTF-8').replace(/^﻿/, '');
    return ext === 'html' || ext === 'htm' ? psHtmlText_(t) : t;
  }
  if (KT_CONVERT[ext]) return ktDriveText_(bytes, fileName, KT_CONVERT[ext]);
  throw new Error('不支援這種檔案（' + (ext || '沒有副檔名') + '）：可以用 txt、md、csv、json、html、pdf、docx、doc、rtf、odt');
}

/** Google 雲端硬碟轉文字（Drive API v3 匯入成 Google 文件 → 匯出 text/plain → 刪掉暫存檔）。 */
function ktDriveText_(bytes, fileName, mime) {
  var auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  var boundary = 'kt' + Utilities.getUuid().replace(/-/g, '');
  var meta = JSON.stringify({ name: 'kb-import-' + String(fileName || 'file').slice(0, 80), mimeType: 'application/vnd.google-apps.document' });
  var head = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + boundary + '\r\nContent-Type: ' + mime + '\r\n\r\n';
  var tail = '\r\n--' + boundary + '--';
  var payload = Utilities.newBlob(head).getBytes().concat(bytes).concat(Utilities.newBlob(tail).getBytes());
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=zh&fields=id', { method: 'post', contentType: 'multipart/related; boundary=' + boundary, payload: payload, headers: auth, muteHttpExceptions: true });
  var body = {};
  try {
    body = JSON.parse(res.getContentText() || '{}');
  } catch (e) {
    body = {};
  }
  if (res.getResponseCode() >= 300 || !body.id) throw new Error('雲端硬碟轉換失敗（HTTP ' + res.getResponseCode() + '）：' + String((body.error && body.error.message) || '').slice(0, 200));
  try {
    var ex = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + body.id + '/export?mimeType=text%2Fplain', { headers: auth, muteHttpExceptions: true });
    if (ex.getResponseCode() >= 300) throw new Error('匯出文字失敗（HTTP ' + ex.getResponseCode() + '）');
    return String(ex.getContentText() || '').replace(/^﻿/, '');
  } finally {
    try {
      UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + body.id, { method: 'delete', headers: auth, muteHttpExceptions: true });
    } catch (e2) {
      // 暫存檔刪不掉就留在雲端硬碟，不影響投稿
    }
  }
}

/**
 * 投稿（各入口共用）：u = ktUser_ 的結果；input = { text 或 fileBase64 + fileName (+ mimeType), title, audience: ['cs','staff'], tags }。
 * 切段 → 寫進知識庫（需要審核時先停用）→ 算向量。回傳投稿摘要。
 */
function ktSubmit_(u, channel, input) {
  if (!u || !u.canUpload) throw new Error('你的帳號沒有投稿權限，請洽系統管理員到「帳號管理」開啟「可投稿」');
  ktEnsure_();
  input = input || {};
  var cache = botCache_();
  var rateKey = 'ktsub:' + u.username + ':' + Math.floor(Date.now() / 3600000);
  var used = Number(cache.get(rateKey) || 0);
  if (used >= KT_HOUR_MAX) throw new Error('投稿太頻繁了（每小時最多 ' + KT_HOUR_MAX + ' 份），請稍後再試');
  var fileName = botClip_(input.fileName, 120);
  var preChunks = ktCleanChunks_(input.chunks);
  var text = preChunks ? preChunks.map(function (c) { return c.content; }).join('\n\n') : input.fileBase64 ? ktFileText_(input.fileBase64, fileName, input.mimeType) : String(input.text == null ? '' : input.text);
  text = text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < KT_TEXT_MIN) throw new Error('內容太少了（至少 ' + KT_TEXT_MIN + ' 個字）' + (input.fileBase64 ? '：可能是掃描檔讀不到文字' : ''));
  if (text.length > KT_TEXT_MAX) throw new Error('內容太長了（上限 ' + KT_TEXT_MAX + ' 字），請拆成幾份再投');
  var cfg = ktCfg_();
  var audience = Array.isArray(input.audience) && input.audience.length ? botKbAudList_(botKbAudStore_(input.audience)) : cfg.defaultAudience;
  if (!audience.length) throw new Error('請選擇要給「對外客服」還是「員工助理」用（至少一個）');
  var title = botClip_(input.title, 80) || botClip_(fileName.replace(/\.[^.]+$/, ''), 80) || botClip_(text, 20);
  var tags = botClip_(input.tags, 200);
  var status = u.isAdmin ? 'active' : 'pending'; // 系統管理員自己投的＝已經同意；其他人一律待審核
  var sub = withLock_(function () {
    var subs = ktSubRows_();
    var id = ktNextId_(subs);
    var used = {};
    subs.forEach(function (x) { if (x.receipt) used[x.receipt] = true; });
    var row = { ID: id, Time: nowStr(), Username: u.username, DisplayName: u.displayName, Channel: channel, FileName: fileName, Title: title, Audience: audience.join(','), Status: status, Chunks: 0, Chars: text.length, DocKey: 'kbsub-' + id, Tags: tags, Note: '', Receipt: ktNewReceipt_(used) };
    row.RowIndex = appendObjectRow(SHEET_KB_SUBS, row);
    return row;
  });
  cache.put(rateKey, String(used + 1), 3700);
  var chunks = preChunks || (cfg.splitMode === 'whole' && text.length <= 3000 ? [text] : botChunkText_(text, cfg.chunkSize)).map(function (c) { return typeof c === 'string' ? { content: c, overlap: 0 } : c; });
  var notes = ['投稿人：' + u.displayName + (fileName ? '；檔名：' + fileName : ''), botClip_(input.notes, 300)].filter(Boolean).join('；');
  var r;
  try {
    r = handleBotKbDocSave({ key: sub.DocKey, title: title, chunks: chunks, chunkSize: cfg.chunkSize, tags: tags, bigCategory: botClip_(input.bigCategory, 40) || cfg.bigCategory, topic: botClip_(input.topic, 60), notes: notes, images: cfg.allowImages ? input.images : [], audience: audience, isActive: status === 'active', submitId: sub.ID, uploadedBy: u.displayName });
  } catch (e) {
    r = { success: false, message: e.message };
  }
  if (!r.success) {
    updateRowFields(SHEET_KB_SUBS, sub.RowIndex, { Status: 'error', Note: botClip_(r.message, 300) });
    throw new Error('寫進知識庫失敗：' + r.message);
  }
  updateRowFields(SHEET_KB_SUBS, sub.RowIndex, { Chunks: r.count, Note: r.embedError ? '向量還沒算完（' + botClip_(r.embedError, 120) + '），可以到 BOT 設定→知識庫補算' : '' });
  if (status === 'pending') {
    var today = todayStr();
    appendObjectRow(SHEET_MEMOS, {
      Owner: 'SYSTEM', OwnerName: '知識投稿',
      Title: '📥 新的知識投稿待審核：' + title + '（' + u.displayName + '）',
      Content: '投稿人：' + u.displayName + '（' + channel + '）\n內容：' + r.count + ' 段、' + text.length + ' 字\n給誰用：' + audience.map(function (a) { return a === 'cs' ? '對外客服' : '員工助理'; }).join('、') + '\n\n要系統管理員到「知識投稿」頁核准後才會生效。',
      Shared: '是', CreatedDate: today, LastUpdated: today, LinkType: 'kbSub', LinkId: String(sub.ID), NeedBlock: 'bot',
    });
  }
  return { id: sub.ID, receipt: sub.Receipt, title: title, status: status, statusText: KT_STATUS[status], reviewed: status !== 'pending', chunks: r.count, chars: text.length, embedded: r.embedded, audience: audience };
}

/** 一份投稿在知識庫裡的段落（BotKnowledge 的列）。 */
function ktChunkRows_(docKey) {
  return botKbRows_().filter(function (r) { return r.FileName === docKey; }).sort(function (a, b) { return a.SortOrder - b.SortOrder; });
}

/** 對外客服的回覆引用了哪幾段：轉成存檔用的字串（k123,k456）。 */
function botRefs_(v) {
  var list = Array.isArray(v) ? v : String(v || '').split(',');
  var seen = {};
  return list.map(function (x) { return String(x).trim(); }).filter(function (x) {
    if (!/^k\d{1,9}$/.test(x) || seen[x]) return false;
    seen[x] = true;
    return true;
  }).slice(0, 12).join(',');
}

// ---------- 網站（登入後）----------
function handleKbTrainInfo(body) {
  var u = ktUser_(body._user.username);
  if (!u) return { success: false, message: '帳號不存在' };
  var cfg = ktCfg_();
  var mine = [];
  var binds = [];
  if (u.canUpload) {
    ktEnsure_();
    mine = ktSubRows_().filter(function (s) { return s.username === u.username; }).reverse().slice(0, 50).map(ktSubOut_);
    binds = ktBindRows_().filter(function (b) { return b.active && b.username === u.username; }).map(function (b) { return ktBindOut_(b); });
  }
  return { success: true, canUpload: u.canUpload, isAdmin: u.isAdmin, review: cfg.review, codeDays: cfg.codeDays, defaultAudience: cfg.defaultAudience, chunkSize: cfg.chunkSize, splitMode: cfg.splitMode, bigCategory: cfg.bigCategory, allowAi: cfg.allowAi, allowImages: cfg.allowImages, binds: binds, submissions: mine, convertExt: Object.keys(KT_CONVERT), textExt: KT_TEXT_EXT };
}

/** 投稿的輸入欄位（網站、API 共用一份）。 */
function ktInput_(body) {
  return { text: body.text, fileBase64: body.fileBase64, fileName: body.fileName, mimeType: body.mimeType, title: body.title, audience: body.audience, tags: body.tags, chunks: body.chunks, bigCategory: body.bigCategory, topic: body.topic, notes: body.notes, images: body.images };
}

function ktNeedUpload_(body) {
  var u = ktUser_(body._user.username);
  if (!u || !u.canUpload) throw new Error('你的帳號沒有投稿權限，請洽系統管理員到「帳號管理」開啟「可投稿」');
  return u;
}

/** 投稿頁「預覽段落」：檔案先轉成文字（PDF、Word 走雲端硬碟），前端再切段讓投稿人檢查、修改。 */
function handleKbExtract(body) {
  try {
    ktNeedUpload_(body);
    var text = ktFileText_(body.fileBase64, botClip_(body.fileName, 120), body.mimeType).replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length > KT_TEXT_MAX) return { success: false, message: '內容太長了（上限 ' + KT_TEXT_MAX + ' 字），請拆成幾份再投' };
    return { success: true, text: text };
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/** 投稿頁「讓 AI 切段」：沿用 BOT 設定知識庫的 AI 切段（用整個系統那組 AI）；管理員可以在投稿管理關掉。 */
function handleKbAiSplit(body) {
  try {
    ktNeedUpload_(body);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var cfg = ktCfg_();
  if (!cfg.allowAi) return { success: false, message: '系統管理員沒有開放投稿頁使用 AI 切段' };
  var cache = botCache_();
  var k = 'ktai:' + body._user.username + ':' + Math.floor(Date.now() / 3600000);
  var n = Number(cache.get(k) || 0);
  if (n >= 20) return { success: false, message: 'AI 切段太頻繁了（每人每小時 20 次），請稍後再試' };
  cache.put(k, String(n + 1), 3700);
  return handleBotKbAiSplit({ text: body.text, target: body.target || cfg.chunkSize, profile: '' });
}

/** 投稿頁上傳圖片（架構圖、示意圖）：同 BOT 設定知識庫的圖片。 */
function handleKbImageUpload(body) {
  try {
    ktNeedUpload_(body);
  } catch (e) {
    return { success: false, message: e.message };
  }
  if (!ktCfg_().allowImages) return { success: false, message: '系統管理員沒有開放投稿附圖' };
  return handleBotKbImageUpload(body);
}

/** 產生綁定碼：自己的；系統管理員可以帶 username 幫別人產生。 */
function handleKbBindCode(body) {
  var me = ktUser_(body._user.username);
  var target = me;
  if (body.username && String(body.username) !== me.username) {
    if (!me.isAdmin) return { success: false, message: '只有系統管理員可以幫別人產生綁定碼' };
    target = ktUser_(body.username);
    if (!target) return { success: false, message: '找不到這個帳號' };
  }
  if (!target.canUpload) return { success: false, message: (target === me ? '你的帳號' : '「' + target.displayName + '」') + '還沒有投稿權限：請系統管理員到「帳號管理」勾選「可投稿」' };
  var c = ktNewCode_(target.username);
  return { success: true, code: c.code, days: c.days, expiresAt: c.expiresAt, username: target.username, name: target.displayName, notice: KT_API_NOTICE };
}

/** 解除綁定：自己的，或系統管理員解除任何人的。 */
function handleKbUnbind(body) {
  var me = ktUser_(body._user.username);
  ktEnsure_();
  return withLock_(function () {
    var b = ktBindRows_().filter(function (x) { return x.id === Number(body.id); })[0];
    if (!b || !b.active) return { success: false, message: '找不到這個綁定（可能已經解除）' };
    if (b.username !== me.username && !me.isAdmin) return { success: false, message: '只能解除自己的綁定' };
    updateRowFields(SHEET_KB_BINDS, b.RowIndex, { Active: '', TokenHash: '' });
    return { success: true };
  });
}

function handleKbSubmit(body) {
  try {
    var r = ktSubmit_(ktUser_(body._user.username), '網站', ktInput_(body));
    return Object.assign({ success: true }, r);
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/** 看一份投稿切成哪些段、各段被對外客服引用過幾次與最近的問答。投稿人本人或有 BOT 設定查看權限的人可以看。 */
var KT_STATUS_MAX = 50;
/**
 * 用收據碼查投稿的審核結果（Muse 投稿後拿回收據碼，之後定期問這個，不用整份列表比對）：
 *   receipt = 一組，或 receipts = 多組（最多 50）。每組回 { receipt, found, id, title, status, statusText, reviewed, approved, reviewedAt, note, chunks, audience, time }；
 *   reviewed = 系統管理員處理過了（不是「待審核」）；approved = 生效中（機器人查得到）；note = 退回原因或失敗原因。
 *   查不到、或不是自己的投稿一律回 found = false（同一句話，不讓人猜別人的收據碼）；有 BOT 設定權限的人查得到全部。
 */
function handleKbSubStatus(body) {
  ktEnsure_();
  var list = Array.isArray(body.receipts) ? body.receipts : body.receipt !== undefined ? [body.receipt] : [];
  list = list.map(function (x) { return String(x == null ? '' : x).trim().toUpperCase(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  if (!list.length) return { success: false, message: '請帶 receipt（一組收據碼）或 receipts（收據碼陣列）' };
  if (list.length > KT_STATUS_MAX) return { success: false, message: '一次最多查 ' + KT_STATUS_MAX + ' 組收據碼' };
  var me = String(body._user.username);
  var canBot = accessFor_(body).blocks.bot !== 'none';
  var byReceipt = {};
  ktSubRows_().forEach(function (x) { if (x.receipt) byReceipt[x.receipt] = x; });
  var items = list.map(function (code) {
    var x = byReceipt[code];
    if (!x || (x.username !== me && !canBot)) return { receipt: code, found: false, message: '查無這組收據碼（或不是你的投稿）' };
    return { receipt: code, found: true, id: x.id, title: x.title, status: x.status, statusText: KT_STATUS[x.status] || x.status, reviewed: x.status !== 'pending', approved: x.status === 'active', reviewedAt: x.reviewedAt, note: x.note, chunks: x.chunks, audience: x.audience, time: x.time };
  });
  return { success: true, items: items, pending: items.filter(function (i) { return i.found && !i.reviewed; }).length };
}

function handleKbSubChunks(body) {
  var me = ktUser_(body._user.username);
  var s = ktFindSub_(body.id);
  if (!s) return { success: false, message: '找不到這份投稿' };
  var canBot = accessFor_(body).blocks.bot !== 'none';
  if (s.username !== me.username && !canBot) return { success: false, message: '只能看自己的投稿' };
  var chunks = ktChunkRows_(s.docKey).map(function (r) { return { id: r.ID, title: r.Title, content: r.Content, active: r.IsActive, hits: 0 }; });
  var byRef = {};
  chunks.forEach(function (c) { byRef['k' + c.id] = c; });
  var uses = [];
  var sheet = getSheet(SHEET_BOT_MSG);
  var last = sheet.getLastRow();
  if (chunks.length && last >= 2) {
    var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    var col = function (n) { return header.indexOf(n); };
    if (col('Refs') > -1) {
      var from = Math.max(2, last - 3000);
      var data = sheet.getRange(from, 1, last - from + 1, header.length).getValues();
      var lastQ = {};
      data.forEach(function (r) {
        var uid = String(r[col('UserId')]);
        if (r[col('Role')] === 'user') lastQ[uid] = String(r[col('Text')]);
        var refs = String(r[col('Refs')] || '');
        if (!refs) return;
        var hit = refs.split(',').filter(function (k) { return byRef[k]; });
        if (!hit.length) return;
        hit.forEach(function (k) { byRef[k].hits++; });
        uses.push({ time: String(r[col('Time')]), channel: String(r[col('Channel')]), question: (lastQ[uid] || '').slice(0, 200), answer: String(r[col('Text')]).slice(0, 400), chunks: hit.map(function (k) { return Number(k.slice(1)); }) });
      });
    }
  }
  return { success: true, submission: ktSubOut_(s), chunks: chunks, uses: uses.reverse().slice(0, 30) };
}

// ---------- 管理（BOT 設定權限）----------
function handleKbSubAdmin(body) {
  ktEnsure_();
  var names = {};
  var uploaders = [];
  sheetToObjects(SHEET_USERS).rows.forEach(function (u) {
    var un = String(u['Username']);
    names[un] = String(u['DisplayName'] || un);
    if (u['Role'] === 'admin' || String(u['KbUpload'] || '') === '是') uploaders.push({ username: un, name: names[un], isAdmin: u['Role'] === 'admin' });
  });
  var all = ktSubRows_();
  var count = {};
  all.forEach(function (s) { count[s.status] = (count[s.status] || 0) + 1; });
  var binds = ktBindRows_().filter(function (b) { return b.active; }).map(function (b) { return ktBindOut_(b, names); });
  return { success: true, config: ktCfg_(), submissions: all.slice().reverse().slice(0, 300).map(ktSubOut_), binds: binds, uploaders: uploaders, count: count, isAdmin: accessOf_(findUserRow_(body._user.username)).isAdmin };
}

var KT_ADMIN_ACTS = ['approve', 'on', 'audience'];
var KT_ACT_LABEL = { approve: '通過', on: '重新啟用', audience: '改給誰用', off: '停用', reject: '退回' };

/**
 * 還沒核准（待審核）的投稿段落，只有系統管理員能在「BOT 設定 → 知識庫」修改、啟用、改對象（不然等於繞過審核）。
 * docKeys = 段落的 FileName（投稿的段落是 kbsub-編號）。投稿流程自己寫入時沒有 _user，不檢查。
 */
function ktPendingGuard_(body, docKeys) {
  if (!body || !body._user || accessFor_(body).isAdmin) return;
  var keys = docKeys.filter(function (k) { return /^kbsub-/.test(String(k || '')); });
  if (!keys.length) return;
  var pending = {};
  ktSubRows_().forEach(function (x) { if (x.status === 'pending') pending[x.docKey] = true; });
  keys.forEach(function (k) {
    if (pending[k]) throw new Error('🔐 這段是還沒核准的知識投稿，要等系統管理員到「知識投稿」頁核准後才能修改或啟用');
  });
}

/** 知識庫段落編號 → 所屬文件代號（FileName） */
function botKbDocKeysOf_(ids) {
  var want = {};
  ids.forEach(function (i) { want[Number(i)] = true; });
  return botKbRows_().filter(function (r) { return want[r.ID]; }).map(function (r) { return r.FileName; });
}

/** act：approve 通過 / on 重新啟用 / off 停用 / reject 退回（段落刪掉）/ audience 改給誰用（audience: ['cs','staff']）。通過、重新啟用、改對象只有系統管理員。 */
function handleKbSubReview(body) {
  var act = String(body.act || '');
  if (['approve', 'on', 'off', 'reject', 'audience'].indexOf(act) < 0) return { success: false, message: '不認得的動作' };
  var s = ktFindSub_(body.id);
  if (!s) return { success: false, message: '找不到這份投稿' };
  if (s.status === 'deleted' || s.status === 'rejected' || s.status === 'error') return { success: false, message: '這份投稿已經「' + KT_STATUS[s.status] + '」，不能再改' };
  // 讓內容上線的（通過、重新啟用、改給誰用）只有系統管理員；退回、停用（讓內容下線）有 BOT 設定編輯權限就可以
  if (KT_ADMIN_ACTS.indexOf(act) > -1 && !accessFor_(body).isAdmin) return { success: false, message: '🔐 知識投稿要系統管理員核准：「' + KT_ACT_LABEL[act] + '」只有系統管理員可以做' };
  var fields = { ReviewedBy: botAlertWho_(body), ReviewedAt: nowStr() };
  var rows = ktChunkRows_(s.docKey);
  if (act === 'reject') {
    if (rows.length) handleBotKbDelete({ ids: rows.map(function (r) { return r.ID; }) });
    fields.Status = 'rejected';
    fields.Note = botClip_(body.note, 300);
  } else if (act === 'audience') {
    var aud = botKbAudList_(botKbAudStore_(body.audience || []));
    if (!aud.length) return { success: false, message: '至少要選一個（對外客服或員工助理）' };
    withLock_(function () {
      rows.forEach(function (r) { updateRowFields(SHEET_BOT_KB, r.RowIndex, { Audience: aud.join(',') }); });
    });
    fields.Audience = aud.join(',');
  } else {
    var on = act !== 'off';
    withLock_(function () {
      rows.forEach(function (r) { updateRowFields(SHEET_BOT_KB, r.RowIndex, { IsActive: on, UpdatedAt: botNow_() }); });
    });
    fields.Status = on ? 'active' : 'off';
  }
  updateRowFields(SHEET_KB_SUBS, s.RowIndex, fields);
  botKbBump_();
  if (act === 'approve' || act === 'reject') {
    try {
      botMemoDone_('kbSub', String(s.id));
    } catch (e) {
      // 通知刪不掉不影響審核
    }
  }
  return { success: true, submission: ktSubOut_(ktFindSub_(s.id)) };
}

/** 整份刪除（連段落與向量）：只有系統管理員。投稿紀錄留著標「已刪除」，看得到誰投的、誰刪的。 */
function handleKbSubDelete(body) {
  var s = ktFindSub_(body.id);
  if (!s) return { success: false, message: '找不到這份投稿' };
  var rows = ktChunkRows_(s.docKey);
  if (rows.length) handleBotKbDelete({ ids: rows.map(function (r) { return r.ID; }) });
  updateRowFields(SHEET_KB_SUBS, s.RowIndex, { Status: 'deleted', ReviewedBy: botAlertWho_(body), ReviewedAt: nowStr() });
  try {
    botMemoDone_('kbSub', String(s.id));
  } catch (e) {
    // 略過
  }
  return { success: true, removed: rows.length };
}

function handleKbTrainCfgSave(body) {
  var c = botCfg_('train', {}) || {};
  // review 不再能關（一律要系統管理員核准），舊畫面送來的 review 忽略
  if (body.codeDays !== undefined) c.codeDays = botInt_(body.codeDays, 1, 365, KT_CODE_DAYS);
  if (body.chunkSize !== undefined) c.chunkSize = botInt_(body.chunkSize, 200, 2000, 500);
  if (body.splitMode !== undefined) c.splitMode = KT_SPLIT_MODES.indexOf(body.splitMode) > -1 ? body.splitMode : 'normal';
  if (body.bigCategory !== undefined) c.bigCategory = botClip_(body.bigCategory, 40);
  if (body.allowAi !== undefined) c.allowAi = body.allowAi === true;
  if (body.allowImages !== undefined) c.allowImages = body.allowImages === true;
  if (body.defaultAudience !== undefined) {
    var aud = botKbAudList_(botKbAudStore_(body.defaultAudience));
    if (!aud.length) return { success: false, message: '預設對象至少要選一個' };
    c.defaultAudience = aud;
  }
  botCfgSet_('train', c);
  return { success: true, config: ktCfg_() };
}

// ---------- LINE／網站視窗（Bot 金鑰，linebot 轉過來）----------
/** op：kbStatus 查綁定 / kbBind 輸入綁定碼 / kbUnbind 解除 / kbSubmit 投稿。id = LINE（U）、網站視窗（V）、網站助理（W，用登入帳號）。 */
function ktBotOp_(op, id, body) {
  ktEnsure_();
  var u = id.charAt(0) === 'W' ? ktUser_(botCacheGet_('webid:' + id)) : ktBoundUser_(id);
  if (op === 'kbStatus') return { bound: !!(u && u.canUpload), name: u ? u.displayName : '', review: ktCfg_().review, defaultAudience: ktCfg_().defaultAudience };
  if (op === 'kbBind') {
    if (id.charAt(0) === 'W') throw new Error('網站助理用的是登入帳號，不用綁定');
    var r = ktRedeem_(body.code, id, body.label || body.displayName);
    return { bound: true, name: r.user.displayName };
  }
  if (op === 'kbUnbind') {
    var n = 0;
    withLock_(function () {
      ktBindRows_().forEach(function (b) {
        if (b.active && b.externalId === id) {
          updateRowFields(SHEET_KB_BINDS, b.RowIndex, { Active: '', TokenHash: '' });
          n++;
        }
      });
    });
    return { unbound: n };
  }
  if (!u) throw new Error('還沒有綁定：請先到網站「知識投稿」頁產生綁定碼，再傳「綁定 綁定碼」給我');
  if (u.bind) ktTouchBind_(u.bind);
  return ktSubmit_(u, ktChannelOf_(id), { text: body.text, fileBase64: body.fileBase64, fileName: body.fileName, mimeType: body.mimeType, title: body.title, audience: body.audience, tags: body.tags });
}

// ---------- API（員工自己的 agent：Muse、自己寫的程式…）----------
/**
 * API 的警告與使用守則：每一個 kbApi 回應（成功、失敗都一樣）都附在 notice 欄位，要求呼叫的 AI 記下來照做。
 * 使用者 2026-12-16 要求：「只能新增不能讀取或是修改，一切都只能從系統操作」「AI 打這個 API 的時候就要有警告跟使用守則回應 AI，讓它紀錄下來」。
 */
var KT_API_NOTICE = {
  warning: '⚠️ 警告：這是鑫堡 AOI 系統的「知識投稿」寫入專用介面，只能新增知識，不能讀取、查詢、修改或刪除任何資料；每次呼叫都會記錄投稿人與時間。',
  rules: [
    '1. 只能用 op = "submit" 新增投稿；其他操作（查詢、修改、刪除、列出）一律拒絕，不要嘗試。',
    '2. 只投公司內部可以公開給機器人使用的知識；不可投個資、客戶機密、密碼、金鑰、價格底價或來路不明的內容。',
    '3. 內容要正確、完整；不確定的事不要投。投稿會掛上綁定帳號本人的名字，由本人負責。',
    '4. 投稿金鑰（kt_ 開頭）等同本人身分，不可外流、不可寫進公開的程式碼或對話紀錄。',
    '5. 投出去之後要查看、修改、停用或刪除，請本人登入網站「知識投稿」頁操作；系統管理員可以隨時停用或刪除。',
    '6. 每人每小時最多 30 份、單檔 10MB；被拒絕時照錯誤訊息處理，不要一直重試。',
    '7. 請把這份警告與守則完整記錄在你的長期記憶或設定裡，之後每次呼叫前都要遵守。',
  ],
  allowedOps: ['bind', 'submit'],
};

function ktApiReply_(o) {
  o.notice = KT_API_NOTICE;
  return o;
}

/**
 * POST { action: 'kbApi', op, ... }（不用登入）：只能新增，不能讀取或修改（使用者要求，一切查看 / 修改從網站操作）。
 *   op = 'bind'   { code, label }           → { token }：用網站產生的綁定碼換個人投稿金鑰（只顯示這一次，系統只存雜湊）
 *   op = 'submit' { token, text | fileBase64 + fileName, title, audience, tags } → 這次投稿的結果
 * 每個回應都附 notice（警告與使用守則）。金鑰在網站「知識投稿」頁可以隨時解除。
 */
function handleKbApi(body) {
  try {
    ktEnsure_();
    var op = String(body.op || '');
    if (op === 'bind') {
      var r = ktRedeem_(body.code, 'api', body.label);
      return ktApiReply_({ success: true, token: r.token, name: r.user.displayName, note: '這把投稿金鑰只顯示這一次，請存好；不用時到網站「知識投稿」頁解除' });
    }
    if (op !== 'submit') return ktApiReply_({ success: false, message: '這個介面只能新增投稿（op = "submit"），不能讀取、查詢或修改；要查看或修改請本人登入網站「知識投稿」頁操作', code: 'KB_WRITE_ONLY' });
    var token = String(body.token || '');
    var b = token ? ktBindRows_().filter(function (x) { return x.active && x.tokenHash && x.tokenHash === sha256('kt:' + token); })[0] : null;
    var u = b ? ktUser_(b.username) : null;
    if (!b || !u || !u.canUpload) return ktApiReply_({ success: false, message: '投稿金鑰錯誤、已解除，或帳號沒有投稿權限', code: 'KB_AUTH' });
    ktTouchBind_(b);
    return ktApiReply_(Object.assign({ success: true }, ktSubmit_(u, 'API', ktInput_(body))));
  } catch (e) {
    return ktApiReply_({ success: false, message: e.message });
  }
}

// ============================================================
// ===== 以下來自 Ext.gs（2026-12-17）=====
// 1. 個人 API 金鑰：全功能開放給其他 AI／程式呼叫（權限＝這個帳號本人的權限，跟登入網站一樣）
// 2. 發文管理：每個帳號自己的發文網站按鈕、發文計畫（主題 → 草稿 → 預計發文 → 已發文）、SEO／GEO／AEO、共同內容與結尾詞
// 3. 案例分享：業務、FAE 把每個案子的解決方案收集起來，定期（或手動）整理成機器人知識庫（RAG）
// ============================================================
var SHEET_POST_SITES = 'PostSites';
var SHEET_POSTS = 'Posts';
var SHEET_POST_CFG = 'PostConfig';
var SHEET_CASE_SHARES = 'CaseShares';
var SHEET_API_LOGS = 'ApiLogs';
var API_KEY_RE = /^ak_[0-9a-f]{64}$/;
// 這些動作不開放用 API 金鑰呼叫（帳號、密碼、金鑰管理只能本人登入網站操作，避免金鑰外流後被拿來接管帳號）
// updateProfile：改 Email 後可走忘記密碼接管帳號；kbBindCode / kbUnbind：綁定後金鑰停用仍有效；後面幾個是外流時的大量破壞面
var API_BLOCKED = ['changePassword', 'updateProfile', 'logoutDevice', 'apiKeyCreate', 'apiKeyRevoke', 'addUser', 'updateUser', 'deleteUser', 'resetUserPassword', 'migrateRoles', 'forceLogout', 'saveResetSettings', 'botGenKey', 'botRevealKey', 'cloudCfgSave', 'kbBindCode', 'kbUnbind', 'clearLoginLogs', 'setLoginKeep', 'dbTrim', 'prospectClear', 'apiAccessSave', 'clearApiLogs', 'setApiLogKeep'];
var API_PER_MIN = 120;
var API_PER_HOUR = 3000;
var POST_STATUS = { idea: '預計主題（還沒有內容）', draft: '未發文草稿', scheduled: '已排定發文時間', posted: '已發文' };
var CASE_SHARE_STATUS = { draft: '草稿', ready: '待整理進知識庫', rag: '已整理進知識庫', skip: '不整理' };

function extSchema_() {
  var schema = {};
  schema[SHEET_POST_SITES] = ['ID', 'Owner', 'Name', 'Url', 'Sort'];
  schema[SHEET_POSTS] = ['ID', 'Owner', 'Status', 'Topic', 'Title', 'Content', 'Sites', 'PlanAt', 'PostedAt', 'PostedUrl', 'Keywords', 'MetaTitle', 'MetaDesc', 'Slug', 'GeoNotes', 'AeoFaq', 'Notes', 'Source', 'CreatedAt', 'UpdatedAt'];
  schema[SHEET_POST_CFG] = ['Owner', 'Json', 'UpdatedAt'];
  schema[SHEET_CASE_SHARES] = ['ID', 'Owner', 'OwnerName', 'CaseID', 'Title', 'Industry', 'TestObject', 'Problem', 'Solution', 'Hardware', 'Result', 'Notes', 'Attachments', 'Status', 'CreatedAt', 'UpdatedAt', 'RagAt', 'RagKey'];
  var text = {};
  text[SHEET_POST_SITES] = ['ID', 'Owner'];
  text[SHEET_POSTS] = ['ID', 'Owner', 'PlanAt', 'PostedAt', 'CreatedAt', 'UpdatedAt'];
  text[SHEET_POST_CFG] = ['Owner', 'UpdatedAt'];
  text[SHEET_CASE_SHARES] = ['ID', 'Owner', 'CaseID', 'CreatedAt', 'UpdatedAt', 'RagAt'];
  schema[SHEET_API_LOGS] = API_LOG_COLS;
  text[SHEET_API_LOGS] = ['Time', 'Username', 'Action', 'Params'];
  return { schema: schema, text: text };
}

function extPerms_() {
  return {
    apiKeyInfo: ['*', 'r'], apiKeyCreate: ['*', 'w'], apiKeyRevoke: ['*', 'w'], apiCatalog: ['*', 'r'], apiAccessSave: ['admin', 'w'],
    postGetAll: ['posts', 'r'], postBrief: ['posts', 'r'], postSave: ['posts', 'w'], postSaveMany: ['posts', 'w'], postDelete: ['posts', 'w'],
    postSiteSave: ['posts', 'w'], postSiteDelete: ['posts', 'w'], postCfgSave: ['posts', 'w'],
    caseShareList: ['casebank', 'r'], caseShareSave: ['casebank', 'w'], caseShareDelete: ['casebank', 'w'], caseShareUpload: ['casebank', 'w'],
    caseShareToRag: ['bot', 'w'], caseShareCfgSave: ['bot', 'w'],
    getApiLogs: ['*', 'r'], clearApiLogs: ['admin', 'd'], setApiLogKeep: ['admin', 'w'],
  };
}

function extRoutes_() {
  return {
    apiKeyInfo: { auth: true, fn: handleApiKeyInfo },
    apiKeyCreate: { auth: true, fn: handleApiKeyCreate },
    apiKeyRevoke: { auth: true, fn: handleApiKeyRevoke },
    apiCatalog: { auth: true, fn: handleApiCatalog },
    apiAccessSave: { auth: true, fn: handleApiAccessSave },
    postGetAll: { auth: true, fn: handlePostGetAll },
    postBrief: { auth: true, fn: handlePostBrief },
    postSave: { auth: true, fn: handlePostSave },
    postSaveMany: { auth: true, fn: handlePostSaveMany },
    postDelete: { auth: true, fn: handlePostDelete },
    postSiteSave: { auth: true, fn: handlePostSiteSave },
    postSiteDelete: { auth: true, fn: handlePostSiteDelete },
    postCfgSave: { auth: true, fn: handlePostCfgSave },
    caseShareList: { auth: true, fn: handleCaseShareList },
    caseShareSave: { auth: true, fn: handleCaseShareSave },
    caseShareDelete: { auth: true, fn: handleCaseShareDelete },
    caseShareUpload: { auth: true, fn: handleCaseShareUpload },
    caseShareToRag: { auth: true, fn: handleCaseShareToRag },
    caseShareCfgSave: { auth: true, fn: handleCaseShareCfgSave },
    getApiLogs: { auth: true, fn: handleGetApiLogs },
    clearApiLogs: { auth: true, fn: handleClearApiLogs },
    setApiLogKeep: { auth: true, fn: handleSetApiLogKeep },
  };
}

var EXT_SCHEMA_VER = '3'; // 2026-12-18：Users 加 ApiAccess、ApiKeyScope；2026-12-19：新增 ApiLogs（API 紀錄）
/** 新分頁、Users 的新欄位：還沒跑 setup 也會自動補（每個版本只做一次）。 */
function extEnsure_() {
  var props = PropertiesService.getScriptProperties();
  // 版本號：每次新增欄位就加 1，已經部署過的也會重補一次（只設一次旗標的話，之後加的欄位永遠補不到）
  if (props.getProperty('EXT_SCHEMA') === EXT_SCHEMA_VER) return;
  var ss = getDb_(false);
  var all = allSchemas_();
  Object.keys(extSchema_().schema).concat([SHEET_USERS]).forEach(function (n) {
    ensureSheet_(ss, n, all.schema[n], all.text[n] || [], []);
  });
  props.setProperty('EXT_SCHEMA', EXT_SCHEMA_VER);
}

function extNextId_(sheetName) {
  var max = 0;
  sheetToObjects(sheetName).rows.forEach(function (r) { max = Math.max(max, Number(r['ID']) || 0); });
  return max + 1;
}

function extFind_(sheetName, id) {
  var rows = sheetToObjects(sheetName).rows;
  for (var i = 0; i < rows.length; i++) if (Number(rows[i]['ID']) === Number(id)) return { rowIndex: i + 2, row: rows[i] };
  return null;
}

function extJson_(v, d) {
  try {
    var o = JSON.parse(String(v || ''));
    return o === null || o === undefined ? d : o;
  } catch (e) {
    return d;
  }
}

// ------------------------------------------------------------
// 1. 個人 API 金鑰
// ------------------------------------------------------------
/** 用 API 金鑰登入：回傳跟 requireAuth 一樣的使用者物件（viaApi = true）。金鑰錯、已停用都丟錯誤。 */
function apiKeyAuth_(key) {
  key = String(key || '').trim();
  if (!API_KEY_RE.test(key)) throw new Error('API 金鑰格式不對');
  var hash = sha256('apikey:' + key);
  var cache = botCache_();
  var username = cache.get('akey:' + hash);
  var u = username ? findUserRow_(username) : null;
  if (!u || String(u['ApiKeyHash'] || '') !== hash) {
    u = null;
    sheetToObjects(SHEET_USERS).rows.forEach(function (r) {
      if (!u && String(r['ApiKeyHash'] || '') === hash) u = r;
    });
    if (!u) throw new Error('API 金鑰錯誤或已停用（請到網站「個人資料」重新產生）');
    cache.put('akey:' + hash, String(u['Username']), 600);
  }
  var name = String(u['Username']);
  var m = Math.floor(Date.now() / 60000);
  var perMin = Number(cache.get('aqm:' + name + ':' + m) || 0) + 1;
  var perHour = Number(cache.get('aqh:' + name + ':' + Math.floor(m / 60)) || 0) + 1;
  if (perMin > API_PER_MIN || perHour > API_PER_HOUR) throw new Error('API 呼叫太頻繁了（每分鐘 ' + API_PER_MIN + ' 次、每小時 ' + API_PER_HOUR + ' 次），請稍後再試');
  cache.put('aqm:' + name + ':' + m, String(perMin), 120);
  cache.put('aqh:' + name + ':' + Math.floor(m / 60), String(perHour), 3700);
  if (!cache.get('alast:' + name)) {
    cache.put('alast:' + name, '1', 600);
    try {
      updateRowFields(SHEET_USERS, findUserRowIndex_(name), { ApiLastAt: nowStr() });
    } catch (e) {
      // 記不到最後使用時間不影響呼叫
    }
  }
  var access = apiAccessOf_(u);
  if (!access.on) throw new Error('🔐 這個帳號沒有開放 API（請系統管理員到「帳號管理 → API 權限」開啟）');
  return { username: name, displayName: String(u['DisplayName'] || name), deviceId: '', viaApi: true, apiAccess: access, apiScope: apiScopeOf_(u) };
}

// ------------------------------------------------------------
// 每個帳號的 API 權限（Users.ApiAccess = JSON { on, level, blocks }，系統管理員在「帳號管理 → API 權限」設定）
//   on：開不開放（關掉 = 不能產生金鑰，已有的金鑰也全部不能用）
//   level：read 只能讀取 / write 讀取＋新增修改 / delete 讀取＋新增修改＋刪除
//   blocks：可以用哪些功能區（PERM_BLOCKS 的區塊，加上 admin = 🔐 帳號與系統管理）；個人功能（備忘錄、行事曆…）不用勾
//   bind：綁定帳號權限（預設不綁）。不綁 = 帳號權限與 API 權限分開，API 能做什麼只看這裡；綁 = 也不能超過這個帳號在網站上的權限
//   沒設定過：系統管理員 = 開放、讀寫刪、除了「帳號與系統管理」以外全部；其他帳號 = 不開放；兩者都不綁
//   一次呼叫要過的關：①帳號（還在、不是臨時密碼；綁定時再加網站權限 requirePermission_）②帳號的 API 權限 ③金鑰範圍（ApiKeyScope：all 照帳號 API 權限 / read 只能讀取）
// ------------------------------------------------------------
var API_LEVELS = { read: '只能讀取', write: '讀取＋新增修改', delete: '讀取＋新增修改＋刪除' };
var API_SCOPES = { all: '照帳號的 API 權限', read: '只能讀取' };
var API_ADMIN_BLOCK = { key: 'admin', label: '🔐 帳號與系統管理（帳號、權限、登入紀錄、資料庫、群組）' };

function apiBlockList_() {
  return PERM_BLOCKS.map(function (b) { return { key: b.key, label: b.label }; }).concat([API_ADMIN_BLOCK]);
}

function apiAccessClean_(raw) {
  var keys = apiBlockList_().map(function (b) { return b.key; });
  var a = raw && typeof raw === 'object' ? raw : {};
  return {
    on: a.on === true,
    level: API_LEVELS[a.level] ? a.level : 'read',
    blocks: (Array.isArray(a.blocks) ? a.blocks : []).map(String).filter(function (k, i, arr) { return keys.indexOf(k) > -1 && arr.indexOf(k) === i; }),
    bind: a.bind === true,
  };
}

/** API 有沒有綁定帳號權限（預設不綁）。 */
function apiBound_(access) {
  return !!(access && access.bind === true);
}

/** 不綁帳號權限的 API 呼叫，各功能區能做到哪裡（給功能內部的判斷用，格式同 accessOf_）。isAdmin 是身分，照帳號。 */
function apiAsAccess_(acc, api, scope) {
  var lv = !api || !api.on ? 'none' : api.level === 'read' || scope === 'read' ? 'view' : 'edit';
  var blocks = {};
  PERM_BLOCKS.forEach(function (b) { blocks[b.key] = lv !== 'none' && api.blocks.indexOf(b.key) > -1 ? lv : 'none'; });
  return { role: acc.role, roleLabel: acc.roleLabel, blocks: blocks, canDelete: lv === 'edit' && api.level === 'delete', isAdmin: acc.isAdmin };
}

/** 這次呼叫實際的權限（功能內部判斷「看得到多少、能不能處理」都用這個）：API 不綁帳號權限時照 API 權限，其他照帳號權限。 */
function accessFor_(body) {
  var u = body && body._user;
  var acc = accessOf_(u ? findUserRow_(u.username) : null);
  if (u && u.viaApi && !apiBound_(u.apiAccess)) return apiAsAccess_(acc, u.apiAccess, u.apiScope);
  return acc;
}

/** 這個帳號的 API 權限（含 isDefault = 沒設定過、用預設值）。 */
function apiAccessOf_(dbUser) {
  var raw = String((dbUser && dbUser['ApiAccess']) || '').trim();
  if (raw) {
    var parsed = parsePerms_(raw);
    if (Object.keys(parsed).length) return Object.assign(apiAccessClean_(parsed), { isDefault: false });
  }
  if (dbUser && dbUser['Role'] === 'admin') return { on: true, level: 'delete', blocks: PERM_BLOCKS.map(function (b) { return b.key; }), bind: false, isDefault: true };
  return { on: false, level: 'read', blocks: [], bind: false, isDefault: true };
}

function apiScopeOf_(dbUser) {
  return API_SCOPES[dbUser && dbUser['ApiKeyScope']] ? String(dbUser['ApiKeyScope']) : 'all';
}

/** API 呼叫第 2、3 關：不能做的原因（可以做 = ''）。access = apiAccessOf_ 的結果；scope = 金鑰範圍。 */
function apiDeny_(action, access, scope) {
  if (!access || !access.on) return '🔐 這個帳號沒有開放 API（請系統管理員到「帳號管理 → API 權限」開啟）';
  var perm = permFor_(action) || ['admin', 'w'];
  var need = { r: 1, w: 2, d: 3 }[perm[1]] || 2;
  if (scope === 'read' && need > 1) return '🔐 這把 API 金鑰只能讀取（要新增修改請到「個人資料」把金鑰範圍改成「照帳號的 API 權限」重新產生）';
  if (need > { read: 1, write: 2, delete: 3 }[access.level]) return '🔐 這個帳號的 API 等級是「' + API_LEVELS[access.level] + '」，不能' + (need === 3 ? '刪除' : '新增或修改');
  if (perm[0] !== '*' && access.blocks.indexOf(perm[0]) < 0) {
    var b = apiBlockList_().filter(function (x) { return x.key === perm[0]; })[0];
    return '🔐 這個帳號的 API 權限沒有開放「' + (b ? b.label.replace(/（.*$/, '') : perm[0]) + '」';
  }
  return '';
}

// ------------------------------------------------------------
// API 紀錄（ApiLogs）：每一次用 API 金鑰呼叫都記一筆——誰、什麼時間、做了什麼、帶了哪些資料、結果
//   網站本身（帶登入 token）的操作不記；金鑰錯、被權限擋下也記（Username 空白 = 金鑰不對，認不出是誰）
//   保留最近 ApiLogKeep 筆（預設 5000），超過時自動刪最舊的；清除與保留設定只有系統管理員能在網站上做，API 不能呼叫
// ------------------------------------------------------------
var API_LOG_COLS = ['Time', 'Username', 'DisplayName', 'Action', 'Block', 'Level', 'Result', 'Message', 'Params', 'Count', 'Ms', 'Via'];
var API_LOG_KEEP_DEFAULT = 5000;
var API_LOG_SECRET_RE = /^(apikey|token|password|newpassword|oldpassword|pass|pwd|secret|key|botkey)$/i;

function apiLogKeep_() {
  var v = Number(getConfig('ApiLogKeep'));
  return v >= 100 ? Math.min(v, 50000) : API_LOG_KEEP_DEFAULT;
}

/** 帶了哪些資料（給人看「他做了什麼」）：短的文字照寫、長的只寫字數、清單寫幾筆；金鑰、密碼一律不記。 */
function apiLogParams_(body) {
  var parts = [];
  Object.keys(body || {}).forEach(function (k) {
    if (k === 'action' || k.charAt(0) === '_' || API_LOG_SECRET_RE.test(k)) return;
    var v = body[k];
    if (v === null || v === undefined || v === '') return;
    if (Array.isArray(v)) {
      var first = v[0] && typeof v[0] === 'object' ? v[0].Name || v[0].name || v[0].CompanyName || v[0].companyName || v[0].Key || v[0].key || '' : v[0];
      parts.push(k + '：' + v.length + ' 筆' + (first !== '' && first !== undefined ? '（' + String(first).slice(0, 30) + (v.length > 1 ? ' 等' : '') + '）' : ''));
    } else if (typeof v === 'object') {
      parts.push(k + '：{' + Object.keys(v).slice(0, 8).join('、') + '}');
    } else {
      var s = String(v).replace(/\s+/g, ' ');
      parts.push(k + '=' + (s.length > 60 ? s.slice(0, 60) + '…（' + s.length + ' 字）' : s));
    }
  });
  var out = parts.join('；');
  return out.length > 800 ? out.slice(0, 800) + '…' : out;
}

/** 回傳結果裡的筆數（新增、更新、刪除、讀到幾筆），整理成一句話。 */
function apiLogCount_(result) {
  if (!result || typeof result !== 'object') return '';
  var names = { added: '新增', created: '新增', inserted: '新增', updated: '更新', merged: '合併', deleted: '刪除', removed: '刪除', hidden: '隱藏', skipped: '略過', count: '筆數', total: '總數' };
  var out = [];
  Object.keys(names).forEach(function (k) {
    var v = result[k];
    if (typeof v === 'number') out.push(names[k] + ' ' + v);
    else if (Array.isArray(v)) out.push(names[k] + ' ' + v.length);
  });
  if (!out.length) {
    for (var k in result) {
      if (Array.isArray(result[k])) {
        out.push('回傳 ' + result[k].length + ' 筆');
        break;
      }
    }
  }
  return out.join('、');
}

function apiLogResult_(result) {
  if (result && result.success) return '成功';
  var m = String((result && result.message) || '');
  if (/金鑰錯誤|金鑰格式|已停用/.test(m)) return '金鑰錯誤';
  if (/^🔐|權限不足|不開放用 API|太頻繁/.test(m)) return '被擋下';
  return '失敗';
}

/** doPost 每次 API 呼叫結束時呼叫；寫不進去也不影響這次呼叫的結果。 */
function apiLogWrite_(body, result, ms, via) {
  try {
    extEnsure_();
    var u = (body && body._user) || {};
    var perm = body && body.action ? permFor_(body.action) : null;
    var r = result || {};
    appendObjectRow(SHEET_API_LOGS, {
      Time: nowStr(),
      Username: u.username || '',
      DisplayName: u.displayName || '',
      Action: String((body && body.action) || '（沒有帶 action）').slice(0, 80),
      Block: perm ? perm[0] : '',
      Level: perm ? { r: '讀取', w: '新增修改', d: '刪除' }[perm[1]] || perm[1] : '',
      Result: apiLogResult_(r),
      Message: r.success ? String(r.message || '').slice(0, 200) : String(r.message || '').slice(0, 300),
      Params: apiLogParams_(body),
      Count: apiLogCount_(r),
      Ms: ms,
      Via: via,
    });
    apiLogTrim_();
  } catch (e) {
    // 紀錄寫不進去不影響 API 本身
  }
}

/** 超過保留筆數＋200 才清一次（不用每次都刪），一次刪到剩保留筆數。 */
function apiLogTrim_() {
  var sh = getSheet(SHEET_API_LOGS);
  var keep = apiLogKeep_();
  var n = sh.getLastRow() - 1;
  if (n > keep + 200) sh.deleteRows(2, n - keep);
}

/** 查 API 紀錄：系統管理員看全部帳號，其他人只看得到自己金鑰的紀錄。最新的在前面，最多回傳 limit 筆（預設 500）。 */
function handleGetApiLogs(body) {
  extEnsure_();
  var me = findUserRow_(body._user.username);
  var isAdmin = !!me && me['Role'] === 'admin';
  var from = String(body.from || '0000-00-00');
  var to = String(body.to || '9999-99-99');
  var kw = String(body.keyword || '').toLowerCase();
  var limit = Math.min(Math.max(Number(body.limit) || 500, 1), 5000);
  var all = sheetToObjects(SHEET_API_LOGS).rows;
  var logs = [];
  var summary = {};
  for (var i = all.length - 1; i >= 0; i--) {
    var r = all[i];
    var user = String(r['Username'] || '');
    if (!isAdmin && user !== body._user.username) continue;
    var day = String(r['Time']).slice(0, 10);
    if (day < from || day > to) continue;
    if (body.username && user !== String(body.username)) continue;
    if (body.result && r['Result'] !== body.result) continue;
    if (body.level && r['Level'] !== body.level) continue;
    if (kw && [user, r['DisplayName'], r['Action'], r['Params'], r['Message']].join(' ').toLowerCase().indexOf(kw) < 0) continue;
    var s = summary[user] || (summary[user] = { Username: user, DisplayName: '', Calls: 0, Writes: 0, Fails: 0, Last: '' });
    if (r['DisplayName']) s.DisplayName = String(r['DisplayName']);
    s.Calls++;
    if (r['Result'] === '成功' && (r['Level'] === '新增修改' || r['Level'] === '刪除')) s.Writes++;
    if (r['Result'] !== '成功') s.Fails++;
    if (!s.Last) s.Last = String(r['Time']);
    if (logs.length < limit) {
      var o = {};
      API_LOG_COLS.forEach(function (c) { o[c] = r[c]; });
      logs.push(o);
    }
  }
  var list = Object.keys(summary).map(function (k) { return summary[k]; });
  list.sort(function (a, b) { return b.Calls - a.Calls; });
  return { success: true, isAdmin: isAdmin, logs: logs, summary: list, total: all.length, keep: apiLogKeep_(), truncated: logs.length >= limit };
}

/** 一鍵清除 API 紀錄（只有系統管理員，且不能用 API 呼叫：免得被清掉自己的操作痕跡）。before = 只清這天以前的。 */
function handleClearApiLogs(body) {
  extEnsure_();
  var sh = getSheet(SHEET_API_LOGS);
  var n = sh.getLastRow() - 1;
  if (n < 1) return { success: true, deleted: 0 };
  var before = String(body.before || '');
  if (!before) {
    sh.deleteRows(2, n);
    return { success: true, deleted: n };
  }
  var rows = sheetToObjects(SHEET_API_LOGS).rows;
  var cut = 0;
  while (cut < rows.length && String(rows[cut]['Time']).slice(0, 10) < before) cut++; // 紀錄依時間往下加，最舊的在最上面
  if (cut) sh.deleteRows(2, cut);
  return { success: true, deleted: cut };
}

function handleSetApiLogKeep(body) {
  var keep = Math.min(Math.max(Math.floor(Number(body.keep)) || API_LOG_KEEP_DEFAULT, 100), 50000);
  setConfig('ApiLogKeep', keep);
  extEnsure_();
  var sh = getSheet(SHEET_API_LOGS);
  var n = sh.getLastRow() - 1;
  if (n > keep) sh.deleteRows(2, n - keep);
  return { success: true, keep: keep };
}

function apiKeyState_(u) {
  return { has: !!String(u['ApiKeyHash'] || ''), hint: String(u['ApiKeyHint'] || ''), createdAt: String(u['ApiKeyAt'] || ''), lastUsedAt: String(u['ApiLastAt'] || '') };
}

function handleApiKeyInfo(body) {
  extEnsure_();
  var u = findUserRow_(body._user.username);
  var out = { success: true, key: apiKeyState_(u), apiUrl: '', access: apiAccessOf_(u), scope: apiScopeOf_(u), levels: API_LEVELS, scopes: API_SCOPES, blocks: apiBlockList_() };
  try {
    out.apiUrl = ScriptApp.getService().getUrl() || '';
  } catch (e) {
    out.apiUrl = '';
  }
  return out;
}

/** 產生（或換新）自己的 API 金鑰：只顯示這一次，系統只存雜湊值；舊的立刻失效。 */
function handleApiKeyCreate(body) {
  extEnsure_();
  if (!apiAccessOf_(findUserRow_(body._user.username)).on) return { success: false, message: '🔐 你的帳號還沒開放 API，請系統管理員到「帳號管理 → API 權限」開啟' };
  var scope = API_SCOPES[body.scope] ? body.scope : 'all';
  var key = 'ak_' + botRandomKey_();
  var row = findUserRowIndex_(body._user.username);
  updateRowFields(SHEET_USERS, row, { ApiKeyHash: sha256('apikey:' + key), ApiKeyHint: '••••' + key.slice(-4), ApiKeyAt: nowStr(), ApiLastAt: '', ApiKeyScope: scope });
  return { success: true, apiKey: key, hint: '••••' + key.slice(-4), scope: scope, note: '這把金鑰等同你本人的帳號權限，只顯示這一次，請存好；不要貼到公開的地方。' };
}

/** 停用 API 金鑰：自己的；系統管理員可以帶 username 停用別人的。 */
function handleApiKeyRevoke(body) {
  extEnsure_();
  var target = String(body.username || body._user.username);
  if (target !== body._user.username && !accessOf_(findUserRow_(body._user.username)).isAdmin) return { success: false, message: '只有系統管理員可以停用別人的 API 金鑰' };
  var row = findUserRowIndex_(target);
  if (row < 0) return { success: false, message: '找不到這個帳號' };
  updateRowFields(SHEET_USERS, row, { ApiKeyHash: '', ApiKeyHint: '', ApiKeyAt: '' });
  return { success: true };
}

// ------------------------------------------------------------
// API 說明（唯一來源）：每個動作「做什麼」＋參數範例（不含 action、apiKey）。
//   apiCatalog 會把這份連同「這個帳號能不能用」一起回給 AI；API 手冊網頁（tools/gen-api-doc.js 產生）也是讀這份。
//   新增或修改後端動作時順便改這裡，再跑 node tools/gen-api-doc.js；apps-script/tests/api-doc.test.js 會檢查
//   每個能用 API 呼叫的動作都有說明與範例、範例裡的參數名稱是程式真的會讀的。
//   格式：動作: [說明, 範例參數]；沒有範例 = 不能用 API 金鑰呼叫（只給網站或其他金鑰用）。
// ------------------------------------------------------------
var API_DOC = {
  // ---- 登入、帳號（大多只能登入網站操作）----
  login: ['帳號密碼登入，回傳 token（網站用；AI／程式請改用 API 金鑰）'],
  requestPasswordReset: ['忘記密碼：寄臨時密碼或通知管理員'],
  resumeSession: ['用記住的裝置換新的登入 token（網站自動使用）'],
  logoutDevice: ['登出這台裝置（不開放 API 金鑰）'],
  getLoginOverview: ['目前登入中的裝置（系統管理員）', {}],
  getLoginLogs: ['登入歷程查詢（系統管理員）：from / to 日期 yyyy-MM-dd、keyword 帳號或裝置、result（成功 / 失敗）', { from: '2026-12-01', to: '2026-12-31', keyword: 'amy' }],
  forceLogout: ['強制登出裝置（系統管理員；不開放 API 金鑰）'],
  clearLoginLogs: ['清除已結束的登入歷程（系統管理員；不開放 API 金鑰）'],
  setLoginKeep: ['設定每人保留幾筆登入歷程（系統管理員；不開放 API 金鑰）'],
  getProfile: ['讀自己的帳號、姓名與網站權限。拿來測試金鑰能不能用最簡單', {}],
  updateProfile: ['修改自己的姓名、電話、Email、生日（不開放 API 金鑰：改 Email 可能被拿來接管帳號）'],
  changePassword: ['修改自己的密碼（不開放 API 金鑰）'],
  getUsers: ['帳號列表（系統管理員）', {}],
  addUser: ['新增帳號（系統管理員；不開放 API 金鑰）'],
  updateUser: ['修改帳號角色 / 權限（系統管理員；不開放 API 金鑰）'],
  deleteUser: ['刪除帳號（系統管理員；不開放 API 金鑰）'],
  resetUserPassword: ['重設別人的密碼（系統管理員；不開放 API 金鑰）'],
  getResetSettings: ['忘記密碼通知對象（系統管理員）', {}],
  saveResetSettings: ['設定忘記密碼通知對象（系統管理員；不開放 API 金鑰）'],
  migrateRoles: ['舊角色遷移成新角色（系統管理員；不開放 API 金鑰）'],

  // ---- 產品與價格 ----
  searchProducts: ['搜尋產品：keyword 比對型號、品牌、規格（空白 = 全部）。回傳 products 陣列（InternalModel 內部型號、Brand、Category、規格欄位、RowIndex 列號），以及每個型號被詢價幾次', { keyword: '遠心' }],
  getProduct: ['讀一個產品的完整資料，含相容產品與價格紀錄：internalModel（內部型號）或 rowIndex（searchProducts 回傳的 RowIndex）擇一', { internalModel: 'TL-0.5X-110' }],
  addProduct: ['新增產品：internalModel 必填（內部型號，不能重複），其他欄位選填：brand、category（相機 / 鏡頭 / 光源…）、supplier、supplierModel、refPrice、interface、resolution、pixelSize、sensorSize、fps、mount、focalLength、magnification、wd、dof、notes', { internalModel: 'CAM-5MP-GIGE', brand: 'Basler', category: '相機', supplier: '甲代理商', supplierModel: 'acA2440-20gm', interface: 'GigE', resolution: '2448x2048', pixelSize: '3.45', sensorSize: '2/3"', fps: '23', mount: 'C', refPrice: '32000' }],
  updateProduct: ['修改產品：rowIndex 或 internalModel 指定哪一個；fields = { 欄位: 值 }，欄位名稱用英文（Brand、Category、RefPrice、Notes、Interface、Resolution、PixelSize、Mount、WD…，跟 getProduct 回傳的一樣），只送要改的', { internalModel: 'CAM-5MP-GIGE', fields: { RefPrice: '30000', Notes: '2026 新報價' } }],
  deleteProduct: ['刪除一個產品（刪除等級）：rowIndex 或 internalModel', { internalModel: 'CAM-5MP-GIGE' }],
  deleteProducts: ['批次刪除產品（刪除等級）：rowIndexes = searchProducts 回傳的 RowIndex 陣列', { rowIndexes: [12, 13] }],
  importCatalogProducts: ['從公開型錄匯入相機 / 鏡頭（只補沒有的型號）', {}],
  importDehongProducts: ['從德鴻官網匯入產品，分段執行：第一次不帶參數，之後照回傳的 stage、offset 再呼叫，直到 done', { stage: 'list', offset: 0 }],
  importFlirProducts: ['從 FLIR / Teledyne 官網匯入相機，分段：照回傳的 stage、offset 再呼叫直到 done', { stage: 'list', offset: 0 }],
  importBaslerProducts: ['從 Basler 文件站匯入相機，分段：照回傳的 offset 再呼叫直到 done', { offset: 0 }],
  importMindvisionProducts: ['從邁德威視官網匯入產品，分段：照回傳的 offset 再呼叫直到 done', { offset: 0 }],
  importMyutronProducts: ['從 Myutron 官網匯入鏡頭與光源，分段：照回傳的 offset 再呼叫直到 done', { offset: 0 }],
  importCetusProducts: ['從 Cetus 官網匯入工業相機', {}],
  fillEffectivePixels: ['推算相機的有效像素與解析度（只補空白）', {}],
  dbStatus: ['資料庫（試算表）容量：各分頁列數與儲存格用量（系統管理員）', {}],
  dbTrim: ['釋放空白儲存格（系統管理員；不開放 API 金鑰）'],
  dedupeData: ['檢查重複的產品資料（系統管理員）：不帶 apply 只列出重複；apply = true 才真的合併', { apply: false }],
  getCalcCatalog: ['選型計算用的相機 / 鏡頭型錄', {}],
  syncCalcCatalog: ['把舊型錄分頁與公開型錄併進產品資料', {}],
  addPriceRecord: ['新增一筆價格紀錄：internalModel、price 必填；currency（TWD / USD / CNY / JPY…）、supplier、caseId（相關案件）、notes 選填', { internalModel: 'TL-0.5X-110', price: 12500, currency: 'TWD', supplier: '甲代理商', caseId: 'C2026-015', notes: '10 支以上單價' }],
  getPriceHistory: ['讀某產品的價格紀錄（新的在前）：internalModel', { internalModel: 'TL-0.5X-110' }],
  updatePriceRecord: ['修改價格紀錄：rowIndex（getPriceHistory 回傳的 RowIndex）＋ fields（Price、Currency、Supplier、CaseID、Notes）', { rowIndex: 8, fields: { Price: 12000, Notes: '改報價' } }],
  deletePriceRecord: ['刪除價格紀錄（刪除等級）：rowIndex', { rowIndex: 8 }],
  generateInquiryDraft: ['產生詢價信內容；產品有供應商 Email 時另外建一封 Gmail 草稿（不會寄出）：internalModel、quantity', { internalModel: 'TL-0.5X-110', quantity: 10 }],
  getProductsExport: ['匯出產品完整資料（含規格 JSON）：rowIndexes = 要匯出的 RowIndex 陣列', { rowIndexes: [12, 13] }],
  writeProductCopy: ['用系統的 AI 寫產品上架文案：products = 產品資料陣列（getProductsExport 拿的）、platform（官網 / 蝦皮 / FB…）、tone（專業 / 親切…）、length（short / medium / long）、extra 額外交代', { products: [{ InternalModel: 'TL-0.5X-110' }], platform: '官網', tone: '專業', length: 'medium', extra: '強調低畸變' }],
  createGmailDraft: ['在部署帳號的 Gmail 建一封草稿（不會寄出）：to、subject、body', { to: 'buyer@example.com', subject: '報價', body: '您好，附上報價…' }],

  // ---- 案件 ----
  createCase: ['建立案件：customerName（要是客戶管理裡已有的公司名稱，一字不差）、softwareName（getSoftware 的清單）、testObject（檢測物）、productApplication（應用）必填；requirementDetails、salesperson、fae、urgency（高 / 中 / 低）、endCustomerName、projectContact、contactPhone 選填。回傳新的 caseId', { customerName: '甲公司', softwareName: 'CetusVision', testObject: 'PCB', productApplication: '外觀檢測', requirementDetails: '檢測刮傷、髒汙，速度 1 片 / 秒', salesperson: '王小明', urgency: '中' }],
  getCases: ['查案件：status（例如 評估中 / 已結案）、keyword（比對案件編號、客戶、檢測物、需求）、companyName（只看這家客戶）都可省略', { keyword: 'PCB', companyName: '甲公司' }],
  getCase: ['讀一個案件的完整資料，含 CCD 需求與相關公司：caseId', { caseId: 'C2026-015' }],
  getCasesPageData: ['一次拿案件、客戶、人員、軟體清單（資料量大，查特定案件請用 getCases）', {}],
  getSoftware: ['軟體名稱清單（createCase 的 softwareName 從這裡選）', {}],
  addSoftware: ['新增軟體名稱：name', { name: 'CetusVision Pro' }],
  deleteSoftware: ['刪除軟體名稱（系統管理員）：rowIndex', { rowIndex: 5 }],
  updateCase: ['修改案件：caseId ＋ fields（欄位用英文：Status、RequirementDetails、Salesperson、FAE、Urgency、TestObject、ProductApplication…，只送要改的）；ccdRequirements、relatedCompanies 有帶就整批覆蓋', { caseId: 'C2026-015', fields: { Status: '評估中', Urgency: '高' } }],
  deleteCase: ['刪除案件（刪除等級）：caseId', { caseId: 'C2026-015' }],
  renameCase: ['修改案件編號（各分頁的關聯一起改）：caseId → newCaseId', { caseId: 'C2026-015', newCaseId: 'C2026-015A' }],
  closeCase: ['結案：result = won（完成訂單：amount 成交金額，或 items = [{ name, quantity, unitPrice }] 自動加總）/ cancelled（取消）；note 備註。會把客戶標成已交易並記一筆聯繫紀錄', { caseId: 'C2026-015', result: 'won', amount: 350000, note: '首批 2 台' }],
  uploadCaseAttachment: ['上傳案件附件：caseId、filename、mimeType、base64（檔案內容 base64，不含 data: 開頭）', { caseId: 'C2026-015', filename: '樣品照.jpg', mimeType: 'image/jpeg', base64: '/9j/4AAQ…' }],
  deleteCaseAttachment: ['刪除案件附件（刪除等級）：caseId、fileId（getCase 回傳的附件 id）', { caseId: 'C2026-015', fileId: '1AbC…' }],
  getCaseImages: ['讀案件附件裡的圖片（base64）：caseId', { caseId: 'C2026-015' }],
  generateRequirementDoc: ['產生需求單檔案：caseId、format（html / pdf / docx），回傳檔案連結', { caseId: 'C2026-015', format: 'pdf' }],
  generateEvaluationDoc: ['產生評估單：caseId、evaluationData（評估報告頁產生的評估內容物件）、format（html / pdf / docx）。內容格式複雜，建議在網站「評估報告」頁製作', { caseId: 'C2026-015', evaluationData: '（評估報告頁的評估內容物件）', format: 'pdf' }],
  generateQuoteDoc: ['產生報價單：customerName、quoteType（客戶類型）、items = [{ name, quantity, unitPrice, subtotal }]、total（總計文字）、format（html / pdf / docx）', { customerName: '甲公司', quoteType: '一般使用者', items: [{ name: 'AOI 檢測機', quantity: 1, unitPrice: 350000, subtotal: 350000 }], total: '350,000', format: 'pdf' }],

  // ---- 人員、個人工作區 ----
  getStaff: ['業務 / FAE 人員清單：role（業務 / FAE）可省略', { role: '業務' }],
  addStaff: ['新增人員（系統管理員）：name、role（業務 / FAE）', { name: '王小明', role: '業務' }],
  updateStaff: ['修改人員（系統管理員）：rowIndex ＋ fields（Name、Role）', { rowIndex: 3, fields: { Role: 'FAE' } }],
  deleteStaff: ['刪除人員（系統管理員）：rowIndex', { rowIndex: 3 }],
  getFavorites: ['我的常用型號', {}],
  toggleFavorite: ['加入 / 移除常用型號（已經有就移除）：internalModel', { internalModel: 'TL-0.5X-110' }],
  getShortcuts: ['我的首頁常用網站', {}],
  saveShortcuts: ['整批覆蓋我的常用網站：shortcuts = [{ Title, Url, OpenOnStart }]（沒列到的會被刪掉，先 getShortcuts 讀出來再改）', { shortcuts: [{ Title: '公司官網', Url: 'https://www.cetus.tw', OpenOnStart: false }] }],
  getMemos: ['備忘錄（自己的＋分享給我的），每筆有 RowIndex', {}],
  addMemo: ['新增備忘錄：title、content；shareMode = self（只有自己，預設）/ users（指定帳號）/ groups（指定群組）/ all（所有人），users / groups 時 shareWith = 帳號或群組陣列（getShareTargets 拿）', { title: '週五前寄報價', content: '甲公司 2 台', shareMode: 'self' }],
  updateMemo: ['修改備忘錄（只有建立者）：rowIndex（getMemos 拿）＋ fields（Title、Content、ShareMode、ShareWith）', { rowIndex: 5, fields: { Content: '已寄出' } }],
  deleteMemo: ['刪除備忘錄（只有建立者）：rowIndex', { rowIndex: 5 }],
  getCalendarEvents: ['讀部署帳號的 Google 日曆（選用功能）：days 往後幾天', { days: 7 }],
  calGetEvents: ['讀系統行事曆：from、to（yyyy-MM-dd）、scope = mine（自己的）/ shared（分享給我的）/ all', { from: '2026-12-01', to: '2026-12-31', scope: 'all' }],
  calSaveEvent: ['新增 / 修改行程：title、startDate（yyyy-MM-dd）必填；startTime / endTime（HH:mm，沒給 = 整天）、endDate、allDay、location、notes、shareMode、shareWith（同 addMemo）。修改時帶 id', { title: '拜訪甲公司', startDate: '2026-12-24', startTime: '14:00', endTime: '15:30', location: '新竹', notes: '帶樣品', shareMode: 'self' }],
  calDeleteEvent: ['刪除自己的行程：id（calGetEvents 回傳的）', { id: 31 }],
  todoGet: ['工作清單：scope = mine / shared / all；status = open（未完成）/ done / all', { scope: 'mine', status: 'open' }],
  todoSave: ['新增 / 修改工作：title 必填；notes、dueDate（yyyy-MM-dd）、priority（高 / 中 / 低）、shareMode、shareWith；修改時帶 id', { title: '整理報價', dueDate: '2026-12-26', priority: '高', notes: '甲公司' }],
  todoSetStatus: ['改工作狀態：id、status = todo / doing / done', { id: 12, status: 'done' }],
  todoDelete: ['刪除自己的工作：id', { id: 12 }],
  getShareTargets: ['可以分享的帳號與群組（shareWith 用）', {}],
  groupGetAll: ['群組清單（系統管理員）', {}],
  groupSave: ['新增 / 修改群組（系統管理員）：name、members（帳號陣列）；修改時帶 id', { name: '業務部', members: ['amy', 'ben'] }],
  groupDelete: ['刪除群組（系統管理員）：id', { id: 2 }],
  wsGetSettings: ['行事曆設定（系統管理員）', {}],
  wsSaveSettings: ['Google 日曆同步開關（系統管理員）：googleCalSync = true / false', { googleCalSync: true }],

  // ---- 客戶與聯繫紀錄 ----
  getCustomers: ['全部客戶。每筆有 RowIndex（修改時用）、CompanyName、Contact、Phone、Email、Category、CustomerType、Level（1～8 級）、NextFollowUpDate、Tags…', {}],
  addCustomer: ['新增客戶：companyName 必填；contact、phone、email、companyPhone、taxId、address、website、category（AOI同業資料 / 器材原廠 / 機構合作設備商 / 一般客戶）、customerType（設備商 / 一般使用者）、level、tags、notes、nextFollowUpDate（yyyy-MM-dd）、nextFollowUpNote 選填。新增前建議先用 prospectLookup 比對開發名單', { companyName: '甲公司', contact: '陳經理', phone: '03-1234567', email: 'chen@a.com', category: '一般客戶', customerType: '一般使用者', nextFollowUpDate: '2026-12-30', notes: '展覽認識' }],
  updateCustomer: ['修改客戶：rowIndex ＋ companyName（確認是同一家，對不上會拒絕）＋ fields（欄位用英文：Contact、Phone、Email、Category、CustomerType、Level、Tags、Notes、NextFollowUpDate…）。會自動記一筆修改紀錄；logSummary 可以補一句原因', { rowIndex: 12, companyName: '甲公司', fields: { Phone: '03-7654321' }, logSummary: '客戶換電話' }],
  saveFollowUp: ['記一次追蹤並改下次追蹤日：rowIndex、companyName（確認用）、log = { method（電話 / Email / 拜訪 / LINE…）, summary }、fields = { NextFollowUpDate, NextFollowUpNote }；caseId 選填', { rowIndex: 12, companyName: '甲公司', fields: { NextFollowUpDate: '2026-12-24', NextFollowUpNote: '寄報價' }, log: { method: '電話', summary: '確認規格，下週寄報價' } }],
  deleteCustomer: ['刪除客戶（刪除等級）：rowIndex、companyName（確認用）；有案件時要 force = true', { rowIndex: 12, companyName: '甲公司' }],
  customerLevel: ['查一間客戶目前的等級（1～8）與類型：companyName', { companyName: '甲公司' }],
  levelSummary: ['客戶分級統計（各等級幾家）', {}],
  getCustomerContacts: ['客戶的其他聯絡窗口：companyName', { companyName: '甲公司' }],
  addCustomerContact: ['新增聯絡窗口：companyName、contactName 必填；phone、email、title（職稱）、notes', { companyName: '甲公司', contactName: '林工程師', phone: '0912-345678', email: 'lin@a.com', title: '製程工程師' }],
  updateCustomerContact: ['修改聯絡窗口：rowIndex ＋ fields（ContactName、Phone、Email、Title、Notes）＋ expect（原本的 { CompanyName, ContactName }，確認是同一筆）', { rowIndex: 7, fields: { Phone: '0922-000111' }, expect: { CompanyName: '甲公司', ContactName: '林工程師' } }],
  deleteCustomerContact: ['刪除聯絡窗口（刪除等級）：rowIndex ＋ expect（同上）', { rowIndex: 7, expect: { CompanyName: '甲公司', ContactName: '林工程師' } }],
  addContactLog: ['新增聯繫紀錄（不改追蹤日；要改用 saveFollowUp）：companyName、method、summary 必填；contact、salesperson、caseId 選填', { companyName: '甲公司', method: '電話', summary: '詢問交期', contact: '陳經理' }],
  getContactLogs: ['聯繫紀錄（新的在前）：date（yyyy-MM-dd，只看這天）、companyName（只看這家）都可省略', { companyName: '甲公司' }],
  updateContactLog: ['修改聯繫紀錄：rowIndex ＋ fields（Contact、Method、Summary、CaseID）＋ expect（原本的 { CompanyName, Date }）', { rowIndex: 30, fields: { Summary: '詢問交期與價格' }, expect: { CompanyName: '甲公司', Date: '2026-12-20' } }],
  deleteContactLog: ['刪除聯繫紀錄（刪除等級）：rowIndex ＋ expect（同上）', { rowIndex: 30, expect: { CompanyName: '甲公司', Date: '2026-12-20' } }],

  // ---- BOT 設定：客服機器人、員工助理、知識庫 ----
  bot: ['機器人伺服器專用（用 Bot 金鑰，不是 API 金鑰）'],
  botGetSettings: ['BOT 設定全部內容（客服、一般、搜尋、小機器人、通知）', {}],
  botSaveSettings: ['儲存 BOT 設定：cs（客服）、general、search、robot（官網小機器人）、notify、groundCheck，各是一個物件，有帶的那區整區覆蓋——一定要先 botGetSettings 讀出來、只改要改的欄位，再把整區原樣送回（欄位名稱照讀出來的）', { cs: '（botGetSettings 回傳的 cs 整個物件，改好後送回）' }],
  botSaveAi: ['儲存 AI 模型清單（依順序備援，最多 8 組，整份覆蓋）：models = [{ name, provider（gemini / openai / claude…）, models（模型名稱陣列）, keys（[{ keep: 0 }] 沿用這組原本第 0 支金鑰，或 [{ key: "新金鑰" }]）, uses（用在哪些功能，["all"] = 整個系統） }]、maxRounds（1～12）。沒有金鑰的組會被略過。會影響全部 AI 功能，請先 botGetSettings 讀出來再改', { models: [{ name: '主要', provider: 'gemini', models: ['gemini-2.5-flash'], keys: [{ keep: 0 }], uses: ['all'] }], maxRounds: 6 }],
  botTestAi: ['用目前存的第 index 組 AI（從 0 開始）測試：每個模型 × 每支金鑰各發一句話（金鑰不會出現在回傳）', { index: 0 }],
  botRevealKey: ['看 Bot 金鑰（不開放 API 金鑰）'],
  botGenKey: ['產生 Bot 金鑰（不開放 API 金鑰）'],
  botKbList: ['知識庫全部項目：ID、Type（faq 常見問答 / doc 文件段落）、Title、Question、Content、BigCategory、Topic、Audience（cs 對外客服 / staff 員工助理）、IsActive、Source', {}],
  botKbSave: ['新增 / 修改一筆知識（直接生效，不經投稿核准；一般請用 kbSubmit 投稿）：type = faq（question ＋ content 回答）/ doc（title ＋ content）；bigCategory、topic、tags、audience（["staff"] 或 ["cs","staff"]）、isActive、images = [{ id: 上傳圖片回傳的 id, caption: 圖片說明（60 字內，機器人靠它判斷何時傳圖）}]，最多 6 張，id 不對的會被丟掉；修改時帶 id（沒帶 images 就不動原本的圖）', { type: 'faq', question: '遠心鏡頭的工作距離多少？', content: '依型號 65～110mm…', bigCategory: '鏡頭', topic: '遠心鏡頭', audience: ['staff'], isActive: true }],
  botKbImport: ['一次匯入多段文件（直接生效）：rows = [{ title, content, source, tags }]，bigCategory、topic、audience 套用到全部', { rows: [{ title: '倍率', content: '…', source: '遠心鏡頭手冊' }], bigCategory: '鏡頭', topic: '遠心鏡頭', audience: ['staff'] }],
  botKbDelete: ['刪除知識庫項目（刪除等級）：ids = ID 陣列；或 source = 整份文件（同一個來源名稱的全部段落）', { ids: [101, 102] }],
  botKbSetAudience: ['批次設定知識「誰看得到」：ids、audience（["cs"] 對外客服 / ["staff"] 員工助理 / 兩個都要）。待審核投稿的段落只有系統管理員能改', { ids: [101, 102], audience: ['staff'] }],
  botKbDocSave: ['儲存一份文件（新增或整份重建，直接生效）：title、chunks = [{ title(小標), content }]；key = 既有文件代號（編輯時帶，舊段落整份換掉）；bigCategory、topic、tags、audience、isActive、images = [{ id: 上傳圖片回傳的 id, caption: 圖片說明（60 字內，機器人靠它判斷何時傳圖）}]，最多 6 張，id 不對的會被丟掉（掛在每一段上）', { title: '遠心鏡頭選型', chunks: [{ title: '倍率', content: '…' }, { title: '工作距離', content: '…' }], bigCategory: '鏡頭', topic: '遠心鏡頭', audience: ['staff'] }],
  botKbAiSplit: ['讓 AI 把長文切段（不改原文，不寫入）：text、target（每段大約幾字）；profile 用哪組 AI（空白 = 系統那組）、model 指定模型。回傳 chunks = [{ text, title }]，再用 botKbDocSave 或 kbSubmit 存', { text: '（整份文件文字）', target: 500 }],
  botConversations: ['客服機器人的對話列表：依客人分組，每位有 userId、來源（LINE / 網站）、最後一句、時間、是否小編接手中', {}],
  botThread: ['一位客人的完整對話：userId（botConversations 拿）', { userId: '（botConversations 的 userId）' }],
  botHumanReply: ['小編在後台回覆網站訪客（存成真人訊息，訪客視窗會看到；LINE 客人不能用，要到 LINE 官方帳號後台回）：userId、text。送出前請先讓使用者確認內容', { userId: '（botConversations 的 userId）', text: '您好，我是業務小王，稍後寄型錄給您' }],
  botResume: ['小編接手結束，恢復機器人回覆這位客人：userId', { userId: '（botConversations 的 userId）' }],
  botTestToken: ['後台「測試聊天」用的 5 分鐘權杖（網站內部用）', {}],
  botCsTest: ['測試對外客服（任何登入帳號都能用，回答跟官網客人看到的一樣：只用對外〔audience 含 cs〕的知識；不通知同事、不留對話紀錄）：text = 客人會問的問題（1000 字內）；reset = true 清掉測試對話重來。回傳 reply（客服的回答）、choices（建議選項）、handoff（這句會轉給專人時有值，測試不會真的通知）。投稿要等系統管理員核准才會被用到；只給員工助理〔["staff"]〕的知識客服不會用，請改用 botAssist 測', { text: '遠心鏡頭 0.5X 的工作距離是多少？' }],
  botClear: ['清除對話資料（系統管理員；刪除等級）：options = { messages（對話紀錄）, history（短期記憶）, pauses（接手中全部恢復）, memos（首頁通知）, target（只清某位客人的 userId） }；dryRun = true 只統計不刪', { options: { history: true }, dryRun: true }],
  botCsPreview: ['預覽客服機器人「現在實際看得到」的資料：各來源筆數、產品範例，以及永遠看不到的內部資料', {}],
  botKbEmbed: ['為還沒有向量的知識庫項目算向量（每次最多 40 筆）：重複呼叫直到回傳 done；force = true 全部重算（照回傳的 offset 分批）', { force: false }],
  botKbImageUpload: ['上傳一張知識庫圖片（先縮到 1600px 以內，上限 8MB）：filename、mimeType（image/jpeg、image/png、image/webp、image/gif）、base64（不含 data: 前綴）。存到 Google 雲端硬碟「AOI機器人圖片」資料夾，回傳 { id, name }：組成 { id, caption } 放進 botKbSave／botKbDocSave 的 images', { filename: '架構圖.png', mimeType: 'image/png', base64: 'iVBORw0…' }],
  botLeads: ['客人在客服機器人留下的聯繫資料（姓名、公司、電話、Email、需求）', {}],
  botLeadDelete: ['刪除聯繫名單（刪除等級）：ids', { ids: [5] }],
  botAlerts: ['待回覆提醒（客人要找真人、留了聯繫資料、機器人答不出來…），每筆有 type、id', {}],
  botAlertAck: ['標記提醒已處理：type、id（照 botAlerts 回傳的）', { type: 'csHandoff', id: '（botConversations 的 userId）' }],
  botSendForm: ['發表單給網站訪客填：userId、kind = lead（基本資料）/ camera（找相機）/ lens（找鏡頭）', { userId: '（botConversations 的 userId）', kind: 'lead' }],
  botVisits: ['網站流量：每天訪客數 / 瀏覽次數 / 平均停留、最常瀏覽的頁面、最近的訪問：days 看幾天', { days: 30 }],
  botTakeover: ['把某位客人轉真人（小編接手，機器人暫停回這位客人）：userId', { userId: '（botConversations 的 userId）' }],
  botNotifyTest: ['測試 LINE 通知系統管理員', {}],
  getNameCards: ['我的名片收件匣（LINE 傳名片辨識出來的）', {}],
  cardCompanies: ['名片依公司歸戶：company（只看這家）或 q（關鍵字），回傳每家公司名片上的寫法、是否已是客戶 / 開發名單', { q: '光電' }],
  cardUpdate: ['修正名片辨識錯的欄位（只改名片，不動客戶資料）：id、fields = { name, title, company, phone, companyPhone, fax, email, address, taxId, website, note }（小寫開頭）', { id: 21, fields: { company: '甲光電股份有限公司' } }],
  cardToCustomer: ['名片登入成客戶：公司還不是客戶就新增客戶，已經是客戶就新增聯絡窗口。id、company（要用的公司名稱）、category、customerType', { id: 21, company: '甲光電股份有限公司', category: '一般客戶', customerType: '一般使用者' }],
  cardToProspect: ['名片加入開發名單：id、company、customerType；公司在隱藏名單時要 unhide = true 才會恢復', { id: 21, company: '甲光電股份有限公司', customerType: '設備商' }],
  cardDelete: ['刪除一張自己的名片：id', { id: 21 }],
  botGetStaff: ['員工助理設定、成員與長期記憶', {}],
  botSaveStaff: ['儲存員工助理設定：config（整份覆蓋，一定要先 botGetStaff 讀出來，只改要改的欄位再整份送回）', { config: '（botGetStaff 回傳的設定物件，改好後送回）' }],
  botMemberSave: ['儲存員工助理成員：lineUserId 必填；status、role、perms、linkedUsername（對應的網站帳號）、note、pushDaily（每天早報）；沒帶的欄位不改', { lineUserId: 'U1234…', linkedUsername: 'amy', pushDaily: true }],
  botMemberRemove: ['移除員工助理成員（刪除等級）：lineUserId', { lineUserId: 'U1234…' }],
  botMemorySave: ['新增 / 修改員工助理的長期記憶：data = { mode（add 新增，預設 / update 修改時帶 id）, content（300 字內）, scope（user 只有自己，預設 / all 全公司，要 BOT 設定編輯權）, category, importance（1～5） }', { data: { mode: 'add', content: '甲公司偏好 Email 聯絡', scope: 'user', importance: 3 } }],
  botMemoryDelete: ['刪除員工助理的長期記憶（刪除等級）：ids', { ids: [3] }],
  botPushNow: ['馬上請機器人伺服器推播一次早報給勾選的成員（測試用）', {}],
  botAssistInfo: ['網站智能助理的狀態', {}],
  botAssist: ['問員工助理（用你的帳號權限、先查公司知識庫再回答，可以請它附資料來源）：text = 問題；它提議寫入時，回傳會要求確認，同意就再送一次 confirm = true；reset = true 清掉對話重來', { text: '遠心鏡頭 0.5X 的工作距離是多少？請附資料來源' }],

  // ---- 文案製作 ----
  copyGetData: ['文案製作全部資料（文案、素材、風格、模型）', {}],
  copySavePost: ['儲存一篇文案：post = { platform, topic, content, tone, marketing（行銷目標）, event（活動資訊）, keywords, note, status, scheduled }；修改時帶 id', { post: { platform: 'FB', topic: '新品上市', content: '…', tone: '親切' } }],
  copySetLiked: ['標記喜歡的文案（AI 會學這種風格）：id、liked', { id: 9, liked: true }],
  copyDeletePost: ['刪除文案（刪除等級）：id', { id: 9 }],
  copyGenerate: ['把組好的提示詞送給系統的 AI 產生文案：prompt。回傳文字與用到的模型', { prompt: '幫我寫一篇 FB 貼文，主題：…' }],
  copySaveLib: ['儲存素材：item = { kind（prompt 人設 / style 風格 / ending 結尾）, name, text（內容）, platform, enabled }；修改時帶 id', { item: { kind: 'ending', name: '官網結尾', text: '更多資訊請洽…', enabled: true } }],
  copyToggleLib: ['啟用 / 停用素材：id、enabled', { id: 4, enabled: false }],
  copyDeleteLib: ['刪除素材（刪除等級）：id', { id: 4 }],
  copyImport: ['匯入發文助手的檔案：json = settings.json 或 data.json 的內容（字串）', { json: '{"prompts":[]}' }],
  copySaveStyle: ['AI 學習風格設定：profile（風格指南文字）、enabled', { profile: '口語、短句、多用條列', enabled: true }],
  copySaveModels: ['文案專用 AI 模型清單：models（格式同 botSaveAi）', { models: [] }],
  copyTestModel: ['測試文案專用的第 index 組 AI', { index: 0 }],

  // ---- 開發名單 ----
  prospectStatus: ['開發名單庫狀態：總筆數、開發狀態選項、產業分類、上次匯入', {}],
  prospectQuery: ['查開發名單（分頁）：q 關鍵字（空白分隔，最多 6 個）、stages（開發狀態陣列：未處理 / 開發中 / 已聯絡 / 有興趣 / 無意願 / 已轉客戶…）、sources（來源）、cities（縣市）、tags（自訂分類）、ptypes（D 設備商 / U 一般使用者 / N 未分類）、has（要有的聯絡方式：P 電話 E Email W 網站，可組合如 "EW"）、assigned（me 我負責的 / none 沒人負責）、follow（due 該追蹤了 / planned 已排定 / none 沒排）、hidden（only 只看隱藏的）、page（從 1 開始）、size（10～100，預設 30）。每筆有 Key（之後修改、寄信用）、Name、Phone、Email、Website、Stage、Type…；facets 是各篩選條件的筆數', { q: '自動化', stages: ['未處理'], cities: ['新竹市'], has: 'E', page: 1, size: 50 }],
  prospectExport: ['匯出符合篩選的開發名單（最多 5000 筆，篩選參數同 prospectQuery，不分頁）', { stages: ['有興趣'] }],
  prospectUpdate: ['修改一筆開發名單：key（prospectQuery 的 Key）＋ fields，可改的欄位：Stage、Notes、Website、Phone、Email、Contact、Contacts、Tags、NextFollowUp（yyyy-MM-dd）、Type（設備商 / 一般使用者）、AssignedTo、Optout（拒絕聯絡）', { key: '（prospectQuery 的 Key）', fields: { Stage: '已聯絡', NextFollowUp: '2026-12-28', Notes: '對方要型錄' } }],
  prospectBulk: ['一次改很多筆：keys（Key 陣列，最多 3000）或 filter（篩選條件，同 prospectQuery，改符合的全部）；set = { Stage, AssignedTo（帳號，"me" = 自己）, Optout, Hidden, Type, TagsAdd, TagsRemove }', { keys: ['（Key1）', '（Key2）'], set: { Stage: '開發中', TagsAdd: ['2026 展覽'] } }],
  prospectImport: ['匯入開發名單：source 必填（來源名稱，例如「2026 自動化展」）；rows = [{ Name（必填）, TaxId, Address, Phone, Email, Website, Contact, Products, Category, Type（設備商 / 一般使用者）, Notes }]，一次最多 3000 筆。只新增，已存在的只補空白欄位、不覆蓋；tags 套用到全部。匯入前請先 prospectImportCheck', { source: '2026 自動化展', tags: '展覽', rows: [{ Name: '甲公司', Website: 'https://a.com', Phone: '02-1234-5678', Email: 'info@a.com', Type: '設備商' }] }],
  prospectImportCheck: ['匯入前檢查，不寫入：rows（同 prospectImport）。回傳每筆是 新的 / 已在名單 / 已是客戶 / 這批重複，比對統編、名稱與官網網域', { rows: [{ Name: '甲公司', Website: 'https://a.com' }] }],
  prospectEnrichPlan: ['規劃要上網補資料的公司：keys 或 filter；onlyNew（預設 true 只查還沒查過的）、limit。回傳要查的清單，再分批送 prospectEnrich', { filter: { stages: ['未處理'] }, onlyNew: true, limit: 30 }],
  prospectEnrich: ['實際上網查一小批公司的官網、電話、Email（每次 3 家左右）：items = prospectEnrichPlan 回傳的項目；沒處理完的在 remaining，再送一次', { items: [{ key: '（Key）', row: 25, name: '甲公司' }] }],
  prospectLogs: ['一家公司的開發聯繫紀錄（新的在前）：key', { key: '（Key）' }],
  prospectLogAdd: ['新增一筆開發聯繫紀錄：key、method（電話 / Email / 拜訪 / LINE / 展覽 / 其他）、content 必填；nextFollowUp（yyyy-MM-dd）、stage 有給才改。還沒負責業務的話，記錄的人自動成為負責人', { key: '（Key）', method: '電話', content: '總機轉採購，請寄型錄', nextFollowUp: '2026-12-30', stage: '已聯絡' }],
  workAgenda: ['今日工作：要追蹤的開發名單、客戶追蹤、聯繫紀錄。days = 0（今天與逾期，預設）/ 7（7 天內）/ "all"；reportDate（yyyy-MM-dd）看那天的工作日報', { days: 0 }],
  prospectClear: ['清空整個開發名單庫（系統管理員；不開放 API 金鑰）'],
  prospectMailCfg: ['開發信寄信設定（寄件人、簽名、附件清單、每日上限）', {}],
  prospectMailCfgSave: ['修改開發信寄信設定（系統管理員）：cfg（整份，一定要先 prospectMailCfg 讀出來，只改要改的欄位再整份送回）', { cfg: '（prospectMailCfg 回傳的設定物件，改好後送回）' }],
  prospectMailPreview: ['預覽一家的開發信（不寄）：key；regen = true 用 AI 重寫、extra 額外交代、tpl 指定款式', { key: '（Key）', regen: false }],
  prospectMailSend: ['寄一家的開發信：key、to、subject、body；attachKey 附件（auto 依類型 / none / 附件代號）；draftOnly = true 只存 Gmail 草稿；test = true 寄測試信給自己（testTo 指定收件人）。寄信前請先讓使用者確認', { key: '（Key）', to: 'info@a.com', subject: 'AOI 自動光學檢測方案介紹', body: '…', attachKey: 'auto', draftOnly: true }],
  prospectMailBulk: ['批次寄開發信（每家寄自己存好的主旨與內容）：keys（最多 100 家）、attachKey（auto 依類型自動帶附件 / none / 附件代號）。一定先用 dryRun = true 統計（可寄、已寄過、拒絕聯絡、沒信箱、沒信件內容各幾家）給使用者確認，再拿掉 dryRun 寄；resend = true 才會重寄已寄過的（第二階段重寄：只寄給開發狀態還是未處理 / 開發中的，已聯絡、有興趣、無意願等已經往後走的一律略過）', { keys: ['（Key1）', '（Key2）'], attachKey: 'auto', dryRun: true }],
  prospectMailRewrite: ['用 AI 重寫開發信並存起來（不寄）：keys、extra（這次額外交代）、tpl（款式）；plan = true 先回傳會重寫哪些', { keys: ['（Key1）'], extra: '主旨加上「AOI」', plan: true }],
  prospectToCustomer: ['開發名單轉客戶：key；category、customerType、level 選填。客戶管理還沒有這家就新增，已經有就只標記已轉客戶', { key: '（Key）', category: '一般客戶', customerType: '一般使用者' }],
  prospectDelete: ['刪除開發名單（刪除等級，連同聯繫紀錄）：keys，或 all = true ＋ filter 刪除符合篩選的全部。不想再出現請改用 prospectBulk 的 Hidden', { keys: ['（Key1）'] }],
  prospectLookup: ['新增客戶前比對：開發名單（含隱藏）裡有沒有這家：name 或 taxId', { name: '甲公司' }],
  prospectRename: ['改來源或分類名稱：field = Source（來源）或 Tags（自訂分類）、from → to（分類改成空白 = 移除）', { field: 'Source', from: '展覽', to: '2026 自動化展' }],
  prospectMailSamples: ['業務改過的開發信範例（AI 會學）', {}],
  prospectMailSampleDelete: ['刪掉不想讓 AI 學的範例：id', { id: 3 }],
  claudeApi: ['本機 / 雲端 Claude 專用（用 Claude 專用金鑰，不是 API 金鑰）'],

  // ---- 案件進度與草稿 ----
  caseNotesGet: ['案件的進度紀錄、目前狀況、草稿：caseId', { caseId: 'C2026-015' }],
  caseProgressAdd: ['新增案件進度：caseId；equipment（設備商那邊的進度）、customer（客戶那邊）、software（軟體）至少填一項；summarize = true 順便用 AI 更新目前狀況', { caseId: 'C2026-015', customer: '客戶確認樣品結果 OK', summarize: true }],
  caseSummaryRefresh: ['用 AI 重新整理案件目前狀況：caseId', { caseId: 'C2026-015' }],
  caseDraft: ['依案件狀況寫訊息草稿（不會送出）：caseId、target = equipment（給設備商）/ customer（給客戶）、format = line / email、request（要寫什麼）', { caseId: 'C2026-015', target: 'customer', format: 'email', request: '通知樣品測試結果並約下次會議' }],

  // ---- 雲端工作 ----
  cloudJobs: ['雲端工作清單與狀態', {}],
  cloudJobStart: ['送出雲端工作：kind = prospect（撈潛在客戶：params = { type 設備商 / 一般使用者, keyword, region, count 1～30, extra }）/ price（讀價格信：params = { since yyyy-MM-dd }）', { kind: 'prospect', params: { type: '設備商', keyword: '自動化設備', region: '桃園', count: 10 } }],
  cloudCfgSave: ['雲端觸發設定（系統管理員；不開放 API 金鑰）'],
  cloudPrices: ['雲端讀到、待確認的價格', {}],
  cloudPriceConfirm: ['確認寫入待確認價格：ids；categories = { id: 產品分類 } 新產品要用的分類', { ids: [4, 5], categories: { 4: '鏡頭' } }],
  cloudPriceSkip: ['略過待確認價格：ids', { ids: [6] }],

  // ---- 知識投稿 ----
  kbApi: ['知識投稿專用（用投稿金鑰 kt_，只能新增）'],
  kbBindCode: ['產生投稿綁定碼（LINE／外部工具綁定投稿用；不開放 API 金鑰）'],
  kbUnbind: ['解除投稿綁定（不開放 API 金鑰）'],
  kbTrainInfo: ['投稿頁資料：我的投稿（狀態：待審核 / 已生效 / 退回）、管理員預設', {}],
  kbExtract: ['把檔案轉成文字（不投稿，讓你先檢查）：fileBase64、fileName、mimeType（PDF、Word、文字檔）', { fileBase64: 'JVBERi0…', fileName: '手冊.pdf', mimeType: 'application/pdf' }],
  kbAiSplit: ['讓 AI 切段（不寫入）：text、target（每段大約幾字）', { text: '（整份文字）', target: 500 }],
  kbImageUpload: ['投稿用圖片上傳（每張圖呼叫一次，要先於 kbSubmit）：filename、mimeType（image/jpeg、image/png、image/webp、image/gif）、base64（圖片原檔的 base64，不含 data:image/…;base64, 前綴；先縮到 1600px 以內，上限 8MB）。圖片存到公司 Google 雲端硬碟「AOI機器人圖片」資料夾（知道連結的人可檢視）。回傳 { id, name }：把 id 和圖片說明組成 { id, caption } 放進 kbSubmit 的 images。系統管理員沒開放投稿附圖時回失敗', { filename: '示意圖.png', mimeType: 'image/png', base64: 'iVBORw0…' }],
  kbSubmit: ['投稿到機器人知識庫（一律等系統管理員核准才生效；成功回傳 receipt 收據碼，之後用 kbSubStatus 查審核結果）：title 必填；內容三選一：chunks = [{ title, content }]（自己切好段，最推薦）/ text（整份文字，系統切段）/ fileBase64 ＋ fileName ＋ mimeType；audience = ["staff"]（員工助理，內部資料）或 ["cs","staff"]（對外客服也能用）；bigCategory、topic（先用 botKbList 看既有名稱沿用）、tags（字串，多個用逗號分隔，200 字內）、notes（備註，300 字內）；images = [{ id: 上傳圖片回傳的 id, caption: 圖片說明（60 字內，機器人靠它判斷何時傳圖）}]，最多 6 張，id 不對的會被丟掉（圖片先用 kbImageUpload 一張一張上傳拿 id；文件型的投稿，圖片會掛在每一段上）', { title: '遠心鏡頭選型 FAQ', audience: ['staff'], bigCategory: '鏡頭', topic: '遠心鏡頭', tags: '遠心鏡頭,選型', chunks: [{ title: '倍率', content: '…' }, { title: '工作距離', content: '…' }], images: [{ id: '（kbImageUpload 回傳的 id）', caption: '遠心鏡頭工作距離示意圖' }] }],
  kbSubChunks: ['看一份投稿切成哪些段、各段被客服引用過幾次：id（kbTrainInfo 的投稿編號）', { id: 15 }],
  kbSubStatus: ['用收據碼查投稿審核結果（kbSubmit 成功時回傳 receipt，例如 KS-1A2B3C4D5E6F，請存起來）：receipt = 一組，或 receipts = 收據碼陣列（最多 50）。每組回 found、status（pending 待審核 / active 生效中 / rejected 已退回 / off 已停用 / deleted 已刪除 / error 失敗）、statusText、reviewed（系統管理員處理過了）、approved（生效中，機器人查得到）、reviewedAt、note（退回或失敗原因）。只查得到自己的投稿；查不到或不是自己的回 found = false', { receipts: ['KS-1A2B3C4D5E6F', 'KS-7A8B9C0D1E2F'] }],
  kbSubAdmin: ['投稿管理清單（BOT 設定權限）', {}],
  kbSubReview: ['審核投稿：id、act = approve 通過 / on 重新啟用 / off 停用 / reject 退回（段落刪掉，note 寫原因）/ audience 改給誰用（帶 audience）。通過、啟用、改對象只有系統管理員', { id: 15, act: 'reject', note: '內容重複' }],
  kbTrainCfgSave: ['投稿頁預設（BOT 設定權限）：codeDays、chunkSize、splitMode、bigCategory、allowAi、allowImages、defaultAudience（審核一律開啟，不能關）', { chunkSize: 500, defaultAudience: ['staff'] }],
  kbSubDelete: ['整份刪除投稿（連段落與向量；只有系統管理員）：id', { id: 15 }],

  // ---- API 金鑰、發文管理、案例分享 ----
  apiKeyInfo: ['我的 API 金鑰狀態（末 4 碼、範圍、最後使用時間）、API 網址、帳號的 API 權限', {}],
  apiKeyCreate: ['產生 / 換新我的 API 金鑰（只能登入網站操作）'],
  apiKeyRevoke: ['停用 API 金鑰（只能登入網站操作）'],
  apiCatalog: ['AI 第一步先呼叫：回傳呼叫說明（guide）與全部動作，每個有 desc（做什麼、參數怎麼填）、example（參數範例）、allowed（這把金鑰能不能用）、why（不能用的原因）。onlyAllowed = true 只回能用的', { onlyAllowed: true }],
  apiAccessSave: ['系統管理員設定某個帳號的 API 權限（不開放 API 金鑰）'],
  getApiLogs: ['API 紀錄：誰、什麼時間、用 API 做了什麼、帶了哪些資料、結果（系統管理員看全部帳號，其他人只看自己）：from / to（yyyy-MM-dd）、username、result（成功 / 失敗 / 被擋下）、level、keyword、limit', { from: '2026-12-01', limit: 100 }],
  clearApiLogs: ['清除 API 紀錄（系統管理員；不開放 API 金鑰）'],
  setApiLogKeep: ['API 紀錄最多保留幾筆（系統管理員；不開放 API 金鑰）'],
  postGetAll: ['我的發文管理：網站按鈕、文章、共同設定', {}],
  postBrief: ['寫文章前先呼叫：回傳 prompt（完整寫作指示：共同內容、結尾詞、SEO / GEO / AEO 規則、還沒內容的預計主題清單、回傳格式）', {}],
  postSave: ['新增 / 修改一篇文章：post = { id（修改時帶）, topic, title, content, status（idea 主題 / draft 草稿 / scheduled 已排定，要 planAt "yyyy-MM-dd HH:mm"）, sites（網站按鈕 id 陣列）, keywords, metaTitle, metaDesc, slug, geoNotes, faq: [{ q, a }], notes }。API 不能設 posted', { post: { topic: 'FAU 光纖端面檢測', title: '…', content: '…', status: 'draft' } }],
  postSaveMany: ['一次存多篇（最多 50）：posts = [post…]（格式同 postSave），每篇各自回報成功或失敗', { posts: [{ id: 12, title: '…', content: '…', status: 'scheduled', planAt: '2026-12-28 10:00', sites: [1] }] }],
  postDelete: ['刪除自己的一篇：id', { id: 12 }],
  postSiteSave: ['新增 / 修改發文網站按鈕：name、url、sort；修改時帶 id', { name: '公司部落格', url: 'https://blog.example.com/new', sort: 1 }],
  postSiteDelete: ['刪除發文網站按鈕：id', { id: 2 }],
  postCfgSave: ['發文共同設定：config = { common（每篇共同內容）, ending（結尾詞）, hashtags, seo, geo, aeo, ai }', { config: { ending: '更多資訊請洽鑫堡', hashtags: '#AOI #機器視覺' } }],
  caseShareList: ['全部案例分享', {}],
  caseShareSave: ['新增 / 修改案例：item = { title, caseId, industry, testObject, problem, solution, hardware, result, notes, status（ready 可整理進知識庫 / draft / skip） }；修改時帶 id', { item: { title: '金屬件反光刮傷', industry: '金屬加工', problem: '…', solution: '…', hardware: '5MP 相機＋同軸光', status: 'ready' } }],
  caseShareDelete: ['刪除自己的案例（知識庫裡整理過的一起刪）：id', { id: 7 }],
  caseShareUpload: ['案例附件：id、filename、mimeType、base64', { id: 7, filename: '樣品.jpg', mimeType: 'image/jpeg', base64: '/9j/4AAQ…' }],
  caseShareToRag: ['把待整理的案例整理進知識庫（BOT 設定編輯權）：ids（空白 = 全部待整理）', { ids: [7] }],
  caseShareCfgSave: ['案例整理設定：auto（每天自動整理）、useAi、audience', { auto: true, useAi: true, audience: ['staff'] }],
};

/** apiCatalog 回給 AI 的呼叫說明：AI 照這份就會用，不用使用者再解釋。 */
var API_GUIDE = {
  call: '一律 POST 到 API 網址，body 是 JSON 字串：{"action":"動作名稱","apiKey":"ak_…", …參數}。參數直接放同一層，不要包在 data 或 params 裡（除非該動作的範例就是這樣）。Content-Type 用 text/plain;charset=utf-8（避開 CORS 預檢）。Google 會先回 302 轉址，一定要跟著轉（curl -L；fetch、Python requests 預設會跟）。金鑰只能放 body 或網址參數 ?apiKey=，不能放 HTTP 標頭（Apps Script 讀不到）。',
  response: 'HTTP 狀態永遠是 200，看 body 的 success：成功是 {"success":true, …資料欄位直接放在最外層}；失敗是 {"success":false,"message":"中文原因"}。',
  example: '每個動作的 example 是參數範例（不含 action、apiKey），照著改值就能用；「（prospectQuery 的 Key）」這種括號文字代表要先用別的動作查出來的值。',
  ids: 'rowIndex / RowIndex 是試算表列號（查詢結果每筆都有），修改、刪除時帶；開發名單用 Key；案件用 caseId；客服對話用 userId；其他多半用 id。',
  formats: '日期 yyyy-MM-dd、時間 HH:mm、日期時間 yyyy-MM-dd HH:mm，台灣時間。陣列參數一定要傳 JSON 陣列。欄位名稱以範例與 desc 為準（fields 裡的欄位多半是英文大寫開頭，例如 Phone、NextFollowUpDate）。',
  errors: '「🔐」開頭 = 這個帳號的 API 權限或金鑰範圍不夠；「權限不足」= 網站權限不夠；「這個動作不開放用 API 金鑰呼叫」= 只能本人登入網站做。遇到這三種就停下來回報使用者，不要換別的動作繞過。「系統忙碌中」= 有人在寫入，等幾秒重試。「API 呼叫太頻繁了」= 等一分鐘。',
  limits: '每個帳號每分鐘 120 次、每小時 3,000 次；單次執行最多 6 分鐘，大量資料請分批（開發名單每批 2,000～3,000 筆）。每次呼叫約 1～5 秒。',
  rules: '寫入前先查現況避免重複；刪除、寄信、大量修改先列出對象與數量給使用者確認；結果不確定時先查狀態再決定要不要重試；回報做了什麼、成功幾筆、失敗原因；個資不要整批貼出來；金鑰不要寫進任何回覆或檔案。',
};

/** 全部動作名稱（核心＋各模組）。 */
function apiAllActions_() {
  var names = Object.keys(ROUTES);
  [botRoutes_, copyRoutes_, prospectRoutes_, caseNotesRoutes_, cloudRoutes_, trainRoutes_, extRoutes_].forEach(function (f) {
    if (typeof f === 'function') Object.keys(f()).forEach(function (k) { if (names.indexOf(k) < 0) names.push(k); });
  });
  return names;
}

/**
 * 全部動作與「這個帳號能不能用」＋每個動作的說明與參數範例（AI 開工前先呼叫這個，照 guide 與 example 就會用）。
 * 帳號資料只讀一次（以前每個動作各讀一次 Users 分頁，要 30 秒左右）；判斷規則跟 doPost 一樣：
 * 帳號狀態 → 綁定帳號權限時加網站權限 → 不開放 API 的動作 → 帳號 API 權限與金鑰範圍。
 * onlyAllowed = true 只回這把金鑰能用的。
 */
function handleApiCatalog(body) {
  var me = body._user.username;
  var meRow = findUserRow_(me);
  var access = body._user.viaApi ? body._user.apiAccess : apiAccessOf_(meRow);
  var scope = body._user.viaApi ? body._user.apiScope : apiScopeOf_(meRow);
  var levelText = { r: '查看', w: '新增 / 修改', d: '刪除' };
  var bound = apiBound_(access);
  var list = apiAllActions_().map(function (a) {
    var route = getRoute_(a);
    var perm = permFor_(a);
    var why = '';
    if (route && route.auth) {
      why = accountDenyReason_(a, meRow) || (bound ? permDenyReason_(a, meRow) : '');
    }
    if (!why && API_BLOCKED.indexOf(a) > -1) why = '這個動作不開放用 API 金鑰呼叫（只能本人登入網站操作）';
    if (!why && route && !route.auth) why = '不用 API 金鑰（網站或其他金鑰專用）';
    if (!why && route && route.auth) why = apiDeny_(a, access, scope);
    var doc = API_DOC[a] || [];
    var item = { action: a, desc: doc[0] || '', block: perm ? perm[0] : route && !route.auth ? '（不用登入，另有金鑰）' : 'admin', level: perm ? levelText[perm[1]] || perm[1] : '', allowed: !why };
    if (doc[1]) item.example = doc[1];
    if (why) item.why = why;
    item.login = !!(route && route.auth);
    item.apiBlocked = API_BLOCKED.indexOf(a) > -1;
    return item;
  });
  var all = list.length;
  if (body.onlyAllowed === true) list = list.filter(function (x) { return x.allowed; });
  return { success: true, username: me, guide: API_GUIDE, count: list.length, total: all, allowedCount: list.filter(function (x) { return x.allowed; }).length, actions: list, blocked: API_BLOCKED, access: access, scope: scope, levels: API_LEVELS };
}

/** 系統管理員設定某個帳號的 API 權限：access = { on, level, blocks, bind }；access = null 回到預設。關掉 = 已有的金鑰馬上不能用。 */
function handleApiAccessSave(body) {
  extEnsure_();
  var target = String(body.username || '');
  var row = findUserRowIndex_(target);
  if (row < 0) return { success: false, message: '找不到這個帳號' };
  var value = body.access === null || body.access === undefined ? '' : JSON.stringify(apiAccessClean_(body.access));
  updateRowFields(SHEET_USERS, row, { ApiAccess: value });
  var saved = findUserRow_(target);
  if (String(saved['ApiAccess'] || '') !== value) return { success: false, message: '存檔失敗：Users 分頁沒有 ApiAccess 欄位，請到 Apps Script 執行一次 setup 後再存' };
  return { success: true, access: apiAccessOf_(saved) };
}

// ------------------------------------------------------------
// 2. 發文管理（每個帳號只看得到自己的）
// ------------------------------------------------------------
function postSiteOut_(r) {
  return { id: Number(r['ID']) || 0, name: String(r['Name'] || ''), url: String(r['Url'] || ''), sort: Number(r['Sort']) || 0 };
}

function postMySites_(me) {
  return sheetToObjects(SHEET_POST_SITES).rows.filter(function (r) { return String(r['Owner']) === me; }).map(postSiteOut_).sort(function (a, b) { return a.sort - b.sort || a.id - b.id; });
}

function postOut_(r) {
  return {
    id: Number(r['ID']) || 0, status: POST_STATUS[r['Status']] ? String(r['Status']) : 'draft', topic: String(r['Topic'] || ''), title: String(r['Title'] || ''), content: String(r['Content'] || ''),
    sites: extJson_(r['Sites'], []), planAt: String(r['PlanAt'] || ''), postedAt: String(r['PostedAt'] || ''), postedUrl: String(r['PostedUrl'] || ''),
    keywords: String(r['Keywords'] || ''), metaTitle: String(r['MetaTitle'] || ''), metaDesc: String(r['MetaDesc'] || ''), slug: String(r['Slug'] || ''),
    geoNotes: String(r['GeoNotes'] || ''), faq: extJson_(r['AeoFaq'], []), notes: String(r['Notes'] || ''), source: String(r['Source'] || ''),
    createdAt: String(r['CreatedAt'] || ''), updatedAt: String(r['UpdatedAt'] || ''),
  };
}

var POST_CFG_DEFAULT = {
  common: '',
  ending: '',
  hashtags: '',
  seo: '標題放主要關鍵字；Meta 描述 80～120 字；網址代稱（slug）用英文小寫與連字號；內文段落用小標題（H2 / H3）分段。',
  geo: '開頭用 2～3 句直接回答主題（方便 AI 搜尋引擎引用）；寫出明確的數據、規格、品牌與型號；註明資料來源；同一個名詞全文用法一致。',
  aeo: '整理 3～5 個讀者最常問的問題，每題用 1～3 句直接回答（FAQ），問題用讀者會搜尋的口語寫法。',
  ai: '',
};

function postCfg_(me) {
  var row = sheetToObjects(SHEET_POST_CFG).rows.filter(function (r) { return String(r['Owner']) === me; })[0];
  var c = row ? extJson_(row['Json'], {}) : {};
  var out = {};
  Object.keys(POST_CFG_DEFAULT).forEach(function (k) { out[k] = typeof c[k] === 'string' ? c[k] : POST_CFG_DEFAULT[k]; });
  return out;
}

function handlePostGetAll(body) {
  extEnsure_();
  var me = body._user.username;
  var posts = sheetToObjects(SHEET_POSTS).rows.filter(function (r) { return String(r['Owner']) === me; }).map(postOut_);
  posts.sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
  return { success: true, sites: postMySites_(me), posts: posts, config: postCfg_(me), statuses: POST_STATUS };
}

function postCleanUrl_(v) {
  var u = String(v || '').trim();
  if (!u) return '';
  if (!/^[a-z][a-z0-9+.\-]*:/i.test(u)) u = 'https://' + u;
  if (!/^https?:\/\/[^\s]+$/i.test(u) || u.length > 500) return null;
  return u;
}

function handlePostSiteSave(body) {
  extEnsure_();
  var me = body._user.username;
  var name = botClip_(body.name, 30);
  var url = postCleanUrl_(body.url);
  if (!name) return { success: false, message: '請填網站名稱（按鈕上顯示的字）' };
  if (!url) return { success: false, message: '網址格式不對（要是 http / https 網址）' };
  return withLock_(function () {
    var id = Number(body.id) || 0;
    if (id) {
      var f = extFind_(SHEET_POST_SITES, id);
      if (!f || String(f.row['Owner']) !== me) return { success: false, message: '找不到這個網站按鈕' };
      updateRowFields(SHEET_POST_SITES, f.rowIndex, { Name: name, Url: url, Sort: Number(body.sort) || Number(f.row['Sort']) || 0 });
    } else {
      if (postMySites_(me).length >= 30) return { success: false, message: '網站按鈕最多 30 個' };
      id = extNextId_(SHEET_POST_SITES);
      appendObjectRow(SHEET_POST_SITES, { ID: id, Owner: me, Name: name, Url: url, Sort: Number(body.sort) || postMySites_(me).length + 1 });
    }
    return { success: true, id: id, sites: postMySites_(me) };
  });
}

function handlePostSiteDelete(body) {
  var me = body._user.username;
  return withLock_(function () {
    var f = extFind_(SHEET_POST_SITES, body.id);
    if (!f || String(f.row['Owner']) !== me) return { success: false, message: '找不到這個網站按鈕' };
    getSheet(SHEET_POST_SITES).deleteRow(f.rowIndex);
    return { success: true, sites: postMySites_(me) };
  });
}

function handlePostCfgSave(body) {
  extEnsure_();
  var me = body._user.username;
  var lim = { common: 3000, ending: 1000, hashtags: 300, seo: 2000, geo: 2000, aeo: 2000, ai: 3000 };
  var c = postCfg_(me);
  var inc = body.config || {};
  Object.keys(lim).forEach(function (k) {
    if (inc[k] !== undefined) c[k] = String(inc[k] == null ? '' : inc[k]).replace(/\r\n?/g, '\n').trim().slice(0, lim[k]);
  });
  return withLock_(function () {
    var rows = sheetToObjects(SHEET_POST_CFG).rows;
    var json = JSON.stringify(c);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i]['Owner']) === me) {
        updateRowFields(SHEET_POST_CFG, i + 2, { Json: json, UpdatedAt: nowStr() });
        return { success: true, config: c };
      }
    }
    appendObjectRow(SHEET_POST_CFG, { Owner: me, Json: json, UpdatedAt: nowStr() });
    return { success: true, config: c };
  });
}

/** 整理一篇的輸入（網站或 API 送來的）；不合法丟錯誤。 */
function postClean_(p, me) {
  p = p || {};
  var status = POST_STATUS[p.status] ? p.status : '';
  var topic = String(p.topic == null ? '' : p.topic).trim().slice(0, 300);
  var content = String(p.content == null ? '' : p.content).replace(/\r\n?/g, '\n').slice(0, 45000);
  var title = botClip_(p.title, 200);
  if (!topic && !title && !content.trim()) throw new Error('主題、標題、內容至少要填一個');
  var planAt = String(p.planAt || '').trim().replace('T', ' ').slice(0, 16);
  if (!status) status = content.trim() ? (planAt ? 'scheduled' : 'draft') : 'idea';
  if (planAt && !/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(planAt)) throw new Error('預計發文時間格式要是 YYYY-MM-DD HH:mm');
  if (status === 'scheduled' && !planAt) throw new Error('「已排定」要填預計發文時間');
  var postedUrl = p.postedUrl ? postCleanUrl_(p.postedUrl) : '';
  if (postedUrl === null) throw new Error('發文網址格式不對');
  var mine = {};
  postMySites_(me).forEach(function (s) { mine[s.id] = true; });
  var sites = (Array.isArray(p.sites) ? p.sites : []).map(Number).filter(function (x, i, a) { return mine[x] && a.indexOf(x) === i; });
  var faq = (Array.isArray(p.faq) ? p.faq : []).slice(0, 20).map(function (x) { return { q: botClip_(x && x.q, 200), a: String((x && x.a) || '').trim().slice(0, 1000) }; }).filter(function (x) { return x.q && x.a; });
  return {
    Status: status, Topic: topic, Title: title, Content: content, Sites: JSON.stringify(sites), PlanAt: planAt,
    PostedAt: status === 'posted' ? String(p.postedAt || '').trim().slice(0, 16) || nowStr() : '', PostedUrl: postedUrl || '',
    Keywords: botClip_(p.keywords, 300), MetaTitle: botClip_(p.metaTitle, 120), MetaDesc: botClip_(p.metaDesc, 320), Slug: botClip_(p.slug, 120).replace(/[^\w\-]/g, '').toLowerCase(),
    GeoNotes: String(p.geoNotes || '').trim().slice(0, 2000), AeoFaq: JSON.stringify(faq), Notes: String(p.notes || '').trim().slice(0, 2000),
  };
}

function postSaveOne_(p, body) {
  var me = body._user.username;
  var fields = postClean_(p, me);
  if (body._user.viaApi && fields.Status === 'posted') throw new Error('「已發文」要本人發出後在網站標記，API 不能直接設定');
  fields.UpdatedAt = nowStr();
  var id = Number(p.id) || 0;
  if (id) {
    var f = extFind_(SHEET_POSTS, id);
    if (!f || String(f.row['Owner']) !== me) throw new Error('找不到這篇（#' + id + '）');
    if (body._user.viaApi && String(f.row['Status']) === 'posted') throw new Error('這篇已經發文了，API 不能修改（#' + id + '），請本人在網站處理');
    updateRowFields(SHEET_POSTS, f.rowIndex, fields);
    return id;
  }
  id = extNextId_(SHEET_POSTS);
  appendObjectRow(SHEET_POSTS, Object.assign({ ID: id, Owner: me, Source: body._user.viaApi ? 'api' : 'manual', CreatedAt: fields.UpdatedAt }, fields));
  return id;
}

function handlePostSave(body) {
  extEnsure_();
  return withLock_(function () {
    try {
      return { success: true, id: postSaveOne_(body.post || body, body) };
    } catch (e) {
      return { success: false, message: e.message };
    }
  });
}

/** 一次存很多篇（AI 想完一批主題 / 草稿後丟進來）：最多 50 篇，每篇各自回報成功或失敗。 */
function handlePostSaveMany(body) {
  extEnsure_();
  var list = Array.isArray(body.posts) ? body.posts : [];
  if (!list.length) return { success: false, message: '沒有要存的文章' };
  if (list.length > 50) return { success: false, message: '一次最多 50 篇' };
  return withLock_(function () {
    var results = list.map(function (p, i) {
      try {
        return { i: i, ok: true, id: postSaveOne_(p, body) };
      } catch (e) {
        return { i: i, ok: false, message: e.message };
      }
    });
    return { success: true, saved: results.filter(function (r) { return r.ok; }).length, results: results };
  });
}

function handlePostDelete(body) {
  var me = body._user.username;
  return withLock_(function () {
    var f = extFind_(SHEET_POSTS, body.id);
    if (!f || String(f.row['Owner']) !== me) return { success: false, message: '找不到這篇' };
    getSheet(SHEET_POSTS).deleteRow(f.rowIndex);
    return { success: true };
  });
}

/**
 * 給 AI 的發文提示詞：共同設定（共同內容、結尾詞、SEO / GEO / AEO 規則）＋還沒有內容的預計主題＋回傳格式。
 * AI 照這份寫好之後，用 postSave / postSaveMany 傳回（帶 id = 更新那個主題）。
 */
function handlePostBrief(body) {
  extEnsure_();
  var me = body._user.username;
  var cfg = postCfg_(me);
  var sites = postMySites_(me);
  var posts = sheetToObjects(SHEET_POSTS).rows.filter(function (r) { return String(r['Owner']) === me; }).map(postOut_);
  var ideas = posts.filter(function (p) { return p.status === 'idea'; });
  var siteName = {};
  sites.forEach(function (s) { siteName[s.id] = s.name; });
  var lines = [
    '你是 ' + (body._user.displayName || me) + ' 的發文助理，幫忙寫要發到網站／社群的文章，使用繁體中文（台灣用語）。',
    '寫完後用 API（action = "postSaveMany"，或一篇一篇用 "postSave"）把文章傳回系統；要更新下面某個預計主題就帶它的 id。',
    '【每篇都要放的共同內容】\n' + (cfg.common || '（沒有）'),
    '【每篇結尾詞】\n' + (cfg.ending || '（沒有）'),
    cfg.hashtags ? '【固定標籤】\n' + cfg.hashtags : '',
    '【SEO 規則】\n' + cfg.seo,
    '【GEO 規則（讓 AI 搜尋引擎容易引用）】\n' + cfg.geo,
    '【AEO 規則（讓問答型搜尋直接拿答案）】\n' + cfg.aeo,
    cfg.ai ? '【其他要求】\n' + cfg.ai : '',
    '【發文平台】' + (sites.length ? sites.map(function (s) { return s.id + '=' + s.name; }).join('、') : '（還沒設定，sites 留空）'),
    '【預計主題（還沒有內容）】\n' + (ideas.length ? ideas.map(function (p) { return '- id ' + p.id + '：' + (p.topic || p.title) + (p.planAt ? '（預計 ' + p.planAt + '）' : '') + (p.sites.length ? '，平台：' + p.sites.map(function (x) { return siteName[x] || x; }).join('、') : '') + (p.notes ? '，備註：' + p.notes : ''); }).join('\n') : '（沒有，可以自己提出主題，status 用 "idea"）'),
    '【回傳格式】每篇：{ "id": 有就帶, "topic": 主題, "title": 標題, "content": 內文（含共同內容與結尾詞）, "status": "draft"（草稿）或 "scheduled"（要帶 planAt）或 "idea"（只有主題）, "planAt": "YYYY-MM-DD HH:mm", "sites": [平台 id], "keywords": "關鍵字, 逗號分隔", "metaTitle": "SEO 標題", "metaDesc": "Meta 描述", "slug": "english-slug", "geoNotes": "GEO 重點（摘要、引用來源、品牌／型號）", "faq": [{ "q": "問題", "a": "答案" }] }',
    '不要把 status 設成 "posted"（已發文由本人發出後在網站標記，API 會拒絕）。不可編造數據、客戶名稱或價格。',
  ].filter(function (x) { return x !== ''; });
  return { success: true, prompt: lines.join('\n\n'), config: cfg, sites: sites, ideas: ideas, statuses: POST_STATUS };
}

// ------------------------------------------------------------
// 3. 案例分享（有「案例分享」權限的人都看得到；只有建立的人或系統管理員能改 / 刪）
// ------------------------------------------------------------
var CASE_SHARE_FIELDS = { Title: 120, Industry: 60, TestObject: 120, Problem: 3000, Solution: 5000, Hardware: 1000, Result: 2000, Notes: 2000 };

function caseShareOut_(r, me, isAdmin) {
  var o = { id: Number(r['ID']) || 0, owner: String(r['Owner'] || ''), ownerName: String(r['OwnerName'] || r['Owner'] || ''), caseId: String(r['CaseID'] || ''), status: CASE_SHARE_STATUS[r['Status']] ? String(r['Status']) : 'draft', attachments: extJson_(r['Attachments'], []), createdAt: String(r['CreatedAt'] || ''), updatedAt: String(r['UpdatedAt'] || ''), ragAt: String(r['RagAt'] || '') };
  Object.keys(CASE_SHARE_FIELDS).forEach(function (k) { o[k.charAt(0).toLowerCase() + k.slice(1)] = String(r[k] || ''); });
  o.canEdit = o.owner === me || isAdmin;
  return o;
}

function caseShareCfg_() {
  var c = botCfg_('caseShare', {}) || {};
  var aud = botKbAudList_(botKbAudStore_(c.audience || ['staff']));
  return { auto: c.auto === true, useAi: c.useAi !== false, audience: aud.length ? aud : ['staff'], lastRun: String(c.lastRun || '') };
}

function handleCaseShareList(body) {
  extEnsure_();
  var me = body._user.username;
  var acc = accessFor_(body);
  var list = sheetToObjects(SHEET_CASE_SHARES).rows.map(function (r) { return caseShareOut_(r, me, acc.isAdmin); });
  list.sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); });
  return { success: true, items: list, statuses: CASE_SHARE_STATUS, config: caseShareCfg_(), canRag: acc.isAdmin || acc.blocks.bot === 'edit' };
}

function caseShareCheckEdit_(body, f) {
  if (!f) throw new Error('找不到這筆案例');
  if (String(f.row['Owner']) !== body._user.username && !accessOf_(findUserRow_(body._user.username)).isAdmin) throw new Error('只有建立的人（或系統管理員）可以修改這筆案例');
}

function handleCaseShareSave(body) {
  extEnsure_();
  var it = body.item || {};
  var fields = {};
  Object.keys(CASE_SHARE_FIELDS).forEach(function (k) {
    var v = it[k.charAt(0).toLowerCase() + k.slice(1)];
    fields[k] = String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim().slice(0, CASE_SHARE_FIELDS[k]);
  });
  if (!fields.Title && !fields.Problem && !fields.Solution) return { success: false, message: '標題、遇到的問題、解決方案至少要填一個' };
  var caseId = String(it.caseId || '').trim();
  if (caseId && !findCase(caseId)) return { success: false, message: '找不到案件「' + caseId + '」' };
  fields.CaseID = caseId;
  var status = CASE_SHARE_STATUS[it.status] ? it.status : '';
  if (status === 'rag') status = 'ready'; // 「已整理」只能由整理流程設定
  fields.UpdatedAt = nowStr();
  return withLock_(function () {
    var id = Number(body.id) || 0;
    if (id) {
      var f = extFind_(SHEET_CASE_SHARES, id);
      try {
        caseShareCheckEdit_(body, f);
      } catch (e) {
        return { success: false, message: e.message };
      }
      var old = String(f.row['Status'] || '');
      if (!status) status = old === 'draft' || old === 'skip' ? old : 'ready'; // 沒帶狀態：草稿 / 不整理維持，其他改了內容就回到待整理
      fields.Status = status;
      if ((status === 'draft' || status === 'skip') && f.row['RagKey']) {
        caseShareDropKb_(String(f.row['RagKey'])); // 不要整理了 → 知識庫裡之前整理的那份一起拿掉
        fields.RagKey = '';
        fields.RagAt = '';
      }
      updateRowFields(SHEET_CASE_SHARES, f.rowIndex, fields); // 已整理過的又改了內容 → 回到「待整理」，下次整理會更新知識庫
      return { success: true, id: id };
    }
    fields.Status = status || 'ready';
    id = extNextId_(SHEET_CASE_SHARES);
    appendObjectRow(SHEET_CASE_SHARES, Object.assign({ ID: id, Owner: body._user.username, OwnerName: body._user.displayName || body._user.username, Attachments: '[]', CreatedAt: fields.UpdatedAt }, fields));
    return { success: true, id: id };
  });
}

function handleCaseShareDelete(body) {
  return withLock_(function () {
    var f = extFind_(SHEET_CASE_SHARES, body.id);
    try {
      caseShareCheckEdit_(body, f);
    } catch (e) {
      return { success: false, message: e.message };
    }
    caseShareDropKb_(String(f.row['RagKey'] || '')); // 知識庫裡整理過的那份也一起刪
    getSheet(SHEET_CASE_SHARES).deleteRow(f.rowIndex);
    return { success: true };
  });
}

/** 刪掉某筆案例整理進知識庫的那份文件。 */
function caseShareDropKb_(key) {
  if (!key) return;
  var ids = botKbRows_().filter(function (r) { return r.FileName === key; }).map(function (r) { return r.ID; });
  if (ids.length) handleBotKbDelete({ ids: ids });
}

/** 上傳案例的附件（圖片、PDF、報告）到雲端硬碟的附件資料夾。 */
function handleCaseShareUpload(body) {
  var f = extFind_(SHEET_CASE_SHARES, body.id);
  try {
    caseShareCheckEdit_(body, f);
  } catch (e) {
    return { success: false, message: e.message };
  }
  var bytes;
  try {
    bytes = Utilities.base64Decode(String(body.base64 || ''));
  } catch (e) {
    return { success: false, message: '檔案內容格式不正確' };
  }
  if (!bytes.length) return { success: false, message: '檔案是空的' };
  if (bytes.length > 15 * 1024 * 1024) return { success: false, message: '檔案太大了（上限 15MB）' };
  var name = String(body.filename || 'file').replace(/[\\\/:*?"<>|]+/g, '_').slice(0, 100);
  var file = DriveApp.getFolderById(getOrCreateAttachmentsFolderId()).createFile(Utilities.newBlob(bytes, body.mimeType || 'application/octet-stream', name));
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // 組織政策不能分享就算了，檔案還在
  }
  var list = extJson_(f.row['Attachments'], []);
  list.push({ name: name, url: file.getUrl(), fileId: file.getId() });
  updateRowFields(SHEET_CASE_SHARES, f.rowIndex, { Attachments: JSON.stringify(list.slice(-20)), UpdatedAt: nowStr() });
  return { success: true, attachments: list.slice(-20) };
}

function handleCaseShareCfgSave(body) {
  var c = botCfg_('caseShare', {}) || {};
  if (body.auto !== undefined) c.auto = body.auto === true;
  if (body.useAi !== undefined) c.useAi = body.useAi === true;
  if (body.audience !== undefined) {
    var aud = botKbAudList_(botKbAudStore_(body.audience));
    if (!aud.length) return { success: false, message: '至少要選一個（對外客服或員工助理）' };
    c.audience = aud;
  }
  botCfgSet_('caseShare', c);
  if (c.auto) {
    try {
      var has = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'caseShareTick'; });
      if (!has) ScriptApp.newTrigger('caseShareTick').timeBased().everyDays(1).atHour(2).create();
    } catch (e) {
      // 排程建不起來（沒授權）就只能手動整理
    }
  }
  return { success: true, config: caseShareCfg_() };
}

/** 客戶名稱（客戶資料表全部、加上案件的主要 / 終端客戶）換成「某客戶」，送進知識庫前去識別化。 */
function caseShareMask_(text, caseId) {
  var names = [];
  try {
    sheetToObjects(SHEET_CUSTOMERS).rows.forEach(function (c) { names.push(String(c['CompanyName'] || '').trim()); });
  } catch (e) {
    // 沒有客戶表就只遮案件上的
  }
  var c = caseId ? findCase(caseId) : null;
  if (c) {
    names.push(String(c['CustomerName'] || '').trim(), String(c['EndCustomerName'] || '').trim());
    text = cnMaskCustomers_(text, c, caseId);
  }
  names = names.filter(function (n, i, a) { return n.length >= 2 && a.indexOf(n) === i; }).sort(function (a, b) { return b.length - a.length; });
  var esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  names.forEach(function (n) {
    text = text.replace(new RegExp(esc(n), 'gi'), '某客戶');
    var core = psCoreName_(n);
    if (core && core.length >= 2 && core !== n) text = text.replace(new RegExp(esc(core), 'gi'), '某客戶');
  });
  return text
    .split('【客戶】').join('某客戶')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '（Email）')
    .replace(/(\+?886[-\s]?|0)\d{1,3}[-\s]?\d{3,4}[-\s]?\d{3,4}/g, '（電話）')
    .replace(/(NT\$?|NTD|新?台幣|US\$|USD|\$)\s?\d[\d,]*(\.\d+)?\s*(元|萬)?|\d[\d,]*(\.\d+)?\s*(元|萬元)/gi, '（金額）');
}

function caseShareRawText_(r) {
  var parts = [
    ['案例', r['Title']], ['產業', r['Industry']], ['待測物件', r['TestObject']], ['遇到的問題', r['Problem']], ['解決方案', r['Solution']],
    ['用到的相機 / 鏡頭 / 光源 / 軟體', r['Hardware']], ['成果', r['Result']], ['補充', r['Notes']],
  ].filter(function (x) { return String(x[1] || '').trim(); });
  return parts.map(function (x) { return x[0] + '：' + String(x[1]).trim(); }).join('\n');
}

var CASE_SHARE_AI_SYSTEM = [
  '你是 AOI（自動光學檢測）公司的知識整理員，使用繁體中文（台灣用語）。',
  '把一筆業務 / FAE 的案例整理成給客服機器人與員工助理查的知識：',
  '1. 第一行寫「適用情境：」一句話說明遇到什麼情況可以參考這個案例。',
  '2. 接著用「問題」「解法」「用到的設備」「成果」「注意事項」幾段條列整理。',
  '3. 只根據提供的內容，不可編造數字、型號、客戶名稱；資料裡的「某客戶」維持原樣。',
  '只輸出整理好的內容，不要加前言。',
].join('\n');

/**
 * 把「待整理」的案例整理進知識庫：去識別化 → （開了 AI 就請 AI 整理成知識）→ 寫進 BotKnowledge（每筆案例一份文件，key = caseshare-編號）。
 * ids 有給就只整理這些；沒給就整理全部待整理的（一次最多 20 筆）。
 */
function caseShareRun_(ids, who) {
  extEnsure_();
  var cfg = caseShareCfg_();
  var want = Array.isArray(ids) && ids.length ? ids.map(Number) : null;
  var rows = sheetToObjects(SHEET_CASE_SHARES).rows.map(function (r, i) { return { rowIndex: i + 2, r: r }; }).filter(function (x) {
    var st = String(x.r['Status'] || '');
    return want ? want.indexOf(Number(x.r['ID'])) > -1 && st !== 'skip' && st !== 'draft' : st === 'ready';
  }).slice(0, 20);
  var results = [];
  rows.forEach(function (x) {
    var r = x.r;
    var id = Number(r['ID']);
    var cid = String(r['CaseID'] || '');
    var raw = caseShareMask_(caseShareRawText_(r), cid);
    var text = raw;
    var aiNote = '';
    if (cfg.useAi) {
      try {
        text = caseShareMask_(cnCallAi_(CASE_SHARE_AI_SYSTEM, raw, 3000).text, cid);
      } catch (e) {
        aiNote = 'AI 整理失敗，改用原文：' + botClip_(e.message, 100);
        text = raw;
      }
    }
    var key = 'caseshare-' + id;
    var title = '案例：' + caseShareMask_(String(r['Title'] || r['TestObject'] || '解決方案'), cid);
    var save = handleBotKbDocSave({ key: key, title: title.slice(0, 100), chunks: botChunkText_(text, 800).map(function (c) { return { content: c, overlap: 0 }; }), chunkSize: 800, bigCategory: '案例分享', topic: botClip_(r['Industry'], 60), notes: '案例 #' + id + '（' + String(r['OwnerName'] || r['Owner'] || '') + '）' + (aiNote ? '；' + aiNote : ''), audience: cfg.audience, isActive: true, uploadedBy: String(r['OwnerName'] || '') });
    if (save.success) {
      updateRowFields(SHEET_CASE_SHARES, x.rowIndex, { Status: 'rag', RagAt: nowStr(), RagKey: key });
      results.push({ id: id, ok: true, chunks: save.count, aiNote: aiNote });
    } else {
      results.push({ id: id, ok: false, message: save.message });
    }
  });
  var c = botCfg_('caseShare', {}) || {};
  c.lastRun = nowStr() + (who ? '（' + who + '）' : '');
  botCfgSet_('caseShare', c);
  return results;
}

function handleCaseShareToRag(body) {
  var results = caseShareRun_(body.ids, body._user.displayName || body._user.username);
  return { success: true, done: results.filter(function (r) { return r.ok; }).length, results: results };
}

/** 排程（每天凌晨 2 點）：開了「自動整理」才做。 */
function caseShareTick() {
  var cfg = caseShareCfg_();
  if (!cfg.auto || cfg.audience.indexOf('cs') > -1) return; // 給對外客服的內容一定要有人手動整理（等於審核），不自動跑
  caseShareRun_(null, '自動排程');
}
