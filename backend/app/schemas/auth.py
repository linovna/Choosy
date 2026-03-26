from pydantic import BaseModel


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenPayload(BaseModel):
    sub: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
