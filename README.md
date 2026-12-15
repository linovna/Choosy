# Music Rankings

Rank the songs of an album or a playlist by answering one question over and over: *which of these two tracks
do you prefer?* Each answer updates an Elo rating, and the list sorts itself from favourite to
least favourite.

![A duel between two songs](docs/screenshots/duel.jpg)

- **Rank** by clicking, swiping or with the arrow keys, with a 30-second preview of each song.
- **Import** any album or public playlist from Deezer. Tracks that cannot be imported are listed with the reason.
- **Albums first**: everyone ranks the same ones, so friends can compare. Playlists work the same way.
- **Update** a playlist when it changes on Deezer, without losing its ranking.
- **Rank together**: add friends and share an album or a playlist with them; everyone's duels move the same ranking.
- **Compare**: profiles show the albums and playlists people rank, and how much you agree with them.
- **Try it without an account**: a guest gets an album and a playlist to rank, deleted after 24 hours unless they
  create an account, which keeps their ranking.

| Your ranking | Landing page |
|---|---|
| ![Podium and ranked tracks](docs/screenshots/playlist.jpg) | ![Landing page](docs/screenshots/landing.jpg) |

## How the ranking works

- Every track starts with the same rating. After each comparison (win, loss or draw), both ratings
  move by the Elo formula.
- A track's first 5 comparisons are placement matches: its K-factor is doubled (64 instead of 32)
  so that it finds its level quickly.
- Tracks still in placement are paired first, against settled tracks of close rating; otherwise the
  closest-rated pair is chosen, avoiding pairs seen recently. Exact ties are broken at random.

The full specification is in [`docs/04_ranking_algorithm.md`](docs/04_ranking_algorithm.md).

## Stack

| Part | Technologies |
|---|---|
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL |
| Frontend | TypeScript, React, Vite, Tailwind CSS, Base UI, TanStack Query, Motion |
| Data | public Deezer API: albums, playlists, covers, previews |
| Delivery | Docker Compose, nginx, GitHub Actions |

## Run it

```bash
cp .env.example .env
docker compose up -d
```

The app is on <http://localhost:5173>. The database is migrated when the backend starts.

In production, one container serves the app and the API on port 8080 of the host, for an HTTPS proxy
to expose:

```bash
export POSTGRES_PASSWORD=… JWT_SECRET_KEY=$(openssl rand -base64 32)   # keep both
docker compose -f docker-compose.prod.yml up -d --build
```

## Checks

```bash
cd backend  && pip install -r requirements-dev.txt && ruff check . && pytest
cd frontend && npm ci && npm run lint && npm test && npm run build
```

The [CI](.github/workflows/ci.yml) runs them on every pull request, and the migrations on PostgreSQL.

## Repository layout

| Path | Content |
|---|---|
| `backend/` | FastAPI app: `api/` (routes), `services/` (Elo, matchmaking, Deezer), `models/`, `schemas/`, and the migrations |
| `frontend/` | React app: `pages/`, `components/`, `lib/` (API client, audio player, duel logic) |
| `docs/` | specification: product, stack, database, ranking, design system, pages, API, decision records |
| `AGENTS.md`, `AGENTS-LOG.md` | rules and activity log for the AI coding agents |

## How it was built

I defined the product and the ranking rules in the specification under `docs/`. The code was
written by AI coding agents working from that specification, under the rules in
[`AGENTS.md`](AGENTS.md); the prompts given to them are in
[`docs/agent-prompts.md`](docs/agent-prompts.md).

Version 1.1 (December 2026) is a redesign and a hardening pass, also written by an AI agent, Claude Code,
on my direction: new interface in TypeScript, tests, CI, demo. The component foundations follow shadcn and
[`@etic-insa/ui`](https://github.com/ETIC-INSA-Technologies/etic-packages) (both MIT).

Ideas for later are in [`docs/todo.md`](docs/todo.md) (in French).

Not affiliated with Deezer. Covers and previews belong to their owners.
