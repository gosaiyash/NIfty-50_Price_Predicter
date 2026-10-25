from __future__ import annotations
from pathlib import Path
import sqlite3


SCHEMA = '''
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS models (
    model_id TEXT PRIMARY KEY,
    model_name TEXT NOT NULL,
    version TEXT NOT NULL,
    status TEXT NOT NULL,
    symbol TEXT,
    interval TEXT,
    input_window_minutes INTEGER,
    prediction_horizon_minutes INTEGER,
    feature_count INTEGER,
    artifact_path TEXT,
    metadata_json TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS predictions (
    prediction_id TEXT PRIMARY KEY,
    model_id TEXT NOT NULL,
    symbol TEXT NOT NULL,
    interval TEXT NOT NULL,
    input_window_minutes INTEGER NOT NULL,
    prediction_horizon_minutes INTEGER NOT NULL,
    prediction_time TEXT NOT NULL,
    target_time TEXT NOT NULL,
    input_start TEXT NOT NULL,
    input_end TEXT NOT NULL,
    predicted_price REAL NOT NULL,
    predicted_direction INTEGER,
    confidence REAL,
    status TEXT NOT NULL,
    actual_price REAL,
    price_error REAL,
    price_error_pct REAL,
    direction_correct INTEGER,
    evaluated_at TEXT,
    input_snapshot_json TEXT,
    notes_json TEXT,
    FOREIGN KEY(model_id) REFERENCES models(model_id)
);

CREATE TABLE IF NOT EXISTS user_feedback (
    feedback_id INTEGER PRIMARY KEY AUTOINCREMENT,
    prediction_id TEXT NOT NULL UNIQUE,
    feedback_enabled INTEGER NOT NULL DEFAULT 0,
    correct INTEGER,
    actual_price REAL,
    comment TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(prediction_id) REFERENCES predictions(prediction_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_predictions_status
    ON predictions(status);

CREATE INDEX IF NOT EXISTS idx_predictions_target_time
    ON predictions(target_time);

CREATE INDEX IF NOT EXISTS idx_predictions_model
    ON predictions(model_id);

CREATE INDEX IF NOT EXISTS idx_predictions_prediction_time
    ON predictions(prediction_time);
'''


class Database:
    def __init__(self, path: str | Path):
        self.path = str(path)
        Path(self.path).parent.mkdir(parents=True, exist_ok=True)

    from contextlib import contextmanager

    @contextmanager
    def connect(self):
        conn = sqlite3.connect(self.path)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON")
        try:
            yield conn
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def initialize(self):
        with self.connect() as conn:
            conn.executescript(SCHEMA)
            conn.execute('''
                INSERT OR IGNORE INTO models (
                    model_id, model_name, version, status, symbol, interval,
                    input_window_minutes, prediction_horizon_minutes, created_at
                ) VALUES (
                    'all_models_ensemble', 'All Models (Combined / Ensemble)', 'v1', 'ACTIVE', 'NIFTY50', '1m', 30, 5, datetime('now')
                )
            ''')
            conn.commit()
