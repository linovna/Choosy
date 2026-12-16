from typing import Literal

from pydantic import BaseModel, EmailStr, Field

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
    username: str | None = Field(default=None, min_length=1, max_length=50)
    email: EmailStr | None = None
    is_suggested: bool | None = Field(default=None, description="Suggest this person to the friends of their friends")
    visibility: Visibility | None = Field(default=None, description="Who sees the profile and what it lists")
