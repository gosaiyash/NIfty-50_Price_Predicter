"""
Update all model registry paths to the latest/current workspace path.
Updates:
1. SQLite database (data/stockpredict.db -> models table)
2. All model metadata JSON files in data/models/
3. All checkpoint metadata JSON files in data/models/checkpoints/
"""
from __future__ import annotations
import json
import sqlite3
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
MODELS_DIR = PROJECT_ROOT / "data" / "models"
CHECKPOINTS_DIR = MODELS_DIR / "checkpoints"
DB_PATH = PROJECT_ROOT / "data" / "stockpredict.db"

def update_database():
    print(f"Connecting to DB: {DB_PATH}")
    conn = sqlite3.connect(DB_PATH)
    try:
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()

        rows = cursor.execute("SELECT * FROM models").fetchall()
        updated_count = 0
        for row in rows:
            model_id = row["model_id"]
            old_art_path = row["artifact_path"]
            old_meta_json = row["metadata_json"]

            new_art_path = old_art_path
            if old_art_path and old_art_path.lower() != "ensemble":
                filename = Path(old_art_path).name
                expected_file = MODELS_DIR / filename
                if not expected_file.exists():
                    expected_ckpt = CHECKPOINTS_DIR / filename
                    if expected_ckpt.exists():
                        expected_file = expected_ckpt
                new_art_path = str(expected_file.resolve())

            new_meta_json = old_meta_json
            if old_meta_json:
                try:
                    meta = json.loads(old_meta_json)
                    if "artifact_path" in meta and meta["artifact_path"] and meta["artifact_path"].lower() != "ensemble":
                        fn = Path(meta["artifact_path"]).name
                        target = CHECKPOINTS_DIR / fn if (CHECKPOINTS_DIR / fn).exists() else MODELS_DIR / fn
                        meta["artifact_path"] = str(target.resolve())
                    if "metadata_path" in meta and meta["metadata_path"]:
                        fn = Path(meta["metadata_path"]).name
                        target = CHECKPOINTS_DIR / fn if (CHECKPOINTS_DIR / fn).exists() else MODELS_DIR / fn
                        meta["metadata_path"] = str(target.resolve())
                    new_meta_json = json.dumps(meta, ensure_ascii=False)
                except Exception as e:
                    print(f"  Error parsing metadata_json for {model_id}: {e}")

            if new_art_path != old_art_path or new_meta_json != old_meta_json:
                cursor.execute(
                    "UPDATE models SET artifact_path = ?, metadata_json = ? WHERE model_id = ?",
                    (new_art_path, new_meta_json, model_id)
                )
                print(f"  Updated model in DB: {model_id} -> {new_art_path}")
                updated_count += 1

        conn.commit()
    finally:
        conn.close()
    print(f"DB update complete. {updated_count} models updated.")


def update_json_files():
    print(f"\nScanning JSON files in {MODELS_DIR}...")
    models_json_updated = 0
    for p in MODELS_DIR.glob("*.json"):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            modified = False
            if "artifact_path" in data and data["artifact_path"]:
                fn = Path(data["artifact_path"]).name
                new_path = str((MODELS_DIR / fn).resolve())
                if data["artifact_path"] != new_path:
                    data["artifact_path"] = new_path
                    modified = True
            if "metadata_path" in data and data["metadata_path"]:
                fn = Path(data["metadata_path"]).name
                new_path = str((MODELS_DIR / fn).resolve())
                if data["metadata_path"] != new_path:
                    data["metadata_path"] = new_path
                    modified = True

            if modified:
                p.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
                models_json_updated += 1
                print(f"  Updated {p.name}")
        except Exception as e:
            print(f"  Error reading {p.name}: {e}")

    print(f"Models JSON update complete: {models_json_updated} files updated.")

    print(f"\nScanning Checkpoints JSON files in {CHECKPOINTS_DIR}...")
    checkpoints_json_updated = 0
    for p in CHECKPOINTS_DIR.glob("*.json"):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            modified = False
            if "artifact_path" in data and data["artifact_path"]:
                fn = Path(data["artifact_path"]).name
                new_path = str((CHECKPOINTS_DIR / fn).resolve())
                if data["artifact_path"] != new_path:
                    data["artifact_path"] = new_path
                    modified = True
            if "metadata_path" in data and data["metadata_path"]:
                fn = Path(data["metadata_path"]).name
                new_path = str((CHECKPOINTS_DIR / fn).resolve())
                if data["metadata_path"] != new_path:
                    data["metadata_path"] = new_path
                    modified = True

            if modified:
                p.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
                checkpoints_json_updated += 1
        except Exception as e:
            print(f"  Error reading checkpoint {p.name}: {e}")

    print(f"Checkpoints JSON update complete: {checkpoints_json_updated} files updated.")


if __name__ == "__main__":
    update_database()
    update_json_files()
