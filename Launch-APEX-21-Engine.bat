@echo off
title APEX 21-ENGINE INTEL
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo Building APEX 21-ENGINE INTEL production bundle...
  call npm run build
)
echo Starting APEX 21-ENGINE INTEL on http://localhost:3000 ...
start "" http://localhost:3000
node server/index.js
pause
