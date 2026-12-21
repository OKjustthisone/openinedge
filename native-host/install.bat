@echo off
title Install Open in Edge Host
cd /d "%~dp0"
python "%~dp0install.py"
if errorlevel 1 (
    echo.
    echo Python execution failed. Please ensure Python is installed and added to PATH.
    pause
)
