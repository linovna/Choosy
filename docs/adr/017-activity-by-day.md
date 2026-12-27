# ADR-017: What people did, one row a day

2026-12-25 · Accepted.

**Problem.** The admin pages say how many people come, play and come back. The database only knew the last sign-in, counting the duels means
reading them all, and guests are deleted after a day with everything they did.

**Decision.** `activity` has one row for each person and day they came, with their duels, written by their own requests: nobody waits for anyone.
Before an account is deleted, its days are added to `past_day`, which has totals only. With 100,000 people and 3.5 million of these rows, the
heaviest page takes 1.4 s, for an administrator only.

**Price.** One more row to write at each duel. Deleting an account outside `user_service.delete_users` would lose its share of the past.
People deleted since are missing from the active people of a period, where each counts once, but not from those of a day.

**Rejected.** An analytics service (Plausible, PostHog): personal data would leave, for figures that the database already has. One counter for each
day: everyone would wait for the same row, and nothing would say who comes back. An "administrator" column on accounts: one more right to protect,
when naming them in the settings of the server is enough.
