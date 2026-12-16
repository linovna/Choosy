from typing import Literal

from pydantic import BaseModel, EmailStr, Field

from app.schemas.text import NewPassword, Username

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

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    username: Username | None = None
    email: EmailStr | None = None
    current_password: str | None = Field(default=None, description="Needed to change the email")
    is_suggested: bool | None = Field(default=None, description="Suggest this person to the friends of their friends")
    visibility: Visibility | None = Field(default=None, description="Who sees the profile and what it lists")


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: NewPassword
