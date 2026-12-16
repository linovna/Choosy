import os


def database_url() -> str | None:
    """Neon and most hosts give "postgresql://", which SQLAlchemy reads as another driver than ours."""
    url = os.getenv("DATABASE_URL")
    for scheme in ("postgres://", "postgresql://"):
        if url and url.startswith(scheme):
            return "postgresql+psycopg://" + url.removeprefix(scheme)
    return url
