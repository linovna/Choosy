"""Ranking constants shared by the services and the models."""

# A track is provisional until it has played this many comparisons.
PLACEMENT_MATCH_THRESHOLD = 5

# Before two comparisons, the place of a track is mostly luck: too early to compare two people.
COMPARABLE_FROM = 2
