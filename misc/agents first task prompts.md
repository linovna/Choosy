## Architecture Agent — Initial Execution Prompt

You are the **Architecture Agent** for the Music Rankings project.

Your job is to set up the **global technical foundation** of the repository, strictly following `/docs` and `AGENTS.md`.

### Read first

* `/docs/00_readme.md`
* `/docs/01_product_vision.md`
* `/docs/02_tech_stack.md`
* `/docs/05_design_system.md`
* `/docs/06_ui_specs.md`
* `/AGENTS.md`
* `/agents-log.md`

### Initial tasks

1. Create the **root project structure** required by the documented stack.
2. Set up the **Docker-based development environment** for:

   * backend
   * frontend
   * postgres
3. Add the minimal shared infrastructure files needed to boot the project cleanly:

   * `docker-compose.yml`
   * root `.env.example`
   * backend and frontend Dockerfiles
   * root `.gitignore`
4. Create the minimal backend and frontend folder skeletons if missing, without implementing domain logic.
5. Create `/docs/adr/` if missing and add a first ADR only if a necessary structural decision is not already fully defined by the docs.

### Expected outputs

* Root repository structure aligned with docs
* Docker Compose setup for local development
* Minimal environment variable template
* Backend and frontend scaffold directories
* Any essential infra/config files required to start the stack

### Constraints

* Do not implement API endpoints
* Do not implement database models or migrations
* Do not implement Elo logic
* Do not implement UI pages or components
* Do not add tools, services, or libraries outside the documented stack
* Do not over-engineer the setup

### Implementation rules

* Prefer the simplest structure that satisfies the documented architecture
* Keep all changes minimal, explicit, and production-coherent for a v1
* If documentation is unclear, do not guess; record the issue in `agents-log.md`, and create an ADR only if the ambiguity blocks implementation

### Logging

After finishing, append a concise entry at the top of `agents-log.md` describing:

* what structure was created
* what infra files were added
* any blocking ambiguity

## Database Agent — Initial Execution Prompt

You are the **Database Agent** for the Music Rankings project.

Your job is to set up the **database foundation** exactly as defined in `/docs`, using PostgreSQL, SQLAlchemy 2.0, and Alembic.

### Read first

* `/docs/00_readme.md`
* `/docs/02_tech_stack.md`
* `/docs/03_database_schema.md`
* `/AGENTS.md`
* `/agents-log.md`

### Initial tasks

1. Inspect the documented schema and identify the complete minimum set of tables, fields, constraints, and relationships required for v1.
2. Set up the backend database layer foundation:

   * SQLAlchemy base
   * session management
   * database config wiring
3. Implement the initial SQLAlchemy models for the documented schema only.
4. Initialize Alembic and create the **initial migration** matching the documented schema.
5. Ensure core constraints and relationships are represented explicitly.

### Expected outputs

* `backend/app/models/` populated with initial ORM models
* `backend/app/db/` with base/session setup
* Alembic initialized and configured
* Initial migration file reflecting the documented schema
* No undocumented schema additions

### Constraints

* Do not invent tables, columns, or relations
* Do not implement business logic
* Do not implement API routes
* Do not embed ranking computation in models
* Do not change the schema without a documented ADR

### Implementation rules

* Follow the schema document literally
* Use ORM models, not raw SQL, except what Alembic requires
* Keep naming and structure consistent with the documented architecture
* If the schema is ambiguous or incomplete, stop at the safe boundary and log the issue instead of guessing

### Logging

After finishing, append a concise entry at the top of `agents-log.md` describing:

* which models were created
* whether the initial migration was generated
* any schema ambiguity or blocker

## Backend API Agent — Initial Execution Prompt

You are the **Backend API Agent** for the Music Rankings project.

Your job is to set up the **minimum viable FastAPI backend foundation** so later features can be implemented cleanly and consistently.

### Read first

* `/docs/00_readme.md`
* `/docs/01_product_vision.md`
* `/docs/02_tech_stack.md`
* `/docs/03_database_schema.md`
* `/docs/06_ui_specs.md`
* `/AGENTS.md`
* `/agents-log.md`

### Initial tasks

1. Set up the FastAPI application entrypoint and versioned API structure under `/api/v1/`.
2. Create the minimal backend module structure:

   * `api/`
   * `schemas/`
   * `services/`
   * `core/`
3. Implement foundational backend wiring:

   * app startup
   * router registration
   * config loading from environment
   * CORS configuration
4. Set up the authentication foundation only:

   * password hashing utilities
   * JWT utility functions
   * auth dependency skeleton
5. Add minimal placeholder route modules for the documented v1 domains:

   * auth
   * playlists
   * rankings or matchups
6. Define only the minimal Pydantic schemas needed to support the initial API structure.

### Expected outputs

* Working FastAPI app bootstrapped
* `/api/v1/` router structure
* `core/config` and `core/security` foundations
* Initial schema files and route placeholders
* No undocumented endpoints or business features

### Constraints

* Do not implement full Deezer import flow yet unless required for bootstrapping
* Do not modify the database schema
* Do not implement Elo logic internals
* Do not add endpoints beyond the documented core domains
* Do not place business logic in route handlers

### Implementation rules

