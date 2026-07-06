@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-url-sentinel.ps1"
pause
