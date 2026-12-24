from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.exceptions import ConflictError
from app.database.session import get_db
from app.models.user import User, UserRole
from app.schemas.auth import (
    StudentLogin,
    StudentRegister,
    StudentRegisterResponse,
    TokenResponse,
    UserLogin,
    UserRead,
)
from app.schemas.qr_pass import QRPassRead
from app.schemas.student import StudentRead
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=StudentRegisterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student account",
)
def register_student(
    payload: StudentRegister,
    db: Session = Depends(get_db),
) -> StudentRegisterResponse:
    """Public registration endpoint restricted strictly to students.

    Atomically creates the student User account, Student profile (with slot auto-assigned
    from `academic_year`), and an initial active QRPass. Returns a JWT access token.
    """
    try:
        user, student, qr_pass = auth_service.register_student(db, payload)
    except ConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=exc.message,
        ) from exc

    try:
        token_response = auth_service.issue_token_for_user(user, student=student)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc

    return StudentRegisterResponse(
        access_token=token_response.access_token,
        token_type=token_response.token_type,
        user=UserRead.model_validate(user),
        student=StudentRead.model_validate(student),
        qr_pass=QRPassRead.model_validate(qr_pass),
    )


@router.post(
    "/student/login",
    response_model=TokenResponse,
    summary="Student login with roll number and password",
)
def student_login(
    payload: StudentLogin,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate a student using their roll number and password."""
    result = auth_service.authenticate_student(db, payload.roll_number, payload.password)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid roll number or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user, student = result
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive student account.",
        )

    try:
        return auth_service.issue_token_for_user(user, student=student)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Staff login with username and password",
)
def login(
    payload: UserLogin,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate a scanner or admin account using username and password.

    Students should use `/api/v1/auth/student/login` with their roll number.
    """
    user = auth_service.authenticate_user(db, payload.username, payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.role == UserRole.STUDENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students must log in via /api/v1/auth/student/login using roll number and password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account.",
        )

    try:
        return auth_service.issue_token_for_user(user)
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc


@router.get(
    "/me",
    response_model=UserRead,
    summary="Get current authenticated user",
)
def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    """Return the account details of the currently authenticated user."""
    return UserRead.model_validate(current_user)
