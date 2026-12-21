# 架構與資料流（2026-12-21 盤點）

> 依據：`project-scan.py` 掃描結果（`.claude/project-scan.json`）＋實際讀過的程式。掃描工具不認得 `.gs`，`apps-script/Code.gs` 的部分是人工讀程式整理的。

## 三個部署單位

| 單位 | 位置 | 部署方式 | 入口 |
|---|---|---|---|
| 網站前端 | `frontend/` | GitHub Pages（push 到 main 自動發布，`.github/workflows/pages.yml`） | 每頁一支 `<頁>.html` + `<頁>.js` |
| 後端 | `apps-script/Code.gs`（單檔，約 1.8 萬行） | 使用者自己貼進 Apps Script、跑 `setup`、發新部署版本 | `doPost`（全部動作）、`doGet`（只回健康訊息） |
| 機器人 | `linebot/` | Vercel，本機 `npx.cmd vercel --prod`（不會跟 GitHub 自動同步） | `linebot/api/*.ts`（最多 12 支，`test/vercel-limit.test.ts` 把關） |

另外：官網小機器人 `robot-loader.js`（官網上固定不改）→ `robot-widget.js`（跳板，每小時版本參數）→ `robot-app.js`（本體）→ 呼叫 linebot 的 `/api/widget/*`。

## 依賴方向（掃描確認無循環）

```
frontend/*.js ──fetch──▶ Apps Script doPost ──▶ Google 試算表（每個分頁＝一張表）
linebot/api/*.ts ──▶ linebot/src/* ──gas.ts──▶ Apps Script doPost
LINE / 網站客服視窗 / 官網小機器人 ──▶ linebot/api/*
```

- frontend 不引用 linebot、apps-script 的檔案；linebot 的 `src` 不引用 `api`、`test`（`linebot/test/depgraph-gate.test.ts` 把關，循環門檻 0）。
- 被引用最多：`linebot/src/gas.ts`（24 檔）、`cs.ts`（18）、`web.ts`（12）、`line.ts`（10）；`apps-script/tests/gasmock.js`（53 個測試檔）。

## 後端一次呼叫的流程（`Code.gs` 的 `doPost`）

1. 讀 `action` → `getRoute_` 找處理函式（核心 `ROUTES`，再找各模組 `botRoutes_`、`copyRoutes_`、`prospectRoutes_`、`caseNotesRoutes_`、`cloudRoutes_`、`trainRoutes_`、`extRoutes_`）。
2. 需要登入的動作：`requireAuth`（登入 token 或 API 金鑰）→ 權限關卡：
   - 網站登入：`requirePermission_`（即時查 Users 分頁的角色與功能權限）。
   - API 金鑰（2026-12-21 起）：預設**不綁**帳號權限，只過 `requireAccount_`（帳號還在、不是臨時密碼）＋`apiDeny_`（帳號 API 權限＋金鑰範圍）；管理員勾「綁定帳號權限」才再加 `requirePermission_`。功能內部「看得到多少」用 `accessFor_(body)`（同一套規則）。
   - `API_BLOCKED` 裡的動作（改密碼、帳號管理、金鑰管理…）一律不開放 API。
3. 執行處理函式 → 回 JSON；用 API 金鑰的呼叫另外記進 ApiLogs。
- 錯誤：處理函式丟出的錯誤統一被 `doPost` 接住，回 `{ success: false, message }`。

## 前端

- 共用只放 `common.js`（`callApi`、登入檢查、權限顯示）、`config.js`（`API_URL`／`DEMO_MODE`）、`demo.js`（示範模式假後端）。
- 權限顯示：登入時後端回 `access`（`accessOf_`：各功能區等級、canDelete、isAdmin、kbUpload、api）存進 sessionStorage；每頁載入時最多 30 秒一次背景 `getProfile` 重抓。選單用 `data-block`（功能區）與 `data-need`（`canNeed`：功能區／kbUpload／api，任一符合）隱藏；整頁用 `<body data-block>`／`<body data-need>` 擋。真正的檢查都在伺服器。
- 導覽列寫在每一頁的 HTML 裡，新增選單用 `py -3 tools/sync-nav.py` 同步。
- 快取：各頁用 `xxx.js?v=日期` 避開瀏覽器快取，改了 js 要手動換全部頁面的版本號。

## 機器人（linebot）

- 對外客服 `cs.ts`：程式固定先查知識庫（`rag.ts`：向量／中繼資料／關鍵字 BM25）→ 參考資料放進提示詞 → AI 回答；可開「回覆前檢查」攔下沒有根據的回覆。
- 員工助理 `staff.ts`：每句話先自動查知識庫放進提示詞（2026-12-20 起），AI 另外可用工具查客戶、案件、產品等（依成員權限）；寫入只能提議，同事按確認才寫。
- 設定、知識庫、對話紀錄都存在 Apps Script 的試算表，linebot 透過 `gas.ts` 讀寫。

## 本機工具與雲端工作

- `tools/*/core.js` 放規則，本機（`撈客戶.bat`、`讀價格信.bat`）與雲端（`tools/cloud/run.js`）共用。測試：`node tools/tests/run-all.js`。

## 測試入口

- 後端：`node apps-script/tests/run-all.js`（51 個檔，`gasmock.js` 模擬，不連網）。
- 工具：`node tools/tests/run-all.js`。
- linebot：`cd linebot && npm run typecheck && npm test`。
- 畫面：無頭 Chrome（專案沒有自己的畫面驗證 skill）。
