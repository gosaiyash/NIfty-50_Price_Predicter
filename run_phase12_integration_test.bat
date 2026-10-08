@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo StockPredict - Phase 12 Integration Test
echo ================================================
python run_phase12_integration_test.py
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo Phase 12 integration test PASSED.
) else (
  echo Phase 12 integration test FAILED.
)
echo.
pause
exit /b %EXITCODE%
