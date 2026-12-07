@echo off
cd /d "%~dp0"
if exist "%~dp0node_modules\electron\dist\electron.exe" (
  start "" "%~dp0node_modules\electron\dist\electron.exe" .
) else (
  echo Installing dependencies first...
  call npm install
  start "" "%~dp0node_modules\electron\dist\electron.exe" .
)
