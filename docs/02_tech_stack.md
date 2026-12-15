# 02_tech_stack.md

## Purpose

This document defines the **authoritative technology stack** for the Music Rankings project.
All AI agents must strictly follow these technology choices when implementing features.

The stack prioritizes:

* Simplicity
* Predictability for LLM implementation
* Widely adopted frameworks
* Clear separation of concerns
* Clean PostgreSQL integration

# 1. Backend

## 1.1 Framework

* **FastAPI**
* Python **3.11+**

### Rationale

* Strong typing with Pydantic
* Automatic OpenAPI generation
* Simple REST endpoint structure
* Excellent PostgreSQL compatibility
* Well-documented and LLM-friendly

## 1.2 Server

* **Uvicorn** (ASGI server)
* Development mode with `--reload`

## 1.3 Data Validation & Schemas

* **Pydantic (v2)**

  * Request validation
  * Response models
  * Internal DTOs

All API contracts must be defined using explicit Pydantic models.

## 1.4 Database Access Layer

* **PostgreSQL**
* **SQLAlchemy 2.0 (ORM mode)**
* **psycopg (psycopg3)** driver
* **Alembic** for migrations

### Rules

* Use SQLAlchemy ORM (no raw SQL unless strictly necessary)
* Use explicit models mapped to tables
* All schema changes must go through Alembic migrations
* No implicit schema generation in production

## 1.5 Business Logic Structure

Backend structure:

```
app/
  main.py
  api/
  services/
  models/
  schemas/
  core/
  db/
```

* `api/` → REST endpoints
* `services/` → Elo logic, matchmaking, Deezer integration
* `models/` → SQLAlchemy models
* `schemas/` → Pydantic models
* `core/` → config, security
* `db/` → session, base, migrations

Business logic must not live inside route handlers.

## 1.6 Authentication

* **JWT-based authentication**
* Password hashing with **bcrypt**
* Token generation via **PyJWT**

### Flow

1. User logs in
2. Backend validates credentials
3. JWT issued
4. Frontend stores the token in `localStorage` (valid 24 hours)
5. Token required for protected endpoints

No session-based authentication.

## 1.7 External API Integration

### Deezer API

* Use `httpx`
* All Deezer calls isolated inside `services/deezer_service.py`, which limits their pace (ADR-003)
* No Deezer logic inside controllers

All external calls must:

* Handle errors explicitly
* Normalize responses into internal models

# 2. Ranking System

## 2.1 Elo Logic

* Implemented in `services/elo_service.py`
* Pure Python logic
* No database operations inside Elo computation
* Deterministic and testable

Matchmaking logic:

* Implemented in `services/matchmaking_service.py`
* Select two tracks based on ranking proximity and play count; exact ties are random (ADR-003)

# 3. Frontend

See ADR-002 for the reasons.

* **React 19**, **TypeScript** (strict), **Vite**
* **Tailwind CSS 4**; tokens are declared in `src/index.css`
* **Base UI** for the behaviour of dialogs, menus, switches and sliders, styled in `src/components/ui`
* **React Router** for pages, **TanStack Query** for server data
* Everything else is local React state; no global state library
* **Motion** for the duel page only

```
src/
  app.tsx, app-routes.tsx
  pages/        landing, home, playlist, duel, settings
  components/   shell, dialogs, media (cover, preview button), feedback states
  components/ui base components
  lib/          api client and types, queries, audio player, preferences, duel logic
```

`src/lib/api.ts` is the only place that calls the API: it attaches the token, signs out on an expired
session, and turns errors into readable messages.

# 4. API Design

## 4.1 Style

* RESTful
* JSON only
* Versioned under:

```
/api/v1/
```

## 4.2 Core Endpoints

* Auth
* Playlist import
* Track listing
* Pairwise matchup
* Submit comparison result
* Rankings retrieval

All endpoints must:

* Use explicit request/response schemas
* Return structured error responses

