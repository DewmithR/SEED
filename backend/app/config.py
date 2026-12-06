from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application settings loaded from backend/.env."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # AI & Vision
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Firebase Admin SDK (Optional — frontend uses Firebase Web SDK directly)
    firebase_project_id: str = ""
    google_application_credentials: str = ""

    # Cloudinary
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""
    cloudinary_folder_prefix: str = "seed_hackathon"

    # Weather (Open-Meteo)
    open_meteo_base_url: str = "https://api.open-meteo.com/v1/forecast"

    # Server & CORS
    port: int = 8000
    host: str = "0.0.0.0"
    frontend_origin: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def resolved_credentials_path(self) -> Path:
        """Resolve GOOGLE_APPLICATION_CREDENTIALS relative to backend/ if relative."""
        cred_path = Path(self.google_application_credentials)
        if cred_path.is_absolute():
            return cred_path
        return (BACKEND_DIR / cred_path).resolve()


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
