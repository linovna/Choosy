# ADR-002: Frontend rebuilt in TypeScript on Base UI

- Status: Accepted
- Date: 2026-12-15

## Context

The v1 frontend was plain JavaScript with a hand-written router and modals, native audio players, and
no tests. Two previews could play at once, arrow keys stopped working once a player had the focus, and
every screen fetched its data again.

## Decision

- **TypeScript**, strict, with API types in `src/lib/api.ts` mirroring the Pydantic schemas.
- **React Router** and **TanStack Query** replace the custom router and the `useEffect` fetches.
- **Base UI** gives behaviour and accessibility (dialogs, menus, sliders); the look is ours, with the
  shadcn recipes and token names as a starting point. Several patterns (accent split between fills and
  text, busy button, confirmation dialog) come from `@etic-insa/ui` (MIT).
- **Motion** for the duel only, loaded with that page.
- One audio element for the whole app (`src/lib/player.ts`).

This replaces "no TypeScript" and "no component libraries" in the v1 stack.

## Consequences

More dependencies, and far less code of our own for focus, keyboard and caching.

## Alternatives considered

- Depending on `@etic-insa/ui` directly: rejected, its texts are in French and it brings tables, forms
  and charts this app does not use.
- Keeping JavaScript: rejected, the API contract was only checked at runtime.
