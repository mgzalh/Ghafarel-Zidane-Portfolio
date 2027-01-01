@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  if exist "D:\nodejs\node.exe" (
    set "PATH=D:\nodejs;%PATH%"
  ) else if exist "C:\Program Files\nodejs\node.exe" (
    set "PATH=C:\Program Files\nodejs;%PATH%"
  )
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum terpasang. Unduh versi LTS dari https://nodejs.org lalu jalankan lagi.
  pause
  exit /b
)
if not exist "backend\node_modules" (
  echo Memasang dependensi backend...
  call npm --prefix backend install
)
if not exist "frontend\node_modules" (
  echo Memasang dependensi frontend...
  call npm --prefix frontend install
)
start "" cmd /c "timeout /t 5 >nul & start http://127.0.0.1:4173/admin"
echo Biarkan jendela ini terbuka selama memakai admin.
call npm run dev
pause
