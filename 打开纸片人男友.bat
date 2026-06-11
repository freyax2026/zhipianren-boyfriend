@echo off
set "PROJECT_DIR=%~dp0projects"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$port=5000; $conn=Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue; if (-not $conn) { Start-Process powershell -ArgumentList '-NoExit','-Command',('cd ''' + $env:PROJECT_DIR + '''; pnpm.cmd dev'); Start-Sleep -Seconds 8 }; Start-Process 'http://localhost:5000/'"
