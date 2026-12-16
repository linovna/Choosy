from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenPayload(BaseModel):
    sub: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ErrorResponse(BaseModel):
    detail: str


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class DemoStatus(BaseModel):
    enabled: bool


class SampleTrack(BaseModel):
    title: str
    artist: str
    cover_url: str


class DemoSample(BaseModel):
    """A few songs of the first demo album, or else of the first demo playlist, for the landing page."""

    title: str
    tracks: list[SampleTrack]
