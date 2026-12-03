@echo off
title Folio
cd /d "%~dp0Folio_files"
py -3 --version >nul 2>&1 && (py -3 launch.py & goto done)
python --version >nul 2>&1 && (python launch.py & goto done)
echo.
echo  Python 3 wasn't found. Install it from python.org (or start Folio the way you start your other tools),
echo  then double-click this file again.
echo.
pause
exit /b 1
:done
if errorlevel 1 pause
