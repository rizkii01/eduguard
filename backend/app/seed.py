"""Seed data awal: data dummy yang sudah ada di frontend dijadikan data asli di database."""
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from . import models
from .core.security import hash_password
from .inference import run_inference

STUDENTS = [
    {"id": "S01", "nim": "2301040001", "name": "Ahmad Fauzi", "program_study": "Sistem Informasi", "cohort_year": 2023, "semester": 4, "ipk": 3.42, "ips": 3.35, "status": "Aktif"},
    {"id": "S02", "nim": "2301040002", "name": "Siti Nurhaliza", "program_study": "Sistem Informasi", "cohort_year": 2023, "semester": 4, "ipk": 3.71, "ips": 3.80, "status": "Aktif"},
    {"id": "S03", "nim": "2201040015", "name": "Bima Pratama", "program_study": "Sistem Informasi", "cohort_year": 2022, "semester": 6, "ipk": 2.18, "ips": 1.85, "status": "Evaluasi"},
    {"id": "S04", "nim": "2301040011", "name": "Dewi Anggraini", "program_study": "Sistem Informasi", "cohort_year": 2023, "semester": 4, "ipk": 2.65, "ips": 2.40, "status": "Aktif"},
    {"id": "S05", "nim": "2201040022", "name": "Rizky Maulana", "program_study": "Sistem Informasi", "cohort_year": 2022, "semester": 6, "ipk": 1.92, "ips": 1.60, "status": "Peringatan"},
    {"id": "S06", "nim": "2301040019", "name": "Maya Putri Lestari", "program_study": "Sistem Informasi", "cohort_year": 2023, "semester": 4, "ipk": 3.10, "ips": 2.95, "status": "Aktif"},
    {"id": "S07", "nim": "2101040008", "name": "Fajar Hidayat", "program_study": "Sistem Informasi", "cohort_year": 2021, "semester": 8, "ipk": 2.45, "ips": 2.20, "status": "Evaluasi"},
    {"id": "S08", "nim": "2301040030", "name": "Nadia Safitri", "program_study": "Sistem Informasi", "cohort_year": 2023, "semester": 4, "ipk": 3.88, "ips": 3.92, "status": "Aktif"},
]

SYMPTOMS = [
    {"id": "G01", "code": "G01", "description": "IPS semester terakhir < 2,00", "category": "Nilai", "expert_cf": 0.80, "impact": "Tinggi"},
    {"id": "G02", "code": "G02", "description": "IPS turun >= 0,50 dibanding semester sebelumnya", "category": "Nilai", "expert_cf": 0.70, "impact": "Sedang-Tinggi"},
    {"id": "G03", "code": "G03", "description": "Kehadiran rata-rata < 75%", "category": "Presensi", "expert_cf": 0.80, "impact": "Tinggi"},
    {"id": "G04", "code": "G04", "description": "Terlambat/tidak mengumpulkan tugas >= 3 mata kuliah", "category": "Kedisiplinan", "expert_cf": 0.60, "impact": "Sedang"},
    {"id": "G05", "code": "G05", "description": "Pernah mendapat Surat Peringatan (SP) / status evaluasi", "category": "Status", "expert_cf": 0.90, "impact": "Tinggi"},
    {"id": "G06", "code": "G06", "description": "Jumlah mata kuliah mengulang (nilai D/E) >= 2", "category": "Nilai", "expert_cf": 0.75, "impact": "Tinggi"},
    {"id": "G07", "code": "G07", "description": "Beban SKS > 22 pada saat IPS < 2,75", "category": "Beban Studi", "expert_cf": 0.65, "impact": "Sedang"},
    {"id": "G08", "code": "G08", "description": "Aktivitas diskusi/LMS pasif > 4 minggu berturut-turut", "category": "Partisipasi", "expert_cf": 0.55, "impact": "Rendah-Sedang"},
    {"id": "G09", "code": "G09", "description": "IPK kumulatif < 2,50", "category": "Nilai", "expert_cf": 0.85, "impact": "Tinggi"},
    {"id": "G10", "code": "G10", "description": "Tidak mengikuti UTS/UAS >= 2 mata kuliah", "category": "Presensi", "expert_cf": 0.75, "impact": "Tinggi"},
]

