# Phase 14 — Corrected Prediction Workflow

Phase 14 now contains two separate prediction/test workflows.

## Live Prediction
- NIFTY 50 live data from yfinance
- 1-minute interval by default
- 30-minute input window by default
- 5-minute prediction horizon by default
- Active model selection
- Live market input table
- Pending target evaluation
- SQLite persistence when repositories are available
- No fabricated predictions

## Historical / CSV Test
- Select any CSV dataset from the UI
- Browse/select the trained model artifact
- Model formats: `.joblib`, `.pkl`, `.pickle`, XGBoost `.json` and `.ubj`
- Select model from the existing model registry
- Select interval
- Select date range
- Select time range
- Select prediction horizon
- Run a real historical test against rows that have a known future target
- Existing `target_future_close` is used when present; otherwise the service matches an exact future timestamp
- Calculates MAE, RMSE, R², direction accuracy, and persistence baseline metrics
- Shows an actual-vs-predicted chart and sample results table
- Missing future target rows are excluded from evaluation instead of being marked incorrect

## Important model/CSV contract
The historical tester does not invent features. It uses the model's saved `feature_names_in_` when available. Otherwise it uses numeric CSV columns in their existing order, excluding datetime/date/time and target columns. If the model feature count does not match, the test stops with a clear error.

## Run
```bat
py -3.14 run_phase14_test.py
py -3.14 run_stockpredict_ui.py
```
