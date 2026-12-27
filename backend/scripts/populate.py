"""Fills a development database with made-up people, to see what only shows in a crowd: the map of tastes, and the
admin pages.

    python -m scripts.populate --people 1500
    python -m scripts.populate --remove

They have names, rankings, tastes, days when they came, countries and devices, but no duels. Their albums come from
Deezer once, those of the first page: about a minute. Only with TEST_MODE, so never in production.
"""

from __future__ import annotations

import argparse
import random
import time
from collections import Counter
from datetime import UTC, datetime, timedelta

import numpy as np
from sqlalchemy import delete, insert, select, update

from app.core.config import get_settings
from app.core.usernames import FIRST_WORDS, SECOND_WORDS
from app.db.session import SessionLocal
from app.models import Activity, Album, AppUser, Origin, Playlist, PlaylistTrack, Track
from app.services import figures_service
from app.services.catalog_service import ImportIssues, get_album
from app.services.deezer_service import DeezerService
from app.services.taste_space_service import TasteSpaceService
from app.services.user_service import delete_users

EMAIL = "sim-{}@test.invalid"
# As in frontend/src/lib/first-albums.ts, by style.
ALBUMS = {
    "rock": (
        6899610,
        1262014,
        12114240,
        6237061,
        12047952,
        1007321681,
        536294,
        9410100,
        14880659,
        226762,
        12047960,
        90875,
        153406392,
        11591214,
        11205422,
        256250622,
        66644212,
        12114248,
        1434890,
        92118,
        101618,
        637615,
        8015598,
        340878,
        11336428,
        623320871,
        226696942,
        664052151,
        6856704,
    ),
    "pop": (
        586786102,
        96126,
        182811182,
        504180521,
        100323,
        319924157,
        631839161,
        231552772,
        107878672,
        42886601,
        5814031,
        829966251,
        1002561451,
        1503261,
        15478674,
        91598612,
        932772571,
        80554,
        488063815,
        162683632,
        722147851,
        177111982,
    ),
    "rap": (
        97140952,
        6639397,
        103248,
        69804312,
        86994002,
        673968231,
        13606387,
        1622724,
        9896728,
        271489,
        662648981,
        7654077,
        69352202,
        469682765,
        125748,
        707965,
        262791492,
        122366,
    ),
    "french rap": (
        49458742,
        116180752,
        14720858,
        40687031,
        850246932,
        91095382,
        7295343,
        11839652,
        270762122,
        14038232,
        761473501,
        10565677,
        78191942,
        242115042,
        329200907,
        99217,
        648038501,
    ),
    "pop soul": (
        746059,
        137217782,
        823933891,
        927507111,
        945900541,
        12279700,
        587849692,
        14581500,
        14652356,
        94528282,
        565889181,
        121439,
        104188,
        705649321,
    ),
    "french pop": (
        6851659,
        71730882,
        491150265,
        77129912,
        277015082,
        228610222,
        761201231,
        1207534,
        92471,
        400388367,
        239068,
    ),
    "latin": (
        693008911,
        316164367,
        408659277,
        888988962,
        302867697,
        136387572,
        668910861,
        457947395,
        7441191,
    ),
    "electronic french": (
        6575789,
        302127,
        940424,
        526138472,
        302924,
        6358418,
        902083632,
        301775,
    ),
    "soul": (
        217795,
        383703577,
        104660202,
        184480112,
        1135038371,
        42724001,
        212837,
        596953982,
    ),
    "electronic": (
        301773,
        6893935,
        109301,
        13082674,
        84946302,
        356437407,
        635823711,
    ),
    "french": (
        7079919,
        472854,
        22233631,
        74922,
        6434017,
    ),
    "pop rock": (
        299821,
        11443410,
        10236282,
        1208585,
    ),
    "french rock": (
        99167,
        109347,
        109430,
    ),
    "latin pop": (
        851013072,
        1401302,
    ),
    "other": (
        68685711,
        1441464,
    ),
    "rap rock": (
        301752,
        502723,
    ),
    "electronic rock": (
        10709540,
        6709168,
    ),
    "pop rap": (
        110040592,
        238876612,
    ),
    "electronic soul": (340077257,),
    "electronic pop": (597350882,),
    "french latin": (7034647,),
    "rap soul": (47131362,),
    "latin rock": (7040992,),
    "latin rap": (300182,),
}
# How many people each style speaks to most, against the others.
CROWDS = {"pop": 10, "rap": 8, "french": 6, "rock": 5, "soul": 3, "electronic": 2, "latin": 2, "other": 0.6}
# Directions of the hidden space where tastes are drawn, and how far apart people of the same style are.
HIDDEN, VARIETY = 10, 0.25
# Since when they have been coming, in days.
PAST = 120
# How many have each, against the others.
COUNTRIES = {"FR": 60, "BE": 9, "CH": 6, "CA": 5, "US": 4, "GB": 3, "MA": 3, "ES": 2, "DE": 2, "IT": 1, "JP": 1, "": 1}
DEVICES = {
    ("app", "iPhone19,2"): 9,
    ("app", "iPhone19,3"): 4,
    ("app", "iPhone19,7"): 2,
    ("app", "iPhone19,4"): 3,
    ("app", "iPhone18,3"): 10,
    ("app", "iPhone18,1"): 7,
    ("app", "iPhone17,3"): 8,
    ("app", "iPhone17,5"): 4,
    ("app", "iPhone15,4"): 6,
    ("app", "iPhone14,5"): 5,
    ("app", "iPhone12,8"): 2,
    ("app", "iPhone20,1"): 1,
    ("site", "iPhone"): 12,
    ("site", "iPad"): 1,
    ("site", "Android"): 11,
    ("site", "Android SM-S911B"): 1,
    ("site", "Android Pixel 9"): 1,
    ("site", "Windows"): 9,
    ("site", "Mac"): 8,
    ("site", "Linux"): 1,
}


