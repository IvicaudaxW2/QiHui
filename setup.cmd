@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul || (echo Install Node.js LTS first from https://nodejs.org/ & pause & exit /b 1)
call npm.cmd ci --ignore-scripts --no-audit --no-fund || (pause & exit /b 1)
call npm.cmd run build || (pause & exit /b 1)
pause
