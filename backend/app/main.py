import time
import uuid
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from . import models, schemas
from .backup_utils import BACKUP_DIR, dump_database_to_file, restore_database_from_file
from .core.config import CORS_ORIGINS
from .core.database import Base, engine, get_db
from .core.security import create_access_token, get_current_user, hash_password, require_admin, verify_password
from .inference import run_inference
from .seed import seed_database

START_TIME = time.monotonic()
VALID_RISK_LEVELS = {"Rendah", "Sedang", "Tinggi"}
VALID_ROLES = {"Dosen Wali", "Admin / Pakar"}

Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = next(get_db())
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="EduGuard API",
    description="API Sistem Pakar Deteksi Risiko Akademik Mahasiswa (Forward Chaining + Certainty Factor)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate limiting dasar & metrik respons sistem (Cloud security & FR-07)
_rate_hits: dict[str, deque] = defaultdict(deque)
RATE_LIMIT = 180
RATE_WINDOW = 60
_metrics = {"requests_total": 0, "requests_error": 0, "latency_sum_ms": 0.0}
_last_prune = time.monotonic()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@app.middleware("http")
async def rate_limit_and_metrics(request: Request, call_next):
    global _last_prune
    now = time.monotonic()
    if request.url.path.startswith("/api/"):
        if now - _last_prune > RATE_WINDOW:
            stale_ips = [ip for ip, dq in _rate_hits.items() if not dq or now - dq[-1] > RATE_WINDOW]
            for ip in stale_ips:
                _rate_hits.pop(ip, None)
            _last_prune = now

        client = _client_ip(request)
        hits = _rate_hits[client]
        while hits and now - hits[0] > RATE_WINDOW:
            hits.popleft()
        if len(hits) >= RATE_LIMIT:
            _metrics["requests_total"] += 1
            _metrics["requests_error"] += 1
            return JSONResponse(status_code=429, content={"detail": "Terlalu banyak permintaan. Coba beberapa saat lagi."})
        hits.append(now)

    t0 = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - t0) * 1000
    if request.url.path.startswith("/api/"):
        _metrics["requests_total"] += 1
        _metrics["latency_sum_ms"] += elapsed_ms
        if response.status_code >= 400:
            _metrics["requests_error"] += 1
    return response


