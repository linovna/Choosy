# Agents Log

This file records the **activity of AI agents working on the repository**.

Purpose:
- provide visibility on recent development actions
- allow agents to understand what has recently changed
- avoid duplicated work between agents

Rules for agents:

1. This log is **append-only**.
2. Always add new entries **at the top of the file** (most recent first).
3. Entries must remain **short and factual**.
4. Use the **standard log format** below.

## Log Entry Format

YYYY-MM-DD HH:MM

Agent: <agent-name>  
Type: <action-type>  
Scope: <affected area>  
Summary: <short description>

## Logs

2026-12-15 19:35

Agent: Claude Code (Claude Fable 5.2)  
Type: frontend  
Scope: `frontend/src/components/media.tsx`, `pages/duel.tsx`, `pages/playlist.tsx`, `lib/player.ts`, `docs/05_design_system.md`, `docs/06_ui_specs.md`  
Summary: added a shared `Halo` component (blurred cover, crossfading) used by the duel and playlist pages; the duel backdrop now follows the drag and lets the winner's colours spread over the screen; the playlist halo takes the cover of the track being heard. Two tests added.
2026-12-15 20:44

Agent: Claude Code (Claude Opus 5.5)  
Type: refactor  
Scope: import, update from Deezer, migrations 0004 to 0012  
Summary: no backward compatibility, on Lino's decision: the app is not in production and the database is about to be emptied. Migrations only change the schema and expect an empty database; `playlist_track.position` is never null; the import takes a Deezer link only (`link`, formerly `playlist_url_or_id`), not a bare number. Docs 03, 07, ADR-007 and ADR-008 updated.

---

2026-12-15 20:35

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: `playlist.creator` (migration 0012), playlist page, home and profile cards  
Summary: a playlist shows who made it on Deezer, where an album shows its artist. Docs 03, 06 and 07 updated.

---

2026-12-15 20:27

Agent: Claude Code (Claude Opus 5.5)  
Type: fix  
Scope: `playlist_track.position` (migration 0011), ranking order  
Summary: tracks with the same rating follow the order of the album or playlist on Deezer, instead of their Deezer id. Set on import and on update. Docs 03 and 06 updated.

---

2026-12-15 19:48

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: `app_user.visibility` and `playlist.is_hidden` (migration 0010), profile pages  
Summary: who sees a profile is one choice for the account, plus hiding a playlist or an album, on Lino's decision; it replaces the levels per playlist. Profiles have an overview and one page per kind, with search and order, tried with 60 playlists and 140 albums. ADR-007 rewritten; docs 01, 03, 06, 07 updated.

---

2026-12-15 20:15

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: `album` table (migration 0008, before 0009), `catalog_service`, import, demo, home, side bar and profile pages  
Summary: albums come first and playlists second, on Lino's decision. An album is stored once for everyone and taken from Deezer once; a `playlist` row is someone's ranking of an album or of a Deezer playlist. The demo gives an album too (`DEMO_ALBUM_ID`). The import dialog starts afresh each time it opens. Diagram of the database in docs 03. ADR-008; docs 01, 02, 03, 06, 07 updated.

---

2026-12-15 19:17

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: `app_user.is_private` (migration 0009), profiles, default visibility  
Summary: profiles are public and can be made private, for friends only; new imports are public; one's own profile lists private playlists too, on Lino's decision. ADR-007; docs 01, 03, 06, 07 updated.

---

2026-12-15 14:20

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: `playlist.visibility` and `app_user.is_suggested` (migration 0007), profiles, agreement, friend suggestions  
Summary: playlists are private, for friends or public; profile page at `/u/:username`; friends of friends suggested. Looking at a playlist goes through `visible_to`, ranking it through `accessible_to`. A removed track comes back on update if Deezer still has it. The edit dialog closes again after a change. Migrations checked both ways on PostgreSQL, screens in Chromium with four accounts and a guest. ADR-007; docs 01, 03, 06, 07 updated.

---

2026-12-15 13:33

Agent: Claude Code (Claude Opus 5.5)  
Type: permissions  
Scope: shared playlists  
Summary: only the owner can update a shared playlist from Deezer or remove a track, on Lino's decision. ADR-006, docs 06 and 07 updated.

---

