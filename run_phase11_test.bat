@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo StockPredict - Phase 11 UI Shell Test
echo ================================================
python run_phase11_test.py
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo Phase 11 UI shell test PASSED.
) else (
  echo Phase 11 UI shell test FAILED.
)
echo.
pause
exit /b %EXITCODE%
