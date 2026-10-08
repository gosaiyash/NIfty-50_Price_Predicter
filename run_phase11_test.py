import ast
from pathlib import Path

ROOT = Path(__file__).resolve().parent

def main():
    py_files = list((ROOT / "stockpredict_ui").rglob("*.py"))
    assert py_files, "No UI files found"

    for path in py_files:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))

    # Verify expected navigation/page modules.
    expected = [
        "main_window.py",
        "app.py",
        "pages/dashboard.py",
        "pages/prediction.py",
        "pages/model_lab.py",
        "pages/market_info.py",
        "pages/data_manager.py",
        "pages/history.py",
        "pages/settings.py",
    ]
    for rel in expected:
        assert (ROOT / "stockpredict_ui" / rel).exists(), rel

    print("All Phase 11 UI-shell syntax/structure tests passed.")

if __name__ == "__main__":
    main()
