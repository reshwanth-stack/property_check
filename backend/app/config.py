import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR.parent / ".env")
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'homecheck.db'}")
JWT_SECRET = os.getenv("JWT_SECRET", "homecheck-dev-secret-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "72"))

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b").strip() or "qwen/qwen3.8-27b"
try:
    GROQ_IMAGES_PER_REQUEST = max(1, min(3, int(os.getenv("GROQ_IMAGES_PER_REQUEST", "3"))))
except ValueError:
    GROQ_IMAGES_PER_REQUEST = 3

NOMINATIM_EMAIL = os.getenv("NOMINATIM_EMAIL", "").strip()

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_PHOTOS_PER_REPORT = 10
MAX_UPLOAD_SIZE_MB = 10
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}

CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

TEMPLATES = {
    "Residential": [
        "Exterior", "Roof", "Interior", "Kitchen", "Bathroom", "Electrical", "Plumbing", "Structural Defects"
    ],
    "Commercial": [
        "Exterior", "Roof", "Interior", "Electrical", "Plumbing", "HVAC / Ventilation", "Fire & Safety", "Structural Defects"
    ],
    "Rental Handover": [
        "Exterior", "Interior", "Kitchen", "Bathroom", "Electrical", "Plumbing", "Fixtures & Fittings", "Other Areas"
    ],
    "Maintenance Check": [
        "Exterior", "Roof", "Interior", "Electrical", "Plumbing", "Structural Defects"
    ],
}
