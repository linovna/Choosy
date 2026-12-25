from pydantic import BaseModel, Field

from app.schemas.text import Email, NewPassword


class SignInRequest(BaseModel):
    guest: str | None = Field(
        default=None, max_length=2000, description="Token of the guest who signs in: what they did goes to the account"
    )


class LoginRequest(SignInRequest):
    email: Email
    password: str


class AppleProof(BaseModel):
    """What Apple gave to the phone when its owner agreed, a moment ago."""

    identity_token: str = Field(max_length=5000)
    nonce: str = Field(min_length=16, max_length=200, description="Its SHA-256, in hexadecimal, was given to Apple")
    code: str | None = Field(default=None, max_length=2000, description="Authorization code")


class AppleSignInRequest(AppleProof, SignInRequest):
    password: str | None = Field(
        default=None, description="Of the account that already has this address, asked once, after a 409"
    )


class EmailCheck(BaseModel):
    email: Email


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    guest_came_along: bool | None = Field(
        default=None, description="Whether what the guest did is in the account now. Null when there was no guest"
    )


class AppleEntered(TokenResponse):
    is_new: bool = Field(description="The account was just created: its name was drawn by lot")


class RegisterRequest(BaseModel):
    email: Email
    password: NewPassword


class DemoStatus(BaseModel):
    enabled: bool
    # Names of the accounts that open with one click, in test mode only.
    test_accounts: list[str] = []


class TestSignInRequest(SignInRequest):
    username: str
