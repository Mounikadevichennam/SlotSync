"""Make students.email nullable so registration does not require an email address

Revision ID: 0003_make_student_email_nullable
Revises: 0002_replace_year_with_slot
Create Date: 2026-12-26 12:15:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0003_make_student_email_nullable"
down_revision: Union[str, None] = "0002_replace_year_with_slot"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "students",
        "email",
        existing_type=sa.String(length=255),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "students",
        "email",
        existing_type=sa.String(length=255),
        nullable=False,
    )

