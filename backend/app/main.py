from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import (
    CORS_ORIGINS,
    GROQ_API_KEY,
    GROQ_IMAGES_PER_REQUEST,
    GROQ_MODEL,
    NOMINATIM_EMAIL,
    TEMPLATES,
    UPLOAD_DIR,
)
from app.database import Base, engine
from app.routers import ai_analyze, auth, location, pdf_export, reports

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HomeCheck AI API",
    description="Evidence-Based Property Condition Report Tool API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

app.include_router(auth.router)
app.include_router(location.router)
app.include_router(reports.router)
app.include_router(ai_analyze.router)
app.include_router(pdf_export.router)


@app.get("/api/health")
def health_check():
    """Never exposes actual API keys—only reports whether each setting is configured."""
    return {
        "status": "ok",
        "service": "HomeCheck AI API",
        "version": "2.0.0",
        "ai_provider": "Groq",
        "groq_configured": bool(GROQ_API_KEY),
        "groq_model": GROQ_MODEL,
        "groq_images_per_request": GROQ_IMAGES_PER_REQUEST,
        "nominatim_email_configured": bool(NOMINATIM_EMAIL),
        "maps_provider": "Leaflet + OpenStreetMap + Esri World Imagery",
        "templates": list(TEMPLATES.keys()),
    }
