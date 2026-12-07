@echo off
chcp 65001 >nul
title 讀價格信（本機版）
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 找不到 Node.js，請先安裝 https://nodejs.org/ （20 版以上）
  pause
  exit /b 1
)
if not exist "tools\price-mail\node_modules\imapflow" (
  echo 第一次使用：安裝讀信需要的套件（imapflow、mailparser）…
  call npm install --prefix tools\price-mail --omit=dev --no-fund --no-audit
)
node tools\price-mail\server.js
pause
