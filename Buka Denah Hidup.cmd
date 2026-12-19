@echo off
cd /d "%~dp0"
if not "%1"=="diam" start "" http://localhost:4310
node --no-warnings server/index.js --lan
pause
