import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from . import models, schemas
from .core.config import CORS_ORIGINS
from .core.database import Base, engine, get_db
from .core.security import create_access_token, get_current_user, require_admin, verify_password
from .inference import run_inference
from .seed import seed_database

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="EduGuard API",
    description="API Sistem Pakar Deteksi Risiko Akademik Mahasiswa (Forward Chaining + Certainty Factor)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate limiting dasar (Cloud security): max 180 permintaan / menit per IP untuk /api/*
_rate_hits: dict[str, deque] = defaultdict(deque)
RATE_LIMIT = 180
RATE_WINDOW = 60


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        client = request.client.host if request.client else "unknown"
        now = time.monotonic()
        hits = _rate_hits[client]
        while hits and now - hits[0] > RATE_WINDOW:
            hits.popleft()
        if len(hits) >= RATE_LIMIT:
            return JSONResponse(status_code=429, content={"detail": "Terlalu banyak permintaan. Coba beberapa saat lagi."})
        hits.append(now)
    return await call_next(request)


@app.on_event("startup")
def on_startup():
    db = next(get_db())
    try:
        seed_database(db)
    finally:
        db.close()


# ---------- Health & Monitoring (Cloud) ----------
@app.get("/health", tags=["Cloud"])
def health(db: Session = Depends(get_db)):
    try:
        db.execute(func.now())
        db_ok = True
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "api": "online",
        "database": "connected" if db_ok else "disconnected",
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
def create_student(payload: schemas.StudentIn, db: Session = Depends(get_db), current=Depends(get_current_user)):
    sid = payload.id or f"S{uuid.uuid4().hex[:6].upper()}"
    if db.get(models.Student, sid) or db.query(models.Student).filter_by(nim=payload.nim).first():
        raise HTTPException(status_code=409, detail="NIM atau ID mahasiswa sudah terdaftar")
    s = models.Student(
        id=sid, nim=payload.nim, name=payload.name, program_study=payload.prodi,
        cohort_year=payload.angkatan, semester=payload.semester, ipk=payload.ipk,
        ips=payload.ips, status=payload.status, advisor_id=current.id,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    return student_to_out(s)


@app.put("/api/students/{student_id}", response_model=schemas.StudentOut, tags=["Students"])
def update_student(student_id: str, payload: schemas.StudentIn, db: Session = Depends(get_db), _=Depends(get_current_user)):
    s = db.get(models.Student, student_id)
    if not s:
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan")
    s.nim, s.name, s.program_study = payload.nim, payload.name, payload.prodi
    s.cohort_year, s.semester, s.ipk, s.ips, s.status = payload.angkatan, payload.semester, payload.ipk, payload.ips, payload.status
    db.commit()
    db.refresh(s)
    return student_to_out(s)


@app.delete("/api/students/{student_id}", tags=["Students"])
def delete_student(student_id: str, db: Session = Depends(get_db), _=Depends(require_admin)):
    s = db.get(models.Student, student_id)
    if not s:
        raise HTTPException(status_code=404, detail="Mahasiswa tidak ditemukan")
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
    db.delete(g)
    db.commit()
    return {"message": "Gejala dihapus"}


# ---------- Rules (FR-05) ----------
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
    r = models.Rule(id=code, rule_code=code, conditions_json=payload.conditions, conclusion_level=payload.conclusion, base_cf=payload.baseCf, recommendation=payload.recommendation)
    db.add(r)
    db.commit()
    db.refresh(r)
    return rule_to_out(r)


@app.put("/api/rules/{rule_id}", response_model=schemas.RuleOut, tags=["Knowledge Base"])
def update_rule(rule_id: str, payload: schemas.RuleIn, db: Session = Depends(get_db), _=Depends(require_admin)):
    r = db.get(models.Rule, rule_id)
    if not r:
        raise HTTPException(status_code=404, detail="Aturan tidak ditemukan")
    r.rule_code, r.conditions_json, r.conclusion_level, r.base_cf, r.recommendation = payload.code.strip().upper(), payload.conditions, payload.conclusion, payload.baseCf, payload.recommendation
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


@app.get("/api/stats", tags=["Dashboard"])
def dashboard_stats(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return {
        "students": db.query(func.count(models.Student.id)).scalar(),
        "symptoms": db.query(func.count(models.Symptom.id)).scalar(),
        "rules": db.query(func.count(models.Rule.id)).scalar(),
        "consultations": db.query(func.count(models.Consultation.id)).scalar(),
    }
