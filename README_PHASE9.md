# StockPredict Backend v9 — Phase 9: SQLite Persistence + History

Phase 9 adds durable local storage for:
- model metadata
- prediction records
- prediction evaluations
- optional user feedback
- application settings

Design rules:
- SQLite is local and does not require a server.
- PENDING predictions remain pending until a target is actually available.
- Automatic evaluation is stored separately from optional user feedback.
- Prediction input metadata is stored so a result is reproducible/auditable.
- The database can later power the History, Dashboard and Model Lab pages.

Run:
`run_phase9_test.bat`

The next UI phase can use the repositories instead of accessing SQLite directly.
