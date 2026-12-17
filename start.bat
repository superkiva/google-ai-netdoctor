@echo off
chcp 65001 >nul
title Google AI NetDoctor
echo.
echo   Starting Google AI NetDoctor Local Studio...
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] Node.js ^>= 18 is required. Download: https://nodejs.org/
  pause
  exit /b 1
)

start "" http://127.0.0.1:18900
node "%~dp0server.js"
pause
