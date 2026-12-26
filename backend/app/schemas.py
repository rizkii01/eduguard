from datetime import datetime
from pydantic import BaseModel, EmailStr, Field
from typing import Any


# --- Auth ---
class LoginRequest(BaseModel):
    email: str
    password: str

class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserCreate(BaseModel):
    name: str
    email: str
    password: str = Field(min_length=6)
    role: str = "Dosen Wali"


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    initials: str
    model_config = {"from_attributes": True}


# --- Students ---
class StudentIn(BaseModel):
    id: str | None = None
    nim: str
    name: str
    prodi: str = Field(default="Sistem Informasi")
    angkatan: int
    semester: int
    ipk: float
    ips: float
    status: str = "Aktif"

class StudentImportRequest(BaseModel):
    students: list[StudentIn] = Field(default_factory=list)

class StudentOut(BaseModel):
    id: str
    nim: str
    name: str
    prodi: str
    angkatan: int
    semester: int
    ipk: float
    ips: float
    status: str
    model_config = {"from_attributes": True}


# --- Symptoms ---
class SymptomIn(BaseModel):
    code: str
    description: str
    category: str
    expertCf: float = Field(ge=0, le=1)
    impact: str = "Sedang"

class SymptomOut(BaseModel):
    id: str
    code: str
    description: str
    category: str
    expertCf: float
    impact: str
    model_config = {"from_attributes": True}


# --- Rules ---
class RuleIn(BaseModel):
    code: str
    conditions: list[str]
    conclusion: str
    baseCf: float = Field(ge=0, le=1)
    recommendation: str

class RuleOut(BaseModel):
    id: str
    code: str
    conditions: list[str]
    conclusion: str
    baseCf: float
    recommendation: str
    model_config = {"from_attributes": True}


# --- Consultations ---
class ConsultationIn(BaseModel):
    student_id: str
    semester: str = "2025/2026 Genap"
    facts: dict[str, float] = Field(default_factory=dict)

class ConsultationBatchRequest(BaseModel):
    items: list[ConsultationIn] = Field(default_factory=list)

class ConsultationOut(BaseModel):
    id: str
    studentId: str
    studentName: str = ""
    nim: str = ""
    semester: str
    date: str
    risk: str
    cf: float
    triggered: list[str]
    trace: list[dict[str, Any]] = []
    facts: dict[str, float] = {}
    evaluator: str
    recommendation: str
    model_config = {"from_attributes": True}


# --- Backup logs ---
class BackupOut(BaseModel):
    id: str
    fileName: str
    storage: str
    status: str
    sizeKb: int
    createdAt: str
    model_config = {"from_attributes": True}


LoginResponse.model_rebuild()
