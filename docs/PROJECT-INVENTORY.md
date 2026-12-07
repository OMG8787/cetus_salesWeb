# 專案盤點（project-scan.py 產生，2026-12-08T02:33:56）

原始碼 73、測試 58、腳本 6、設定 11、文件 9、資源 8、其他 33；語言：.js 87, .ts 44；依賴邊 177。

## 入口與啟動方式
- （沒找到 package.json／pyproject／main 類入口，請人工確認）

## 最大的檔（行數）
- frontend/prospects.js：1746 行
- frontend/evalreport.js：1683 行
- frontend/bot.js：1618 行
- frontend/demo.js：1534 行
- frontend/common.js：1419 行
- frontend/calc.js：1393 行
- frontend/products.js：1144 行
- linebot/src/staff.ts：928 行
- frontend/cases.js：874 行
- frontend/schedule.js：734 行

## 循環依賴
- 無

## 被引用最多的模組（改到要走 cds-blast-radius）
- apps-script/tests/gasmock.js：被 39 個檔引用
- linebot/src/gas.ts：被 23 個檔引用
- linebot/src/cs.ts：被 17 個檔引用
- linebot/src/web.ts：被 11 個檔引用
- linebot/src/line.ts：被 10 個檔引用
- linebot/src/config.ts：被 9 個檔引用
- linebot/src/ai.ts：被 9 個檔引用
- linebot/src/rag.ts：被 7 個檔引用
- linebot/src/calc.ts：被 7 個檔引用
- linebot/src/staff.ts：被 5 個檔引用

## 問題清單（門檻：單檔 > 800 行、循環依賴、≥10 個原始碼檔卻沒有測試）
- big-file：frontend/prospects.js — 1746 行 > 800
- big-file：frontend/evalreport.js — 1683 行 > 800
- big-file：frontend/bot.js — 1618 行 > 800
- big-file：frontend/demo.js — 1534 行 > 800
- big-file：frontend/common.js — 1419 行 > 800
- big-file：frontend/calc.js — 1393 行 > 800
- big-file：frontend/products.js — 1144 行 > 800
- big-file：linebot/src/staff.ts — 928 行 > 800
- big-file：frontend/cases.js — 874 行 > 800

## 已知例外（.claude/dispatch-config.json projectAutomation.bigFileExceptions，不算問題）
- 無

## 無法讀取的檔
- 無

## 設定檔
- .github/workflows/pages.yml
- .gitignore
- apps-script/appsscript.json
- linebot/.env.example
- linebot/.gitignore
- linebot/package-lock.json
- linebot/package.json
- linebot/tsconfig.json
- linebot/vercel.json
- tools/price-mail/package-lock.json
- tools/price-mail/package.json

每個檔的雜湊在 `.claude/project-scan.json`；`python project-scan.py <root> --check` 列出自上次盤點後改過的檔。
