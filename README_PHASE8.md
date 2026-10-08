# StockPredict Backend v8 — Phase 8: Live Prediction + Delayed Evaluation

Phase 8 builds the live-prediction orchestration layer while Phase 7.4 model training can continue independently.

## Goals
- 1-minute live-market input by default.
- Configurable input window, default 30 minutes.
- Prediction horizon comes from selected model metadata; v1 default is 5 minutes.
- Live predictions start as `PENDING`.
- Actual target is checked only after the target time plus a configurable data-delay buffer.
- If the target is not available yet, the prediction remains pending.
- Automatic evaluation computes price error and direction correctness.
- Optional user feedback is separate and OFF by default.
- SQLite persistence is intentionally deferred to Phase 9.

## Testing
`run_phase8_test.bat` runs all offline tests without network or trained models.

`run_phase8_live_test.bat` attempts a real yfinance fetch and requires:
`pip install yfinance pandas`
plus network access.
