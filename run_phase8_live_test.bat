@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo StockPredict - Phase 8 yfinance Live Test
echo ================================================
python phase8_live_smoke.py
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo Phase 8 live smoke test PASSED.
) else (
  echo Phase 8 live smoke test FAILED.
)
echo.
pause
exit /b %EXITCODE%
