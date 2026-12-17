"""How each skin of the records is earned. What they look like: frontend/src/lib/trophies, by the same names."""

from collections.abc import Callable
from dataclasses import dataclass

# The one everybody has, and the only one that is not earned.
CLASSIC = "classic"


@dataclass(frozen=True)
class Feats:
    """What someone has done so far. A better record counts in the lower ones too."""

    duels: int = 0
    gold: int = 0
    platinum: int = 0
    diamond: int = 0
    # Among the gold records:
    playlists: int = 0
    shared: int = 0
    artists: int = 0
    # Of the artist with the most.
    same_artist: int = 0
    decades: int = 0
    most_tracks: int = 0
    friends: int = 0
    has_final: bool = False


@dataclass(frozen=True)
class Skin:
    how: str
    is_earned: Callable[[Feats], bool]


# In the order of the collection, roughly from the easiest to the rarest.
SKINS: dict[str, Skin] = {
    "neon": Skin("Play 50 duels", lambda f: f.duels >= 50),
    "paper": Skin("Earn a gold record", lambda f: f.gold >= 1),
    "heart": Skin("Make a friend", lambda f: f.friends >= 1),
    "coin": Skin("Earn 3 gold records", lambda f: f.gold >= 3),
    "cassette": Skin("Earn gold on a playlist", lambda f: f.playlists >= 1),
    "butterfly": Skin("Earn gold with someone else", lambda f: f.shared >= 1),
    "dahlia": Skin("Play 250 duels", lambda f: f.duels >= 250),
    "ghost": Skin("Earn gold on 20 tracks or more", lambda f: f.most_tracks >= 20),
    "turntable": Skin("Earn 5 gold records", lambda f: f.gold >= 5),
    "glass": Skin("Earn a platinum record", lambda f: f.platinum >= 1),
    "cat": Skin("Earn gold with 5 artists", lambda f: f.artists >= 5),
    "tarot": Skin("Finish your final", lambda f: f.has_final),
    "ticket": Skin("Earn gold on 3 albums by one artist", lambda f: f.same_artist >= 3),
    "disco": Skin("Play 500 duels", lambda f: f.duels >= 500),
    "gem": Skin("Earn a diamond record", lambda f: f.diamond >= 1),
    "crown": Skin("Earn 10 gold records", lambda f: f.gold >= 10),
    "origami": Skin("Earn 3 platinum records", lambda f: f.platinum >= 3),
    "patch": Skin("Earn gold in 4 decades", lambda f: f.decades >= 4),
    "owl": Skin("Earn gold with 10 artists", lambda f: f.artists >= 10),
    "wave": Skin("Play 1,000 duels", lambda f: f.duels >= 1000),
    "seal": Skin("Earn 5 platinum records", lambda f: f.platinum >= 5),
    "saturn": Skin("Earn 3 diamond records", lambda f: f.diamond >= 3),
    "bauhaus": Skin("Earn 20 gold records", lambda f: f.gold >= 20),
    "rosette": Skin("Earn 10 platinum records", lambda f: f.platinum >= 10),
    "chrome": Skin("Play 2,500 duels", lambda f: f.duels >= 2500),
    "cup": Skin("Earn 30 gold records", lambda f: f.gold >= 30),
    "eclipse": Skin("Earn 5 diamond records", lambda f: f.diamond >= 5),
    "holo": Skin("Play 5,000 duels", lambda f: f.duels >= 5000),
    "look": Skin("Earn 10 diamond records", lambda f: f.diamond >= 10),
}


def earned(feats: Feats) -> list[str]:
    return [name for name, skin in SKINS.items() if skin.is_earned(feats)]
