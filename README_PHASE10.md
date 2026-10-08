# Phase 10 — Application Services

This layer is the single entry point between the future PySide6 UI and the backend.

Services:
- DataService
- ModelService
- PredictionService
- EvaluationService
- HistoryService
- SettingsService
- DashboardService

The UI should use these services instead of directly calling yfinance, SQLite,
model artifacts, or feature-engineering functions.

Phase 10 does not create the PySide6 UI yet.
