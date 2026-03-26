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
* Password hashing with **passlib (bcrypt)**
* Token generation via **python-jose**

### Flow

1. User logs in
2. Backend validates credentials
3. JWT issued
4. Frontend stores token (HTTP-only cookie or memory)
5. Token required for protected endpoints

No session-based authentication.

## 1.7 External API Integration

### Deezer API

* Use `httpx` (async)
* All Deezer calls isolated inside `services/deezer_service.py`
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
* Select two tracks based on ranking proximity and play count

# 3. Frontend

## 3.1 Framework

* **React (18+)**
* **Vite** as build tool
* JavaScript (no TypeScript for v1 to reduce complexity)

## 3.2 Styling

* **Tailwind CSS**
* Utility-first styling only
* No component libraries (to reduce abstraction complexity)

## 3.3 State Management

* React built-in state (`useState`, `useEffect`, `useContext`)
* No Redux, MobX, or complex state libraries

Keep state logic simple and local when possible.

## 3.4 API Communication

* `fetch` API
* Centralized API wrapper:

```
src/api/client.js
```

Responsibilities:

* Attach JWT token
* Handle 401 responses
* Standardize JSON parsing

Frontend communicates strictly through REST endpoints.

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
* DEEZER_APP_ID
* DEEZER_SECRET
* CORS_ORIGINS

## 5.3 CORS

* Managed in FastAPI
* Explicit allowed origins
* No wildcard in production

# 6. Testing

## Backend

* **pytest**
* Test database (separate PostgreSQL instance)
* Unit tests for:

  * Elo logic
  * Matchmaking
  * Authentication

## Frontend

* Minimal testing for v1
* Focus on integration stability

# 7. Production Hosting

## 7.1 Hosting Strategy

* The application is deployed on a **single Linux VPS** (e.g. OVH, Hetzner).
* Deployment is fully **Docker-based**, consistent with the development environment.
* No PaaS (Render, Railway, etc.) is used.

## 7.2 Deployment Architecture

The application runs as a set of Docker containers:

* `frontend` → React application (built static files served via nginx)
* `backend` → FastAPI application (Uvicorn ASGI server)
* `postgres` → PostgreSQL database
* `nginx` → reverse proxy and entrypoint

All services are orchestrated via a **production Docker Compose configuration**.

## 7.3 Networking and Routing

* **nginx is the only public entrypoint**
* Internal services are not exposed directly

Routing rules:

```
/        → frontend
/api/    → backend
```

* The backend must only be reachable through nginx.

## 7.4 Domain and HTTPS

* The application is served via a custom domain
* HTTPS is enforced using **Let’s Encrypt (Certbot)**

## 7.5 Environment Configuration

Environment variables are managed via:

* `.env.development`
* `.env.production`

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

3. Run database migrations via Alembic

# 8. Non-Goals

To maintain simplicity:

* No microservices
* No GraphQL
* No server-side rendering
* No Kubernetes
* No autoscaling
* No serverless infrastructure
* No complex event systems

Add the following section at the end of **`02_tech_stack.md`**:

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
| Authentication      | JWT (python-jose) |
| Password hashing    | passlib (bcrypt)  |
| HTTP client         | httpx             |

## Frontend

| layer               | technology         |
| ------------------- | ------------------ |
| Frontend framework  | React 18           |
| Frontend build tool | Vite               |
| Styling system      | Tailwind CSS       |
| API communication   | Native fetch       |
| Static serving      | nginx (production) |

## Infrastructure

| layer            | technology                     |
| ---------------- | ------------------------------ |
| Containerization | Docker                         |
| Orchestration    | Docker Compose                 |
| Reverse proxy    | nginx                          |
| Database         | PostgreSQL                     |
| Hosting          | Linux VPS (OVH / Hetzner)      |
| HTTPS            | Let’s Encrypt (Certbot)        |
| Configuration    | Environment variables (`.env`) |
