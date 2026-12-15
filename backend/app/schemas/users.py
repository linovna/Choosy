from pydantic import BaseModel, EmailStr, Field


class UserPublic(BaseModel):
    user_id: int
    username: str
    # Plain str: already validated on input, and guest accounts use a reserved domain.
    email: str
    is_guest: bool = False
    is_suggested: bool = True
    is_private: bool = False
    avatar_url: str | None = None

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=1, max_length=50)
    email: EmailStr | None = None
    is_suggested: bool | None = Field(default=None, description="Suggest this person to the friends of their friends")
    is_private: bool | None = Field(default=None, description="Show the profile and its playlists to friends only")
