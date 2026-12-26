# ADR-018: One ranking each, and what friends think is computed

2026-12-26 · Accepted. The rules are in [`social-rules.md`](../social-rules.md#the-ranking-friends-make-together).

**Problem.** A ranking could be shared with members ([ADR-006](006-friends-and-shared-playlists.md)), while the app also made one by itself from what friends
rank each on their side. Two ways of doing the same thing, with other rules for who sees, leaves, renames or erases; and the first left members without a
ranking of their own.

**Decision.** A ranking belongs to one person, and only they play in it. What friends think together is computed when it is looked at, from the duels of
each, for albums and playlists. The table `playlist_member` goes away. The migration gives each member a ranking made of their own duels, added to the
one they already had of the same music.

**Price.** The result differs with who looks, and has no record. A group that had played little together starts again further from a top three. The duels of
those who had left a shared ranking are erased, and the step back of the migration does not bring the groups back.

**Rejected.** Keeping both, one for chosen people and one for all friends: too much to explain for a difference few would see. Groups with chosen members,
the same for each of them: possible later on top of this, since they would only choose whose rankings are put together.
