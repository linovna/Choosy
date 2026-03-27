# Music Rankings — backend

## Database and migrations

Schema is defined in `docs/03_database_schema.md`. Changes are applied with **Alembic** from the **repository root** (where `alembic.ini` lives).

### Prerequisites

- PostgreSQL running and a database created (e.g. via `docker compose up -d postgres`).
- `DATABASE_URL` using the **psycopg3** driver, for example:
  - From the host (against published port 5432):  
    `postgresql+psycopg://music_rankings:music_rankings@localhost:5432/music_rankings`
  - Inside Docker Compose (backend service):  
    `postgresql+psycopg://music_rankings:music_rankings@postgres:5432/music_rankings`  
    (as in `.env.example`)

If `DATABASE_URL` is not exported, Alembic loads a **repo-root** `.env` when present (same keys as the app).

### Commands (run from repo root)

Apply all pending migrations:

```bash
alembic upgrade head
```

**Expected result:** all tables (`app_user`, `playlist`, `track`, `playlist_track`, `comparison`), constraints, and indexes exist; PostgreSQL has an `alembic_version` table with revision `20260324_0001`.

Optional check (tear down one revision, then re-apply):

```bash
alembic downgrade -1
alembic upgrade head
```

Create a new migration after model changes (autogenerate; review the file before committing):

```bash
alembic revision --autogenerate -m "describe change"
```

Dependencies: install from this directory with `pip install -r requirements.txt` (includes `alembic`, `sqlalchemy`, `psycopg`).

## Smoke tests (one command)

Install backend + dev dependencies once:

```bash
pip install -r requirements-dev.txt
```

Run API smoke tests:

```bash
./scripts/smoke.sh
```

This executes:

```bash
python3 -m pytest -q tests/test_api_smoke.py
```
