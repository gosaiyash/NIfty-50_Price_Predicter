@echo off
setlocal
cd /d "%~dp0"
py -3.14 run_phase13_test.py
echo.
echo Phase 13 test finished.
pause
