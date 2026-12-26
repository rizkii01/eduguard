"""Utilitas backup & restore seluruh tabel database EduGuard (PostgreSQL & SQLite)."""
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

TABLES = ["users", "students", "symptoms", "rules", "consultations", "backup_logs"]
BACKUP_DIR = Path(__file__).resolve().parents[1] / "backups"


def _compute_checksum(tables_obj: dict) -> str:
    canonical = json.dumps(tables_obj, sort_keys=True, default=str, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _table_columns(db: Session, table: str) -> list[tuple[str, bool]]:
    """Kembalikan list (nama_kolom, apakah tipe JSON/JSONB)."""
    insp = inspect(db.connection())
    json_types = ("JSON", "JSONB")
    return [
        (col["name"], str(col["type"]).upper().startswith(json_types))
        for col in insp.get_columns(table)
    ]


def dump_database_to_file(db: Session, out_path: Path) -> tuple[int, int]:
    """Export seluruh 6 tabel ke file JSON + checksum SHA-256. Return (total_rows, size_kb)."""
    tables_payload = {}
    total_rows = 0
    for table in TABLES:
        col_info = _table_columns(db, table)
        cols = [name for name, _ in col_info]
        rows = db.execute(text(f"SELECT * FROM {table}")).mappings().all()
        tables_payload[table] = {"columns": cols, "rows": [dict(r) for r in rows]}
        total_rows += len(rows)

    data = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "sha256": _compute_checksum(tables_payload),
        "tables": tables_payload,
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(data, f, default=str, indent=2, ensure_ascii=False)

    size_bytes = os.path.getsize(out_path)
    size_kb = max(1, round(size_bytes / 1024))
    return total_rows, size_kb


def restore_database_from_file(db: Session, in_path: Path) -> int:
    """Pulihkan seluruh tabel dari file JSON, verifikasi checksum jika ada, dan reset sequence PG."""
    with open(in_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    expected_hash = data.get("sha256")
    if expected_hash:
        actual_hash = _compute_checksum(data.get("tables", {}))
        if actual_hash != expected_hash:
            raise ValueError("Checksum SHA-256 tidak cocok — file backup kemungkinan corrupt atau berubah.")

    total = 0
    try:
        for table in reversed(TABLES):
            if table in data["tables"]:
                db.execute(text(f"DELETE FROM {table}"))

        for table in TABLES:
            info = data["tables"].get(table)
            if not info or not info["rows"]:
                continue
            col_info = _table_columns(db, table)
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

        # Reset sequence PostgreSQL untuk PK integer (users.id) agar INSERT berikutnya tidak bentrok
        if db.get_bind().dialect.name == "postgresql":
            db.execute(
                text(
                    "SELECT setval(pg_get_serial_sequence('users', 'id'), "
                    "COALESCE((SELECT MAX(id) FROM users), 1), true)"
                )
            )

        db.commit()
        db.expire_all()
        return total
    except Exception:
        db.rollback()
        raise
