from app.models.student import AcademicYear

ROLL_NUMBER_PREFIX_BY_YEAR: dict[AcademicYear, str] = {
    AcademicYear.FIRST_YEAR: "26",
    AcademicYear.SECOND_YEAR: "25",
}


def normalize_roll_number(roll_number: str) -> str:
    """Trim surrounding whitespace and normalize roll numbers to uppercase."""
    return roll_number.strip().upper()


def validate_roll_number_for_academic_year(
    roll_number: str,
    academic_year: AcademicYear,
) -> str:
    """Ensure a normalized roll number matches the mandatory prefix for the academic year.

    Rules:
      - First Year (first_year): must start with '26'
      - Second Year (second_year): must start with '25'
    """
    normalized = normalize_roll_number(roll_number)
    expected_prefix = ROLL_NUMBER_PREFIX_BY_YEAR[academic_year]
    if not normalized.startswith(expected_prefix):
        year_label = (
            "First Year" if academic_year == AcademicYear.FIRST_YEAR else "Second Year"
        )
        raise ValueError(
            f"{year_label} students must have a roll number starting with '{expected_prefix}'."
        )
    return normalized
