# ADR-010: Ratings computed from the whole history

2026-12-16 · Accepted

**Problem.** Elo moves two ratings after each duel and forgets why. It finds the order but crushes the gaps, never
settles, cannot read "much better", and lets the most active person of a shared playlist impose their taste.

**Decision.** The duels are the facts, the ratings a cache. A Bradley-Terry model is fitted on all the duels of a playlist,
with one voice per person and a doubt per rating. Each duel therefore keeps its author's voice, its sides and its exact
answer, and a year of duels can be put away behind its ratings. Figures: [`docs/ranking/`](../ranking/README.md).

**Price.** The playlist is locked during an answer, and all its ratings may change at once. A rating cannot be followed
duel by duel in the history: a curve has to be computed again. Undoing gives ratings close to the former ones, not equal.

**Rejected.** An Elo whose step shrinks: simpler, but it learns neither the scale nor the meaning of a strong choice.
Capped weights per person: more balanced between two opposite tastes, but a newcomer disturbs the ranking twice as much.
A full Bayesian model: same results, far heavier.
