import cloudinary
import cloudinary.uploader

from app.config import get_settings

_configured = False


def is_cloudinary_configured() -> bool:
    """Return True if Cloudinary credentials are present."""
    s = get_settings()
    return bool(s.cloudinary_cloud_name and s.cloudinary_api_key and s.cloudinary_api_secret)


def configure_cloudinary() -> None:
    """Configure the global Cloudinary SDK once from settings."""
    global _configured
    if _configured:
        return

    s = get_settings()
    if not is_cloudinary_configured():
        raise RuntimeError("Cloudinary credentials are not fully configured.")

    cloudinary.config(
        cloud_name=s.cloudinary_cloud_name,
        api_key=s.cloudinary_api_key,
        api_secret=s.cloudinary_api_secret,
        secure=True,
    )
    _configured = True


def upload_image(file_bytes: bytes, subfolder: str) -> dict:
    """Upload image bytes to Cloudinary under the configured folder prefix."""
    configure_cloudinary()
    s = get_settings()
    folder = f"{s.cloudinary_folder_prefix}/{subfolder}".strip("/")
    return cloudinary.uploader.upload(file_bytes, folder=folder, resource_type="image")
