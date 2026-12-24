from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.exceptions import NotFoundError
from app.database.session import get_db
from app.models.user import User, UserRole
from app.schemas.qr_pass import QRPassRead
from app.services import qr_pass_service, student_service
from app.utils.qr import generate_qr_png

router = APIRouter(prefix="/qr-passes", tags=["QR Passes"])


@router.get("/me", response_model=QRPassRead)
def get_my_qr_pass(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
) -> QRPassRead:
    """Return the authenticated student's active QR pass metadata."""
    student = student_service.get_student_by_user_id(db, current_user.id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )

    qr_pass = qr_pass_service.get_active_pass_for_student(db, student.id)
    if qr_pass is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active QR pass found for this student.",
        )
    return QRPassRead.model_validate(qr_pass)


@router.get("/me/image", response_class=Response)
def get_my_qr_pass_image(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_db),
) -> Response:
    """Render and return the authenticated student's active QR pass as a PNG image."""
    student = student_service.get_student_by_user_id(db, current_user.id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )

    qr_pass = qr_pass_service.get_active_pass_for_student(db, student.id)
    if qr_pass is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active QR pass found for this student.",
        )

    png_bytes = generate_qr_png(qr_pass.token)
    return Response(content=png_bytes, media_type="image/png")


@router.post("/generate/{student_id}", response_model=QRPassRead, status_code=status.HTTP_201_CREATED)
def generate_qr_pass(
    student_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> QRPassRead:
    """Issue a new active QR pass for a student, deactivating any prior active pass (admin only)."""
    try:
        qr_pass = qr_pass_service.generate_pass_for_student(db, student_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc

    return QRPassRead.model_validate(qr_pass)


@router.get("/{student_id}", response_model=QRPassRead)
def get_student_qr_pass(
    student_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> QRPassRead:
    """Return the active QR pass metadata for a student (admin only)."""
    qr_pass = qr_pass_service.get_active_pass_for_student(db, student_id)
    if qr_pass is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active QR pass found for this student.",
        )
    return QRPassRead.model_validate(qr_pass)


@router.get("/{student_id}/image", response_class=Response)
def get_student_qr_pass_image(
    student_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> Response:
    """Render and return a student's active QR pass as a PNG image (admin only)."""
    qr_pass = qr_pass_service.get_active_pass_for_student(db, student_id)
    if qr_pass is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active QR pass found for this student.",
        )

    png_bytes = generate_qr_png(qr_pass.token)
    return Response(content=png_bytes, media_type="image/png")


@router.post("/{pass_id}/revoke", response_model=QRPassRead)
def revoke_qr_pass(
    pass_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> QRPassRead:
    """Deactivate a QR pass by ID (admin only)."""
    try:
        qr_pass = qr_pass_service.revoke_pass(db, pass_id)
    except NotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=exc.message) from exc

    return QRPassRead.model_validate(qr_pass)
