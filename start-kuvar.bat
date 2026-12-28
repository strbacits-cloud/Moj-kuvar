@echo off
cd /d "%~dp0"
start "Moj kuvar - server" cmd /k node server.js
timeout /t 2 >nul
start "" http://127.0.0.1:8000/
