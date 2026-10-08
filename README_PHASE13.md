# Phase 13 — Real Dashboard

Phase 13 upgrades the Dashboard page while preserving the Phase 12 service architecture.

## Added
- Real NIFTY 50 1-minute market data through `DataService`
- Live current-price metric
- Latest 1-minute candle change
- Dependency-free Qt price chart
- Latest prediction summary from SQLite
- Evaluated prediction count and live direction accuracy
- Recent predictions table
- Model capability summary
- Automatic dashboard refresh every 60 seconds
- Explicit unavailable/error states; no fabricated market values

## Run

```bat
py -3.14 run_stockpredict_ui.py
```

## Smoke test

```bat
run_phase13_test.bat
```

The live dashboard may show `Market data unavailable` when yfinance has no usable intraday response. That is an explicit real-data state, not a fallback/mock value.
