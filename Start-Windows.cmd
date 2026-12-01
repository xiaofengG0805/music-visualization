@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\bootstrap.ps1" %*
set "startup_result=%errorlevel%"
if not "%startup_result%"=="0" if not "%~1"=="--check" pause
exit /b %startup_result%
