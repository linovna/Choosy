"""How each skin is earned, for the records and for the eyes.

What they look like, by the same names: shared/src/trophies and shared/src/eyes.
"""

import hashlib
from collections import Counter
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from app.core.language import Said

# The one everybody has, and the only one that is not earned.
CLASSIC = "classic"
# The same for the eyes, whose skins all start with this: both kinds share one table and one route.
CLASSIC_EYES = "eyes"
# Not a skin: worn instead of one, it gives each record its own. An app that does not know it yet shows the classic one.
ONE_OF_EACH = "mixed"
# An album that came out before this year is an old one.
OLD = 1990
# Wins that a track needs, without a loss, to be unbeaten.
UNBEATEN = 15
# How far below the other a song has to be, in points, for its win to be an upset.
UPSET = 300


@dataclass(frozen=True)
class Feats:
    """What someone has done so far. A better record counts in the lower ones too."""

    duels: int = 0
    # The most in one day.
    duels_in_a_day: int = 0
    # On how many different days.
    days: int = 0
    undecided: int = 0
    much_better: int = 0
    gold: int = 0
    platinum: int = 0
    diamond: int = 0
    # Among the gold records:
    # That a friend ranks too, far enough to have a ranking of theirs.
    gold_with_friends: int = 0
    albums: int = 0
    artists: int = 0
    # Of the artist with the most.
    same_artist: int = 0
    # The same among the platinum albums.
    platinum_artist: int = 0
    decades: int = 0
    # Among the diamond ones.
    diamond_decades: int = 0
    # Albums of the 1970s.
    seventies: int = 0
    most_tracks: int = 0
    hours: float = 0
    # Albums that came out the same year.
    same_year: int = 0
    has_old: bool = False
    # An album that came out in the summer of the north.
    has_summer: bool = False
    # No song of it without a win.
    has_all_winners: bool = False
    # The first song of a friend too, on the same album or playlist.
    has_shared_favourite: bool = False
    # How many times: one friend may count for several rankings.
    favourites_in_common: int = 0
    # With how many different friends.
    friends_alike: int = 0
    # The most friends in one ranking of "Friends", which this person is in.
    friends_on_one: int = 0
    friends: int = 0
    has_final: bool = False
    has_unbeaten: bool = False
    has_own_cover: bool = False
    has_own_avatar: bool = False
    has_invited: bool = False
    has_deezer: bool = False
    has_upset: bool = False
    played_at_night: bool = False


@dataclass(frozen=True)
class Skin:
    how: str
    is_earned: Callable[[Feats], bool]


# In the order of the collection, from the easiest to the hardest: an album of twelve songs takes about 30
# duels to be gold, 60 to be platinum, 120 to be diamond. The feat goes with the drawing when it can.
SKINS: dict[str, Skin] = {
    "coder": Skin("Connect your Deezer profile", lambda f: f.has_deezer),
    "bauhaus": Skin("Design your own avatar", lambda f: f.has_own_avatar),
    "cassette": Skin("Give an album or a playlist a cover of your choice", lambda f: f.has_own_cover),
    "foil": Skin("Create a link to compare a ranking", lambda f: f.has_invited),
    "doughnut": Skin("Earn a gold record", lambda f: f.gold >= 1),
    "neon": Skin("Play 50 duels", lambda f: f.duels >= 50),
    "heart": Skin("Make a friend", lambda f: f.friends >= 1),
    "coin": Skin("Answer “Can't choose” 10 times", lambda f: f.undecided >= 10),
    "summer": Skin("Earn gold on an album released in summer", lambda f: f.has_summer),
    "turntable": Skin(Said("Earn gold on an album from before {year}", year=OLD), lambda f: f.has_old),
    "dahlia": Skin("Earn gold on an album where every song wins a duel", lambda f: f.has_all_winners),
    "ghost": Skin("Earn gold on 20 tracks or more", lambda f: f.most_tracks >= 20),
    "glass": Skin("Earn a platinum record", lambda f: f.platinum >= 1),
    "cherries": Skin("Earn gold on something you rank with a friend", lambda f: f.gold_with_friends >= 1),
    "owl": Skin("Play between 2 and 6 in the morning", lambda f: f.played_at_night),
    "flame": Skin("Play 100 duels in a day", lambda f: f.duels_in_a_day >= 100),
    "crown": Skin(Said("Have a song win {n} duels without losing one", n=UNBEATEN), lambda f: f.has_unbeaten),
    "gem": Skin("Earn a diamond record", lambda f: f.diamond >= 1),
    "eclipse": Skin(Said("Have a song beat one rated {n} points higher", n=UPSET), lambda f: f.has_upset),
    "ticket": Skin("Earn gold on 3 albums by one artist", lambda f: f.same_artist >= 3),
    "globe": Skin("Earn gold on 3 albums of the same year", lambda f: f.same_year >= 3),
    "pick": Skin("Earn gold in 4 decades", lambda f: f.decades >= 4),
    "cat": Skin("Earn gold with 5 artists", lambda f: f.artists >= 5),
    "tarot": Skin("Have the same favourite as a friend on a gold record", lambda f: f.has_shared_favourite),
    "wave": Skin("Answer “Much better” 100 times", lambda f: f.much_better >= 100),
    "disco": Skin("Make a “Friends” ranking with 5 friends", lambda f: f.friends_on_one >= 5),
    "cup": Skin("Finish your final", lambda f: f.has_final),
    "saturn": Skin("Earn 3 diamond records", lambda f: f.diamond >= 3),
    "jellyfish": Skin("Make 5 friends", lambda f: f.friends >= 5),
    "rosette": Skin("Earn gold on 10 hours of music in all", lambda f: f.hours >= 10),
    # As many as the cranes to fold for a wish.
    "origami": Skin("Play 1,000 duels", lambda f: f.duels >= 1000),
    "endless": Skin("Play on 30 different days", lambda f: f.days >= 30),
    "holo": Skin("Play 5,000 duels", lambda f: f.duels >= 5000),
    "look": Skin("Earn 10 diamond records", lambda f: f.diamond >= 10),
}


