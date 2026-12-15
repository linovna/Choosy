import os
from functools import lru_cache

from pydantic import BaseModel, Field

DEFAULT_JWT_SECRET = "change-me"


class Settings(BaseModel):
    app_name: str = "Music Rankings API"
    app_version: str = "1.1.0"
    app_env: str = "development"
    jwt_secret_key: str = Field(default=DEFAULT_JWT_SECRET, repr=False)
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60 * 24
    cors_origins: list[str] = Field(default_factory=list)
    # Deezer playlist given to guest accounts by POST /auth/demo; the endpoint is off when unset.
    demo_playlist_id: int | None = None
    demo_account_ttl_hours: int = 24


def _parse_cors_origins(raw_value: str | None) -> list[str]:
    if not raw_value:
        return []
    return [origin.strip() for origin in raw_value.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    demo_playlist = os.getenv("DEMO_PLAYLIST_ID", "").strip()
    settings = Settings(
        app_name=os.getenv("APP_NAME", "Music Rankings API"),
        app_version=os.getenv("APP_VERSION", "1.1.0"),
        app_env=os.getenv("APP_ENV", "development"),
        jwt_secret_key=os.getenv("JWT_SECRET_KEY", DEFAULT_JWT_SECRET),
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
        jwt_access_token_expire_minutes=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24))),
        cors_origins=_parse_cors_origins(os.getenv("CORS_ORIGINS")),
        demo_playlist_id=int(demo_playlist) if demo_playlist.isdigit() else None,
        demo_account_ttl_hours=int(os.getenv("DEMO_ACCOUNT_TTL_HOURS", "24")),
    )
    if settings.app_env == "production" and (
        settings.jwt_secret_key in (DEFAULT_JWT_SECRET, "change-me-for-dev") or len(settings.jwt_secret_key) < 32
    ):
        raise RuntimeError("Set a random JWT_SECRET_KEY of at least 32 characters in production.")
    return settings