RULES = [
    {"id": "R01", "rule_code": "R01", "conditions_json": ["G01", "G03", "G09"], "conclusion_level": "Tinggi", "base_cf": 0.92, "recommendation": "Wajib konseling akademik intensif, evaluasi beban SKS semester depan, dan pendampingan dosen wali mingguan."},
    {"id": "R02", "rule_code": "R02", "conditions_json": ["G01", "G06"], "conclusion_level": "Tinggi", "base_cf": 0.88, "recommendation": "Susun rencana perbaikan studi, batasi SKS maksimal 18, dan prioritaskan pengulangan mata kuliah wajib."},
    {"id": "R03", "rule_code": "R03", "conditions_json": ["G05", "G09"], "conclusion_level": "Tinggi", "base_cf": 0.95, "recommendation": "Rujuk ke kepala program studi untuk evaluasi status akademik dan buat kontrak belajar tertulis."},
    {"id": "R04", "rule_code": "R04", "conditions_json": ["G02", "G04", "G08"], "conclusion_level": "Sedang", "base_cf": 0.72, "recommendation": "Monitoring dua mingguan, perbaiki manajemen waktu, dan aktifkan kembali partisipasi kelas/LMS."},
    {"id": "R05", "rule_code": "R05", "conditions_json": ["G03", "G04"], "conclusion_level": "Sedang", "base_cf": 0.74, "recommendation": "Panggilan konseling kehadiran, buat komitmen kehadiran, dan evaluasi kendala non-akademik."},
    {"id": "R06", "rule_code": "R06", "conditions_json": ["G07", "G02"], "conclusion_level": "Sedang", "base_cf": 0.68, "recommendation": "Evaluasi beban SKS dan sesuaikan dengan kemampuan beban studi semester berikutnya."},
    {"id": "R07", "rule_code": "R07", "conditions_json": ["G08", "G04"], "conclusion_level": "Sedang", "base_cf": 0.64, "recommendation": "Dorong keterlibatan belajar, tetapkan target kehadiran dan pengumpulan tugas mingguan."},
    {"id": "R08", "rule_code": "R08", "conditions_json": ["G02"], "conclusion_level": "Rendah", "base_cf": 0.55, "recommendation": "Pantau perkembangan nilai semester berjalan dan berikan umpan balik belajar."},
    {"id": "R09", "rule_code": "R09", "conditions_json": ["G08"], "conclusion_level": "Rendah", "base_cf": 0.50, "recommendation": "Ingatkan mahasiswa untuk aktif di LMS dan ikut diskusi kelas."},
    {"id": "R10", "rule_code": "R10", "conditions_json": ["G06", "G10"], "conclusion_level": "Tinggi", "base_cf": 0.86, "recommendation": "Investigasi kendala kehadiran ujian, susun jadwal ulang pengambilan mata kuliah, dan dampingi akademik."},
]

USERS = [
    {"name": "Dr. Rina Wulandari, M.Kom.", "email": "rina.wulandari@kampus.ac.id", "password": "dosen123", "role": "Dosen Wali", "initials": "RW"},
    {"name": "Admin Pakar Akademik", "email": "admin@kampus.ac.id", "password": "admin123", "role": "Admin / Pakar", "initials": "AP"},
]

CONSULTATIONS = [
    {"id": "K-2026-041", "student_id": "S05", "semester": "2025/2026 Genap", "final_risk_level": "Tinggi", "final_cf": 0.94, "triggered_rules_json": ["R01", "R03"], "recommendation": "Rujuk ke kepala program studi untuk evaluasi status akademik dan buat kontrak belajar tertulis.", "facts_json": {"G01": 1.0, "G03": 1.0, "G05": 1.0, "G09": 1.0}},
    {"id": "K-2026-040", "student_id": "S03", "semester": "2025/2026 Genap", "final_risk_level": "Tinggi", "final_cf": 0.89, "triggered_rules_json": ["R02", "R06"], "recommendation": "Susun rencana perbaikan studi, batasi SKS maksimal 18, dan prioritaskan pengulangan mata kuliah wajib.", "facts_json": {"G01": 1.0, "G02": 0.8, "G06": 1.0, "G07": 0.8}},
    {"id": "K-2026-039", "student_id": "S07", "semester": "2025/2026 Genap", "final_risk_level": "Sedang", "final_cf": 0.71, "triggered_rules_json": ["R05", "R07"], "recommendation": "Panggilan konseling kehadiran, buat komitmen kehadiran, dan evaluasi kendala non-akademik.", "facts_json": {"G03": 0.8, "G04": 0.8, "G08": 0.6}},
    {"id": "K-2026-038", "student_id": "S04", "semester": "2025/2026 Genap", "final_risk_level": "Sedang", "final_cf": 0.66, "triggered_rules_json": ["R04"], "recommendation": "Monitoring dua mingguan, perbaiki manajemen waktu, dan aktifkan kembali partisipasi kelas/LMS.", "facts_json": {"G02": 1.0, "G04": 0.8, "G08": 0.8}},
    {"id": "K-2026-037", "student_id": "S06", "semester": "2025/2026 Genap", "final_risk_level": "Rendah", "final_cf": 0.52, "triggered_rules_json": ["R08"], "recommendation": "Pantau perkembangan nilai semester berjalan dan berikan umpan balik belajar.", "facts_json": {"G02": 0.8}},
    {"id": "K-2026-036", "student_id": "S01", "semester": "2025/2026 Genap", "final_risk_level": "Rendah", "final_cf": 0.28, "triggered_rules_json": [], "recommendation": "Tidak ada indikator risiko signifikan. Pertahankan performa belajar.", "facts_json": {}},
    {"id": "K-2026-035", "student_id": "S02", "semester": "2025/2026 Genap", "final_risk_level": "Rendah", "final_cf": 0.15, "triggered_rules_json": [], "recommendation": "Tidak ada indikator risiko signifikan. Pertahankan performa belajar.", "facts_json": {}},
    {"id": "K-2026-034", "student_id": "S08", "semester": "2025/2026 Genap", "final_risk_level": "Rendah", "final_cf": 0.10, "triggered_rules_json": [], "recommendation": "Tidak ada indikator risiko signifikan. Pertahankan performa belajar.", "facts_json": {}},
]

