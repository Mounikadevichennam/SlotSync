from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import ValidationError

ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_PHOTO_BYTES: int = 5 * 1024 * 1024  # 5 MB


def _matches_image_signature(data: bytes, content_type: str) -> bool:
    """Verify file magic bytes match the declared image MIME type."""
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


def save_student_photo(upload: UploadFile) -> str:
    """Validate and save a student profile photo locally, returning its public URL path."""
    content_type = (upload.content_type or "").lower()
    extension = ALLOWED_IMAGE_TYPES.get(content_type)
    if extension is None:
        raise ValidationError("Unsupported image format. Allowed formats: JPEG, PNG, WEBP.")

    data = upload.file.read(MAX_PHOTO_BYTES + 1)
    if not data:
        raise ValidationError("Uploaded image file is empty.")
    if len(data) > MAX_PHOTO_BYTES:
        raise ValidationError("Image file size must not exceed 5 MB.")
    if not _matches_image_signature(data, content_type):
        raise ValidationError("Uploaded file content does not match a valid JPEG, PNG, or WEBP image.")

    photos_dir = Path(settings.UPLOAD_DIR) / "photos"
    photos_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid4().hex}{extension}"
    destination = photos_dir / filename
    destination.write_bytes(data)

    return f"/uploads/photos/{filename}"
