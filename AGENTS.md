# AGENTS.md

## Purpose

This file defines the operational rules for AI agents working on the **Music Rankings** repository.

Agents must read this file before performing any modification to the codebase.

The goal of this document is to ensure that all agents:

- understand the structure of the project
- follow the same implementation conventions
- rely on the project documentation as the **source of truth**
- coordinate their work through shared documentation

This file defines **how agents should work**, not how the application behaves.

Application behavior is defined in the project documentation, in the /docs folder.

# Project Overview

**Music Rankings** is a web application allowing users to rank the tracks of albums, first of all, and of their playlists using **pairwise comparisons and an Elo rating system**.

The system repeatedly asks the user:

> "Which of these two tracks do you prefer?"

Each comparison updates track ratings and progressively converges toward a stable ranking of the album or playlist.

The application supports:

- album and playlist import from **Deezer**
- storage of tracks and rankings
- Elo-based rating updates
- a comparison interface for ranking tracks
- displaying albums and playlists ordered by preference

The core product behavior is defined in the product vision documentation.

# Source of Truth

All implementation decisions must rely on the documentation located in the `/docs` directory.

These documents define the intended behavior of the system.

Agents must **never implement features based solely on assumptions** if the documentation defines the expected behavior.

Documentation files:

| File                      | Purpose                            |
| ------------------------- | ---------------------------------- |
| `01_product_vision.md`    | product intent and ranking concept |
| `02_tech_stack.md`        | technology stack and architecture  |
| `03_database_schema.md`   | database structure                 |
| `04_ranking_algorithm.md` | Elo rating logic                   |
| `05_design_system.md`     | visual identity and UI tokens      |
| `06_ui_specs.md`          | UI pages and interaction flows     |

These files must be treated as the **authoritative specification of the system**.

If implementation diverges from the specification, the documentation must be updated to reflect the validated design and the change must be documented in the Architecture Decision Records (\adr) folder in a new file (XXXX-decison-name.md) 

# Technology Stack Constraints

Agents must strictly follow the technology stack defined in `02_tech_stack.md`.

Key elements:

Backend:
- Python 3.11+
- FastAPI
- SQLAlchemy 2.0
- PostgreSQL
- Alembic migrations
- JWT authentication

Frontend:
- React 19, TypeScript
- Vite
- Tailwind CSS, Base UI
- React Router, TanStack Query

Infrastructure:
- Docker Compose
- PostgreSQL

Agents must **not introduce alternative frameworks or libraries** unless a formal decision is recorded.

# Architecture Overview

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

Responsibilities:

| Folder   | Role                                                  |
| -------- | ----------------------------------------------------- |
| api      | REST endpoints                                        |
| services | business logic (Elo, matchmaking, Deezer integration) |
| models   | SQLAlchemy database models                            |
| schemas  | Pydantic schemas                                      |
| core     | configuration and security                            |
| db       | database session and migrations                       |

Business logic must **not be implemented inside route handlers**.

---

# Database Principles

The database schema is defined in `03_database_schema.md`.

Important rules:

- Tracks and albums are **global entities**
- Rankings are **playlist-scoped**
- A playlist row is someone's ranking, of an album or of a Deezer playlist (ADR-008)
- Playlists are **user-owned**, and can be shared with members (ADR-006)
- Elo ratings are stored in `PlaylistTrack`
- Comparison history is stored in `Comparison`

This design enables reconstruction of rating evolution over time.\
Agents must not modify the schema without documenting the change.

---

# Ranking System Rules

The ranking system is based on the **Elo rating algorithm**.

Key properties:

- comparisons update two track ratings
- results may be win, loss, or draw
- ratings are stored as floats
- provisional tracks use a higher K-factor
- matchmaking should prioritize similar ratings

The Elo implementation must remain deterministic and isolated from database operations.

---

# UI Implementation Rules

The UI must follow the structure defined in `06_ui_specs.md`.

The application includes the following pages:

- Landing page
- Home
- Playlist page
- Duel page
- Friends page
- Profile page
- Settings page

These pages define the full interaction model of the system.

Hardcoded colors, spacing, typography, and radii are forbidden.\
All styling must rely on the design tokens defined in `05_design_system.md`.

---

# Agent Workflow

Agents should follow this workflow when implementing changes.

### Before implementing code

1. Read `AGENTS.md`
2. Read relevant documentation in `/docs`
3. Inspect the existing codebase
4. Identify and implement the change required

### During implementation

Agents must:

- preserve existing architecture
- follow the tech stack rules
- avoid unnecessary abstractions
- implement changes

### After implementation

Agents must:

0. Run the checks of both sides (see the README), and look at the changed screens in a browser
1. Ensure the implementation respects the documentation
2. Update documentation if the design has changed
3. Log major actions in `agents-log.md`
4. If relevant, record important decisions in a new file at `docs\adr\XXXX-decision-name.md`

# Decisions

Important architectural or product changes must be recorded in the `docs\adr\` folder

A decision must be recorded when a change affects:

- architecture
- database schema
- ranking logic
- major UI behavior
- core infrastructure choices

Entries must remain concise and structured. F

---

# Agent Activity Log

Agent activity should be logged in:

```
AGENTS-LOG.md
```

Agents should log:

- major implementation steps
- structural changes
- documentation updates

Entries must remain short and provide enough context for other agents to understand recent activity.

# General Principles for Agents

Agents working on this project must prioritize:

**Simplicity**

The system intentionally avoids unnecessary complexity.

**Predictability**

Prefer well-known patterns and straightforward implementations.

**Consistency**

New code must align with existing structure and naming conventions.

**Minimalism**

Avoid introducing abstractions, frameworks, or patterns not required by the project.

**Documentation alignment**

Implementation must remain consistent with the project documentation.

# Final Rule

The documentation in this repository defines the **intended structure and behavior of the system**.

Agents must treat it as the **single source of truth for the Music Rankings project**.