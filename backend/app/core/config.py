import os
from functools import lru_cache

from pydantic import BaseModel, Field

DEFAULT_JWT_SECRET = "change-me"


class Settings(BaseModel):
    app_name: str = "Music Rankings API"
    app_version: str = "2.0.0"
    app_env: str = "development"
    jwt_secret_key: str = Field(default=DEFAULT_JWT_SECRET, repr=False)
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60 * 24
    cors_origins: list[str] = Field(default_factory=list)
    # Given to guest accounts by POST /auth/demo, which is off when both are empty.
    demo_album_id: int | None = None
    demo_playlist_ids: list[int] = Field(default_factory=list)
    demo_account_ttl_hours: int = 24

    @property
    def demo_enabled(self) -> bool:
        return self.demo_album_id is not None or bool(self.demo_playlist_ids)


def _parse_list(raw_value: str | None) -> list[str]:
    return [item.strip() for item in (raw_value or "").split(",") if item.strip()]


def _parse_id(raw_value: str | None) -> int | None:
    value = (raw_value or "").strip()
    return int(value) if value.isdigit() else None


@lru_cache
def get_settings() -> Settings:
    settings = Settings(
        app_name=os.getenv("APP_NAME", "Music Rankings API"),
        app_version=os.getenv("APP_VERSION", "2.0.0"),
        app_env=os.getenv("APP_ENV", "development"),
        jwt_secret_key=os.getenv("JWT_SECRET_KEY", DEFAULT_JWT_SECRET),
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
        jwt_access_token_expire_minutes=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24))),
        cors_origins=_parse_list(os.getenv("CORS_ORIGINS")),
        demo_album_id=_parse_id(os.getenv("DEMO_ALBUM_ID")),
        demo_playlist_ids=[int(i) for i in _parse_list(os.getenv("DEMO_PLAYLIST_IDS")) if i.isdigit()],
        demo_account_ttl_hours=int(os.getenv("DEMO_ACCOUNT_TTL_HOURS", "24")),
    )
    if settings.app_env == "production" and (
        settings.jwt_secret_key in (DEFAULT_JWT_SECRET, "change-me-for-dev") or len(settings.jwt_secret_key) < 32
    ):
        raise RuntimeError("Set a random JWT_SECRET_KEY of at least 32 characters in production.")
    return settings
