# ADR-007: Visibility is chosen for the whole account

2026-12-15 · Accepted. The rules are in [`social-rules.md`](../social-rules.md).

**Problem.** Profiles need a rule on who sees what. The first one had three levels on each playlist plus a private
profile: the two crossed, and a "public" playlist of a private profile was in fact for friends.

**Decision.** One choice for the account, and a switch to hide a playlist. One function, `open_to`, decides for profiles
and playlists alike. Profiles are reached by username, since user ids would let anyone list the accounts.

**Price.** Showing some playlists to everyone and others to friends only is not possible. The full lists of a profile
are sent at once (48 kB for 140 albums): to page if people reach thousands.

**Rejected.** A level on each playlist (hard to predict, see above). A correlation coefficient for the agreement: more
usual, but "you agree on 72% of the pairs" can be explained in one sentence.
