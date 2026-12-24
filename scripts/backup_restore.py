"""
Backup & Restore database EduGuard (kompatibel Neon PostgreSQL & SQLite).
Pakai:
  python scripts/backup_restore.py backup  [output.json]
  python scripts/backup_restore.py restore backup.json
"""
import json
import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))
from sqlalchemy import inspect, text
from app.core.database import SessionLocal

TABLES = ["users", "students", "symptoms", "rules", "consultations", "backup_logs"]


def columns(db, table):
    """Kembalikan (nama_kolom, apakah tipe JSON/JSONB)."""
    insp = inspect(db.get_bind())
    json_types = ("JSON", "JSONB")
    return [
        (col["name"], str(col["type"]).upper().startswith(json_types))
        for col in insp.get_columns(table)
    ]


def backup(out_path):
    db = SessionLocal()
    data = {"created_at": datetime.now(timezone.utc).isoformat(), "tables": {}}
    try:
        for table in TABLES:
            col_info = columns(db, table)
            cols = [name for name, _ in col_info]
            rows = db.execute(text(f"SELECT * FROM {table}")).mappings().all()
            data["tables"][table] = {"columns": cols, "rows": [dict(r) for r in rows]}
    finally:
        db.close()
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(data, f, default=str, indent=2, ensure_ascii=False)
    total = sum(len(v["rows"]) for v in data["tables"].values())
    print(f"Backup sukses: {out_path} ({total} baris dari {len(TABLES)} tabel)")
    for t, v in data["tables"].items():
        print(f"  - {t}: {len(v['rows'])} baris")


def restore(in_path):
    with open(in_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    db = SessionLocal()
    total = 0
    try:
        # Hapus berurutan dari yang paling bergantung
        for table in reversed(TABLES):
            if table in data["tables"]:
                db.execute(text(f"DELETE FROM {table}"))
        for table in TABLES:
            info = data["tables"].get(table)
            if not info or not info["rows"]:
                continue
            col_info = columns(db, table)
            col_names = [name for name, _ in col_info]
            json_cols = {name for name, is_json in col_info if is_json}
            cols = info["columns"]
            col_sql = ", ".join(cols)
            placeholders = ", ".join(f":{c}" for c in cols)
            stmt = text(f"INSERT INTO {table} ({col_sql}) VALUES ({placeholders})")
            for row in info["rows"]:
                values = {}
                for c in cols:
                    val = row.get(c)
                    if c in json_cols and val is not None and not isinstance(val, str):
                        val = json.dumps(val, ensure_ascii=False)
                    values[c] = val
                db.execute(stmt, values)
                total += 1
        db.commit()
        print(f"Restore sukses: {total} baris dipulihkan dari {in_path}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "backup":
        backup(sys.argv[2] if len(sys.argv) > 2 else "eduguard_backup.json")
    elif mode == "restore":
        if len(sys.argv) < 3:
            print("Usage: python scripts/backup_restore.py restore <file.json>")
            sys.exit(1)
        restore(sys.argv[2])
    else:
        print(__doc__)
        sys.exit(1)
