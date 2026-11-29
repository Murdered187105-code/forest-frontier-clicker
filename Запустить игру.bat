@echo off
chcp 65001 >nul
rem Запуск «Лесного рубежа» без приложения Claude: локальный сервер + игра в Opera GX.
rem Сервер работает, пока открыто это окно (интернет не нужен). Закрой окно, чтобы остановить сервер.
cd /d "%~dp0"
title Лесной рубеж — сервер игры

rem Через 2 секунды открыть игру: в Opera GX, а если её нет — в браузере по умолчанию.
set "OPEN_GAME=Start-Sleep 2; $o=Join-Path $env:LOCALAPPDATA 'Programs\Opera GX\opera.exe'; if(Test-Path $o){Start-Process $o 'http://127.0.0.1:8765/'}else{Start-Process 'http://127.0.0.1:8765/'}"

rem Сервер уже запущен (например, приложением Claude) — просто открыть игру.
netstat -ano | findstr /r /c:"127.0.0.1:8765 .*LISTENING" >nul
if not errorlevel 1 (
  echo Сервер уже работает. Открываю игру...
  powershell -NoProfile -WindowStyle Hidden -Command "%OPEN_GAME%"
  exit /b 0
)

where python >nul 2>nul
if errorlevel 1 (
  echo Не найден Python. Установи его с https://www.python.org/ и запусти этот файл снова.
  pause
  exit /b 1
)

start "" /b powershell -NoProfile -WindowStyle Hidden -Command "%OPEN_GAME%"
echo Сервер игры запущен: http://127.0.0.1:8765
echo Не закрывай это окно, пока играешь.
echo.
python dev-server.py
echo.
echo Сервер остановлен.
pause
