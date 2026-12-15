# ADR-004: Guest demo, migrations at startup, single public container

- Status: Accepted
- Date: 2026-12-15

## Context

A visitor had to create an account and own a Deezer playlist to see anything. Migrations were a manual
step, run from the host.

## Decision

- `POST /auth/demo` creates a **guest account** with a sample album (`DEMO_ALBUM_ID`, since ADR-008)
  and a sample playlist (`DEMO_PLAYLIST_ID`); with neither, the demo is off. Guests use the
  reserved domain `guest.invalid`, which sign-up rejects. Each new guest triggers the removal of those older
  than 24 hours.
- A guest can become a **real account** (`POST /auth/convert`): the same row gets a username, an email and a
  password, so playlists and duels stay where they are. `app_user.is_guest` tells guests apart, instead of
  the email domain.
- Alembic moves into `backend/` and runs when the container starts.
- In production, one nginx container serves the built app, forwards `/api`, and limits sign-in, sign-up
  and demo requests per visitor. It listens on localhost, behind the HTTPS proxy of the host.
- The API refuses to start in production with a default or short JWT secret.
- `python-jose` and `passlib`, no longer maintained, give way to PyJWT and bcrypt. Existing password
  hashes stay valid.

## Consequences

Running several backend containers would need migrations moved out of the startup command.
