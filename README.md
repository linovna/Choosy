# Music Rankings

Rank the songs of a playlist by answering one question over and over: *which of these two tracks
do you prefer?* Each answer updates an Elo rating, and the playlist sorts itself from favourite to
least favourite.

## How the ranking works

- Every track starts with the same rating. After each comparison (win, loss or draw), both ratings
  move by the Elo formula.
- A track's first 5 comparisons are placement matches: its K-factor is doubled (64 instead of 32)
  so that it finds its level quickly.
- Matchmaking is deterministic. Tracks still in placement are paired first, against settled
  tracks of close rating; otherwise the closest-rated pair is chosen, avoiding pairs seen recently.

The full specification is in [`docs/04_ranking_algorithm.md`](docs/04_ranking_algorithm.md).

## Stack

| Part | Technologies |
|---|---|
| Backend | Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy, Alembic, JWT authentication |
| Database | PostgreSQL 16 |
| Frontend | React 18, Vite, Tailwind CSS |
| Data | Deezer API, to import playlists and play track previews |
| Run | Docker Compose |

## Run it locally

```bash
cp .env.example .env        # then set JWT_SECRET_KEY, and the Deezer keys if you have them
docker compose up -d
./scripts/init-db.sh        # applies the Alembic migrations
```

The frontend is served on <http://localhost:5173> and the API on <http://localhost:8000>.

Backend smoke tests (in-memory SQLite, no database needed):

```bash
cd backend
pip install -r requirements-dev.txt
./scripts/smoke.sh
```

## Repository layout

| Path | Content |
|---|---|
| `backend/` | FastAPI app: `api/` (routes), `services/` (Elo, matchmaking, Deezer import), `models/`, `schemas/` |
| `frontend/` | React app: dashboard, playlist view, versus page |
| `alembic/` | database migrations |
| `docs/` | specification: product vision, stack, database schema, ranking algorithm, design system, UI and API contracts, decision records |
| `AGENTS.md`, `AGENTS-LOG.md` | rules and activity log for the AI coding agents |

## How it was built

I defined the product and the ranking rules in the specification under `docs/`. The code was
written by AI coding agents working from that specification, under the rules in
[`AGENTS.md`](AGENTS.md); the prompts given to them are in
[`docs/agent-prompts.md`](docs/agent-prompts.md).

Status: version 1.0, a personal project. Ideas for later are in
[`docs/todo.md`](docs/todo.md) (in French).
