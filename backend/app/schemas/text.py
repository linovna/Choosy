"""What people type, checked the same way everywhere."""

import unicodedata
from typing import Annotated

from pydantic import AfterValidator, EmailStr


def _one_line(text: str, name: str, max_length: int) -> str:
    """Without the spaces around, the repeated ones, and the characters nobody sees."""
    text = " ".join(text.split())
    if any(unicodedata.category(character).startswith("C") for character in text):
        raise ValueError(f"The {name} has an invisible character")
    if not 1 <= len(text) <= max_length:
        raise ValueError(f"The {name} needs 1 to {max_length} characters")
    return text


def clean_username(username: str) -> str:
    """Two usernames that look the same must be the same: "ｌｅａ" is "lea"."""
    return _one_line(unicodedata.normalize("NFKC", username), "name", 50)


def _new_password(password: str) -> str:
    if len(password) < 8:
        raise ValueError("The password needs 8 characters or more")
    try:
        size = len(password.encode())
    except UnicodeEncodeError as exc:
        raise ValueError("The password has an invalid character") from exc
    # bcrypt ignores the rest: two passwords would open the same account.
    if size > 72:
        raise ValueError("The password is too long: 72 characters at most, fewer with accents")
    return password


# Stored and compared in lower case: one address is one account.
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Username = Annotated[str, AfterValidator(clean_username)]
PlaylistTitle = Annotated[str, AfterValidator(lambda title: _one_line(title, "title", 200))]
NewPassword = Annotated[str, AfterValidator(_new_password)]
