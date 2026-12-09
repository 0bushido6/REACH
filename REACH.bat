@echo off
rem REACH: starts the local REACH site and opens it in the browser.
rem It runs only on this laptop (127.0.0.1) and needs no internet. It stops by itself when its browser page is closed, or when this window is closed.
title REACH
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  python site\server.py
) else (
  py site\server.py
)
if errorlevel 1 pause
