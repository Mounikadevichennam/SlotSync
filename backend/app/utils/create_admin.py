"""Bootstrap script to create the initial Admin account safely without hardcoded credentials.

Usage (from backend/):
    # Option 1: read from environment variables
    $env:ADMIN_USERNAME="admin"
    $env:ADMIN_PASSWORD="your-strong-password"
    python -m app.utils.create_admin

    # Option 2: interactive prompt (hidden password input with confirmation)
    python -m app.utils.create_admin
"""
from getpass import getpass
import os
import sys

from pydantic import ValidationError as PydanticValidationError

from app.database.session import get_session_local
from app.models.user import UserRole
from app.schemas.auth import AdminUserCreate
from app.services import auth_service


def main() -> int:
    username = (os.getenv("ADMIN_USERNAME") or input("Admin username: ")).strip()
    env_password = os.getenv("ADMIN_PASSWORD")

    if env_password:
        password = env_password
    else:
        password = getpass("Admin password (min 8 chars): ")
        confirm = getpass("Confirm admin password: ")
        if password != confirm:
            print("Error: passwords do not match.", file=sys.stderr)
            return 1

    if not username or not password:
        print("Error: username and password are required.", file=sys.stderr)
        return 1

    try:
        payload = AdminUserCreate(username=username, password=password)
    except PydanticValidationError as exc:
        print(f"Error: invalid admin credentials: {exc}", file=sys.stderr)
        return 1

    session_local = get_session_local()
    db = session_local()
    try:
        existing = auth_service.get_user_by_username(db, payload.username)
        if existing is not None:
            if existing.role == UserRole.ADMIN:
                print(f"Admin user '{existing.username}' already exists (id={existing.id}).")
                return 0
            print(
                f"Error: username '{existing.username}' is already taken by a "
                f"'{existing.role.value}' account.",
                file=sys.stderr,
            )
            return 1

        user = auth_service.create_staff_user(db, payload, role=UserRole.ADMIN)
        print(f"Created admin user '{user.username}' (id={user.id}).")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
