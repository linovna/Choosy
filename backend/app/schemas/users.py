from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.text import Email, NewPassword, Username

Visibility = Literal["private", "friends", "public"]


class UserPublic(BaseModel):
    user_id: int
    username: str
    # Plain str: already validated on input, and guest accounts use a reserved domain.
    email: str
    is_guest: bool = False
    is_suggested: bool = True
    visibility: Visibility = "public"
    avatar_url: str | None = None
    avatar_design: str | None = None
    record_skin: str | None = None
    deezer_profile_id: int | None = Field(default=None, description="Where they choose what to import")

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    username: Username | None = None
    email: Email | None = None
    current_password: str | None = Field(default=None, description="Needed to change the email")
    is_suggested: bool | None = Field(default=None, description="Suggest this person to the friends of their friends")
    visibility: Visibility | None = Field(default=None, description="Who sees the profile and what it lists")


class AvatarChoice(BaseModel):
    # The names are those of the interface, which falls back on another drawing when it does not know them.
    design: str = Field(pattern=r"^[a-z]{1,20}\.[a-z]{1,20}\.[0-9]{1,4}$", description="motif.colours.number")


class AccountDeleteRequest(BaseModel):
    current_password: str


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: NewPassword
