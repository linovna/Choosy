from pydantic import BaseModel, EmailStr

from app.schemas.text import NewPassword


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class RegisterRequest(BaseModel):
    email: EmailStr
    password: NewPassword


class DemoStatus(BaseModel):
    enabled: bool
