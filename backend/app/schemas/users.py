from pydantic import BaseModel, EmailStr, Field


class UserPublic(BaseModel):
    user_id: int
    username: str
    email: EmailStr
    avatar_url: str | None = None

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=1, max_length=50)
    email: EmailStr | None = None