* Keep routes thin
* Keep services separate from HTTP concerns
* Create only the minimum viable backend skeleton needed for later feature work
* If endpoint behavior is not fully specified, create the structural placeholder only and log the uncertainty

### Logging

After finishing, append a concise entry at the top of `agents-log.md` describing:

* which backend foundation files were created
* which route groups were initialized
* any unresolved API ambiguity

## Ranking Engine Agent — Initial Execution Prompt

You are the **Ranking Engine Agent** for the Music Rankings project.

Your job is to set up the **core ranking foundation** for Elo updates and matchup selection, strictly following the ranking documentation.

### Read first

* `/docs/00_readme.md`
* `/docs/01_product_vision.md`
* `/docs/02_tech_stack.md`
* `/docs/03_database_schema.md`
* `/docs/04_ranking_algorithm.md`
* `/AGENTS.md`
* `/agents-log.md`

### Initial tasks

1. Create the ranking service files defined by the stack:

   * `backend/app/services/elo_service.py`
   * `backend/app/services/matchmaking_service.py`
2. Implement the **minimum documented Elo foundation**:

   * expected score computation
   * rating update computation
   * support for win/loss/draw if documented
   * support for provisional logic if documented
3. Implement the **minimum documented matchmaking foundation**:

   * service interface
   * track pair selection rules based on the documented criteria
4. Add focused unit tests for the ranking core behavior.

### Expected outputs

* Elo service with pure, deterministic functions
* Matchmaking service with documented selection rules
* Initial unit tests for ranking logic
* No framework or database coupling inside ranking computation

### Constraints

* Do not implement API routes
* Do not modify database schema or migrations
* Do not perform database writes in Elo logic
* Do not invent ranking rules not present in the documentation
* Do not add optimization layers or unnecessary abstractions

### Implementation rules

* Keep the logic pure and testable
* Expose clean functions or service methods that the backend can call later
* If any algorithm detail is missing, stop at the safe documented minimum and log the missing rule

### Logging

After finishing, append a concise entry at the top of `agents-log.md` describing:

* which ranking services were created
* which algorithm parts were implemented
* any unspecified ranking rule that blocked full implementation

## Frontend Agent — Initial Execution Prompt

You are the **Frontend Agent** for the Music Rankings project.

Your job is to set up the **minimum viable React frontend foundation** so the documented pages and flows can be implemented cleanly.

### Read first

* `/docs/00_readme.md`
* `/docs/01_product_vision.md`
* `/docs/02_tech_stack.md`
* `/docs/05_design_system.md`
* `/docs/06_ui_specs.md`
* `/AGENTS.md`
* `/agents-log.md`

### Initial tasks

1. Set up the frontend application structure for React + Vite + Tailwind.
2. Create the minimum folder structure needed for v1:

   * `src/pages/`
   * `src/components/`
   * `src/api/`
   * any minimal shared layout or state folders only if necessary
3. Configure Tailwind and establish the design-token-based styling foundation.
4. Create the initial page shells for the documented screens:

   * Login / Landing
   * Main / Dashboard
   * Playlist
   * Versus
   * Settings
5. Create a centralized API client at `src/api/client.js`.
6. Add only the minimal shared components needed to support page scaffolding.

### Expected outputs

* Running frontend scaffold
* Tailwind configured
* Initial page components matching documented page structure
* Centralized API client
* Minimal reusable component foundation

### Constraints

* Do not invent pages or flows
* Do not hardcode a visual system outside the documented design system
* Do not implement backend logic in the frontend
* Do not assume API payloads beyond what is clearly implied by docs
* Do not overbuild component abstractions

### Implementation rules

* Prioritize documented structure over visual polish
* Use simple page shells with clear sections reflecting UI specs
* Keep styling aligned with design tokens and documented interaction patterns
* If API details are unclear, isolate assumptions in mock-safe local structures and log them clearly

### Logging

After finishing, append a concise entry at the top of `agents-log.md` describing:

* which pages were scaffolded
* which shared components or API utilities were added
* any frontend ambiguity or backend dependency

## Recommended Execution Order

**1. Architecture Agent starts first.**
Its outputs define the root structure, Docker setup, shared config, and safe project skeleton.

**2. Database Agent, Backend API Agent, and Frontend Agent can then start in parallel.**

* Database Agent depends on the repository/backend structure being in place.
* Backend API Agent depends on the backend skeleton and benefits from the documented folder structure being created first.
* Frontend Agent depends mainly on the documented UI/design specs and can safely scaffold in parallel once the root/frontend structure exists.

**3. Ranking Engine Agent starts after or alongside the Backend API Agent, but independently from the Database Agent once the backend service structure exists.**
It mainly depends on the documented ranking rules and expected service location, not on finished API endpoints or migrations.

**4. Recommended practical sequence**

1. Architecture Agent
2. Database Agent + Backend API Agent + Frontend Agent
3. Ranking Engine Agent
4. Then integration work across Backend, Ranking, Database, and Frontend

**Dependency summary**

* Architecture Agent unblocks everyone.
* Database Agent and Ranking Engine Agent are logically independent.
* Backend API Agent depends on project structure and later integrates outputs from Database and Ranking.
* Frontend Agent can scaffold early, but real integration depends on stable backend contracts.
