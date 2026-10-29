"""Rank measured settings and validate winners through the real replay endpoint."""
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import json
from types import SimpleNamespace
import numpy as np
import pandas as pd
from stockpredict_services.model_service import ModelService
from stockpredict_web.backend.routers import prediction as router
from stockpredict_web.backend.schemas import ReplayRangeTestRequest

OUT = ROOT / 'experiments' / 'replay_settings_results'
MINUTES = {'1m': 1, '5m': 5, '15m': 15, '30m': 30, '60m': 60}

def main():
    manifest = json.loads((OUT/'manifest.json').read_text())
    data = pd.read_csv(OUT/'all_tested_combinations.csv')
    valid = data[(data.direction_samples >= 30) & data.apply(lambda r: r.predict_after >= MINUTES[r.interval] and r.predict_after % MINUTES[r.interval] == 0, axis=1)].copy()
    valid['prefer_default_window'] = (valid.past_data == 30).astype(int)
    leaders = []
    for model in manifest['models']:
        mid = model['id']
        subset = valid[valid.model_id == mid]
        for ranking in (['direction'] if 'classifier' in mid or 'logistic' in mid else ['price', 'direction']):
            cols = ['price_score', 'direction_accuracy', 'samples'] if ranking == 'price' else ['direction_accuracy', 'price_score', 'direction_samples']
            ranked = subset.sort_values(cols+['prefer_default_window'], ascending=False)
            # Keep one representative when settings produce identical measured results.
            ranked = ranked.drop_duplicates(['period','interval','predict_after','price_score','direction_accuracy','samples'])
            for rank, row in enumerate(ranked.head(5).to_dict('records'),1):
                leaders.append({'ranking':ranking,'rank':rank,**row})
    df = pd.DataFrame(leaders).drop(columns=['prefer_default_window'])
    df.to_csv(OUT/'top_five_per_model.csv',index=False)
    service = ModelService()
    for model in manifest['models']:
        mid = model['id']
        path = ROOT/'data'/'models'/f'{mid}.joblib'
        service._model_path_cache[mid] = str(path)
        estimator = service._load(path)
        # Same fitted estimators, serial tree prediction avoids repeated worker startup.
        if hasattr(estimator,'n_jobs'):
            estimator.n_jobs = 1
    class SnapshotProvider:
        def fetch_raw(self,symbol,interval,period):
            frame = pd.read_csv(OUT/f'candles_{period}_{interval}.csv')
            frame['datetime'] = pd.to_datetime(frame.datetime,utc=True).dt.tz_convert('Asia/Kolkata')
            return frame
    router.get_services = lambda: SimpleNamespace(data=SimpleNamespace(provider=SnapshotProvider()),models=service)
    checks = []
    winners = []
    for model in manifest['models']:
        mid = model['id']
        ranking = 'direction' if 'classifier' in mid or 'logistic' in mid else 'price'
        row = df[(df.model_id==mid)&(df.ranking==ranking)&(df['rank']==1)].iloc[0]
        req = ReplayRangeTestRequest(symbol='NIFTY50',interval=row.interval,model_id=mid,
            date_from=row.date_from,date_to=row.date_to,input_window_minutes=int(row.past_data),
            horizon_minutes=int(row.predict_after),period=row.period)
        actual = router.run_replay_range_test(req)
        assert actual.samples == int(row.samples), (mid,'samples')
        assert actual.correct_direction == int(row.direction_correct), (mid,'direction')
        if row.task == 'classification':
            assert actual.task_type == 'classification' and actual.regression_accuracy is None
        else:
            assert np.isclose(actual.regression_accuracy,row.price_score,atol=1e-7,rtol=0), (mid,'price')
        checks.append({'model':mid,'passed':True,'samples':actual.samples,
            'direction_accuracy':actual.direction_accuracy,'price_score':actual.regression_accuracy})
        winners.append(row.to_dict())
        print('VERIFIED',mid,actual.samples,actual.direction_accuracy,actual.regression_accuracy,flush=True)
    (OUT/'endpoint_verification.json').write_text(json.dumps(checks,indent=2),encoding='utf-8')
    pd.DataFrame(winners).to_csv(OUT/'best_per_model.csv',index=False)
    lines = ['# Individual model replay settings: measured results','',
        f"Data downloaded and frozen for this experiment. Run started: {manifest['started_at']}. No combined/ensemble model was tested.", '',
        '## What was tested','',
        '- Candle sizes: 1, 5, 15, 30, 60 minutes.',
        '- Use past data field: 15, 30, 60, 120, 240.',
        '- Predict after field: 5, 10, 15, 30, 60, 120 minutes.',
        '- Replay periods: all available sessions in 7d and 30d. One-minute/30d is unavailable and excluded.',
        f'- {len(data):,} successfully measured individual-model combinations; {len(valid):,} meet ranking requirements.',
        '- App replay rules retained: at most 120 forecasts per combination, same warmup, stride, feature creation, and target lookup.',
        '- No training, database history writes, model file changes, or fabricated prices.',
        '- Each batch was checked against a single-model live prediction. Each of the six primary winners also passed the actual replay endpoint on the frozen data.', '',
        '## Ranking rules','',
        'Regressors are ranked by price score = max(0, 100 - mean absolute percentage error). This is the app\'s regression accuracy label, not the percentage of correct trades. Classifiers are ranked by correct non-flat up/down predictions divided by evaluated directional predictions. Regression direction rankings are included separately.', '',
        'Ranked settings must have at least 30 directional evaluations and a horizon at least as long as, and divisible by, the candle size. Exact performance ties for the same interval/period/horizon/sample count are represented once, preferring past-data=30 when available. All tested values, including ties and excluded settings, remain in the CSV.', '',
        '## Data actually used','',
        '| Period | Candle | Start date | End date | Sessions | Candles |',
        '|---|---|---|---|---:|---:|']
    for d in manifest['datasets']:
        lines.append(f"| {d['period']} | {d['interval']} | {d['date_from']} | {d['date_to']} | {d['sessions']} | {d['candles']} |")
    for model in manifest['models']:
        mid=model['id']
        meta=json.loads((ROOT/'data'/'models'/f'{mid}.json').read_text())
        lines += ['',f"## {meta['model_name']}",'',
            f"Existing model trained through {model['training_date_to']}; training candle {model['training_interval']}, training horizon {model['training_horizon']} minutes."]
        for ranking in df[df.model_id==mid].ranking.unique():
            lines += ['',f"### Top five by {'price score' if ranking=='price' else 'direction accuracy'}",'',
                '| Rank | Candle | Past-data field | Predict after (min) | Period | Dates tested | Price score % | Direction % (correct/evaluated) | MAE / persistence MAE | Majority direction % | Cross-session targets |',
                '|---:|---|---:|---:|---|---|---:|---|---|---:|---:|']
            for _,r in df[(df.model_id==mid)&(df.ranking==ranking)].iterrows():
                lines.append(f"| {int(r['rank'])} | {r.interval} | {int(r.past_data)} | {int(r.predict_after)} | {r.period} | {r.date_from} – {r.date_to} | {r.price_score:.5f} | {r.direction_accuracy:.2f} ({int(r.direction_correct)}/{int(r.direction_samples)}) | {r.mae:.2f} / {r.baseline_mae:.2f} | {r.majority_direction_baseline:.2f} | {int(r.cross_session_targets)} |")
    lines += ['', '## How to interpret these results','',
        '- These are the best observed settings within this finite tested grid, on recent replay data; future accuracy has not been established. Choosing settings on these same data gives optimistic results; verify on later unseen sessions before treating them as reliable.',
        '- The past-data field is currently implemented as a candle-history selector, not elapsed minutes: history_size=max(field+30,60) candles. Values 15 and 30 therefore use the same 60 candles. A higher value can also shift replay sampling points. Do not interpret a winning value as an optimal number of elapsed minutes.',
        '- Changing the horizon does not retrain or condition the saved model on that horizon. It changes which realized price is used for scoring. All current models retain their saved training target.',
        '- The replay endpoint uses the first candle at or after the target time and can cross into the next session. Cross-session target counts are shown; these are not exact same-session horizon evaluations.',
        '- Different intervals/periods can have different evaluated dates and sampled points. Comparisons describe each tested setting and are not paired statistical tests.',
        '- Classifier price values are volatility-based projections added by the app. They are not trained price forecasts; use direction accuracy to rank classifiers.',
        '- Persistence MAE is the error from forecasting no price change. Lower model MAE is better. Majority-direction accuracy is the constant-direction reference on each test.',
        '- CSVs contain every successful tested setting; failures.json records unavailable datasets/windows/model errors. manifest.json records source snapshots and fitted-model SHA-256 hashes for reproducibility.', '',
        'Artifacts: all_tested_combinations.csv, top_five_per_model.csv, best_per_model.csv, endpoint_verification.json, manifest.json, failures.json, and the frozen candles_*.csv files.']
    (OUT/'REPORT.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print('REPORT',OUT/'REPORT.md',flush=True)

if __name__=='__main__': main()
