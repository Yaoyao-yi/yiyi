@echo off
rem Double-click this file to play.
rem Starts the local static server (file:// cannot load JSON/images) and opens the page.
rem Keep the window open while playing; closing it stops the server.
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nonode

netstat -ano | findstr /c:":5173" | findstr /c:"LISTENING" >nul
if not errorlevel 1 goto already

echo Serving the game at http://127.0.0.1:5173
echo Keep this window open while playing. Close it to stop the server.
rem Give node a moment to bind the port before the browser opens.
start "" /min cmd /c "ping -n 3 127.0.0.1 >nul & start http://127.0.0.1:5173"
node tools\serve.mjs
goto done

:already
echo Port 5173 is already in use - opening the page.
start "" http://127.0.0.1:5173
goto done

:nonode
echo Node.js was not found.
echo Install Node.js 18 or newer from https://nodejs.org and run this file again.
pause
goto done

:done
endlocal
