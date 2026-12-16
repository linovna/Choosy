from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.db.url import database_url

DATABASE_URL = database_url()
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL environment variable is required.")

engine = create_engine(
    DATABASE_URL,
    # A database that sleeps or restarts closes its connections: test them before use.
    pool_pre_ping=True,
    pool_recycle=300,
    # Errors go to the logs: without the values, which can be an email or the hash of a password.
    hide_parameters=True,
    # Prepared statements do not go well with a connection pooler such as the one of Neon.
    connect_args={"prepare_threshold": None} if DATABASE_URL.startswith("postgresql") else {},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, class_=Session)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