2026-12-15 13:24

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: friends, shared playlists, `comparison.user_id` (migration 0006), friends page, share dialog  
Summary: one playlist table for both uses: `playlist_member` lists the people who rank a playlist with its owner, and every duel moves the same ratings. Checked in Chromium with two accounts, including 120 duels sent at once: no duel lost, rating history unbroken. ADR-006; docs 01, 03, 04, 06, 07 updated.

---

2026-12-15 13:34

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: playlist page, `playlist.synced_at` (migration 0005), `updated_at` of accounts and playlists  
Summary: the playlist page shows when its tracks were last taken from Deezer. `updated_at` was never written: it now follows every change, except sign-ins and duels. Docs 03, 06 and 07 updated.

---

2026-12-15 13:28

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: accounts, settings page, migration 0004  
Summary: a guest can become a real account and keeps playlists and duels (ADR-004, `POST /auth/convert`, `app_user.is_guest`). Dropped three indexes covered by others. Docs 03, 06, 07, README and to-do updated.

---

2026-12-15 13:21

Agent: Claude Code (Claude Opus 5.5)  
Type: fix  
Scope: matchup and playlist services, audio player  
Summary: simultaneous answers no longer fail or overwrite each other (row locks); removing a track keeps its duels; loading a playlist no longer reads every track and recounts every duel per track; an expired preview is renewed by the player itself, for a click, Space or autoplay. ADR-003, ADR-005, docs 07 and to-do updated.

---

2026-12-15 13:06

Agent: Claude Code  
Type: frontend-fix  
Scope: duel page, swipe on phones  
Summary: a swipe was ignored unless it started on the pair; it now starts anywhere below the header. Choosing takes 60 px instead of 90, or a shorter flick, and the ring is complete exactly when letting go would choose. Checked with emulated touch events in Chromium, not on a real phone.

---

2026-12-15 12:48

Agent: Claude Code (Claude Opus 5.5)  
Type: feature  
Scope: playlist service and endpoint, `playlist_track.hidden` (migration 0003), playlist page  
Summary: added the playlist update on demand, which follows Deezer and keeps ratings and duels (ADR-005). A track removed by the user stays out. Docs 03, 06, 07, README and to-do updated.

---

2026-12-15 12:28

Agent: Claude Code (Claude Opus 5.5)  
Type: documentation  
Scope: `docs/todo.md`  
Summary: added two topics to the to-do, the social features (comparison with friends, collaborative ranking) and a playlist update that keeps the ranking. Ideas only: no code, schema or specification change.

---

2026-12-15 12:00

Agent: Claude Code (Claude Opus 5.5)  
Type: redesign and hardening  
Scope: whole repository  
Summary: rebuilt the frontend in TypeScript on Base UI (ADR-002), random ties and fresh previews (ADR-003), guest demo, production stack and startup migrations (ADR-004), import report, track removal, unit, API and screen tests, CI. Docs 02 to 07 updated.


---

2026-03-27 23:59

Agent: codebase-agent  
Type: tooling  
Scope: `scripts/init-db.sh`  
Summary: added a bash script that creates/uses repo-root `.venv`, installs `backend/requirements.txt`, and runs `python -m alembic -c alembic.ini upgrade head` to avoid PEP 668 externally-managed-environment errors and CLI vs `./alembic` folder confusion.


---

2026-03-27 18:05

Agent: frontend-agent  
Type: frontend-ui  
Scope: `frontend/src/**/*`, `frontend/index.html`, `frontend/tailwind.config.js`  
Summary: implemented full v1 UI per `docs/06_ui_specs.md`: design tokens in `index.css` + Tailwind theme extensions; centralized `api/client.js` (JWT storage, `api.*` helpers aligned with `docs/07_api_frontend_usage.md`); lightweight `HistoryRouter` (no extra routing dependency); `AuthContext`; pages Login/Landing (with register toggle), Dashboard (import with overwrite prompt, playlist cards, play vs navigate), Settings (PATCH username/email, logout), Playlist (ranked tracks table, start ranking), Versus (symmetrical panels, preview audio, A/B/D + optional keyboard). Reusable components under `components/`. Assumption: error copy uses primary accent where no error token exists in design system; long track titles use expand-on-hover in table as a stand-in for marquee until a token-safe animation is specified.

---

2026-03-27 17:21

Agent: backend-api-agent  
Type: backend-tooling  
Scope: `backend/requirements-dev.txt`, `backend/scripts/smoke.sh`, `backend/README.md`  
Summary: added lightweight dev dependency file including `pytest`, introduced one-command smoke runner script (`./scripts/smoke.sh`), and documented install/run steps for quick team execution of API smoke tests.

