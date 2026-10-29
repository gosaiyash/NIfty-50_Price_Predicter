"""Direction-only sweep over real frozen 30-session candles; no model retraining."""
from pathlib import Path
import sys
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import json
import time
from types import SimpleNamespace
import warnings
import numpy as np
import pandas as pd
from stockpredict_services.live_feature_engineering import build_model_features
from stockpredict_services.model_service import ModelService
from stockpredict_web.backend.routers import prediction as router
from stockpredict_web.backend.schemas import ReplayRangeTestRequest

SOURCE=ROOT/'experiments'/'replay_settings_results'
OUT=ROOT/'experiments'/'direction_accuracy_30d_results'
WINDOWS=list(range(30,241,15))
INTERVALS={'5m':5,'15m':15,'30m':30,'60m':60}

def main():
    OUT.mkdir(exist_ok=True)
    manifest=json.loads((SOURCE/'manifest.json').read_text())
    service=ModelService()
    models={}
    for m in manifest['models']:
        mid=m['id']
        path=ROOT/'data'/'models'/f'{mid}.joblib'
        service._model_path_cache[mid]=str(path)
        estimator=service._load(path)
        if hasattr(estimator,'n_jobs'): estimator.n_jobs=1
        models[mid]=estimator
    results=[]
    failures=[]
    started=time.monotonic()
    for interval,minutes in INTERVALS.items():
        frame=pd.read_csv(SOURCE/f'candles_30d_{interval}.csv')
        frame['datetime']=pd.to_datetime(frame.datetime,utc=True).dt.tz_convert('Asia/Kolkata')
        frame=frame.dropna(subset=['datetime','Close']).sort_values('datetime').drop_duplicates('datetime').reset_index(drop=True)
        full_features=build_model_features(frame)
        closes=frame.Close.to_numpy(dtype=float)
        stamps=np.array([p.value for p in frame.datetime],dtype=np.int64)
        days=frame.datetime.dt.strftime('%Y-%m-%d').to_numpy()
        clock=(frame.datetime.dt.hour*60+frame.datetime.dt.minute).to_numpy()
        for window in WINDOWS:
            history=max(window+30,60)
            indices=np.arange(history-1,len(frame))
            if len(indices)<1:
                failures.append({'interval':interval,'past_data':window,'reason':'Insufficient historical candles'})
                continue
            features=full_features.iloc[indices].copy()
            # All rolling features depend on at most 31 candles. Only the EMA
            # depends on the beginning of the finite history. Calculate it using
            # the identical pandas expression to retain the live feature contract.
            ema=np.array([frame.Close.iloc[i-history+1:i+1].ewm(span=10,adjust=False).mean().iloc[-1] for i in indices])
            features['ema_10']=ema
            features['ema_gap_10']=(closes[indices]-ema)/ema
            names=list(models[next(iter(models))].feature_names_in_)
            for pos in sorted(set([0,len(indices)//2,len(indices)-1])):
                idx=indices[pos]
                ref=build_model_features(frame.iloc[idx-history+1:idx+1].copy()).iloc[-1]
                np.testing.assert_allclose(features.iloc[pos][names].to_numpy(dtype=float),ref[names].to_numpy(dtype=float),rtol=1e-10,atol=1e-10)
            predictions={}
            for mid,model in models.items():
                model_names=list(model.feature_names_in_)
                X=features[model_names]
                if not np.isfinite(X.to_numpy(dtype=float)).all():
                    raise ValueError('Nonfinite model inputs')
                with warnings.catch_warnings(record=True): pred=np.asarray(model.predict(X))
                classifier='classifier' in mid or 'logistic' in mid
                direction=(pred.astype(int)==1).astype(int) if classifier else np.where(pred>closes[indices],1,np.where(pred<closes[indices],0,-1))
                predictions[mid]=direction
                pos=len(indices)//2
                idx=indices[pos]
                ref=service._predict_single(mid,frame.iloc[idx-history+1:idx+1].copy())
                if direction[pos] != (ref['predicted_direction'] if ref['predicted_direction'] is not None else -1):
                    raise AssertionError('Live/batch direction mismatch')
            for horizon in range(minutes,121,minutes):
                stride=horizon//minutes
                multiplier=max(1,int(np.ceil(len(indices)/(stride*120))))
                sampled=indices[::stride*multiplier]
                uncapped=indices[::stride]
                scores={}
                for label,origins in [('app',sampled),('full',uncapped)]:
                    origins=origins[(clock[origins]>=555)&(clock[origins]<=930)]
                    targets=np.searchsorted(stamps,stamps[origins]+horizon*60*10**9)
                    mask=targets<len(frame)
                    origins,targets=origins[mask],targets[mask]
                    delta=closes[targets]-closes[origins]
                    truth=np.where(delta>0,1,np.where(delta<0,0,-1))
                    same=days[origins]==days[targets]
                    for mid,direction in predictions.items():
                        predicted=direction[origins-(history-1)]
                        valid=(truth!=-1)&(predicted!=-1)
                        n=int(valid.sum())
                        correct=int(((truth==predicted)&valid).sum())
                        local=valid&same
                        local_n=int(local.sum())
                        local_correct=int(((truth==predicted)&local).sum())
                        scores.setdefault(mid,{})
                        scores[mid].update({f'{label}_samples':n,f'{label}_correct':correct,
                            f'{label}_accuracy':correct/n*100 if n else None,
                            f'{label}_same_session_samples':local_n,
                            f'{label}_same_session_correct':local_correct,
                            f'{label}_same_session_accuracy':local_correct/local_n*100 if local_n else None,
                            f'{label}_cross_session_targets':int((~same).sum()),
                            f'{label}_majority_baseline':max(int(((truth==1)&valid).sum()),int(((truth==0)&valid).sum()))/n*100 if n else None})
                for mid,score in scores.items():
                    if not score['app_samples'] or not score['full_samples']:
                        continue
                    results.append({'model_id':mid,'period':'30d','date_from':days[0],'date_to':days[-1],
                        'interval':interval,'past_data':window,'predict_after':horizon,**score})
            pd.DataFrame(results).to_csv(OUT/'all_direction_tests.csv',index=False)
            print(f'DONE {interval} past={window}; {len(results)} measured settings; {time.monotonic()-started:.0f}s',flush=True)
    df=pd.DataFrame(results)
    # Require a useful sample count both in the UI and the uncapped check.
    eligible=df[(df.app_samples>=30)&(df.full_samples>=60)].copy()
    tables={}
    for metric in ['app_accuracy','full_accuracy','full_same_session_accuracy']:
        subset=eligible if metric!='full_same_session_accuracy' else eligible[eligible.full_same_session_samples>=60]
        rank=subset.sort_values([metric,'full_samples','app_samples'],ascending=False)
        rank.to_csv(OUT/f'ranked_{metric}.csv',index=False)
        tables[metric]=rank
    primary=tables['app_accuracy']
    top=primary.groupby('model_id',sort=False).head(5)
    top.to_csv(OUT/'top_five_per_model.csv',index=False)
    class Provider:
        def fetch_raw(self,symbol,interval,period):
            f=pd.read_csv(SOURCE/f'candles_30d_{interval}.csv')
            f['datetime']=pd.to_datetime(f.datetime,utc=True).dt.tz_convert('Asia/Kolkata')
            return f
    router.get_services=lambda:SimpleNamespace(data=SimpleNamespace(provider=Provider()),models=service)
    checks=[]
    winners=primary.groupby('model_id',sort=False).head(1)
    winners.to_csv(OUT/'best_direction_per_model.csv',index=False)
    for _,r in winners.iterrows():
        req=ReplayRangeTestRequest(symbol='NIFTY50',period='30d',model_id=r.model_id,interval=r.interval,
            date_from=r.date_from,date_to=r.date_to,input_window_minutes=int(r.past_data),horizon_minutes=int(r.predict_after))
        actual=router.run_replay_range_test(req)
        assert actual.evaluated_direction_samples==int(r.app_samples), (r.model_id,actual.evaluated_direction_samples,int(r.app_samples))
        assert actual.correct_direction==int(r.app_correct), (r.model_id,actual.correct_direction,int(r.app_correct))
        checks.append({'model_id':r.model_id,'passed':True,'correct':actual.correct_direction,'samples':actual.evaluated_direction_samples,'accuracy':actual.direction_accuracy})
        print('ENDPOINT VERIFIED',r.model_id,actual.direction_accuracy,flush=True)
    (OUT/'endpoint_verification.json').write_text(json.dumps(checks,indent=2),encoding='utf-8')
    metadata={'elapsed_seconds':time.monotonic()-started,'settings_tested':len(df),'windows':WINDOWS,
        'horizons':'Every candle-size multiple through 120 minutes','source_manifest':str(SOURCE/'manifest.json'),
        'ranking_min_app_samples':30,'ranking_min_full_samples':60,'skipped_windows':failures}
    (OUT/'method.json').write_text(json.dumps(metadata,indent=2),encoding='utf-8')
    lines=['# Direction accuracy only: 30-day live replay','',
        f'{len(df):,} individual-model settings measured on the frozen 30-session market snapshots. Price score is not used anywhere in these rankings.',
        '', 'Dates: 2026-09-16 to 2026-10-29. Every available 30-day interval (5m, 15m, 30m, 60m); past-data fields 30–240 in steps of 15; horizons every candle-size multiple through 120 minutes. No ensemble models.',
        '', 'Accuracy = correct up/down predictions / evaluated non-flat predictions. All fields are the UI field values; the current app uses the past-data field as a candle-history selector, not elapsed minutes.',
        '', 'App replay uses at most 120 forecasts. Full recheck removes that cap but retains the horizon stride. Same-session recheck additionally excludes targets in a later session. Ranked settings require at least 30 app evaluations and 60 full evaluations. Each per-model app winner was verified through the actual replay endpoint.',
        '', '## Best tested direction-accuracy setting for each model','',
        '| Model | Candle | Past-data field | Predict after | App accuracy (correct/tested) | Uncapped accuracy (correct/tested) |',
        '|---|---|---:|---:|---|---|']
    for _,r in winners.iterrows():
        name=json.loads((ROOT/'data'/'models'/f'{r.model_id}.json').read_text())['model_name']
        lines.append(f'| {name} | {r.interval} | {int(r.past_data)} | {int(r.predict_after)} min | {r.app_accuracy:.2f}% ({int(r.app_correct)}/{int(r.app_samples)}) | {r.full_accuracy:.2f}% ({int(r.full_correct)}/{int(r.full_samples)}) |')
    lines += ['', 'These settings maximize the app replay score within the tested grid. The uncapped column rechecks the same setting; it is not a separately optimized setting. All dates and ranking criteria above apply to every model.', '',
        '## Top five per individual model by app replay direction accuracy','']
    for mid in winners.model_id:
        name=json.loads((ROOT/'data'/'models'/f'{mid}.json').read_text())['model_name']
        lines += [f'### {name}','','| Candle | Past-data field | Predict after | App correct / tested | App accuracy | Full correct / tested | Full accuracy | Same-session full accuracy |','|---|---:|---:|---|---:|---|---:|---:|']
        for _,r in top[top.model_id==mid].iterrows():
            lines.append(f'| {r.interval} | {int(r.past_data)} | {int(r.predict_after)} min | {int(r.app_correct)}/{int(r.app_samples)} | {r.app_accuracy:.2f}% | {int(r.full_correct)}/{int(r.full_samples)} | {r.full_accuracy:.2f}% | {r.full_same_session_accuracy:.2f}% ({int(r.full_same_session_samples)} tests) |')
        lines += ['']
    lines += ['## Strongest uncapped same-session settings','','| Model | Candle | Past-data field | Predict after | Correct / tested | Direction accuracy |','|---|---|---:|---:|---|---:|']
    for _,r in tables['full_same_session_accuracy'].groupby('model_id',sort=False).head(1).iterrows():
        lines.append(f'| {r.model_id} | {r.interval} | {int(r.past_data)} | {int(r.predict_after)} min | {int(r.full_same_session_correct)}/{int(r.full_same_session_samples)} | {r.full_same_session_accuracy:.2f}% |')
    lines += ['', 'These are observed maxima on the same data used to choose the settings. They do not establish future accuracy. The full and same-session checks use the same dates and are robustness checks, not an unseen holdout. Past-data values affect warmup and sampling as well as feature history. High sampled accuracy can therefore come from which points the app samples. Existing fitted models were evaluated, not retrained for new horizons.', '',
        'Reproduce: python experiments/direction_accuracy_30d.py. Snapshots and artifact hashes are recorded in ../replay_settings_results/manifest.json.']
    (OUT/'REPORT.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print('FINISHED',len(df),'settings',flush=True)
    print(primary.head(5).to_string(index=False),flush=True)

if __name__=='__main__':main()
