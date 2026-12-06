from typing import Optional
from google import genai

from app.config import get_settings

_client: Optional[genai.Client] = None


def is_gemini_configured() -> bool:
    """Return True if a Gemini API key is present."""
    return bool(get_settings().gemini_api_key.strip())


def get_gemini_client() -> genai.Client:
    """Return a cached Google GenAI client."""
    global _client
    if _client is not None:
        return _client

    settings = get_settings()
    if not settings.gemini_api_key.strip():
        raise RuntimeError("GEMINI_API_KEY is not configured.")

    _client = genai.Client(api_key=settings.gemini_api_key)
    return _client