---

2026-03-27 17:18

Agent: backend-api-agent  
Type: backend-api-hardening  
Scope: `backend/app/api/v1/endpoints/{auth,users,playlists,matchups}.py`, `backend/app/core/dependencies.py`, `backend/app/main.py`, `backend/app/services/{auth,user}.py`, `backend/app/schemas/{auth,matchups}.py`, `backend/tests/test_api_smoke.py`, `docs/07_api_frontend_usage.md`  
Summary: hardened frontend-critical API flows with stricter validation (`playlist_id`/track IDs/result enum), consistent error envelope for HTTP/validation exceptions, bearer auth challenge headers, and conflict handling for username/email uniqueness; added `POST /api/v1/auth/register` for practical DB-backed onboarding, authored frontend API usage documentation with examples/errors, and added smoke tests covering login+protected access, playlist import/list/tracks, and matchup next/result cycle (test execution blocked locally due missing pytest runtime dependency).

---

2026-03-27 17:15

Agent: database-agent  
Type: database-migrations  
Scope: `alembic/env.py`, `alembic/versions/20260324_0001_initial_schema.py`, `backend/app/models/*`, `backend/README.md`, `alembic/README`  
Summary: completed Alembic wiring (repo-root `.env` load for CLI, clear error if `DATABASE_URL` missing); initial migration aligned with `docs/03_database_schema.md` (PostgreSQL `IDENTITY` PKs, DESC indexes via `postgresql_ops`); ORM models updated to match; documented migration commands in `backend/README.md`.

---

2026-03-27 16:46

Agent: backend-api-agent  
Type: backend-api  
Scope: `/backend/app/api/v1/endpoints/*`, `/backend/app/core/dependencies.py`, `/backend/app/services/*`, `/backend/app/schemas/*`  
Summary: implemented DB-backed JWT auth (`/api/v1/auth/login`, `/api/v1/auth/me`, `/api/v1/auth/logout`), user settings endpoints (`/api/v1/users/me` GET/PATCH), playlist CRUD + ranked tracks listing + Deezer import with overwrite detection (`/api/v1/playlists/*`), and matchup flow for versus ranking (`/api/v1/matchups/next`, `/api/v1/matchups/result`) orchestrating pure matchmaking + Elo services and persisting comparisons.

---

2026-03-24 16:28

Agent: ranking-engine-agent  
Type: ranking-algorithm  
Scope: `backend/app/services/elo_service.py`, `backend/app/services/matchmaking_service.py`, `backend/app/services/__init__.py`  
Summary: implemented pure deterministic Elo update utilities (win/loss/draw, independent per-track K-factor, provisional threshold handling) and deterministic matchmaking that prioritizes provisional tracks, anchors them to stable tracks, prefers close Elo ratings, and penalizes repeated pairings through recency counts.

---

2026-03-24 16:05

Agent: backend-api-agent  
Type: backend-foundation  
Scope: FastAPI app bootstrap, API v1 routing scaffold, core config/security/dependencies, auth schema/service skeleton  
Summary: created app factory with CORS and versioned router registration (`/api/v1`), initialized placeholder route groups for `auth`, `playlists`, and `matchups`, added JWT/password-hashing utilities and auth dependency skeleton, and added minimal auth schemas/service wiring; unresolved ambiguity: docs reference both matchup and ranking domains for v1, so only structural `matchups` placeholder was created without concrete endpoints.

---

2026-03-24 15:46

Agent: database-agent  
Type: database-foundation  
Scope: backend ORM models, DB session/base wiring, and Alembic initial migration  
Summary: created `AppUser`, `Playlist`, `Track`, `PlaylistTrack`, and `Comparison` models with documented PK/FK/check/unique/index constraints; added SQLAlchemy base/session wiring; initialized Alembic config/environment and added initial migration `20260324_0001`; schema ambiguity: identity generation mode (`GENERATED BY DEFAULT AS IDENTITY`) was not explicitly encoded in ORM beyond integer PK autoincrement.

---

2026-03-24 14:52

Agent: architecture-agent  
Type: infrastructure  
Scope: repository foundation and Docker development stack  
Summary: created backend/frontend scaffold structure, added docker-compose with backend/frontend/postgres services, added root .env.example and .gitignore, and no blocking architectural ambiguity was identified from current docs.
