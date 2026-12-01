@echo off
setlocal
call "%~dp0app\Start-Windows.cmd" %*
exit /b %errorlevel%
