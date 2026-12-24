"""Replace students.academic_year with students.time_slot (3 fixed slots)

Revision ID: 0002_replace_year_with_slot
Revises: 0001_initial_schema
Create Date: 2026-12-24 15:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0002_replace_year_with_slot"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

time_slot_enum = postgresql.ENUM(
    "slot_1", "slot_2", "slot_3", name="time_slot", create_type=False
)
academic_year_enum = postgresql.ENUM(
    "first_year", "second_year", name="academic_year", create_type=False
)


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        time_slot_enum.create(bind, checkfirst=True)

    time_slot_col = (
        time_slot_enum
        if bind.dialect.name == "postgresql"
        else sa.Enum("slot_1", "slot_2", "slot_3", name="time_slot")
    )

    op.add_column("students", sa.Column("time_slot", time_slot_col, nullable=True))

    # Map existing records safely before enforcing NOT NULL.
    op.execute(
        """
        UPDATE students
        SET time_slot = CASE
            WHEN academic_year::text = 'second_year' THEN 'slot_2'::time_slot
            ELSE 'slot_1'::time_slot
        END
        WHERE time_slot IS NULL
        """
        if bind.dialect.name == "postgresql"
        else """
        UPDATE students
        SET time_slot = CASE
            WHEN academic_year = 'second_year' THEN 'slot_2'
            ELSE 'slot_1'
        END
        WHERE time_slot IS NULL
        """
    )

    op.alter_column("students", "time_slot", existing_type=time_slot_col, nullable=False)
    op.create_index(op.f("ix_students_time_slot"), "students", ["time_slot"], unique=False)

    op.drop_index(op.f("ix_students_academic_year"), table_name="students")
    op.drop_column("students", "academic_year")

    if bind.dialect.name == "postgresql":
        academic_year_enum.drop(bind, checkfirst=True)


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        academic_year_enum.create(bind, checkfirst=True)

    academic_year_col = (
        academic_year_enum
        if bind.dialect.name == "postgresql"
        else sa.Enum("first_year", "second_year", name="academic_year")
    )

    op.add_column("students", sa.Column("academic_year", academic_year_col, nullable=True))

    op.execute(
        """
        UPDATE students
        SET academic_year = CASE
            WHEN time_slot::text = 'slot_1' THEN 'first_year'::academic_year
            ELSE 'second_year'::academic_year
        END
        WHERE academic_year IS NULL
        """
        if bind.dialect.name == "postgresql"
        else """
        UPDATE students
        SET academic_year = CASE
            WHEN time_slot = 'slot_1' THEN 'first_year'
            ELSE 'second_year'
        END
        WHERE academic_year IS NULL
        """
    )

    op.alter_column("students", "academic_year", existing_type=academic_year_col, nullable=False)
    op.create_index(op.f("ix_students_academic_year"), "students", ["academic_year"], unique=False)

    op.drop_index(op.f("ix_students_time_slot"), table_name="students")
    op.drop_column("students", "time_slot")

    if bind.dialect.name == "postgresql":
        time_slot_enum.drop(bind, checkfirst=True)
