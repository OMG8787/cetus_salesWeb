@echo off
chcp 65001 >nul
title 撈客戶（本機版）
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 找不到 Node.js，請先安裝 https://nodejs.org/ （20 版以上）
  pause
  exit /b 1
)
node tools\prospect-finder\server.js
pause
