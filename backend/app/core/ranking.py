"""Ranking constants shared by the services and the models."""

from datetime import timedelta

# A track is provisional until it has played this many comparisons.
PLACEMENT_MATCH_THRESHOLD = 5


def is_provisional(matches_played: int) -> bool:
    """Whether a track is still in its placement phase."""
    return matches_played < PLACEMENT_MATCH_THRESHOLD


# The record a ranking earns once every track has played this many duels, best first. What each one is worth:
# docs/ranking/README.md.
RECORDS = {"diamond": 20, "platinum": 10, "gold": PLACEMENT_MATCH_THRESHOLD}


def record_of(nb_rounds: int) -> str | None:
    """The best record reached when every track has played at least ``nb_rounds`` duels."""
    return next((record for record, rounds in RECORDS.items() if nb_rounds >= rounds), None)


def record_progress(duels: list[int]) -> float:
    """How far a ranking is from its last record to the next one, 0 to 1, from the duels of each of its tracks: each
    duel counts, up to what the next record asks of its track. 1 with the best record."""
    least = min(duels, default=0)
    since = RECORDS.get(record_of(least) or "", 0)
    until = min((rounds for rounds in RECORDS.values() if rounds > least), default=None)
    if not duels:
        return 0.0
    return 1.0 if until is None else sum(min(n, until) - since for n in duels) / ((until - since) * len(duels))


# Two comparisons per track on average: before that, the first places are mostly luck.
PODIUM_FROM = 0.4

# Before two comparisons, the place of a track is mostly luck: too early to compare two people.
COMPARABLE_FROM = 2

# A first track as far ahead as one ordinary playlist in twenty has, or fewer, is a real favourite.
STANDOUT_BELOW = 0.05

# The favourites of everyone: how many an album may have, as a number and as a share of its tracks, and how rare their
# lead must be. Less strict than above: what they get is a place at the top, not a figure of their rarity.
MOST_FAVOURITES = 3
FAVOURITES_SHARE = 0.3
FAVOURITES_BELOW = 0.2

# What someone hears of one track before the app suggests ranking something else.
DUELS_PER_DOSE = 2

# The dose of a playlist with this many tracks would be too long: the app suggests something else at fixed
# intervals instead, in duels.
LONG_PLAYLIST = 30
DUELS_BEFORE_PAUSE = 20

# The very first set of duels of someone stops this early, in duels: they see what it gives, and that a set has an end.
FIRST_SET_DUELS = 6

# A new track among settled ones may go past its dose, to find its place. The last of these duels are dearer: how
# many duels without the track must come before its 4th and its 5th of the session.
WAIT_BEFORE_DUEL = {4: 5, 5: 10}

# Only in a playlist where at least this share of the tracks is settled.
STABLE_SHARE = 0.8

# The best tracks play more often than the others, since their order matters most.
FAVOURITE_SHARE = 0.2
FAVOURITE_BOOST = 1.5

# The gap, in points, that each past meeting of a pair counts for when looking for a close opponent.
MEETING_COST = 100

# Tastes move: after this long, the ratings found become starting points and the duels played are put away.
PERIOD = timedelta(days=365)

# After "Skip", both tracks stay away for that many duels: one of them is unknown, and nothing says which.
SKIP_REST = 10

# How often a duel is drawn at random among those the dose allows, so that the next one cannot be guessed.
SURPRISE_CHANCE = 0.25

# Without any duel for this long, the next one starts a new session.
SESSION_GAP = timedelta(hours=1)

# The mix, which draws each duel from one of the rankings of a person. The higher, the more rankings a session goes
# through: with 3, about eleven in thirty duels, whatever the size of the collection.
MIX_VARIETY = 3
# When it goes to a ranking not met yet, how often to one never started.
MIX_NEW_CHANCE = 0.2
# What is left of the chances of an album by the artist just heard.
MIX_SAME_ARTIST = 0.3
# How many of the usual visits of a person a ranking misses before it is one to come back to.
MIX_FORGOTTEN_VISITS = 3

# The final: the tracks that stand out most of all one's rankings meet, whatever the ranking they come from. Why these
# figures: docs/ranking/final.md.
FINALISTS = 12
# Three rankings: with fewer, there is little to choose between.
MIN_FINALISTS = 8
RANKINGS_FOR_A_FINAL = 3
FINALISTS_PER_RANKING = 3
# The final is over once every finalist has played this many duels of it, skipped ones included.
FINAL_DUELS = 4
# How many of them a profile shows.
FAVOURITES = 5
# A finalist keeps its place unless a newcomer stands out clearly more: their chances are multiplied by this.
FINALIST_ADVANTAGE = 0.7
# In a shorter list, nothing tells an ordinary lead from a large one.
MIN_TRACKS_TO_STAND_OUT = 4
