# Individual model replay settings: measured results

Data downloaded and frozen for this experiment. Run started: 2026-10-29T16:49:38.560011+00:00. No combined/ensemble model was tested.

## What was tested

- Candle sizes: 1, 5, 15, 30, 60 minutes.
- Use past data field: 15, 30, 60, 120, 240.
- Predict after field: 5, 10, 15, 30, 60, 120 minutes.
- Replay periods: all available sessions in 7d and 30d. One-minute/30d is unavailable and excluded.
- 1,284 successfully measured individual-model combinations; 762 meet ranking requirements.
- App replay rules retained: at most 120 forecasts per combination, same warmup, stride, feature creation, and target lookup.
- No training, database history writes, model file changes, or fabricated prices.
- Each batch was checked against a single-model live prediction. Each of the six primary winners also passed the actual replay endpoint on the frozen data.

## Ranking rules

Regressors are ranked by price score = max(0, 100 - mean absolute percentage error). This is the app's regression accuracy label, not the percentage of correct trades. Classifiers are ranked by correct non-flat up/down predictions divided by evaluated directional predictions. Regression direction rankings are included separately.

Ranked settings must have at least 30 directional evaluations and a horizon at least as long as, and divisible by, the candle size. Exact performance ties for the same interval/period/horizon/sample count are represented once, preferring past-data=30 when available. All tested values, including ties and excluded settings, remain in the CSV.

## Data actually used

| Period | Candle | Start date | End date | Sessions | Candles |
|---|---|---|---|---:|---:|
| 7d | 1m | 2026-10-21 | 2026-10-29 | 7 | 2625 |
| 7d | 5m | 2026-10-21 | 2026-10-29 | 7 | 525 |
| 7d | 15m | 2026-10-21 | 2026-10-29 | 7 | 175 |
| 7d | 30m | 2026-10-21 | 2026-10-29 | 7 | 91 |
| 7d | 60m | 2026-10-21 | 2026-10-29 | 7 | 49 |
| 30d | 5m | 2026-09-16 | 2026-10-29 | 30 | 2246 |
| 30d | 15m | 2026-09-16 | 2026-10-29 | 30 | 750 |
| 30d | 30m | 2026-09-16 | 2026-10-29 | 30 | 390 |
| 30d | 60m | 2026-09-16 | 2026-10-29 | 30 | 210 |

## Polynomial Regression

Existing model trained through 2025-12-31; training candle 1m, training horizon 5 minutes.

### Top five by price score

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 1m | 120 | 60 | 7d | 2026-10-21 – 2026-10-29 | 74.41857 | 58.54 (24/41) | 5798.31 / 49.61 | 51.22 | 6 |
| 2 | 1m | 60 | 60 | 7d | 2026-10-21 – 2026-10-29 | 74.14935 | 57.14 (24/42) | 5860.77 / 51.73 | 50.00 | 6 |
| 3 | 1m | 240 | 60 | 7d | 2026-10-21 – 2026-10-29 | 73.39708 | 58.97 (23/39) | 6029.62 / 48.92 | 53.85 | 6 |
| 4 | 1m | 240 | 10 | 7d | 2026-10-21 – 2026-10-29 | 71.92027 | 52.54 (62/118) | 6362.42 / 24.86 | 58.47 | 4 |
| 5 | 1m | 240 | 5 | 7d | 2026-10-21 – 2026-10-29 | 71.91901 | 52.14 (61/117) | 6361.49 / 15.91 | 57.26 | 2 |

### Top five by direction accuracy

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 1m | 240 | 30 | 7d | 2026-10-21 – 2026-10-29 | 55.75981 | 64.10 (50/78) | 10019.34 / 43.14 | 55.13 | 6 |
| 2 | 1m | 30 | 30 | 7d | 2026-10-21 – 2026-10-29 | 56.73435 | 62.35 (53/85) | 9804.79 / 42.93 | 51.76 | 6 |
| 3 | 1m | 120 | 30 | 7d | 2026-10-21 – 2026-10-29 | 56.96016 | 62.20 (51/82) | 9748.24 / 42.58 | 52.44 | 6 |
| 4 | 1m | 60 | 30 | 7d | 2026-10-21 – 2026-10-29 | 57.47604 | 61.90 (52/84) | 9632.85 / 43.21 | 51.19 | 6 |
| 5 | 5m | 240 | 60 | 30d | 2026-09-16 – 2026-10-29 | 0.00000 | 60.98 (50/82) | 25485.16 / 51.46 | 56.10 | 14 |

