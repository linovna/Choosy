"""What people type, checked the same way everywhere."""

import re
import unicodedata
from typing import Annotated

from pydantic import AfterValidator, BeforeValidator, EmailStr

from app.core.language import Said
from app.core.moderation import why_not_named

# Short enough to fit wherever a name is written. Also in shared/src/api.ts.
MAX_NAME_LENGTH = 20
MAX_GROUP_NAME_LENGTH = 40


def _one_line(text: str, what: Said, max_length: int) -> str:
    """Without the spaces around, the repeated ones, and the characters nobody sees."""
    text = " ".join(text.split())
    if any(unicodedata.category(character).startswith("C") for character in text):
        raise ValueError(Said("The {what} has an invisible character", what=what))
    if not 1 <= len(text) <= max_length:
        raise ValueError(Said("The {what} needs 1 to {n} characters", what=what, n=max_length))
    return text


def clean_username(username: str) -> str:
    """In ordinary letters, as people look for them: "ｌｅａ" is "lea"."""
    return _one_line(unicodedata.normalize("NFKC", username), Said("name"), MAX_NAME_LENGTH)


def clean_group_name(name: str) -> str:
    name = _one_line(name, Said("name"), MAX_GROUP_NAME_LENGTH)
    if refusal := why_not_named(name):
        raise ValueError(refusal)
    return name


def _allowed(username: str) -> str:
    if refusal := why_not_named(username):
        raise ValueError(refusal)
    return username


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


def _writable(text: object) -> object:
    """Without what the database cannot hold, nor anyone read. Line breaks stay, and so do emojis."""
    if not isinstance(text, str):
        return text
    return "".join(c for c in text if c in "\n\t" or unicodedata.category(c) not in ("Cc", "Cs"))


# Stored and compared in lower case: one address is one account.
Email = Annotated[EmailStr, AfterValidator(str.lower)]
Username = Annotated[str, AfterValidator(clean_username), AfterValidator(_allowed)]
# Sent along with what is changed beside them: the service refuses the hurtful ones, and only when they are new.
MaybeSameUsername = Annotated[str, AfterValidator(clean_username)]
MaybeSameTitle = Annotated[str, AfterValidator(lambda title: _one_line(title, Said("title"), 200))]
Handle = Annotated[str, AfterValidator(_handle)]
# To put last, after the limits of length: it goes first.
Writable = BeforeValidator(_writable)
NewPassword = Annotated[str, AfterValidator(_new_password)]
