@echo off
title Uninstall Open in Edge Host
cd /d "%~dp0"
python "%~dp0uninstall.py"
if errorlevel 1 (
    echo.
    echo Python execution failed.
    pause
)