## Random Forest Regressor

Existing model trained through 2025-12-31; training candle 1m, training horizon 5 minutes.

### Top five by price score

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 1m | 30 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.92113 | 60.19 (62/103) | 17.87 / 16.69 | 50.49 | 0 |
| 2 | 5m | 120 | 5 | 30d | 2026-09-16 – 2026-10-29 | 99.91294 | 45.22 (52/115) | 19.80 / 12.48 | 50.43 | 1 |
| 3 | 5m | 30 | 5 | 30d | 2026-09-16 – 2026-10-29 | 99.91126 | 45.13 (51/113) | 20.16 / 12.80 | 51.33 | 1 |
| 4 | 1m | 240 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.91068 | 47.86 (56/117) | 20.23 / 15.91 | 57.26 | 2 |
| 5 | 1m | 60 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.91000 | 45.26 (43/95) | 20.40 / 15.29 | 53.68 | 0 |

### Top five by direction accuracy

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 1m | 120 | 60 | 7d | 2026-10-21 – 2026-10-29 | 99.78389 | 63.41 (26/41) | 48.98 / 49.61 | 51.22 | 6 |
| 2 | 1m | 60 | 60 | 7d | 2026-10-21 – 2026-10-29 | 99.77373 | 61.90 (26/42) | 51.31 / 51.73 | 50.00 | 6 |
| 3 | 1m | 240 | 60 | 7d | 2026-10-21 – 2026-10-29 | 99.78428 | 61.54 (24/39) | 48.88 / 48.92 | 53.85 | 6 |
| 4 | 1m | 30 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.92113 | 60.19 (62/103) | 17.87 / 16.69 | 50.49 | 0 |
| 5 | 1m | 240 | 10 | 7d | 2026-10-21 – 2026-10-29 | 99.88003 | 57.63 (68/118) | 27.16 / 24.86 | 58.47 | 4 |

## XGBoost Regressor

Existing model trained through 2025-12-31; training candle 1m, training horizon 5 minutes.

### Top five by price score

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 1m | 30 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.89101 | 52.43 (54/103) | 24.70 / 16.69 | 50.49 | 0 |
| 2 | 1m | 240 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.88806 | 48.72 (57/117) | 25.37 / 15.91 | 57.26 | 2 |
| 3 | 1m | 60 | 5 | 7d | 2026-10-21 – 2026-10-29 | 99.88594 | 49.47 (47/95) | 25.88 / 15.29 | 53.68 | 0 |
| 4 | 5m | 120 | 5 | 30d | 2026-09-16 – 2026-10-29 | 99.88122 | 52.17 (60/115) | 27.00 / 12.48 | 50.43 | 1 |
| 5 | 5m | 30 | 5 | 30d | 2026-09-16 – 2026-10-29 | 99.87846 | 50.44 (57/113) | 27.59 / 12.80 | 51.33 | 1 |

### Top five by direction accuracy

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 60m | 30 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.65499 | 57.33 (43/75) | 78.15 / 57.79 | 50.67 | 10 |
| 2 | 60m | 60 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.65201 | 56.67 (34/60) | 78.87 / 56.90 | 53.33 | 8 |
| 3 | 15m | 240 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.63468 | 56.67 (34/60) | 82.83 / 66.46 | 56.67 | 8 |
| 4 | 30m | 30 | 30 | 30d | 2026-09-16 – 2026-10-29 | 99.72742 | 56.44 (57/101) | 61.82 / 38.60 | 53.47 | 8 |
| 5 | 30m | 240 | 30 | 30d | 2026-09-16 – 2026-10-29 | 99.74869 | 56.36 (31/55) | 57.10 / 44.73 | 50.91 | 4 |

## Logistic Regression

Existing model trained through 2025-12-31; training candle 1m, training horizon 5 minutes.

