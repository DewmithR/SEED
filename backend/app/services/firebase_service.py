from typing import Optional
import firebase_admin
from firebase_admin import auth, credentials, firestore

from app.config import get_settings

_firebase_app: Optional[firebase_admin.App] = None


def is_firebase_configured() -> bool:
    """Return True if Firebase project ID and a valid service account file are configured."""
    settings = get_settings()
    if not settings.firebase_project_id.strip() or not settings.google_application_credentials.strip():
        return False
    return settings.resolved_credentials_path.is_file()


def get_firebase_app() -> firebase_admin.App:
    """Initialize and return the singleton Firebase Admin app."""
    global _firebase_app
    if _firebase_app is not None:
        return _firebase_app

    if firebase_admin._apps:
        _firebase_app = firebase_admin.get_app()
        return _firebase_app

    settings = get_settings()
    cred_path = settings.resolved_credentials_path
    if not cred_path.is_file():
        raise RuntimeError(
            f"Firebase service account file not found at {cred_path}. "
            "Place service-account.json in backend/ or update GOOGLE_APPLICATION_CREDENTIALS."
        )

    cred = credentials.Certificate(str(cred_path))
    options = {"projectId": settings.firebase_project_id} if settings.firebase_project_id else None
    _firebase_app = firebase_admin.initialize_app(cred, options=options)
    return _firebase_app


def get_firestore_client() -> firestore.Client:
    """Return a Firestore client backed by the initialized Firebase Admin app."""
    get_firebase_app()
    return firestore.client()


def verify_id_token(id_token: str) -> dict:
    """Verify a Firebase ID token and return its decoded claims."""
    get_firebase_app()
    return auth.verify_id_token(id_token)
