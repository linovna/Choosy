# ADR-004: Guest accounts, one public container

2026-12-15 · Accepted

**Problem.** A visitor had to create an account and own a Deezer playlist to see anything. Migrations were a manual step.

**Decision.** The demo creates a real row in `app_user`, marked as guest and deleted after a day. Turning it into an
account only fills in that row, so rankings stay where they are. Migrations run when the backend starts. In production,
one nginx container serves the app, forwards the API and limits sign-ins and demos; it listens on localhost, behind the
HTTPS proxy of the server.

**Price.** Several backend containers would need migrations moved out of the startup command.

**Rejected.** `python-jose` and `passlib`, no longer maintained: PyJWT and bcrypt replace them.
