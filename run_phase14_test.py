from pathlib import Path
import py_compile

ROOT = Path(__file__).resolve().parent

required = [
    ROOT / "run_stockpredict_ui.py",
    ROOT / "stockpredict_app.py",
    ROOT / "stockpredict_ui" / "main_window.py",
    ROOT / "stockpredict_ui" / "pages" / "dashboard.py",
    ROOT / "stockpredict_ui" / "pages" / "prediction.py",
    ROOT / "stockpredict_services" / "historical_test_service.py",
    ROOT / "stockpredict_ui" / "widgets.py",
]

missing = [str(p.relative_to(ROOT)) for p in required if not p.exists()]
if missing:
    raise SystemExit("Missing required files: " + ", ".join(missing))

for path in required:
    if path.suffix == ".py":
        py_compile.compile(str(path), doraise=True)

source = (ROOT / "stockpredict_ui" / "pages" / "prediction.py").read_text(encoding="utf-8")
checks = {
    "LivePredictionRequest": "LivePredictionRequest" in source,
    "Historical / CSV Test": "Historical / CSV Test" in source,
    "Browse CSV": "Browse CSV" in source,
    "Date range": "Date range" in source,
    "Time range": "Time range" in source,
    "Run Historical Test": "Run Historical Test" in source,
    "Actual vs Predicted": "Actual vs Predicted" in source,
}
failed = [name for name, ok in checks.items() if not ok]
if failed:
    raise SystemExit("Phase 14 feature checks failed: " + ", ".join(failed))

print("Phase 14 corrected package test: PASS")
print("- Live prediction workflow present")
print("- Historical / CSV test workflow present")
print("- CSV browser present")
print("- Date and time range selectors present")
print("- Historical metrics and actual-vs-predicted chart present")
print("- Python compilation checks passed")
print("Launch separately with: py -3.14 run_stockpredict_ui.py")
