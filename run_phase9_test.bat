@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo StockPredict - Phase 9 Storage Test
echo ================================================
python -m stockpredict_storage.tests.test_phase9
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo Phase 9 storage test PASSED.
) else (
  echo Phase 9 storage test FAILED.
)
echo.
pause
exit /b %EXITCODE%
