"""Pengujian otomatis backend EduGuard sesuai PRD (tanpa dependensi eksternal / unittest)."""
import json
import os
import pathlib
import sys
import unittest

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))

from fastapi import HTTPException
from app import models, schemas
from app.backup_utils import restore_database_from_file
from app.core.database import Base, SessionLocal, engine
from app.core.security import require_admin
from app.main import (
    app,
    batch_consultations,
    create_backup,
    create_rule,
    create_user,
    delete_student,
    delete_symptom,
    delete_user,
    download_backup,
    health,
    import_students,
    list_users,
    restore_backup,
    system_metrics,
    update_student,
)
from app.seed import seed_database


class EduGuardPRDTests(unittest.TestCase):
    def setUp(self):
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        self.db = SessionLocal()
        seed_database(self.db)
        self.admin = self.db.query(models.User).filter_by(role="Admin / Pakar").first()
        self.created_files = []

    def tearDown(self):
        for p in self.created_files:
            pathlib.Path(p).unlink(missing_ok=True)
        self.db.close()

    def test_health_and_metrics(self):
        h = health(self.db)
        self.assertEqual(h["database"], "connected")
        self.assertEqual(h["db_engine"], "SQLite")
        self.assertIsNotNone(h["db_latency_ms"])
        m = system_metrics(self.db, self.admin)
        self.assertIn("requests_total", m)
        self.assertIn("avg_latency_ms", m)
        self.assertGreaterEqual(m["backup_count"], 5)

    def test_seed_inference_consistency(self):
        c41 = self.db.get(models.Consultation, "K-2026-041")
        self.assertEqual(c41.final_risk_level, "Tinggi")
        self.assertTrue(len(c41.trace_json) > 0)
        self.assertAlmostEqual(c41.final_cf, 0.949, places=2)
        c36 = self.db.get(models.Consultation, "K-2026-036")
        self.assertEqual(c36.final_cf, 0.0)
        self.assertEqual(c36.triggered_rules_json, [])

    def test_student_import_and_guards(self):
        imp = import_students(
            schemas.StudentImportRequest(students=[
                schemas.StudentIn(nim="2301040001", name="Dup", angkatan=2023, semester=4, ipk=3.0, ips=3.0),
                schemas.StudentIn(nim="2401040099", name="Baru Uji", angkatan=2024, semester=2, ipk=3.5, ips=3.6),
            ]),
            self.db,
            self.admin,
        )
        self.assertEqual(imp["inserted_count"], 1)
        self.assertEqual(imp["skipped_count"], 1)
        new_id = imp["students"][0].id
        with self.assertRaises(HTTPException) as ctx:
            update_student(
                new_id,
                schemas.StudentIn(nim="2301040001", name="X", angkatan=2024, semester=2, ipk=3.5, ips=3.6),
                self.db,
                self.admin,
            )
        self.assertEqual(ctx.exception.status_code, 409)
        with self.assertRaises(HTTPException) as ctx2:
            delete_student("S05", self.db, self.admin)
        self.assertEqual(ctx2.exception.status_code, 409)

    def test_kb_validation_and_batch(self):
        with self.assertRaises(HTTPException) as ctx:
            delete_symptom("G01", self.db, self.admin)
        self.assertEqual(ctx.exception.status_code, 409)
        with self.assertRaises(HTTPException) as ctx2:
            create_rule(
                schemas.RuleIn(code="R99", conditions=["G99"], conclusion="Tinggi", baseCf=0.8, recommendation="x"),
                self.db,
                self.admin,
            )
        self.assertEqual(ctx2.exception.status_code, 400)
        batch = batch_consultations(
            schemas.ConsultationBatchRequest(items=[
                schemas.ConsultationIn(student_id="S05", semester="2026/2027 Ganjil", facts={"G01": 1.0, "G06": 1.0}),
                schemas.ConsultationIn(student_id="MISSING", semester="2026/2027 Ganjil", facts={"G01": 1.0}),
            ]),
            self.db,
            self.admin,
        )
        self.assertEqual(batch["created_count"], 1)
        self.assertEqual(batch["skipped_count"], 1)

    def test_users_crud_and_guards(self):
        created = create_user(
            schemas.UserCreate(name="Dosen Baru", email="baru@kampus.ac.id", password="password123", role="Dosen Wali"),
            self.db,
            self.admin,
        )
        self.assertEqual(created.initials, "DB")
        self.assertGreaterEqual(len(list_users(self.db, self.admin)), 3)
        with self.assertRaises(HTTPException) as ctx:
            delete_user(self.admin.id, self.db, self.admin)
        self.assertEqual(ctx.exception.status_code, 400)
        res = delete_user(created.id, self.db, self.admin)
        self.assertIn("dihapus", res["message"])

    def test_backup_checksum_and_restore(self):
        bk = create_backup(self.db, self.admin)
        dl = download_backup(bk.id, self.db, self.admin)
        bk_path = pathlib.Path(dl.path)
        self.created_files.append(bk_path)
        payload = json.loads(bk_path.read_text(encoding="utf-8"))
        self.assertIn("sha256", payload)

        # Tambah user uji, lalu restore — user uji harus hilang kembali
        temp_u = create_user(
            schemas.UserCreate(name="Temp Restore", email="tmp@kampus.ac.id", password="password123"),
            self.db,
            self.admin,
        )
        temp_id = temp_u.id
        res = restore_backup(bk.id, self.db, self.admin)
        self.assertGreater(res["restored_rows"], 0)
        self.assertIsNone(self.db.get(models.User, temp_id))

        # Corrupt checksum harus ditolak
        payload["tables"]["users"]["rows"][0]["name"] = "TAMPERED"
        tampered = bk_path.with_name("tampered_" + bk_path.name)
        tampered.write_text(json.dumps(payload), encoding="utf-8")
        self.created_files.append(tampered)
        with self.assertRaises(ValueError):
            restore_database_from_file(self.db, tampered)

    def test_admin_rbac_dependencies(self):
        admin_routes = [
            ("/api/students", "POST"),
            ("/api/students/import", "POST"),
            ("/api/students/{student_id}", "PUT"),
            ("/api/students/{student_id}", "DELETE"),
            ("/api/backups", "POST"),
            ("/api/backups/{backup_id}/download", "GET"),
            ("/api/backups/restore/{backup_id}", "POST"),
            ("/api/users", "GET"),
            ("/api/users", "POST"),
            ("/api/users/{user_id}", "DELETE"),
        ]
        for path, method in admin_routes:
            matched = [r for r in app.routes if getattr(r, "path", None) == path and method in getattr(r, "methods", set())]
            self.assertTrue(matched, f"Missing route {method} {path}")
            deps = [d.call for d in matched[0].dependant.dependencies]
            self.assertIn(require_admin, deps, f"Missing require_admin on {method} {path}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