# The eyes of the app: few of them, and dearer than most skins of records. Even the first takes hundreds of duels,
# the last ones months. Each asks for something else: an artist, a decade, friends, time, a collection, all of music.
EYES: dict[str, Skin] = {
    "eyes-print": Skin("Earn platinum on 5 albums by one artist", lambda f: f.platinum_artist >= 5),
    "eyes-lava": Skin("Earn gold on 10 albums of the 1970s", lambda f: f.seventies >= 10),
    # Each one is a star: it takes three to draw a figure.
    "eyes-night": Skin(
        "Share 3 favourites with 2 friends or more, on gold records",
        lambda f: f.favourites_in_common >= 3 and f.friends_alike >= 2,
    ),
    # As many as the bits of the console.
    "eyes-pixels": Skin("Play on 64 different days", lambda f: f.days >= 64),
    # As many as the turns a minute.
    "eyes-vinyl": Skin("Earn gold on 33 albums", lambda f: f.albums >= 33),
    # As many as the colours of the rainbow.
    "eyes-prism": Skin("Earn diamond in 7 decades", lambda f: f.diamond_decades >= 7),
}


def is_for_eyes(name: str) -> bool:
    return name == CLASSIC_EYES or name in EYES


def earned(feats: Feats) -> list[str]:
    return [name for name, skin in (SKINS | EYES).items() if skin.is_earned(feats)]


@dataclass(frozen=True)
class Dressed:
    """A ranking, for `one_of_each`."""

    playlist_id: int
    # Chosen by its owner for this record alone.
    own: str | None
    # What this function gave it last time.
    given: str | None
    has_record: bool


def one_of_each(rankings: Sequence[Dressed], found: Sequence[str]) -> dict[int, str]:
    """A skin for each ranking, among those found, for whoever wears `ONE_OF_EACH`.

    The records keep theirs. Only a skin that serves less than another by more than one, most often because it was just
    found, takes the place of a repeated one. ``rankings``: as the profile shows them, so that two neighbours differ.
    Those without a record yet, after the others, already have the skin they will come with: nobody sees it, and it may
    still change.
    """
    worn: list[str | None] = [r.own or (r.given if r.has_record and r.given in found else None) for r in rankings]
    served = Counter({name: 0 for name in found})
    served.update(name for name in worn if name in served)

    def liking(ranking: Dressed, name: str) -> str:
        """Any order, but always the same: each ranking has its own."""
        return hashlib.md5(f"{ranking.playlist_id}.{name}".encode(), usedforsecurity=False).hexdigest()

    def alike(i: int, name: str) -> tuple[bool, bool]:
        """Whether its neighbours wear it, then those in the row above or below, three to a row."""
        near = [worn[j] if 0 <= j < len(worn) else None for j in (i - 1, i + 1, i - 3, i + 3, i - 2, i + 2)]
        return name in near[:2], name in near[2:]

    def least_served(i: int) -> str:
        return min(found, key=lambda name: (served[name], *alike(i, name), liking(rankings[i], name)))

    def fill(places: list[int]) -> None:
        for i in places:
            if worn[i] is None:
                worn[i] = least_served(i)
                served[worn[i]] += 1

    records = [i for i, r in enumerate(rankings) if r.has_record]
    fill(records)
    while places := [i for i in records if not rankings[i].own and served[worn[i]] - min(served.values()) > 1]:
        last = max(places, key=lambda i: (served[worn[i]], i))
        served[worn[last]] -= 1
        worn[last] = least_served(last)
        served[worn[last]] += 1
    fill([i for i, r in enumerate(rankings) if not r.has_record])
    # One with its own skin has another ready, for when that choice is taken back.
    return {
        r.playlist_id: name if not r.own else r.given if r.given in found else least_served(i)
        for i, (r, name) in enumerate(zip(rankings, worn, strict=True))
    }
