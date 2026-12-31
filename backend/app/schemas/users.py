from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.auth import AppleProof
from app.schemas.text import Email, Handle, MaybeSameUsername, NewPassword

Visibility = Literal["private", "friends", "public"]


class Socials(BaseModel):
    """Usernames on other networks."""

    instagram: str | None = None
    tiktok: str | None = None
    snapchat: str | None = None

    model_config = {"from_attributes": True}


class UserPublic(Socials):
    user_id: int
    code: str = Field(description="What the address of their profile ends with")
    username: str
    # Plain str: already validated on input, and guest accounts use a reserved domain.
    email: str
    is_guest: bool = False
    has_password: bool = Field(default=True, description="False for an account that only opens with Apple")
    has_drawn_name: bool = Field(default=False, description="They left before choosing one: see `core/usernames.py`")
    is_admin: bool = False
    is_suggested: bool = True
    visibility: Visibility = "public"
    open_until: datetime | None = Field(default=None, description="Everyone sees their profile until then")
    avatar_design: str | None = None
    record_skin: str | None = None
    eyes_skin: str | None = None
    deezer_profile_id: int | None = Field(default=None, description="Where they choose what to import")

    model_config = {"from_attributes": True}

    @field_validator("open_until")
    @classmethod
    def _still_open(cls, moment: datetime | None) -> datetime | None:
        if moment is None:
            return None
        moment = moment if moment.tzinfo else moment.replace(tzinfo=UTC)
        return moment if moment > datetime.now(UTC) else None


class UserUpdateRequest(BaseModel):
    username: MaybeSameUsername | None = None
    email: Email | None = None
    current_password: str | None = Field(default=None, description="Needed to change the email")
    is_suggested: bool | None = Field(default=None, description="Suggest this person to the friends of their friends")
    visibility: Visibility | None = Field(default=None, description="Who sees the profile and what it lists")
    open_hours: int | None = Field(
        default=None, ge=0, le=168, description="Opens the profile to everyone for that long; 0 closes it now"
    )
    instagram: Handle | None = Field(
        default=None, description="Username there, or the address of the page; empty for none"
    )
    tiktok: Handle | None = None
    snapchat: Handle | None = None


class AvatarChoice(BaseModel):
    # The names are those of the interface, which falls back on another drawing when it does not know them.
    design: str = Field(pattern=r"^[a-z]{1,20}\.[a-z]{1,20}\.[0-9]{1,4}$", description="motif.colours.number")


class Confirmed(BaseModel):
    """That the person is there: one of the two."""

    current_password: str | None = None
    apple: AppleProof | None = None


class AccountDeleteRequest(Confirmed):
    pass


class PasswordChangeRequest(Confirmed):
    new_password: NewPassword
