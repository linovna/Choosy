"""Ranking constants shared by the services and the models."""

from datetime import timedelta

# A track is provisional until it has played this many comparisons.
PLACEMENT_MATCH_THRESHOLD = 5

# Two comparisons per track on average: before that, the first places are mostly luck.
PODIUM_FROM = 0.4

# Before two comparisons, the place of a track is mostly luck: too early to compare two people.
COMPARABLE_FROM = 2

# What someone hears of one track before the app suggests ranking something else.
DUELS_PER_DOSE = 2

# Without any duel for this long, the next one starts a new session.
SESSION_GAP = timedelta(hours=1)