### Top five by direction accuracy

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 5m | 60 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.74544 | 56.67 (51/90) | 57.88 / 58.86 | 60.00 | 12 |
| 2 | 15m | 240 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.71684 | 56.67 (34/60) | 64.30 / 66.46 | 56.67 | 8 |
| 3 | 15m | 240 | 15 | 30d | 2026-09-16 – 2026-10-29 | 99.80062 | 56.25 (54/96) | 45.17 / 39.30 | 56.25 | 19 |
| 4 | 15m | 120 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.70917 | 56.00 (42/75) | 66.16 / 67.21 | 56.00 | 12 |
| 5 | 5m | 30 | 120 | 30d | 2026-09-16 – 2026-10-29 | 99.69739 | 54.95 (50/91) | 68.93 / 68.83 | 51.65 | 29 |

## Random Forest Classifier

Existing model trained through 2025-12-31; training candle 1m, training horizon 5 minutes.

### Top five by direction accuracy

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 60m | 120 | 120 | 30d | 2026-09-16 – 2026-10-29 | 99.66293 | 66.67 (20/30) | 76.64 / 83.56 | 50.00 | 8 |
| 2 | 60m | 120 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.72898 | 61.67 (37/60) | 61.57 / 54.27 | 55.00 | 8 |
| 3 | 15m | 120 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.70624 | 60.00 (45/75) | 66.76 / 67.21 | 56.00 | 12 |
| 4 | 30m | 60 | 30 | 30d | 2026-09-16 – 2026-10-29 | 99.78488 | 59.78 (55/92) | 48.72 / 38.00 | 54.35 | 7 |
| 5 | 30m | 120 | 30 | 30d | 2026-09-16 – 2026-10-29 | 99.77243 | 59.46 (44/74) | 51.51 / 40.10 | 52.70 | 6 |

## XGBoost Classifier

Existing model trained through 2025-12-31; training candle 1m, training horizon 5 minutes.

### Top five by direction accuracy

| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |
|---:|---|---:|---:|---|---|---:|---|---|---:|---:|
| 1 | 30m | 60 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.73981 | 76.81 (53/69) | 59.06 / 55.43 | 52.17 | 11 |
| 2 | 30m | 120 | 60 | 30d | 2026-09-16 – 2026-10-29 | 99.70717 | 72.73 (40/55) | 66.45 / 61.79 | 50.91 | 8 |
| 3 | 30m | 60 | 120 | 30d | 2026-09-16 – 2026-10-29 | 99.62651 | 66.67 (46/69) | 84.72 / 82.66 | 52.17 | 23 |
| 4 | 30m | 120 | 120 | 30d | 2026-09-16 – 2026-10-29 | 99.61074 | 63.64 (35/55) | 88.25 / 83.84 | 54.55 | 18 |
| 5 | 60m | 120 | 120 | 30d | 2026-09-16 – 2026-10-29 | 99.61685 | 63.33 (19/30) | 87.12 / 83.56 | 50.00 | 8 |

## How to interpret these results

- These are the best observed settings within this finite tested grid, on recent replay data; future accuracy has not been established. Choosing settings on these same data gives optimistic results; verify on later unseen sessions before treating them as reliable.
- The past-data field is currently implemented as a candle-history selector, not elapsed minutes: history_size=max(field+30,60) candles. Values 15 and 30 therefore use the same 60 candles. A higher value can also shift replay sampling points. Do not interpret a winning value as an optimal number of elapsed minutes.
- Changing the horizon does not retrain or condition the saved model on that horizon. It changes which realized price is used for scoring. All current models retain their saved training target.
- The replay endpoint uses the first candle at or after the target time and can cross into the next session. Cross-session target counts are shown; these are not exact same-session horizon evaluations.
- Different intervals/periods can have different evaluated dates and sampled points. Comparisons describe each tested setting and are not paired statistical tests.
- Classifier price values are volatility-based projections added by the app. They are not trained price forecasts; use direction accuracy to rank classifiers.
- Persistence MAE is the error from forecasting no price change. Lower model MAE is better. Majority-direction accuracy is the constant-direction reference on each test.
- CSVs contain every successful tested setting; failures.json records unavailable datasets/windows/model errors. manifest.json records source snapshots and fitted-model SHA-256 hashes for reproducibility.

Artifacts: all_tested_combinations.csv, top_five_per_model.csv, best_per_model.csv, endpoint_verification.json, manifest.json, failures.json, and the frozen candles_*.csv files.
