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

2026-12-15 20:42

Agent: Claude Code (Claude Opus 5.5)  
Type: duel icon  
Scope: `frontend/src/components/brand.tsx`, home playlist card, playlist page, `docs/05_design_system.md`  
Summary: the swords give way to `DuelIcon`, two covers side by side, chosen by Lino among nine proposals. The button of a playlist card is now white, so "Import" stays the only purple action of the home page.

---

2026-12-15 20:15

Agent: Claude Code (Claude Fable 5.2)  
Type: duel keyboard  
Scope: `frontend/src/pages/duel.tsx`, `docs/06_ui_specs.md`  
Summary: Space now pauses the preview and brings the same one back, instead of switching to the other one; switching moved to ↑. Z Q S D do what the arrows do, read by their place on the keyboard (W A S D on QWERTY), so D now prefers the right track and S is the draw. Screen tests added.

---

2026-12-15 19:38

Agent: Claude Code (Claude Fable 5.2)  
Type: tooltips  
Scope: `frontend/src/components/ui/tooltip.tsx`, duel header, home playlist card, `docs/05_design_system.md`  
Summary: added a `Tooltip` on Base UI, after the `infobulle` of ETIC's `TooltipButton`: shown on hover or keyboard focus, kept open through a click so a toggle shows its new state. The headphones button of the duel now says whether autoplay is on and what it does; the swords button of a playlist card says "Rank this playlist". Screen test added.

---

2026-12-15 19:01

Agent: Claude Code (Claude Fable 5.2)  
Type: duel listening  
Scope: `frontend/src/lib/player.ts`, `frontend/src/pages/duel.tsx`, settings wording, `docs/06_ui_specs.md`  
Summary: in a duel, a preview that reaches its end starts the other one, back and forth (the same one again when the other track has no preview), so an open duel always has music. Same switch as autoplay (headphones button); a paused preview stays paused. The player gained an `onEnded` signal; unit and screen tests added.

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
