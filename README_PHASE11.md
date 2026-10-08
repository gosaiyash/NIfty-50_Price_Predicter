# Phase 11 — PySide6 Desktop UI Shell

Phase 11 creates the real StockPredict desktop shell based on the approved design direction:
- native Windows desktop application
- left vertical sidebar
- Dashboard
- Prediction
- Model Lab
- Market Information
- Data Manager
- History
- Settings
- real-data-only placeholders (no fabricated market values)
- application-shell styling and reusable UI components

Run the structure/syntax test:
`run_phase11_test.bat`

Install the UI dependency:
`pip install -r requirements-ui.txt`

Launch:
`python run_stockpredict_ui.py`

This phase intentionally does not hard-code real market values and does not yet connect all backend service calls. Backend integration follows in the next phase.
