# Documentation

This folder contains the **canonical documentation** of the Music Rankings project.  
All AI agents working on the repository must treat these documents as the **source of truth** for the system's product vision, architecture, data model, and interfaces.

If implementation diverges from these documents, the documentation must be updated to reflect the validated design.

# Files Overview

### 01_product_vision.md
Describes the **purpose and overall vision** of the application:
- the problem the product solves
- the ranking concept
- the core interaction model

This document defines the **product intent**.

### 02_tech_stack.md
Lists the **technologies, frameworks, and tools** used in the project, including:
- backend technologies
- frontend stack
- infrastructure and hosting
- Deezer API usage

### 03_database_schema.md
Defines the **database structure**:
- tables
- relationships
- key fields
- constraints

This file describes how ranking data and playlists are stored.

### 04_ranking_algorithm.md
Specifies the **ranking logic** used by the system:
- Elo rating behavior
- comparison rules
- score updates
- track selection logic

This document defines the **core algorithmic behavior** of the application.

### 05_design_system.md
Defines the **visual identity and UI style** of the application:
- colors
- typography
- UI component style
- layout principles

This ensures consistent interface design.

### 06_ui_specs.md
Describes the **structure and behavior of each page** in the application:
- page layout
- UI elements
- interactions
- navigation

### 07_api_frontend_usage.md
Describes how the **frontend interacts with the backend API**:
- available endpoints and their usage
- request / response formats
- authentication handling (JWT)
- error handling and edge cases

This document defines the expected **user interface behavior**.

### \adr Folder
Entry point for **architectural or product decisions**.

Agents must record important choices here when introducing changes that affect:
- system architecture
- database structure
- product behavior
- major UI flows

This folder allows agents to **communicate decisions and their rationale** to other agents.

# Modification Rules

Files **00 to 06** are **reference documents**.  
They define the intended structure and behavior of the system and must be **modified with caution**.

Agents may update them only to:
- clarify existing specifications
- reflect a validated decision
- synchronize documentation with an approved change

Significant design changes should first be recorded in a new file under the **\adr** folder.