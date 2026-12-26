import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
DEFAULT_JWT_SECRET = "eduguard-dev-secret-change-me-please-use-env"

DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{BACKEND_DIR / 'eduguard.db'}"
# SQLAlchemy 2.x memakai driver psycopg3
if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)

JWT_SECRET = os.getenv("JWT_SECRET", DEFAULT_JWT_SECRET)
if APP_ENV == "production" and (not JWT_SECRET or JWT_SECRET == DEFAULT_JWT_SECRET or len(JWT_SECRET) < 32):
    raise RuntimeError("JWT_SECRET wajib diisi string acak minimal 32 karakter saat APP_ENV=production")

ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
