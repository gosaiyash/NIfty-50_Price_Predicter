# Phase 12 — UI ↔ Backend Integration Foundation

Phase 12 connects the PySide6 shell to the application service container.

The UI can now receive:
- model capabilities
- SQLite prediction/evaluation summaries
- recent prediction history
- default settings
- dashboard service results

The runtime deliberately does not fabricate a prediction when a real trained
artifact is not connected. Prediction requests fail with a clear configuration
message until the Phase 7.4 artifact is wired in.

Run:
`run_phase12_integration_test.bat`

For the desktop app:
`pip install -r requirements-ui.txt`
`python run_stockpredict_ui.py`

Phase 12 does not require the Phase 7.4 training process to finish for its
service-layer tests.
