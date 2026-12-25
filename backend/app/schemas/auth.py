from pydantic import BaseModel, Field

from app.schemas.text import Email, NewPassword


class SignInRequest(BaseModel):
    guest: str | None = Field(
        default=None, max_length=2000, description="Token of the guest who signs in: what they did goes to the account"
    )


class LoginRequest(SignInRequest):
    email: Email
    password: str


class EmailCheck(BaseModel):
    email: Email


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    guest_came_along: bool | None = Field(
        default=None, description="Whether what the guest did is in the account now. Null when there was no guest"
    )


class RegisterRequest(BaseModel):
    email: Email
    password: NewPassword


class DemoStatus(BaseModel):
    enabled: bool
    # Names of the accounts that open with one click, in test mode only.
    test_accounts: list[str] = []


class TestSignInRequest(SignInRequest):
    username: str
