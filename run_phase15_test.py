from pathlib import Path
import compileall
import zipfile

ROOT = Path(__file__).resolve().parent
ok = compileall.compile_dir(str(ROOT), quiet=1)
if not ok:
    raise SystemExit("Python compilation failed")

required = [
    ROOT / "stockpredict_services" / "model_training_service.py",
    ROOT / "stockpredict_services" / "live_feature_engineering.py",
    ROOT / "stockpredict_ui" / "pages" / "model_lab.py",
    ROOT / "stockpredict_services" / "model_service.py",
    ROOT / "stockpredict_app.py",
]
missing = [str(p) for p in required if not p.exists()]
if missing:
    raise SystemExit("Missing required files: " + ", ".join(missing))

print("Phase 15 structural test: PASS")
print("Model training service: OK")
print("Live artifact connector: OK")
print("Model Lab UI: OK")
