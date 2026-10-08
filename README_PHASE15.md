# Phase 15 — Real Model Training + Artifact Connection

This phase adds a real Model Lab so the user can train a supported price-regression model from the existing CSV dataset, save an artifact, register it in SQLite, and use the trained artifact for live prediction.

## Model Lab
- CSV selection and inspection
- Date range and time range selection
- Validation percentage
- Optional sample limit
- Model selection: XGBoost Regressor, Random Forest Regressor, Polynomial Regressor
- Training target: `target_future_close`
- Chronological train/validation split (no random future leakage)
- MAE, RMSE, R², direction accuracy and persistence baseline
- `.joblib` artifact plus JSON metadata
- SQLite model registry entry

## Live prediction connection
The live predictor is no longer a permanent unavailable stub. `ModelService` loads the registered artifact for the requested model, builds the same tabular feature contract from the live OHLCV window, and returns a real predicted price.

A live prediction remains unavailable when no artifact is registered. This is deliberate; the application never fabricates a prediction.

The live service fetches additional warm-up candles internally for the 30-period rolling features, while the recorded model input window remains the latest 30 minutes.

## Important dataset contract
For training and live price prediction, the CSV must contain `target_future_close` and the same engineered feature columns used by the model. The default StockPredict feature set is the engineered NIFTY feature contract already used by the historical tester.

## Run
```bat
py -3.14 run_phase15_test.py
py -3.14 run_stockpredict_ui.py
```

## Recommended workflow
1. Open Model Lab.
2. Select `D:\Projects\Nifty-50\Cleaned_NIFTY_1MIN_2015-2025.csv`.
3. Inspect the dataset.
4. Select the desired historical training date/time range.
5. Train `XGBoost Regressor` first.
6. Confirm the artifact is registered.
7. Open Prediction.
8. Use Historical / CSV Test to validate the saved artifact.
9. Use Live Prediction after enough live rows exist for the 30-minute input window.