BACKUPS = [
    {"id": "B-041", "file_name": "eduguard_db_2026-04-10_0200.sql.gz", "storage_path": "Cloudflare R2 / eduguard-backups", "status": "Berhasil", "size_kb": 2840, "created_at": "2026-04-10 02:00:14"},
    {"id": "B-040", "file_name": "eduguard_db_2026-04-09_0200.sql.gz", "storage_path": "Cloudflare R2 / eduguard-backups", "status": "Berhasil", "size_kb": 2812, "created_at": "2026-04-09 02:00:11"},
    {"id": "B-039", "file_name": "eduguard_db_2026-04-08_0200.sql.gz", "storage_path": "Cloudflare R2 / eduguard-backups", "status": "Berhasil", "size_kb": 2798, "created_at": "2026-04-08 02:00:09"},
    {"id": "B-038", "file_name": "eduguard_db_2026-04-07_0200.sql.gz", "storage_path": "Cloudflare R2 / eduguard-backups", "status": "Berhasil", "size_kb": 2775, "created_at": "2026-04-07 02:00:13"},
    {"id": "B-037", "file_name": "eduguard_db_2026-04-06_0200.sql.gz", "storage_path": "Cloudflare R2 / eduguard-backups", "status": "Berhasil", "size_kb": 2750, "created_at": "2026-04-06 02:00:10"},
]


def seed_database(db: Session, force: bool = False):
    """Isi tabel jika masih kosong. Aman dijalankan berulang (idempotent)."""
    for u in USERS:
        if not db.query(models.User).filter_by(email=u["email"]).first():
            db.add(models.User(
                name=u["name"],
                email=u["email"],
                password_hash=hash_password(u["password"]),
                role=u["role"],
                initials=u["initials"],
            ))

    for data in STUDENTS:
        if not db.get(models.Student, data["id"]):
            db.add(models.Student(**data))
    for data in SYMPTOMS:
        if not db.get(models.Symptom, data["id"]):
            db.add(models.Symptom(**data))
    for data in RULES:
        if not db.get(models.Rule, data["id"]):
            db.add(models.Rule(**data))
    for data in BACKUPS:
        if not db.get(models.BackupLog, data["id"]):
            row = dict(data)
            row["created_at"] = datetime.strptime(row["created_at"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            db.add(models.BackupLog(**row))
    db.flush()
    all_symptoms = db.query(models.Symptom).all()
    all_rules = db.query(models.Rule).all()
    for data in CONSULTATIONS:
        if not db.get(models.Consultation, data["id"]):
            res = run_inference(data["facts_json"], all_symptoms, all_rules)
            db.add(models.Consultation(
                id=data["id"],
                student_id=data["student_id"],
                semester=data["semester"],
                final_risk_level=res["finalRisk"],
                final_cf=res["finalCf"],
                triggered_rules_json=[t["ruleCode"] for t in res["triggered"]],
                trace_json=res["triggered"],
                facts_json=data["facts_json"],
                recommendation=res["recommendation"],
                evaluator_name="Dr. Rina Wulandari, M.Kom.",
            ))
    db.commit()
