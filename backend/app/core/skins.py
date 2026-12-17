"""How each skin of the records is earned. What they look like: frontend/src/lib/trophies, by the same names."""

from collections import Counter
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import datetime, timedelta

# The one everybody has, and the only one that is not earned.
CLASSIC = "classic"
# An album that came out before this year is an old one.
OLD = 1990
# Wins that a track needs, without a loss, to be unbeaten.
UNBEATEN = 15


@dataclass(frozen=True)
class Habits:
    """When someone plays, on their own clock."""

    duels: int = 0
    in_a_day: int = 0
    days: int = 0
    days_in_a_row: int = 0
    seasons: int = 0
    # Longest time away from a ranking before coming back to it, in days.
    away: int = 0
    at_night: bool = False
    on_saturday_night: bool = False
    # Both within the hour that follows, on the same day.
    at_noon_and_midnight: bool = False
    on_friday_13: bool = False
    at_christmas: bool = False


def habits(played: Iterable[tuple[int, datetime, int]]) -> Habits:
    """From the duels, grouped by ranking and by time: the ranking, the local time, how many."""
    by_day: Counter = Counter()
    hours: dict = {}
    rankings: dict[int, set] = {}
    for ranking, at, duels in played:
        by_day[at.date()] += duels
        hours.setdefault(at.date(), set()).add(at.hour)
        rankings.setdefault(ranking, set()).add(at.date())
    row = longest = 0
    for day in sorted(by_day):
        row = row + 1 if day - timedelta(days=1) in by_day else 1
        longest = max(longest, row)
    gaps = [(b - a).days for days in rankings.values() for a, b in zip(sorted(days), sorted(days)[1:], strict=False)]
    return Habits(
        duels=by_day.total(),
        in_a_day=max(by_day.values(), default=0),
        days=len(by_day),
        days_in_a_row=longest,
        seasons=len({day.month % 12 // 3 for day in by_day}),
        away=max(gaps, default=0),
        at_night=any(2 <= hour < 6 for at in hours.values() for hour in at),
        on_saturday_night=any(
            (day.weekday() == 5 and max(at) >= 21) or (day.weekday() == 6 and min(at) < 5) for day, at in hours.items()
        ),
        at_noon_and_midnight=any({0, 12} <= at for at in hours.values()),
        on_friday_13=any(day.day == 13 and day.weekday() == 4 for day in by_day),
        at_christmas=any(day.month == 12 and day.day >= 25 for day in by_day),
    )


@dataclass(frozen=True)
class Feats:
    """What someone has done so far. A better record counts in the lower ones too."""

    habits: Habits = field(default_factory=Habits)
    # The most on one album or playlist.
    duels_on_one: int = 0
    undecided: int = 0
    gold: int = 0
    platinum: int = 0
    diamond: int = 0
    # Among the gold records:
    shared: int = 0
    artists: int = 0
    # Of the artist with the most.
    same_artist: int = 0
    decades: int = 0
    most_tracks: int = 0
    hours: float = 0
    has_old: bool = False
    friends: int = 0
    has_final: bool = False
    has_unbeaten: bool = False
    has_own_cover: bool = False
    has_own_avatar: bool = False
    has_invited: bool = False


@dataclass(frozen=True)
class Skin:
    how: str
    is_earned: Callable[[Feats], bool]


# In the order of the collection, roughly from the easiest to the rarest. The feat goes with the drawing when it can.
SKINS: dict[str, Skin] = {
    "neon": Skin("Play 50 duels", lambda f: f.habits.duels >= 50),
    "doughnut": Skin("Earn a gold record", lambda f: f.gold >= 1),
    "heart": Skin("Make a friend", lambda f: f.friends >= 1),
    "bauhaus": Skin("Design your own avatar", lambda f: f.has_own_avatar),
    "cassette": Skin("Give an album or a playlist a cover of your choice", lambda f: f.has_own_cover),
    "coin": Skin("Answer “Can't choose” 10 times", lambda f: f.undecided >= 10),
    "foil": Skin("Create a link to compare a ranking", lambda f: f.has_invited),
    "owl": Skin("Play between 2 and 6 in the morning", lambda f: f.habits.at_night),
    "disco": Skin("Play on a Saturday night", lambda f: f.habits.on_saturday_night),
    "cherries": Skin("Earn gold with someone else", lambda f: f.shared >= 1),
    "hamster": Skin("Play 100 duels on one album or playlist", lambda f: f.duels_on_one >= 100),
    "flame": Skin("Play 100 duels in a day", lambda f: f.habits.in_a_day >= 100),
    "wave": Skin("Play 7 days in a row", lambda f: f.habits.days_in_a_row >= 7),
    "coder": Skin("Play on 10 different days", lambda f: f.habits.days >= 10),
    "ghost": Skin("Earn gold on 20 tracks or more", lambda f: f.most_tracks >= 20),
    "turntable": Skin(f"Earn gold on an album from before {OLD}", lambda f: f.has_old),
    "crown": Skin(f"Have a song win {UNBEATEN} duels without losing one", lambda f: f.has_unbeaten),
    "glass": Skin("Earn a platinum record", lambda f: f.platinum >= 1),
    "cat": Skin("Earn gold with 5 artists", lambda f: f.artists >= 5),
    "jellyfish": Skin("Make 5 friends", lambda f: f.friends >= 5),
    "cup": Skin("Finish your final", lambda f: f.has_final),
    "eclipse": Skin("Play at noon and at midnight on the same day", lambda f: f.habits.at_noon_and_midnight),
    "ticket": Skin("Earn gold on 3 albums by one artist", lambda f: f.same_artist >= 3),
    "snake": Skin("Come back to a ranking after a month away", lambda f: f.habits.away >= 30),
    "gem": Skin("Earn a diamond record", lambda f: f.diamond >= 1),
    "pick": Skin("Earn gold in 4 decades", lambda f: f.decades >= 4),
    "rosette": Skin("Earn gold on 10 hours of music in all", lambda f: f.hours >= 10),
    "globe": Skin("Play between Christmas and New Year", lambda f: f.habits.at_christmas),
    "tarot": Skin("Play on a Friday the 13th", lambda f: f.habits.on_friday_13),
    "melting": Skin("Play 250 duels in a day", lambda f: f.habits.in_a_day >= 250),
    # As many as the cranes to fold for a wish.
    "origami": Skin("Play 1,000 duels", lambda f: f.habits.duels >= 1000),
    "saturn": Skin("Earn 3 diamond records", lambda f: f.diamond >= 3),
    "dahlia": Skin("Play in each of the four seasons", lambda f: f.habits.seasons == 4),
    "endless": Skin("Play 2,500 duels", lambda f: f.habits.duels >= 2500),
    "holo": Skin("Play 5,000 duels", lambda f: f.habits.duels >= 5000),
    "look": Skin("Earn 10 diamond records", lambda f: f.diamond >= 10),
}


def earned(feats: Feats) -> list[str]:
    return [name for name, skin in SKINS.items() if skin.is_earned(feats)]
