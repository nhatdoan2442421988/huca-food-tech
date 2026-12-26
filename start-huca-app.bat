@echo off
title Huca Food Tech Server & Tunnel
cd /d "%~dp0"
echo Dang khoi dong may chu Huca Food Tech (Port 3001)...
start "Huca Server" cmd /k "node server/index.js"
timeout /t 2 /nobreak >nul
echo Dang tao dia chi truy cap tu xa (Cloudflare Tunnel)...
.\bin\cloudflared.exe tunnel --url http://localhost:3001
