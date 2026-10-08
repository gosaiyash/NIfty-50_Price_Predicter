# StockPredict Phase 15.1 — Six Model Training

This phase corrects Phase 15 so Model Lab supports the six models used in the earlier StockPredict benchmark:

## Regression
1. Polynomial Regression
2. Random Forest Regressor
3. XGBoost Regressor

Target: `target_future_close`
Metrics: MAE, RMSE, R², direction accuracy, persistence baseline.

## Classification
4. Logistic Regression
5. Random Forest Classifier
6. XGBoost Classifier

Target: `target_direction` (0/1)
Metrics: Accuracy, Precision, Recall, F1, majority-class baseline.

Each trained model writes:

- `data/models/<model_id>.joblib`
- `data/models/<model_id>.json`

and registers the model and metadata in SQLite.

The Prediction page keeps live mode restricted to models marked active by the live registry. Historical/CSV mode can select any trained model registered in SQLite, including classifiers.

## Multi-model batch training

Model Lab now supports selecting multiple models and training them with one shared dataset/date/time/interval/horizon configuration. Select any combination of the six checkboxes, then click **Train Selected Models** once. The models are trained sequentially in the same batch so they do not compete for CPU/RAM; each model gets its own artifact and metrics. If one model fails, the remaining selected models continue training and the final result lists both successes and failures.

## Test

```bat
py -3.14 run_phase15_1_test.py
```

Expected ending:

```text
PHASE 15.1 SIX-MODEL TEST PASSED
```

## Run UI

```bat
py -3.14 run_stockpredict_ui.py
```

## Training workflow

Use **Model Lab** and train each model separately with the desired date/time range. For the user's current NIFTY dataset, ensure the CSV contains both:

- `target_future_close` for regressors
- `target_direction` for classifiers

Missing target rows are excluded from the training sample; they are not counted as wrong.
