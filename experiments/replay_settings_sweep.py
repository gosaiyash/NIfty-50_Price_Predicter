"""Measure individual-model settings against frozen provider data, without DB writes.

Replicates the replay endpoint's window, stride, target lookup and 120-sample cap.
Batch prediction avoids reloading/predicting each estimator once per candle.
"""
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import hashlib
import json
import math
import time
import warnings
import numpy as np
import pandas as pd
from stockpredict_live.provider import YFinanceProvider
from stockpredict_services.model_service import ModelService
from stockpredict_services.live_feature_engineering import build_model_features

OUT = ROOT / 'experiments' / 'replay_settings_results'
INTERVALS = {'1m': 1, '5m': 5, '15m': 15, '30m': 30, '60m': 60}
WINDOWS = [15, 30, 60, 120, 240]
HORIZONS = [5, 10, 15, 30, 60, 120]
MODEL_IDS = ['polynomial_regressor_v1', 'random_forest_regressor_v1',
             'xgboost_regressor_v1', 'logistic_regression_v1',
             'random_forest_classifier_v1', 'xgboost_classifier_v1']

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    provider = YFinanceProvider()
    service = ModelService()
    manifest = {'started_at': pd.Timestamp.now(tz='UTC').isoformat(), 'grid': {
        'intervals': list(INTERVALS), 'periods': ['7d', '30d'],
        'input_windows': WINDOWS, 'horizons': HORIZONS}, 'datasets': [], 'models': []}
    for mid in MODEL_IDS:
        path = ROOT / 'data' / 'models' / f'{mid}.joblib'
        meta = json.loads(path.with_suffix('.json').read_text(encoding='utf-8'))
        manifest['models'].append({'id': mid, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
            'trained_at': meta.get('trained_at'), 'training_date_to': meta.get('date_to'),
            'training_interval': meta.get('interval'), 'training_horizon': meta.get('horizon_minutes')})
        service._model_path_cache[mid] = str(path)
    results, failures = [], []
    started = time.monotonic()
    for period in ['7d', '30d']:
        for interval, minutes in INTERVALS.items():
            if interval == '1m' and period == '30d':
                continue  # Yahoo only supplies seven days for one-minute candles.
            file = OUT / f'candles_{period}_{interval}.csv'
            try:
                if file.exists():
                    frame = pd.read_csv(file)
                else:
                    frame = provider.fetch_raw('NIFTY50', interval=interval, period=period)
                    frame.to_csv(file, index=False)
                frame['datetime'] = pd.to_datetime(frame['datetime'], utc=True).dt.tz_convert('Asia/Kolkata')
                frame = frame.dropna(subset=['datetime', 'Close']).sort_values('datetime').drop_duplicates('datetime').reset_index(drop=True)
                if frame.empty:
                    raise ValueError('No candles')
            except Exception as exc:
                failures.append({'period': period, 'interval': interval, 'error': str(exc)})
                print(f'DATA FAILED {period} {interval}: {exc}', flush=True)
                continue
            start_date, end_date = str(frame.datetime.iloc[0].date()), str(frame.datetime.iloc[-1].date())
            manifest['datasets'].append({'period': period, 'interval': interval, 'date_from': start_date,
                'date_to': end_date, 'candles': len(frame), 'sessions': frame.datetime.dt.date.nunique(),
                'sha256': hashlib.sha256(file.read_bytes()).hexdigest()})
            timestamps = np.array([p.value for p in frame.datetime], dtype=np.int64)
            closes = frame.Close.to_numpy(dtype=float)
            print(f'DATA {period} {interval}: {len(frame)} candles, {start_date} to {end_date}', flush=True)
            for window in WINDOWS:
                history = max(window + 30, 60)
                plans = {}
                for horizon in HORIZONS:
                    stride = max(1, int(np.ceil(horizon / minutes)))
                    sample_stride = stride * max(1, int(np.ceil(max(0, len(frame) - history + 1) / (stride * 120))))
                    pairs = []
                    for idx in range(history - 1, len(frame), sample_stride):
                        point = frame.datetime.iloc[idx]
                        if not 555 <= point.hour * 60 + point.minute <= 930:
                            continue
                        target = int(np.searchsorted(timestamps, point.value + horizon * 60 * 10**9))
                        if target < len(frame):
                            pairs.append((idx, target))
                    plans[horizon] = pairs
                indices = sorted({i for pairs in plans.values() for i, _ in pairs})
                if not indices:
                    failures.append({'period': period, 'interval': interval, 'window': window,
                        'error': f'No evaluable rows: needs {history} historical candles'})
                    continue
                feature_rows, volatility = [], []
                for idx in indices:
                    sample = frame.iloc[max(0, idx-history+1):idx+1].copy()
                    feature_rows.append(build_model_features(sample).tail(1))
                    volatility.append(float(sample.Close.pct_change().tail(5).abs().mean() or .002))
                features = pd.concat(feature_rows, ignore_index=True)
                positions = {idx: pos for pos, idx in enumerate(indices)}
                current = closes[indices]
                for mid in MODEL_IDS:
                    try:
                        model = service._load(Path(service._model_path_cache[mid]))
                        names = list(model.feature_names_in_) if hasattr(model, 'feature_names_in_') else service._fallback_feature_names(features)
                        X = features[names].replace([np.inf, -np.inf], np.nan)
                        if X.isna().any(axis=None):
                            raise ValueError('Feature rows contain NaN; no cross-sample filling allowed')
                        with warnings.catch_warnings(record=True) as caught:
                            predicted = np.asarray(model.predict(X))
                        is_classifier = 'classifier' in mid or 'logistic' in mid
                        if is_classifier:
                            direction = (predicted.astype(int) == 1).astype(int)
                            price = current * (1 + np.where(direction == 1, 1, -1) * np.asarray(volatility))
                        else:
                            price = predicted.astype(float)
                            direction = np.where(price > current, 1, np.where(price < current, 0, -1))
                        # Check batching against the actual single-model live inference path.
                        check_idx = indices[len(indices)//2]
                        reference = service._predict_single(mid, frame.iloc[max(0, check_idx-history+1):check_idx+1].copy())
                        pos = positions[check_idx]
                        if not np.isclose(price[pos], reference['predicted_price'], rtol=1e-10, atol=1e-7):
                            raise AssertionError('Batch/single prediction mismatch')
                        for horizon, pairs in plans.items():
                            if not pairs:
                                continue
                            origin = np.array([i for i, _ in pairs])
                            target = np.array([j for _, j in pairs])
                            take = np.array([positions[i] for i in origin])
                            actual = closes[target]
                            pred = price[take]
                            delta = actual-closes[origin]
                            actual_dir = np.where(delta > 0, 1, np.where(delta < 0, 0, -1))
                            valid = (actual_dir != -1) & (direction[take] != -1)
                            n = int(valid.sum())
                            correct = int((direction[take][valid] == actual_dir[valid]).sum())
                            error_pct = np.abs(pred-actual)/np.abs(actual)*100
                            same_day = sum(frame.datetime.iloc[i].date() == frame.datetime.iloc[j].date() for i,j in pairs)
                            baseline = np.abs(closes[origin]-actual)
                            result = {'model_id': mid, 'task': 'classification' if is_classifier else 'regression',
                                'period': period, 'date_from': start_date, 'date_to': end_date,
                                'interval': interval, 'past_data': window, 'predict_after': horizon,
                                'samples': len(pairs), 'direction_samples': n, 'direction_correct': correct,
                                'direction_accuracy': correct/n*100 if n else None,
                                'price_score': max(0.,100-float(error_pct.mean())),
                                'mape': float(error_pct.mean()), 'mae': float(np.abs(pred-actual).mean()),
                                'baseline_mae': float(baseline.mean()), 'cross_session_targets': len(pairs)-same_day,
                                'majority_direction_baseline': max(int((actual_dir[valid]==1).sum()),int((actual_dir[valid]==0).sum()))/n*100 if n else None,
                                'prediction_warnings': sorted(set(str(w.message) for w in caught))}
                            results.append(result)
                    except Exception as exc:
                        failures.append({'model': mid, 'period': period, 'interval': interval, 'window': window, 'error': str(exc)})
                pd.DataFrame(results).to_csv(OUT / 'all_tested_combinations.csv', index=False)
                (OUT / 'failures.json').write_text(json.dumps(failures, indent=2), encoding='utf-8')
                print(f'DONE {period} {interval} window={window}: {len(indices)} prediction inputs; {len(results)} measured combinations; {time.monotonic()-started:.0f}s', flush=True)
            (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2, default=int), encoding='utf-8')
    manifest['elapsed_seconds'] = time.monotonic()-started
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2, default=int), encoding='utf-8')
    (OUT / 'failures.json').write_text(json.dumps(failures, indent=2), encoding='utf-8')
    if not results:
        raise SystemExit('No results: inspect failures.json')
    df = pd.DataFrame(results)
    leaders = []
    for mid in MODEL_IDS:
        subset = df[(df.model_id == mid) & (df.direction_samples >= 30)].copy()
        for ranking in (['direction'] if 'classifier' in mid or 'logistic' in mid else ['price', 'direction']):
            columns = ['price_score', 'direction_accuracy', 'samples'] if ranking == 'price' else ['direction_accuracy', 'price_score', 'direction_samples']
            ranked = subset.sort_values(columns, ascending=False).drop_duplicates(['period','interval','predict_after','price_score','direction_accuracy'])
            for rank, row in enumerate(ranked.head(5).to_dict('records'), 1):
                leaders.append({'ranking': ranking, 'rank': rank, **row})
    pd.DataFrame(leaders).to_csv(OUT / 'top_five_per_model.csv', index=False)
    print('FINISHED', len(results), 'combinations;', len(failures), 'failed data/window/model cases', flush=True)

if __name__ == '__main__':
    main()
