# ADR-009: Hosted on Vercel and Neon

2026-12-16 · Accepted

**Problem.** The demo needs a public address. The production setup of ADR-004 needs a server to rent, update and watch.

**Decision.** One Vercel project holds both the app and the API, so the browser still sees a single origin, and Neon holds
the database, in the same region. Both are free at this scale. Migrations run during the production build: if they fail,
the previous version stays online.

**Price.** Memory is not shared between instances: limits per visitor are counted in the database, but the Deezer quota is
still counted by each instance. Deezer counts by IP address, and those of Vercel are shared with other sites. A migration
must also suit the version still online while the new one is built. The previews share one
database, apart from that of production: it follows `dev`, and the preview of another branch may not suit it. So only `dev` and the branches named `preview/…` have one.

**Rejected.** A rented server: more work for one small demo. `docker-compose.prod.yml` stays as the way out. Rewriting
the API in Node: Vercel runs FastAPI as it is.
