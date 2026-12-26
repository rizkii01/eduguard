"""
Backup & Restore database EduGuard (kompatibel Neon PostgreSQL & SQLite).
Pakai:
  python scripts/backup_restore.py backup  [output.json]
  python scripts/backup_restore.py restore backup.json
"""
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))
from app import models
from app.backup_utils import dump_database_to_file, restore_database_from_file
from app.core.database import SessionLocal


def backup(out_path):
    db = SessionLocal()
    out_file = Path(out_path)
    try:
        total, size_kb = dump_database_to_file(db, out_file)
        # Catat ke tabel backup_logs agar terlihat di panel CloudStatus
        now = datetime.now(timezone.utc)
        db.add(models.BackupLog(
            id=f"B-{uuid.uuid4().hex[:6].upper()}",
            file_name=out_file.name,
            storage_path="local / cli-backup",
            status="Berhasil",
            size_kb=size_kb,
            created_at=now,
        ))
        db.commit()
        print(f"Backup sukses: {out_path} ({total} baris, {size_kb} KB)")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def restore(in_path):
    db = SessionLocal()
    try:
        total = restore_database_from_file(db, Path(in_path))
        print(f"Restore sukses: {total} baris dipulihkan dari {in_path}")
    finally:
        db.close()


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "backup":
        default_name = f"backups/eduguard_db_{datetime.now(timezone.utc).strftime('%Y-%m-%d_%H%M%S')}.json"
        backup(sys.argv[2] if len(sys.argv) > 2 else default_name)
    elif mode == "restore":
        if len(sys.argv) < 3:
            print("Usage: python scripts/backup_restore.py restore <file.json>")
            sys.exit(1)
        restore(sys.argv[2])
    else:
        print(__doc__)
        sys.exit(1)
