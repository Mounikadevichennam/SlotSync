"""Create initial SlotSync tables: users, students, qr_passes, entry_logs

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-23 22:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

user_role_enum = postgresql.ENUM("student", "scanner", "admin", name="user_role", create_type=False)
academic_year_enum = postgresql.ENUM(
    "first_year", "second_year", name="academic_year", create_type=False
)
scan_status_enum = postgresql.ENUM("success", "rejected", name="scan_status", create_type=False)


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        user_role_enum.create(bind, checkfirst=True)
        academic_year_enum.create(bind, checkfirst=True)
        scan_status_enum.create(bind, checkfirst=True)

    user_role_col = (
        user_role_enum
        if bind.dialect.name == "postgresql"
        else sa.Enum("student", "scanner", "admin", name="user_role")
    )
    academic_year_col = (
        academic_year_enum
        if bind.dialect.name == "postgresql"
        else sa.Enum("first_year", "second_year", name="academic_year")
    )
    scan_status_col = (
        scan_status_enum
        if bind.dialect.name == "postgresql"
        else sa.Enum("success", "rejected", name="scan_status")
    )

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("role", user_role_col, nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_id"), "users", ["id"], unique=False)
    op.create_index(op.f("ix_users_role"), "users", ["role"], unique=False)
    op.create_index(op.f("ix_users_username"), "users", ["username"], unique=True)

    op.create_table(
        "students",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("roll_number", sa.String(length=50), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("academic_year", academic_year_col, nullable=False),
        sa.Column("photo_url", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_students_academic_year"), "students", ["academic_year"], unique=False)
    op.create_index(op.f("ix_students_email"), "students", ["email"], unique=True)
    op.create_index(op.f("ix_students_id"), "students", ["id"], unique=False)
    op.create_index(op.f("ix_students_roll_number"), "students", ["roll_number"], unique=True)
    op.create_index(op.f("ix_students_user_id"), "students", ["user_id"], unique=True)

    op.create_table(
        "qr_passes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("token", sa.String(length=128), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_qr_passes_id"), "qr_passes", ["id"], unique=False)
    op.create_index(op.f("ix_qr_passes_student_id"), "qr_passes", ["student_id"], unique=False)
    op.create_index(op.f("ix_qr_passes_token"), "qr_passes", ["token"], unique=True)

    op.create_table(
        "entry_logs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("student_id", sa.Integer(), nullable=True),
        sa.Column("qr_token", sa.String(length=128), nullable=False),
        sa.Column("scan_status", scan_status_col, nullable=False),
        sa.Column("rejection_reason", sa.String(length=255), nullable=True),
        sa.Column(
            "scanned_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("scanner_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["scanner_id"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_entry_logs_id"), "entry_logs", ["id"], unique=False)
    op.create_index(op.f("ix_entry_logs_qr_token"), "entry_logs", ["qr_token"], unique=False)
    op.create_index(op.f("ix_entry_logs_scan_status"), "entry_logs", ["scan_status"], unique=False)
    op.create_index(op.f("ix_entry_logs_scanned_at"), "entry_logs", ["scanned_at"], unique=False)
    op.create_index(op.f("ix_entry_logs_scanner_id"), "entry_logs", ["scanner_id"], unique=False)
    op.create_index(op.f("ix_entry_logs_student_id"), "entry_logs", ["student_id"], unique=False)

    # Database-level guard ensuring at most one successful check-in per student per IST day.
    if bind.dialect.name == "postgresql":
        op.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS uq_entry_logs_one_success_per_student_ist_day
            ON entry_logs (student_id, ((scanned_at AT TIME ZONE 'Asia/Kolkata')::date))
            WHERE scan_status = 'success' AND student_id IS NOT NULL
            """
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS uq_entry_logs_one_success_per_student_ist_day")

    op.drop_index(op.f("ix_entry_logs_student_id"), table_name="entry_logs")
    op.drop_index(op.f("ix_entry_logs_scanner_id"), table_name="entry_logs")
    op.drop_index(op.f("ix_entry_logs_scanned_at"), table_name="entry_logs")
    op.drop_index(op.f("ix_entry_logs_scan_status"), table_name="entry_logs")
    op.drop_index(op.f("ix_entry_logs_qr_token"), table_name="entry_logs")
    op.drop_index(op.f("ix_entry_logs_id"), table_name="entry_logs")
    op.drop_table("entry_logs")

    op.drop_index(op.f("ix_qr_passes_token"), table_name="qr_passes")
    op.drop_index(op.f("ix_qr_passes_student_id"), table_name="qr_passes")
    op.drop_index(op.f("ix_qr_passes_id"), table_name="qr_passes")
    op.drop_table("qr_passes")

    op.drop_index(op.f("ix_students_user_id"), table_name="students")
    op.drop_index(op.f("ix_students_roll_number"), table_name="students")
    op.drop_index(op.f("ix_students_id"), table_name="students")
    op.drop_index(op.f("ix_students_email"), table_name="students")
    op.drop_index(op.f("ix_students_academic_year"), table_name="students")
    op.drop_table("students")

    op.drop_index(op.f("ix_users_username"), table_name="users")
    op.drop_index(op.f("ix_users_role"), table_name="users")
    op.drop_index(op.f("ix_users_id"), table_name="users")
    op.drop_table("users")

    if bind.dialect.name == "postgresql":
        scan_status_enum.drop(bind, checkfirst=True)
        academic_year_enum.drop(bind, checkfirst=True)
        user_role_enum.drop(bind, checkfirst=True)
