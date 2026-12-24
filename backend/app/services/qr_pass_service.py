from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.models.qr_pass import QRPass, generate_qr_token
from app.models.student import Student


def get_active_pass_for_student(db: Session, student_id: int) -> QRPass | None:
    """Return the most recent active QR pass for a student, if one exists."""
    stmt = (
        select(QRPass)
        .where(QRPass.student_id == student_id, QRPass.is_active.is_(True))
        .order_by(QRPass.created_at.desc())
    )
    return db.execute(stmt).scalars().first()


def get_pass_by_token(db: Session, token: str) -> QRPass | None:
    """Look up a QR pass by its unique token."""
    stmt = select(QRPass).where(QRPass.token == token)
    return db.execute(stmt).scalar_one_or_none()


def generate_pass_for_student(db: Session, student_id: int) -> QRPass:
    """Deactivate any existing active passes for a student and issue a new active QR pass."""
    student = db.get(Student, student_id)
    if student is None:
        raise NotFoundError("Student not found.")

    # Deactivate prior active passes so only the newly issued pass remains active.
    db.execute(
        update(QRPass)
        .where(QRPass.student_id == student_id, QRPass.is_active.is_(True))
        .values(is_active=False)
    )

    qr_pass = QRPass(
        student_id=student_id,
        token=generate_qr_token(),
        is_active=True,
    )
    db.add(qr_pass)
    db.commit()
    db.refresh(qr_pass)
    return qr_pass


def revoke_pass(db: Session, pass_id: int) -> QRPass:
    """Deactivate a QR pass by ID."""
    qr_pass = db.get(QRPass, pass_id)
    if qr_pass is None:
        raise NotFoundError("QR pass not found.")

    qr_pass.is_active = False
    db.commit()
    db.refresh(qr_pass)
    return qr_pass
