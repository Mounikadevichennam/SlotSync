def normalize_roll_number(roll_number: str) -> str:
    """Trim surrounding whitespace and normalize roll numbers to uppercase."""
    return roll_number.strip().upper()
