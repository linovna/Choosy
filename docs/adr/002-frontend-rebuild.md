# ADR-002: Frontend in TypeScript on Base UI

2026-12-15 · Accepted

**Problem.** The first frontend was plain JavaScript with a hand-written router, modals and audio players, without tests.
Two previews could play at once, and the keyboard stopped working once a player had the focus.

**Decision.** Strict TypeScript, React Router, and TanStack Query for server data. Base UI gives behaviour and
accessibility; the look is ours, starting from shadcn recipes and some patterns of `@etic-insa/ui` (MIT). Motion is
loaded with the duel page only. One audio element serves the whole app.

**Price.** More dependencies, for far less code of our own.

**Rejected.** Depending on `@etic-insa/ui` (texts in French, and many components we do not need); staying in JavaScript
(the API contract was only checked at runtime).
