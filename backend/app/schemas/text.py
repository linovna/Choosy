"""What people type, checked the same way everywhere."""

import re
import unicodedata
from typing import Annotated

from pydantic import AfterValidator, EmailStr

from app.core.hurtful_words import is_hurtful

# Short enough to fit wherever a name is written. Also in shared/src/api.ts.
MAX_NAME_LENGTH = 20


def _one_line(text: str, name: str, max_length: int) -> str:
    """Without the spaces around, the repeated ones, and the characters nobody sees."""
    text = " ".join(text.split())
    if any(unicodedata.category(character).startswith("C") for character in text):
        raise ValueError(f"The {name} has an invisible character")
    if not 1 <= len(text) <= max_length:
        raise ValueError(f"The {name} needs 1 to {max_length} characters")
    if is_hurtful(text):
        raise ValueError(f"This {name} could hurt someone: choose another")
    return text


def clean_username(username: str) -> str:
    """In ordinary letters, as people look for them: "ｌｅａ" is "lea"."""
    return _one_line(unicodedata.normalize("NFKC", username), "name", MAX_NAME_LENGTH)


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


def _handle(text: str) -> str:
    """The name of an account elsewhere, also taken from "@name" or from the address of the page. Empty for none."""
    text = text.strip()
    if "/" in text:
        # Its last part, without what follows: instagram.com/lea/?igsh=…
        text = re.split(r"[?#]", text)[0].rstrip("/").rsplit("/", 1)[-1]
    text = text.removeprefix("@")
    if text and not re.fullmatch(r"[A-Za-z0-9._-]{1,30}", text):
        raise ValueError("This doesn't look like a username")
    return text


# Stored and compared in lower case: one address is one account.
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Username = Annotated[str, AfterValidator(clean_username)]
PlaylistTitle = Annotated[str, AfterValidator(lambda title: _one_line(title, "title", 200))]
Handle = Annotated[str, AfterValidator(_handle)]
NewPassword = Annotated[str, AfterValidator(_new_password)]
