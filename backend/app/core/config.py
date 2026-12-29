import os
from functools import lru_cache

from pydantic import BaseModel, Field

DEFAULT_JWT_SECRET = "change-me"


class Settings(BaseModel):
    app_name: str = "Choosy API"
    app_version: str = "2.1.0"
    app_env: str = "development"
    jwt_secret_key: str = Field(default=DEFAULT_JWT_SECRET, repr=False)
    jwt_algorithm: str = "HS256"
    # Of a session nobody uses: one in use is renewed, see `get_current_user`.
    jwt_access_token_expire_minutes: int = 60 * 24 * 60
    # Given to guest accounts by POST /auth/demo, which is off when both are empty.
    demo_album_ids: list[int] = Field(default_factory=list)
    demo_playlist_ids: list[int] = Field(default_factory=list)
    demo_account_ttl_hours: int = 24
    # Anyone can sign in to the test accounts, without a password, and every account sees the admin pages: to develop.
    test_mode: bool = False
    # Who sees the admin pages: the addresses of their accounts, in lower case.
    admin_emails: frozenset[str] = Field(default=frozenset(), repr=False)
    # To read the visits counted by Vercel. Without a token, the admin pages do without them.
    vercel_token: str = Field(default="", repr=False)
    vercel_project: str = "choosy"
    vercel_team: str = ""
    # A key of the Apple developer account, with the text of its .p8 file. Of the "APNs" kind, to tell people what
    # others did, on their phones; of the "Sign in with Apple" kind too, to tell Apple when an account that it opened
    # is deleted. Without it, neither is done.
    apple_team: str = ""
    apple_key_id: str = ""
    apple_key: str = Field(default="", repr=False)
    apple_app: str = "app.choosy.mobile"
    # The oldest version of the mobile app that still works with these routes: an older one only says to update it.
    oldest_app: str = "0.1.0"
    # What the database may hold: 512 MB on the free plan of Neon.
    database_limit_mb: int = Field(default=512, ge=1)
    # Fewer people than this, and the common scores of an album are only the taste of a few.
    min_people_for_common_scores: int = Field(default=5, ge=1)

    @property
    def demo_enabled(self) -> bool:
        return bool(self.demo_album_ids or self.demo_playlist_ids)


def _parse_ids(raw_value: str | None) -> list[int]:
    return [int(item) for item in (raw_value or "").split(",") if item.strip().isdigit()]


@lru_cache
def get_settings() -> Settings:
    settings = Settings(
        app_name=os.getenv("APP_NAME", "Choosy API"),
        app_version=os.getenv("APP_VERSION", "2.1.0"),
        app_env=os.getenv("APP_ENV") or ("production" if os.getenv("VERCEL") else "development"),
        jwt_secret_key=os.getenv("JWT_SECRET_KEY", DEFAULT_JWT_SECRET),
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
        jwt_access_token_expire_minutes=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24 * 60))),
        demo_album_ids=_parse_ids(os.getenv("DEMO_ALBUM_IDS")),
        demo_playlist_ids=_parse_ids(os.getenv("DEMO_PLAYLIST_IDS")),
        demo_account_ttl_hours=int(os.getenv("DEMO_ACCOUNT_TTL_HOURS", "24")),
        test_mode=(os.getenv("TEST_MODE") or "").strip().lower() in ("1", "true", "yes", "on"),
        admin_emails=frozenset(e.strip().lower() for e in (os.getenv("ADMIN_EMAILS") or "").split(",") if e.strip()),
        vercel_token=os.getenv("ANALYTICS_TOKEN") or "",
        vercel_project=os.getenv("VERCEL_PROJECT_ID") or "choosy",
        vercel_team=os.getenv("ANALYTICS_TEAM") or "",
        apple_team=os.getenv("APPLE_TEAM") or "",
        apple_key_id=os.getenv("APPLE_KEY_ID") or "",
        # On one line, as some places only keep one.
        apple_key=(os.getenv("APPLE_KEY") or "").replace("\\n", "\n"),
        oldest_app=os.getenv("OLDEST_APP") or "0.1.0",
        database_limit_mb=int(os.getenv("DATABASE_LIMIT_MB") or 512),
        min_people_for_common_scores=int(os.getenv("MIN_PEOPLE_FOR_COMMON_SCORES") or 5),
    )
    if settings.app_env == "production" and (
        settings.jwt_secret_key in (DEFAULT_JWT_SECRET, "change-me-for-dev") or len(settings.jwt_secret_key) < 32
    ):
        raise RuntimeError("Set a random JWT_SECRET_KEY of at least 32 characters in production.")
    if settings.app_env == "production" and settings.test_mode:
        raise RuntimeError("TEST_MODE opens accounts without a password: never in production.")
    return settings
