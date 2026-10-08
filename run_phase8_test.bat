@echo off
setlocal
cd /d "%~dp0"
echo ================================================
echo StockPredict - Phase 8 Offline Test
echo ================================================
python -m stockpredict_live.tests.test_phase8
set EXITCODE=%ERRORLEVEL%
echo.
if %EXITCODE% EQU 0 (
  echo Phase 8 offline test PASSED.
) else (
  echo Phase 8 offline test FAILED.
)
echo.
pause
exit /b %EXITCODE%
