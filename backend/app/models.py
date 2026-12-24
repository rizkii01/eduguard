from datetime import datetime, timezone
from sqlalchemy import String, Integer, Float, ForeignKey, DateTime, JSON, Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(150))
    email: Mapped[str] = mapped_column(String(180), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(40))  # "Dosen Wali" | "Admin / Pakar"
    initials: Mapped[str] = mapped_column(String(4), default="U")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Student(Base):
    __tablename__ = "students"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)  # S01 ...
    nim: Mapped[str] = mapped_column(String(30), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(150))
    program_study: Mapped[str] = mapped_column(String(120))
    cohort_year: Mapped[int] = mapped_column(Integer)
    semester: Mapped[int] = mapped_column(Integer)
    ipk: Mapped[float] = mapped_column(Float)
    ips: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(30), default="Aktif")
    advisor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)


class Symptom(Base):
    __tablename__ = "symptoms"
    id: Mapped[str] = mapped_column(String(10), primary_key=True)  # G01 ...
    code: Mapped[str] = mapped_column(String(10), unique=True, index=True)
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(60))
    expert_cf: Mapped[float] = mapped_column(Float)
    impact: Mapped[str] = mapped_column(String(40), default="Sedang")


class Rule(Base):
    __tablename__ = "rules"
    id: Mapped[str] = mapped_column(String(10), primary_key=True)  # R01 ...
    rule_code: Mapped[str] = mapped_column(String(10), unique=True, index=True)
    conditions_json: Mapped[list] = mapped_column(JSON)
    conclusion_level: Mapped[str] = mapped_column(String(20))  # Rendah | Sedang | Tinggi
    base_cf: Mapped[float] = mapped_column(Float)
    recommendation: Mapped[str] = mapped_column(Text)


class Consultation(Base):
    __tablename__ = "consultations"
    id: Mapped[str] = mapped_column(String(30), primary_key=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("students.id"), index=True)
    semester: Mapped[str] = mapped_column(String(40))
    final_risk_level: Mapped[str] = mapped_column(String(20))
    final_cf: Mapped[float] = mapped_column(Float)
    triggered_rules_json: Mapped[list] = mapped_column(JSON, default=list)
    trace_json: Mapped[list] = mapped_column(JSON, default=list)
    facts_json: Mapped[dict] = mapped_column(JSON, default=dict)
    recommendation: Mapped[str] = mapped_column(Text, default="")
    evaluated_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    evaluator_name: Mapped[str] = mapped_column(String(150), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    student: Mapped["Student"] = relationship("Student")


class BackupLog(Base):
    __tablename__ = "backup_logs"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    file_name: Mapped[str] = mapped_column(String(180))
    storage_path: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(30))
    size_kb: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
