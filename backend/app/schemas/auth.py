from pydantic import BaseModel, EmailStr

from app.schemas.text import NewPassword, Username


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class RegisterRequest(BaseModel):
    username: Username
    email: EmailStr
    password: NewPassword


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