# ---------- Health & Monitoring (Cloud) ----------
@app.get("/health", tags=["Cloud"])
@app.get("/api/status", tags=["Cloud"])
def health(db: Session = Depends(get_db)):
    db_latency_ms = None
    try:
        t0 = time.perf_counter()
        db.execute(text("SELECT 1"))
        db_latency_ms = round((time.perf_counter() - t0) * 1000, 1)
        db_ok = True
    except Exception:
        db_ok = False
    dialect = engine.dialect.name
    db_engine = "PostgreSQL" if dialect == "postgresql" else "SQLite" if dialect == "sqlite" else dialect
    return {
        "status": "ok" if db_ok else "degraded",
        "api": "online",
        "database": "connected" if db_ok else "disconnected",
        "db_engine": db_engine,
        "db_latency_ms": db_latency_ms,
        "uptime_seconds": round(time.monotonic() - START_TIME),
        "service": "EduGuard API",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# ---------- Auth (FR-01) ----------
@app.post("/api/auth/login", response_model=schemas.LoginResponse, tags=["Auth"])
def login(payload: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(func.lower(models.User.email) == payload.email.strip().lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email atau kata sandi tidak sesuai")
    token = create_access_token(user.id, user.role)
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/api/auth/me", response_model=schemas.UserOut, tags=["Auth"])
def me(current_user: models.User = Depends(get_current_user)):
    return current_user


# ---------- Students (FR-06) ----------
def student_to_out(s: models.Student) -> schemas.StudentOut:
    return schemas.StudentOut(
        id=s.id, nim=s.nim, name=s.name, prodi=s.program_study,
        angkatan=s.cohort_year, semester=s.semester, ipk=s.ipk, ips=s.ips, status=s.status,
    )


@app.get("/api/students", response_model=list[schemas.StudentOut], tags=["Students"])
def list_students(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return [student_to_out(s) for s in db.query(models.Student).order_by(models.Student.nim).all()]


@app.post("/api/students", response_model=schemas.StudentOut, status_code=201, tags=["Students"])
def create_student(payload: schemas.StudentIn, db: Session = Depends(get_db), current=Depends(require_admin)):
    nim = payload.nim.strip()
    sid = payload.id or f"S{uuid.uuid4().hex[:6].upper()}"
    if db.get(models.Student, sid) or db.query(models.Student).filter_by(nim=nim).first():
        raise HTTPException(status_code=409, detail="NIM atau ID mahasiswa sudah terdaftar")
    s = models.Student(
        id=sid, nim=nim, name=payload.name.strip(), program_study=payload.prodi.strip(),
        cohort_year=payload.angkatan, semester=payload.semester, ipk=payload.ipk,
        ips=payload.ips, status=payload.status, advisor_id=current.id,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return student_to_out(s)


@app.post("/api/students/import", tags=["Students"])
def import_students(payload: schemas.StudentImportRequest, db: Session = Depends(get_db), current=Depends(require_admin)):
    inserted = []
    skipped = []
    existing_nims = {row[0] for row in db.query(models.Student.nim).all()}
    for item in payload.students:
        nim = item.nim.strip()
        name = item.name.strip()
        if not nim or not name:
            skipped.append({"nim": nim or "(kosong)", "reason": "NIM atau nama kosong"})
            continue
        if nim in existing_nims:
            skipped.append({"nim": nim, "reason": "NIM sudah terdaftar"})
            continue
        sid = item.id or f"S{uuid.uuid4().hex[:6].upper()}"
        s = models.Student(
            id=sid, nim=nim, name=name, program_study=(item.prodi or "Sistem Informasi").strip(),
            cohort_year=item.angkatan, semester=item.semester,
            ipk=item.ipk, ips=item.ips, status=item.status or "Aktif",
            advisor_id=current.id,
        )
        db.add(s)
        existing_nims.add(nim)
        inserted.append(s)
    db.commit()
    for s in inserted:
        db.refresh(s)
    return {
        "inserted_count": len(inserted),
        "skipped_count": len(skipped),
        "skipped": skipped,
        "students": [student_to_out(s) for s in inserted],
    }


@app.put("/api/students/{student_id}", response_model=schemas.StudentOut, tags=["Students"])
def update_student(student_id: str, payload: schemas.StudentIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    s = db.get(models.Student, student_id)
    if not s:
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan")
    new_nim = payload.nim.strip()
    dup = db.query(models.Student).filter(models.Student.nim == new_nim, models.Student.id != student_id).first()
    if dup:
        raise HTTPException(status_code=409, detail="NIM sudah digunakan mahasiswa lain")
    s.nim, s.name, s.program_study = new_nim, payload.name.strip(), payload.prodi.strip()
    s.cohort_year, s.semester, s.ipk, s.ips, s.status = payload.angkatan, payload.semester, payload.ipk, payload.ips, payload.status
    db.commit()
    db.refresh(s)
    return student_to_out(s)


@app.delete("/api/students/{student_id}", tags=["Students"])
def delete_student(student_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    s = db.get(models.Student, student_id)
    if not s:
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan")
    has_consult = db.query(models.Consultation.id).filter_by(student_id=student_id).first()
    if has_consult:
        raise HTTPException(
            status_code=409,
            detail="Mahasiswa tidak dapat dihapus karena masih memiliki riwayat evaluasi.",
        )
    db.delete(s)
    db.commit()
    return {"message": "Mahasiswa dihapus"}


# ---------- Symptoms (FR-05) ----------
def symptom_to_out(g: models.Symptom) -> schemas.SymptomOut:
    return schemas.SymptomOut(id=g.id, code=g.code, description=g.description, category=g.category, expertCf=g.expert_cf, impact=g.impact)


@app.get("/api/symptoms", response_model=list[schemas.SymptomOut], tags=["Knowledge Base"])
def list_symptoms(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return [symptom_to_out(g) for g in db.query(models.Symptom).order_by(models.Symptom.code).all()]


@app.post("/api/symptoms", response_model=schemas.SymptomOut, status_code=201, tags=["Knowledge Base"])
def create_symptom(payload: schemas.SymptomIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    code = payload.code.strip().upper()
    if db.query(models.Symptom).filter_by(code=code).first():
        raise HTTPException(status_code=409, detail="Kode gejala sudah ada")
    g = models.Symptom(id=code, code=code, description=payload.description, category=payload.category, expert_cf=payload.expertCf, impact=payload.impact)
    db.add(g)
    db.commit()
    db.refresh(g)
    return symptom_to_out(g)


@app.put("/api/symptoms/{symptom_id}", response_model=schemas.SymptomOut, tags=["Knowledge Base"])
def update_symptom(symptom_id: str, payload: schemas.SymptomIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    g = db.get(models.Symptom, symptom_id)
    if not g:
        raise HTTPException(status_code=404, detail="Gejala tidak ditemukan")
    g.code, g.description, g.category, g.expert_cf, g.impact = payload.code.strip().upper(), payload.description, payload.category, payload.expertCf, payload.impact
    db.commit()
    db.refresh(g)
    return symptom_to_out(g)


@app.delete("/api/symptoms/{symptom_id}", tags=["Knowledge Base"])
def delete_symptom(symptom_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    g = db.get(models.Symptom, symptom_id)
    if not g:
        raise HTTPException(status_code=404, detail="Gejala tidak ditemukan")
    used_by = [r.rule_code for r in db.query(models.Rule).all() if g.code in (r.conditions_json or [])]
    if used_by:
        raise HTTPException(
            status_code=409,
            detail=f"Gejala {g.code} masih dipakai oleh aturan: {', '.join(used_by)}. Hapus/ubah aturan tersebut terlebih dahulu.",
        )
    db.delete(g)
    db.commit()
    return {"message": "Gejala dihapus"}


# ---------- Rules (FR-05) ----------
def _validate_rule_payload(payload: schemas.RuleIn, db: Session) -> list[str]:
    conditions = [c.strip().upper() for c in payload.conditions if c and c.strip()]
    if not conditions:
        raise HTTPException(status_code=400, detail="Aturan harus memiliki minimal 1 kode gejala")
    # Deduplicate while preserving order
    conditions = list(dict.fromkeys(conditions))
    valid_codes = {row[0] for row in db.query(models.Symptom.code).all()}
    missing = [c for c in conditions if c not in valid_codes]
    if missing:
        raise HTTPException(status_code=400, detail=f"Kode gejala tidak ditemukan: {', '.join(missing)}")
    if payload.conclusion not in VALID_RISK_LEVELS:
        raise HTTPException(status_code=400, detail="Kesimpulan harus Rendah, Sedang, atau Tinggi")
    return conditions


def rule_to_out(r: models.Rule) -> schemas.RuleOut:
    return schemas.RuleOut(id=r.id, code=r.rule_code, conditions=r.conditions_json, conclusion=r.conclusion_level, baseCf=r.base_cf, recommendation=r.recommendation)


@app.get("/api/rules", response_model=list[schemas.RuleOut], tags=["Knowledge Base"])
def list_rules(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return [rule_to_out(r) for r in db.query(models.Rule).order_by(models.Rule.rule_code).all()]


@app.post("/api/rules", response_model=schemas.RuleOut, status_code=201, tags=["Knowledge Base"])
def create_rule(payload: schemas.RuleIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    code = payload.code.strip().upper()
    if db.query(models.Rule).filter_by(rule_code=code).first():
        raise HTTPException(status_code=409, detail="Kode aturan sudah ada")
    conditions = _validate_rule_payload(payload, db)
    r = models.Rule(id=code, rule_code=code, conditions_json=conditions, conclusion_level=payload.conclusion, base_cf=payload.baseCf, recommendation=payload.recommendation)
    db.add(r)
    db.commit()
    db.refresh(r)
    return rule_to_out(r)


@app.put("/api/rules/{rule_id}", response_model=schemas.RuleOut, tags=["Knowledge Base"])
def update_rule(rule_id: str, payload: schemas.RuleIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    r = db.get(models.Rule, rule_id)
    if not r:
        raise HTTPException(status_code=404, detail="Aturan tidak ditemukan")
    conditions = _validate_rule_payload(payload, db)
    r.rule_code, r.conditions_json, r.conclusion_level, r.base_cf, r.recommendation = payload.code.strip().upper(), conditions, payload.conclusion, payload.baseCf, payload.recommendation
    db.commit()
    db.refresh(r)
    return rule_to_out(r)


@app.delete("/api/rules/{rule_id}", tags=["Knowledge Base"])
def delete_rule(rule_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    r = db.get(models.Rule, rule_id)
    if not r:
        raise HTTPException(status_code=404, detail="Aturan tidak ditemukan")
    db.delete(r)
    db.commit()
    return {"message": "Aturan dihapus"}


# ---------- Consultation & Inference (FR-03, FR-04) ----------
def consultation_to_out(c: models.Consultation) -> schemas.ConsultationOut:
    return schemas.ConsultationOut(
        id=c.id, studentId=c.student_id, studentName=c.student.name if c.student else "",
        nim=c.student.nim if c.student else "", semester=c.semester,
        date=c.created_at.strftime("%Y-%m-%d"), risk=c.final_risk_level, cf=c.final_cf,
        triggered=c.triggered_rules_json, trace=c.trace_json, facts=c.facts_json,
        evaluator=c.evaluator_name, recommendation=c.recommendation,
    )


@app.post("/api/diagnose", tags=["Inference"])
def diagnose(payload: schemas.ConsultationIn, db: Session = Depends(get_db), _=Depends(get_current_user)):
    symptoms = db.query(models.Symptom).all()
    rules = db.query(models.Rule).all()
    return run_inference(payload.facts, symptoms, rules)


@app.get("/api/consultations", response_model=list[schemas.ConsultationOut], tags=["Consultations"])
def list_consultations(db: Session = Depends(get_db), _=Depends(get_current_user)):
    items = db.query(models.Consultation).order_by(models.Consultation.created_at.desc(), models.Consultation.id.desc()).all()
    return [consultation_to_out(c) for c in items]


@app.post("/api/consultations", response_model=schemas.ConsultationOut, status_code=201, tags=["Consultations"])
def create_consultation(payload: schemas.ConsultationIn, db: Session = Depends(get_db), current=Depends(get_current_user)):
    student = db.get(models.Student, payload.student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan")

    symptoms = db.query(models.Symptom).all()
    rules = db.query(models.Rule).all()
    result = run_inference(payload.facts, symptoms, rules)

    cid = f"K-{datetime.now(timezone.utc).year}-{uuid.uuid4().hex[:6].upper()}"
    c = models.Consultation(
        id=cid, student_id=payload.student_id, semester=payload.semester,
        final_risk_level=result["finalRisk"], final_cf=result["finalCf"],
        triggered_rules_json=[t["ruleCode"] for t in result["triggered"]],
        trace_json=result["triggered"], facts_json=payload.facts,
        recommendation=result["recommendation"], evaluated_by=current.id,
        evaluator_name=current.name,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return consultation_to_out(c)


@app.post("/api/consultations/batch", tags=["Consultations"])
def batch_consultations(payload: schemas.ConsultationBatchRequest, db: Session = Depends(get_db), current=Depends(get_current_user)):
    symptoms = db.query(models.Symptom).all()
    rules = db.query(models.Rule).all()
    created = []
    skipped = []
    year = datetime.now(timezone.utc).year

    for item in payload.items:
        student = db.get(models.Student, item.student_id)
        if not student:
            student = db.query(models.Student).filter_by(nim=item.student_id).first()
        if not student:
            skipped.append({"student_id": item.student_id, "reason": "Mahasiswa tidak ditemukan"})
            continue

        result = run_inference(item.facts, symptoms, rules)
        cid = f"K-{year}-{uuid.uuid4().hex[:6].upper()}"
        c = models.Consultation(
            id=cid, student_id=student.id, semester=item.semester,
            final_risk_level=result["finalRisk"], final_cf=result["finalCf"],
            triggered_rules_json=[t["ruleCode"] for t in result["triggered"]],
            trace_json=result["triggered"], facts_json=item.facts,
            recommendation=result["recommendation"], evaluated_by=current.id,
            evaluator_name=current.name,
        )
        db.add(c)
        created.append(c)

    db.commit()
    for c in created:
        db.refresh(c)
    return {
        "created_count": len(created),
        "skipped_count": len(skipped),
        "skipped": skipped,
        "consultations": [consultation_to_out(c) for c in created],
    }


# ---------- Backup logs & Status (FR-07) ----------
@app.get("/api/backups", response_model=list[schemas.BackupOut], tags=["Cloud"])
def list_backups(db: Session = Depends(get_db), _=Depends(get_current_user)):
    rows = db.query(models.BackupLog).order_by(models.BackupLog.created_at.desc()).all()
    return [
        schemas.BackupOut(
            id=b.id, fileName=b.file_name, storage=b.storage_path,
            status=b.status, sizeKb=b.size_kb, createdAt=b.created_at.strftime("%Y-%m-%d %H:%M:%S"),
        )
        for b in rows
    ]


@app.post("/api/backups", response_model=schemas.BackupOut, status_code=201, tags=["Cloud"])
def create_backup(db: Session = Depends(get_db), _=Depends(require_admin)):
    now = datetime.now(timezone.utc)
    stamp = now.strftime("%Y-%m-%d_%H%M%S")
    file_name = f"eduguard_db_{stamp}.json"
    out_path = BACKUP_DIR / file_name
    _, size_kb = dump_database_to_file(db, out_path)
    bid = f"B-{uuid.uuid4().hex[:6].upper()}"
    log = models.BackupLog(
        id=bid,
        file_name=file_name,
        storage_path="local / backups",
        status="Berhasil",
        size_kb=size_kb,
        created_at=now,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return schemas.BackupOut(
        id=log.id, fileName=log.file_name, storage=log.storage_path,
        status=log.status, sizeKb=log.size_kb, createdAt=log.created_at.strftime("%Y-%m-%d %H:%M:%S"),
    )


@app.get("/api/backups/{backup_id}/download", tags=["Cloud"])
def download_backup(backup_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    log = db.get(models.BackupLog, backup_id)
    if not log:
        raise HTTPException(status_code=404, detail="Log backup tidak ditemukan")
    file_path = BACKUP_DIR / log.file_name
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="File backup lokal tidak tersedia (mungkin hanya log historis/eksternal)")
    return FileResponse(file_path, media_type="application/json", filename=log.file_name)


@app.post("/api/backups/restore/{backup_id}", tags=["Cloud"])
def restore_backup(backup_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    log = db.get(models.BackupLog, backup_id)
    if not log:
        raise HTTPException(status_code=404, detail="Log backup tidak ditemukan")
    file_name = log.file_name
    file_path = BACKUP_DIR / file_name
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="File backup lokal tidak tersedia")
    try:
        restored = restore_database_from_file(db, file_path)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"message": f"Restore selesai: {restored} baris dipulihkan dari {file_name}", "restored_rows": restored}


@app.get("/api/system/metrics", tags=["Cloud"])
def system_metrics(db: Session = Depends(get_db), _=Depends(get_current_user)):
    db_latency_ms = None
    try:
        t0 = time.perf_counter()
        db.execute(text("SELECT 1"))
        db_latency_ms = round((time.perf_counter() - t0) * 1000, 1)
    except Exception:
        pass
    dialect = engine.dialect.name
    db_engine = "PostgreSQL" if dialect == "postgresql" else "SQLite" if dialect == "sqlite" else dialect
    total = _metrics["requests_total"]
    avg_ms = round(_metrics["latency_sum_ms"] / total, 1) if total > 0 else 0.0
    return {
        "uptime_seconds": round(time.monotonic() - START_TIME),
        "requests_total": total,
        "requests_error": _metrics["requests_error"],
        "avg_latency_ms": avg_ms,
        "db_engine": db_engine,
        "db_latency_ms": db_latency_ms,
        "backup_count": db.query(func.count(models.BackupLog.id)).scalar() or 0,
        "active_rate_limit_ips": len(_rate_hits),
    }


# ---------- Users Management (FR-01) ----------
def _make_initials(name: str) -> str:
    parts = [p for p in name.strip().split() if p]
    if not parts:
        return "U"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[-1][0]).upper()


@app.get("/api/users", response_model=list[schemas.UserOut], tags=["Users"])
def list_users(db: Session = Depends(get_db), _=Depends(require_admin)):
    return db.query(models.User).order_by(models.User.id).all()


@app.post("/api/users", response_model=schemas.UserOut, status_code=201, tags=["Users"])
def create_user(payload: schemas.UserCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    email = payload.email.strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Email tidak valid")
    if payload.role not in VALID_ROLES:
        raise HTTPException(status_code=400, detail="Peran harus 'Dosen Wali' atau 'Admin / Pakar'")
    if db.query(models.User).filter(func.lower(models.User.email) == email).first():
        raise HTTPException(status_code=409, detail="Email sudah terdaftar")
    name = payload.name.strip()
    u = models.User(
        name=name,
        email=email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        initials=_make_initials(name),
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


@app.delete("/api/users/{user_id}", tags=["Users"])
def delete_user(user_id: int, db: Session = Depends(get_db), current=Depends(require_admin)):
    if user_id == current.id:
        raise HTTPException(status_code=400, detail="Tidak dapat menghapus akun yang sedang digunakan")
    u = db.get(models.User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="Pengguna tidak ditemukan")
    db.query(models.Student).filter_by(advisor_id=user_id).update({"advisor_id": None})
    db.query(models.Consultation).filter_by(evaluated_by=user_id).update({"evaluated_by": None})
    db.delete(u)
    db.commit()
    return {"message": "Pengguna dihapus"}


@app.get("/api/stats", tags=["Dashboard"])
def dashboard_stats(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return {
        "students": db.query(func.count(models.Student.id)).scalar(),
        "symptoms": db.query(func.count(models.Symptom.id)).scalar(),
        "rules": db.query(func.count(models.Rule.id)).scalar(),
        "consultations": db.query(func.count(models.Consultation.id)).scalar(),
    }
