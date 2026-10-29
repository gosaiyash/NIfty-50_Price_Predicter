# Direction accuracy only: 30-day live replay

3,360 individual-model settings measured on the frozen 30-session market snapshots. Price score is not used anywhere in these rankings.

Dates: 2026-09-16 to 2026-10-29. Every available 30-day interval (5m, 15m, 30m, 60m); past-data fields 30–240 in steps of 15; horizons every candle-size multiple through 120 minutes. No ensemble models.

Accuracy = correct up/down predictions / evaluated non-flat predictions. All fields are the UI field values; the current app uses the past-data field as a candle-history selector, not elapsed minutes.

App replay uses at most 120 forecasts. Full recheck removes that cap but retains the horizon stride. Same-session recheck additionally excludes targets in a later session. Ranked settings require at least 30 app evaluations and 60 full evaluations. Each per-model app winner was verified through the actual replay endpoint.

## Best tested direction-accuracy setting for each model

| Model | Candle | Past-data field | Predict after | App accuracy (correct/tested) | Uncapped accuracy (correct/tested) |
|---|---|---:|---:|---|---|
| XGBoost Classifier | 30m | 60 | 60 min | 76.81% (53/69) | 63.04% (87/138) |
| Logistic Regression | 5m | 195 | 10 min | 66.37% (75/113) | 50.79% (513/1010) |
| XGBoost Regressor | 5m | 90 | 85 min | 65.08% (41/63) | 58.40% (73/125) |
| Random Forest Classifier | 30m | 75 | 90 min | 63.22% (55/87) | 63.22% (55/87) |
| Polynomial Regression | 5m | 240 | 40 min | 61.45% (51/83) | 56.28% (139/247) |
| Random Forest Regressor | 5m | 180 | 55 min | 59.14% (55/93) | 53.51% (99/185) |

These settings maximize the app replay score within the tested grid. The uncapped column rechecks the same setting; it is not a separately optimized setting. All dates and ranking criteria above apply to every model.

## Top five per individual model by app replay direction accuracy

### XGBoost Classifier

| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |
|---|---:|---:|---|---:|---|---:|---:|
| 30m | 60 | 60 min | 53/69 | 76.81% | 87/138 | 63.04% | 63.48% (115 tests) |
| 30m | 120 | 60 min | 40/55 | 72.73% | 69/111 | 62.16% | 61.29% (93 tests) |
| 30m | 60 | 120 min | 46/69 | 66.67% | 46/69 | 66.67% | 71.74% (46 tests) |
| 30m | 150 | 60 min | 63/97 | 64.95% | 63/97 | 64.95% | 62.96% (81 tests) |
| 30m | 180 | 60 min | 53/83 | 63.86% | 53/83 | 63.86% | 62.86% (70 tests) |

### Logistic Regression

| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |
|---|---:|---:|---|---:|---|---:|---:|
| 5m | 195 | 10 min | 75/113 | 66.37% | 513/1010 | 50.79% | 50.97% (983 tests) |
| 5m | 105 | 10 min | 76/118 | 64.41% | 537/1054 | 50.95% | 51.07% (1026 tests) |
| 15m | 75 | 15 min | 67/108 | 62.04% | 324/644 | 50.31% | 50.24% (619 tests) |
| 5m | 90 | 40 min | 55/89 | 61.80% | 133/265 | 50.19% | 49.79% (237 tests) |
| 5m | 105 | 70 min | 46/75 | 61.33% | 79/150 | 52.67% | 54.92% (122 tests) |

### XGBoost Regressor

| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |
|---|---:|---:|---|---:|---|---:|---:|
| 5m | 90 | 85 min | 41/63 | 65.08% | 73/125 | 58.40% | 62.89% (97 tests) |
| 5m | 105 | 55 min | 61/96 | 63.54% | 109/191 | 57.07% | 60.74% (163 tests) |
| 5m | 105 | 110 min | 59/95 | 62.11% | 59/95 | 62.11% | 68.66% (67 tests) |
| 15m | 90 | 60 min | 48/79 | 60.76% | 83/157 | 52.87% | 52.27% (132 tests) |
| 5m | 135 | 85 min | 37/61 | 60.66% | 63/121 | 52.07% | 54.26% (94 tests) |

### Random Forest Classifier

| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |
|---|---:|---:|---|---:|---|---:|---:|
| 30m | 75 | 90 min | 55/87 | 63.22% | 55/87 | 63.22% | 66.67% (66 tests) |
| 30m | 60 | 90 min | 58/92 | 63.04% | 58/92 | 63.04% | 68.12% (69 tests) |
| 30m | 105 | 90 min | 49/78 | 62.82% | 49/78 | 62.82% | 64.41% (59 tests) |
| 30m | 90 | 90 min | 52/83 | 62.65% | 52/83 | 62.65% | 65.08% (63 tests) |
| 30m | 45 | 120 min | 45/72 | 62.50% | 45/72 | 62.50% | 64.58% (48 tests) |

### Polynomial Regression

| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |
|---|---:|---:|---|---:|---|---:|---:|
| 5m | 240 | 40 min | 51/83 | 61.45% | 139/247 | 56.28% | 53.85% (221 tests) |
| 5m | 240 | 60 min | 50/82 | 60.98% | 87/164 | 53.05% | 50.72% (138 tests) |
| 5m | 120 | 105 min | 59/99 | 59.60% | 59/99 | 59.60% | 60.56% (71 tests) |
| 5m | 225 | 105 min | 56/94 | 59.57% | 56/94 | 59.57% | 61.76% (68 tests) |
| 5m | 120 | 40 min | 52/88 | 59.09% | 145/262 | 55.34% | 52.99% (234 tests) |

### Random Forest Regressor

| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |
|---|---:|---:|---|---:|---|---:|---:|
| 5m | 180 | 55 min | 55/93 | 59.14% | 99/185 | 53.51% | 56.96% (158 tests) |
| 60m | 60 | 60 min | 34/60 | 56.67% | 61/120 | 50.83% | 50.49% (103 tests) |
| 5m | 60 | 65 min | 47/83 | 56.63% | 81/165 | 49.09% | 50.36% (137 tests) |
| 15m | 180 | 60 min | 38/68 | 55.88% | 71/135 | 52.59% | 54.39% (114 tests) |
| 15m | 60 | 60 min | 46/83 | 55.42% | 85/165 | 51.52% | 53.96% (139 tests) |

## Strongest uncapped same-session settings

| Model | Candle | Past-data field | Predict after | Correct / tested | Direction accuracy |
|---|---|---:|---:|---|---:|
| xgboost_regressor_v1 | 5m | 105 | 110 min | 46/67 | 68.66% |
| random_forest_classifier_v1 | 30m | 60 | 90 min | 47/69 | 68.12% |
| xgboost_classifier_v1 | 30m | 60 | 90 min | 46/69 | 66.67% |
| polynomial_regressor_v1 | 5m | 225 | 105 min | 42/68 | 61.76% |
| logistic_regression_v1 | 5m | 225 | 115 min | 36/60 | 60.00% |
| random_forest_regressor_v1 | 5m | 45 | 110 min | 41/69 | 59.42% |

These are observed maxima on the same data used to choose the settings. They do not establish future accuracy. The full and same-session checks use the same dates and are robustness checks, not an unseen holdout. Past-data values affect warmup and sampling as well as feature history. High sampled accuracy can therefore come from which points the app samples. Existing fitted models were evaluated, not retrained for new horizons.

Reproduce: python experiments/direction_accuracy_30d.py. Snapshots and artifact hashes are recorded in ../replay_settings_results/manifest.json.
