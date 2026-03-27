# ADR-001: Temporary removal of Deezer OAuth integration

* Status: Accepted
* Date: 2026-03-25 18:00

## Context

Deezer OAuth requires an `app_id` and `secret`, which are not yet available. This blocks access to private playlists, but the public Deezer API remains usable for retrieving playlist and track data.

## Decision

* Keep the **user-based architecture**.
* **Remove OAuth integration temporarily**.
* Use only **public Deezer API endpoints** for playlist import.
* Structure the code to allow **easy future reintroduction of OAuth**.

## Consequences

* Core features remain functional (import, ranking).
* Only **public playlists** are accessible.
* OAuth will be added later without major refactor.

## Alternatives considered

* Blocking development → rejected (unnecessary delay)
* Removing users → rejected (breaks architecture)
* Mocking OAuth → rejected (no real value)
