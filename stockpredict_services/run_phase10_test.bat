@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo StockPredict - Phase 10 Application Services Test
echo ================================================
python -m stockpredict_services.tests.test_phase10
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo Phase 10 test PASSED.
) else (
  echo Phase 10 test FAILED.
)
echo.
pause
exit /b %EXITCODE%