# 5. Infrastructure

## 5.1 Development Environment

* Docker & Docker Compose

Services:

* backend
* frontend
* postgres

## 5.2 Environment Variables

Managed via `.env` files.

Required variables:

* DATABASE_URL
* JWT_SECRET_KEY
* DEMO_ALBUM_ID, DEMO_PLAYLIST_ID (optional)
* CORS_ORIGINS (optional: the frontend calls the API on its own origin)

## 5.3 CORS

* Managed in FastAPI
* Explicit allowed origins
* No wildcard in production

# 6. Testing

## Backend

* **pytest**
* In-memory SQLite for the tests; the CI also runs the migrations on PostgreSQL
* Unit tests for Elo and matchmaking, API tests for everything else

## Frontend

* **Vitest** and Testing Library: whole screens against a fake API, plus the audio player

# 7. Production Hosting

## 7.1 Hosting Strategy

* The application is deployed on a **single Linux VPS** (e.g. OVH, Hetzner).
* Deployment is fully **Docker-based**, consistent with the development environment.
* No PaaS (Render, Railway, etc.) is used.

## 7.2 Deployment Architecture

The application runs as a set of Docker containers:

* `web` → nginx: built React application, and proxy to the API
* `backend` → FastAPI application (Uvicorn ASGI server)
* `postgres` → PostgreSQL database

All services are orchestrated via a **production Docker Compose configuration**.

## 7.3 Networking and Routing

* **`web` is the only entrypoint**, published on localhost behind the HTTPS proxy of the host
* Internal services are not exposed directly

Routing rules:

```
/        → frontend
/api/    → backend
```

* The backend must only be reachable through nginx.

## 7.4 Domain and HTTPS

* The application is served via a custom domain
* HTTPS is handled by the proxy of the host (Traefik, Caddy, nginx…)

## 7.5 Environment Configuration

Environment variables are managed via:

* `.env`, from `.env.example`

## 7.6 Database Persistence

* PostgreSQL runs in a Docker container with a **persistent volume**
* Data must survive container restarts
* Backup strategy is not handled by the application

## 7.7 Deployment Process

Typical deployment flow:

1. Build Docker images
2. Start services with:

```
docker compose -f docker-compose.prod.yml up -d
```

3. Migrations run when the backend starts

# 8. Non-Goals

To maintain simplicity:

* No microservices
* No GraphQL
* No server-side rendering
* No Kubernetes
* No autoscaling
* No serverless infrastructure
* No complex event systems

# Final Stack Summary

## Backend

| layer               | technology        |
| ------------------- | ----------------- |
| Backend runtime     | Python 3.11+      |
| Backend framework   | FastAPI           |
| ASGI server         | Uvicorn           |
| ORM                 | SQLAlchemy 2.0    |
| Database            | PostgreSQL        |
| Database driver     | psycopg (v3)      |
| Database migrations | Alembic           |
| Authentication      | JWT (PyJWT)             |
| Password hashing    | bcrypt            |
| HTTP client         | httpx             |

## Frontend

| layer               | technology         |
| ------------------- | ------------------ |
| Language            | TypeScript         |
| Frontend framework  | React 19           |
| Frontend build tool | Vite               |
| Routing             | React Router       |
| Server data         | TanStack Query     |
| Component behaviour | Base UI            |
| Animation           | Motion (duel page) |
| Styling system      | Tailwind CSS 4     |
| API communication   | Native fetch       |
| Static serving      | nginx (production) |

## Infrastructure

| layer            | technology                     |
| ---------------- | ------------------------------ |
| Containerization | Docker                         |
| Orchestration    | Docker Compose                 |
| Web server       | nginx                          |
| Database         | PostgreSQL                     |
| Hosting          | Linux VPS (OVH / Hetzner)      |
| HTTPS            | proxy of the host              |
| Configuration    | Environment variables (`.env`) |
