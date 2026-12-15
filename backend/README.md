# Backend

FastAPI app. `app/api` holds the routes, `app/services` the logic (Elo and matchmaking are pure
functions, without database), `app/models` the tables.

## Checks

```bash
python3 -m venv ../.venv && source ../.venv/bin/activate
pip install -r requirements-dev.txt
pytest                    # in-memory SQLite, Deezer faked
ruff check . && ruff format --check .
```

## Migrations

The schema is described in `docs/03_database_schema.md`. Pending migrations run each time the container
starts. To create one after changing a model, with the development stack running:

```bash
docker compose exec backend python -m alembic revision --autogenerate -m "describe change"
```

Read the generated file before committing it.
