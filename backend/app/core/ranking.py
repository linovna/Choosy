"""Ranking constants shared by the services and the models."""

from datetime import timedelta

# A track is provisional until it has played this many comparisons.
PLACEMENT_MATCH_THRESHOLD = 5

# Two comparisons per track on average: before that, the first places are mostly luck.
PODIUM_FROM = 0.4

# Before two comparisons, the place of a track is mostly luck: too early to compare two people.
COMPARABLE_FROM = 2

# People needed for a common rating: fewer, and it is only the taste of a few.
MIN_PEOPLE_FOR_COMMON_SCORES = 5

# What someone hears of one track before the app suggests ranking something else.
DUELS_PER_DOSE = 2

# The dose of a playlist with this many tracks would be too long: the app suggests something else at fixed
# intervals instead, in duels.
LONG_PLAYLIST = 30
DUELS_BEFORE_PAUSE = 20

# A new track among settled ones may go past its dose, to find its place. The last of these duels are dearer: how
# many duels without the track must come before its 4th and its 5th of the session.
WAIT_BEFORE_DUEL = {4: 5, 5: 10}

# Only in a playlist where at least this share of the tracks is settled.
STABLE_SHARE = 0.8

# How often a duel is drawn at random among those the dose allows, so that the next one cannot be guessed.
SURPRISE_CHANCE = 0.25

# Without any duel for this long, the next one starts a new session.
SESSION_GAP = timedelta(hours=1)
