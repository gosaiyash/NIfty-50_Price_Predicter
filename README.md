# StockPredict Web Application

A full-stack modern web application converted from the PySide6 desktop-based **StockPredict** platform (`StockPredict_phase15_1_multi_model`).

The application runs in modern web browsers while reusing the existing Python machine learning models, model training pipeline, SQLite database, data services, live market provider, and evaluation logic without code duplication or data fabrication.

---

## 1. System Architecture

```text
User Web Browser (Chrome / Edge / Firefox / Safari)
                          |
                          v
        React 18 + TypeScript + Vite + Tailwind CSS
      (Recharts, Lucide Icons, React Router, Typed Client)
                          |
                          | REST API (JSON / Multipart Upload)
                          v
            FastAPI + Uvicorn Web Server
          (stockpredict_web/backend/app.py)
                          |
                          v
            Application Service Layer
          (stockpredict_app.build_application)
       +---------------------------------------------+
       |                      |                      |
       v                      v                      v
Live Prediction        Model Training         Evaluation
       |                      |                      |
       +----------------------+----------------------+
                              |
                     SQLite Storage & Artifacts
             (data/stockpredict.db & data/models/*.joblib)
```

---

## 2. Key Features Across Pages

### 1. Dashboard (`/`)
- Real-time telemetry: NIFTY 50 close price, 1-minute price change ($\Delta$ and \%), evaluated prediction counter, live directional accuracy.
- Interactive NIFTY 50 1-minute trajectory area chart.
- Latest live prediction card with actual vs. predicted values and error stats.
- Registered model capabilities overview (XGBoost Regressor, CNN, active/inactive status).
- Recent predictions ledger loaded directly from SQLite.

### 2. Prediction Studio (`/prediction`)
- **Live Prediction Mode**:
  - Live parameter configuration: Symbol (`NIFTY50`), Interval (`1m`), Input Window (30m), Horizon (5m), and active model selection.
  - **Load Market Window**: fetches real 1-minute candles from yfinance and displays OHLC data in an interactive table.
  - **Run Live Prediction**: triggers real model inference, calculates direction, and records the prediction in SQLite.
  - **Evaluate Pending**: checks completed target windows against realized market prices.
- **Historical / CSV Test Mode**:
  - Backtesting against selected CSV datasets across customizable date ranges and daily market hours (09:15 - 15:30 IST).
  - Supports all 6 models (3 regression and 3 classification algorithms).
  - Validation metrics: MAE, RMSE, $R^2$, Direction Accuracy, Persistence Baseline (Regression) or Accuracy, Precision, Recall, F1, Majority Baseline (Classification).
  - Actual vs. Predicted interactive backtest chart.
  - Full sample-by-sample evaluation rows table.

### 3. Model Lab (`/model-lab`)
- **Six-Model Sequential Batch Training**:
  - **Regression**: Polynomial Regression, Random Forest Regressor, XGBoost Regressor (`target_future_close`).
  - **Classification**: Logistic Regression, Random Forest Classifier, XGBoost Classifier (`target_direction`).
- Dataset selection with structural feature inspection (`Inspect Dataset`).
- Chronological train/validation splitting, hyperparameter controls (Max Depth, Estimators, Sample limits).
- Sequential batch execution preventing CPU/memory contention, outputting independent `.joblib` and metadata `.json` artifacts in `data/models/`.
- Live registry table displaying all trained models stored in SQLite.

### 4. Market Information (`/market-info`)
- Real-time NIFTY 50 index telemetry (NSE India).
- NSE Session trading hours tracking: active market status indicator (09:15 - 15:30 IST, Monday to Friday).
- Day high, low, open, close, and intraday trajectory chart.

### 5. Data Manager (`/data-manager`)
- Dataset management: lists all CSV datasets with sizes and modification dates.
- CSV uploader for new market datasets.
- **Generate Test CSV**: 1-click generator for realistic NIFTY 50 datasets containing all 29 technical indicators and target columns.
- Comprehensive Dataset Inspector: row count, column types, null counts, target readiness verification (`target_future_close`, `target_direction`), and first 10 rows data preview.

### 6. Prediction History (`/history`)
- Complete audit ledger of all predictions recorded in SQLite.
- Filter by status (`ALL`, `PENDING`, `EVALUATED`, `FAILED`, `TARGET_UNAVAILABLE`).
- Detailed prediction record inspection modal.
- **Trader Feedback Dialog**: records trader feedback (Helpful/Unhelpful, observed price, comments) directly into SQLite `user_feedback` table.

### 7. Settings & Diagnostics (`/settings`)
- User preferences: Trading feedback toggle, default symbol, interval, input window, and horizon.
- Real-time system diagnostics: SQLite database path, file size, model directory, registered model count, total predictions logged.

---

## 3. Running the Application

### Download the trained models

The trained model binaries are stored with Git LFS because several exceed GitHub's normal file-size limit. After cloning, install Git LFS and download the model files before starting the application:

```bash
git lfs install
git lfs pull
```

The current model files total approximately 1.1 GB. The large training CSV is excluded from Git; add your dataset locally to train new models.

### Replay experiments and results

The web interface supports selecting several individual models, comparing their date-range results, and viewing each model's chart. Results include direction accuracy and price accuracy; classifier prices are direction-based projections.

Reproducible experiment scripts and frozen market snapshots are included under `experiments/`:

- [Individual model settings comparison](experiments/replay_settings_results/REPORT.md)
- [Direction accuracy on 30-day live replay data](experiments/direction_accuracy_30d_results/REPORT.md)

These reports contain measured results for the saved model versions and describe sampling limitations.

### Option A: Launch the Web Application (Recommended)

Run the unified Python server from the root build directory:

```bash
python run_stockpredict_web.py --port 8000
```

If port 8000 is already serving StockPredict, stop that server with `Ctrl+C` in its original terminal before relaunching. The launcher will not silently switch ports, which keeps the UI and API on the same server.

Open your browser at:
- **Web Application**: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- **Interactive Swagger API Docs**: [http://127.0.0.1:8000/api/docs](http://127.0.0.1:8000/api/docs)

### Option B: Frontend Development Mode (Hot Reload)

To run the Vite development server with hot-module replacement alongside the backend:

1. Start the FastAPI backend:
   ```bash
   python run_stockpredict_web.py --port 8000
   ```
2. Start the Vite dev server:
   ```bash
   cd stockpredict_web/frontend
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173). API requests are automatically proxied to port 8000.

### Option C: Run Existing Desktop Application (Preserved)

The original PySide6 desktop application remains fully functional and runnable:

```bash
python run_stockpredict_ui.py
```

---

## 4. Health Check & API Verification

Verify that the backend is responding and models are active:

```bash
# Health Check endpoint
curl http://127.0.0.1:8000/api/health

# Interactive Swagger UI API Documentation
http://127.0.0.1:8000/api/docs
```
