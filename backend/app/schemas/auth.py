from pydantic import BaseModel

from app.schemas.text import Email, NewPassword


class LoginRequest(BaseModel):
    email: Email
    password: str


class EmailCheck(BaseModel):
    email: Email


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class RegisterRequest(BaseModel):
    email: Email
    password: NewPassword


class DemoStatus(BaseModel):
    enabled: bool
    # Names of the accounts that open with one click, in test mode only.
    test_accounts: list[str] = []


class TestSignInRequest(BaseModel):
    username: str
