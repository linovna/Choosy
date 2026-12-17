"""How each skin of the records is earned. What they look like: frontend/src/lib/trophies, by the same names."""

from collections.abc import Callable
from dataclasses import dataclass

# The one everybody has, and the only one that is not earned.
CLASSIC = "classic"
# An album that came out before this year is an old one.
OLD = 1990
# Wins that a track needs, without a loss, to be unbeaten.
UNBEATEN = 15
# How far below the other a song has to be, in points, for its win to be an upset.
UPSET = 300
# Minutes from which a song is a long one.
LONG = 8


@dataclass(frozen=True)
class Feats:
    """What someone has done so far. A better record counts in the lower ones too."""

    duels: int = 0
    # The most in one day, and on one album or playlist.
    duels_in_a_day: int = 0
    duels_on_one: int = 0
    undecided: int = 0
    much_better: int = 0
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
    # Albums that came out the same year.
    same_year: int = 0
    has_old: bool = False
    has_long_song: bool = False
    # The last song of an album is the first of its ranking.
    has_last_first: bool = False
    # No song of it without a win.
    has_all_winners: bool = False
    # The first song of a friend too, on the same album or playlist.
    has_shared_favourite: bool = False
    # The most people who rank something with them.
    partners: int = 0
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


# In the order of the collection, roughly from the easiest to the rarest. The feat goes with the drawing when it can.
SKINS: dict[str, Skin] = {
    "neon": Skin("Play 50 duels", lambda f: f.duels >= 50),
    "doughnut": Skin("Earn a gold record", lambda f: f.gold >= 1),
    "heart": Skin("Make a friend", lambda f: f.friends >= 1),
    "coder": Skin("Connect your Deezer profile", lambda f: f.has_deezer),
    "bauhaus": Skin("Design your own avatar", lambda f: f.has_own_avatar),
    "cassette": Skin("Give an album or a playlist a cover of your choice", lambda f: f.has_own_cover),
    "coin": Skin("Answer “Can't choose” 10 times", lambda f: f.undecided >= 10),
    "foil": Skin("Create a link to compare a ranking", lambda f: f.has_invited),
    "owl": Skin("Play between 2 and 6 in the morning", lambda f: f.played_at_night),
    "snake": Skin("Earn gold on an album whose last song comes first", lambda f: f.has_last_first),
    "cherries": Skin("Earn gold with someone else", lambda f: f.shared >= 1),
    "dahlia": Skin("Earn gold on an album where every song wins a duel", lambda f: f.has_all_winners),
    "hamster": Skin("Play 100 duels on one album or playlist", lambda f: f.duels_on_one >= 100),
    "wave": Skin("Answer “Much better” 100 times", lambda f: f.much_better >= 100),
    "flame": Skin("Play 100 duels in a day", lambda f: f.duels_in_a_day >= 100),
    "ghost": Skin("Earn gold on 20 tracks or more", lambda f: f.most_tracks >= 20),
    "eclipse": Skin(f"Have a song beat one rated {UPSET} points higher", lambda f: f.has_upset),
    "turntable": Skin(f"Earn gold on an album from before {OLD}", lambda f: f.has_old),
    "crown": Skin(f"Have a song win {UNBEATEN} duels without losing one", lambda f: f.has_unbeaten),
    "melting": Skin(f"Earn gold with a song longer than {LONG} minutes", lambda f: f.has_long_song),
    "glass": Skin("Earn a platinum record", lambda f: f.platinum >= 1),
    "cat": Skin("Earn gold with 5 artists", lambda f: f.artists >= 5),
    "tarot": Skin("Have the same favourite as a friend on a gold record", lambda f: f.has_shared_favourite),
    "jellyfish": Skin("Make 5 friends", lambda f: f.friends >= 5),
    "cup": Skin("Finish your final", lambda f: f.has_final),
    "disco": Skin("Rank something with 3 other people", lambda f: f.partners >= 3),
    "globe": Skin("Earn gold on 3 albums of the same year", lambda f: f.same_year >= 3),
    "ticket": Skin("Earn gold on 3 albums by one artist", lambda f: f.same_artist >= 3),
    "gem": Skin("Earn a diamond record", lambda f: f.diamond >= 1),
    "pick": Skin("Earn gold in 4 decades", lambda f: f.decades >= 4),
    "rosette": Skin("Earn gold on 10 hours of music in all", lambda f: f.hours >= 10),
    # As many as the cranes to fold for a wish.
    "origami": Skin("Play 1,000 duels", lambda f: f.duels >= 1000),
    "saturn": Skin("Earn 3 diamond records", lambda f: f.diamond >= 3),
    "endless": Skin("Play 2,500 duels", lambda f: f.duels >= 2500),
    "holo": Skin("Play 5,000 duels", lambda f: f.duels >= 5000),
    "look": Skin("Earn 10 diamond records", lambda f: f.diamond >= 10),
}


def earned(feats: Feats) -> list[str]:
    return [name for name, skin in SKINS.items() if skin.is_earned(feats)]