def fetch_albums(db) -> None:
    for album_id in (i for ids in ALBUMS.values() for i in ids):
        if not db.get(Album, album_id):
            try:
                get_album(db, album_id, deezer=DeezerService(), issues=ImportIssues())
            except Exception as exc:  # one album less changes nothing
                print(f"Album {album_id} left out: {exc}")
            db.commit()
            time.sleep(0.3)  # the quota is shared with the app


def add_origins(db, days_of: dict[int, list], rng: np.random.Generator) -> None:
    """The country and the device of each person, on the days when they came."""

    def draw(weights: dict):
        return list(weights)[rng.choice(len(weights), p=np.array(list(weights.values())) / sum(weights.values()))]

    counts: Counter[tuple] = Counter()
    for days in days_of.values():
        for origin in (("country", draw(COUNTRIES)), draw(DEVICES)):
            counts.update((day, *origin) for day in days)
    rows = [{"day": day, "kind": kind, "name": name, "people": n} for (day, kind, name), n in counts.items()]
    db.execute(insert(Origin), rows)


def populate(db, nb_people: int, seed: int = 0) -> None:
    rng = np.random.default_rng(seed)
    centres = {style: v / np.linalg.norm(v) for style in CROWDS for v in [rng.normal(size=HIDDEN)]}
    tracks: dict[int, list[int]] = {}
    for album_id, track_id in db.execute(
        select(Track.album_id, Track.track_id).where(Track.album_id.is_not(None)).order_by(Track.album_position)
    ):
        tracks.setdefault(album_id, []).append(track_id)
    artists = dict(db.execute(select(Album.album_id, Album.artist)).all())
    lean = {artist: 0.3 * rng.normal(size=HIDDEN) for artist in sorted(set(artists.values()))}
    albums = [(i, styles.split()) for styles, ids in ALBUMS.items() for i in ids if 5 <= len(tracks.get(i, ())) <= 40]
    where = np.array([np.mean([centres[s] for s in styles], 0) + lean[artists[i]] for i, styles in albums])
    fame = -0.6 * np.log(rng.permutation(len(albums)) + 1)
    songs = {t: where[n] + 0.5 * rng.normal(size=HIDDEN) for n, (i, _) in enumerate(albums) for t in tracks[i]}
    quality = {t: 0.5 * rng.normal() for t in songs}

    names = [f"{a} {b}" for a in FIRST_WORDS for b in SECOND_WORDS]
    random.Random(seed).shuffle(names)
    now = datetime.now(UTC)
    # More and more of them: half came in the last third.
    joined = [now - timedelta(days=PAST * (1 - rng.uniform() ** 0.6)) for _ in range(nb_people)]
    ids = db.scalars(
        insert(AppUser).returning(AppUser.user_id, sort_by_parameter_order=True),
        [
            {
                "username": names[n % len(names)],
                "email": EMAIL.format(n),
                "password_hash": "!",
                "created_at": joined[n],
                "joined_on": joined[n].date(),
            }
            for n in range(nb_people)
        ],
    ).all()
    came = []
    for user_id, start in zip(ids, joined, strict=True):
        # Some stay, most come less and less.
        habit, fades = rng.beta(1, 2.5), rng.exponential(25)
        for n in range((now - start).days + 1):
            day = (start + timedelta(days=n)).date()
            if n == 0 or rng.uniform() < habit * np.exp(-n / fades) * (1.4 if day.weekday() >= 5 else 1):
                came.append({"user_id": user_id, "day": day, "nb_duels": int(rng.lognormal(2.6, 1)) - 2})
    days_of: dict[int, list] = {}
    for row in came:
        days_of.setdefault(row["user_id"], []).append(row["day"])
    # Another source of chance: the tastes drawn below stay those of before.
    add_origins(db, days_of, np.random.default_rng(seed + 1))
    for row in came:
        row["nb_duels"] = max(row["nb_duels"], 0)
    for start in range(0, len(came), 5000):
        db.execute(insert(Activity), came[start : start + 5000])
    style_names, crowds = list(CROWDS), np.array(list(CROWDS.values()))
    rankings, opinions = [], []
    for user_id, start in zip(ids, joined, strict=True):
        first, second = rng.choice(style_names, 2, p=crowds / crowds.sum())
        taste = centres[first] + rng.uniform(0, 0.6) * centres[second] + VARIETY * rng.normal(size=HIDDEN)
        taste /= np.linalg.norm(taste)
        wish = 4 * where @ taste + fame + rng.gumbel(size=len(albums))
        for n in np.argsort(-wish)[: int(np.clip(rng.lognormal(1.5, 0.6), 1, 25))]:
            album_id = albums[n][0]
            loves = np.array([2 * songs[t] @ taste + quality[t] + 0.8 * rng.normal() for t in tracks[album_id]])
            loves = (loves - loves.mean()) / max(float(loves.std()), 0.1)
            rounds = int(rng.integers(3, 12))
            doubt = 300 / (1 + rounds / 2) ** 0.5
            ratings = 800 + 260 * loves + doubt * 0.8 * rng.normal(size=len(loves))
            rankings.append(
                {
                    "user_id": user_id,
                    "album_id": album_id,
                    "nb_tracks": len(loves),
                    "duration_sec": 0,
                    "created_at": start + rng.uniform() ** 3 * (now - start),
                }
            )
            opinions.append((tracks[album_id], ratings.tolist(), doubt, rounds))
    playlists = db.scalars(insert(Playlist).returning(Playlist.playlist_id, sort_by_parameter_order=True), rankings)
    rows = [
        {
            "playlist_id": playlist_id,
            "track_id": track_id,
            "position": position,
            "elo_rating": rating,
            "doubt": doubt,
            "matches_played": rounds,
            "draws": rounds,
        }
        for playlist_id, (album, ratings, doubt, rounds) in zip(playlists.all(), opinions, strict=True)
        for position, (track_id, rating) in enumerate(zip(album, ratings, strict=True), start=1)
    ]
    for start in range(0, len(rows), 5000):
        db.execute(insert(PlaylistTrack), rows[start : start + 5000])
    figures_service.tracks_changed(db, Playlist.user_id.in_(ids))
    db.commit()


def remove(db) -> int:
    ids = db.scalars(select(AppUser.user_id).where(AppUser.email.like(EMAIL.format("%")))).all()
    # As if they had never come: the past of the admin pages would keep what they did.
    db.execute(delete(Activity).where(Activity.user_id.in_(ids)))
    db.execute(update(AppUser).where(AppUser.user_id.in_(ids)).values(joined_on=None))
    # These totals do not say whose they are: all of them go.
    db.execute(delete(Origin))
    for start in range(0, len(ids), 500):
        delete_users(db, ids[start : start + 500])
    db.commit()
    return len(ids)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--people", type=int, default=1500)
    parser.add_argument("--remove", action="store_true", help="only take away those made before")
    args = parser.parse_args()
    if not get_settings().test_mode:
        parser.error("set TEST_MODE=true: this is for a development database only")
    with SessionLocal() as db:
        print(f"{remove(db)} people removed")
        if not args.remove:
            fetch_albums(db)
            populate(db, args.people)
            print(f"{args.people} people added")
        started = time.perf_counter()
        space = TasteSpaceService().learn(db)
        print(f"Tastes learned in {time.perf_counter() - started:.1f} s" if space else "Too few people for a map")


if __name__ == "__main__":
    main()
