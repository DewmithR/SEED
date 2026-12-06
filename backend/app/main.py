from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import chat
from app.services.firebase_service import is_firebase_configured
from app.services.gemini_service import is_gemini_configured
from app.services.cloudinary_service import is_cloudinary_configured

settings = get_settings()

app = FastAPI(
    title="SEED Sri Lanka API",
    description="AI-powered Sri Lankan climate-smart cultivation and farmer subsidy verification backend",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.frontend_origin.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router)


@app.get("/health")
async def health_check() -> dict:
    """Health check endpoint reporting service configuration status without exposing secrets."""
    return {
        "status": "ok",
        "services": {
            "firebase_admin": is_firebase_configured(),
            "gemini": is_gemini_configured(),
            "cloudinary": is_cloudinary_configured(),
            "weather": bool(settings.open_meteo_base_url),
        },
    }
