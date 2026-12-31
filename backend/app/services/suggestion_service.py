"""What to rank next: which of one's untouched albums, and which new ones. The rules are in docs/pages.md."""

from __future__ import annotations

import math
import re
import threading
import time
from collections import Counter, defaultdict
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from functools import cached_property
from typing import Any, Literal

from sqlalchemy import Row, func, or_, select
from sqlalchemy.orm import Session

from app.core.names import plain
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.track import Track
from app.schemas.social import UserSummary
from app.schemas.suggestions import (
    AlbumSuggestion,
    ArtistSuggestion,
    MixSummary,
    Reason,
    StartSuggestion,
    SuggestionsResponse,
)
from app.services.access import accessible_to, counted_for_everyone, ranked_by_friends
from app.services.deezer_service import DeezerService
from app.services.mix_service import MixService
from app.services.put_away_service import put_away
from app.services.taste_service import comparable_ratings

MAX_ALBUMS = 12
FRIENDS_SHOWN = 3
# Those who share the most albums are enough to tell what goes with them.
NEIGHBOURS = 200
# Among how many they are looked for, about. The most ranked albums would bring everyone, and say the least.
MOST_NEIGHBOURS_READ = 20_000
# The artists of the first tracks of a playlist count as loved, each one less than a whole album.
LOVED_SHARE = 0.25
LOVED_TRACK = 0.5

# One of the favourite artists, another each day.
ARTISTS_IN_TURN = 3
# Who Deezer names on a compilation: nobody's favourite artist.
NOBODY = {"various artists", "multi-interpretes", "unknown artist"}
# The albums of an artist hardly change, and the quota of Deezer is shared by everyone.
ARTIST_CACHE_SECONDS = 12 * 60 * 60
ARTISTS_CACHED = 500
ARTIST_SEARCH = 50

_albums_of: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_lock = threading.Lock()


@dataclass(frozen=True)
class Taste:
    """What someone ranks. Artists are `plain`."""

    albums: Collection[int] = ()
    artists: Mapping[str, float] = field(default_factory=dict)
    # The albums of each person who has some in common.
    neighbours: Sequence[Collection[int]] = ()

    @cached_property
    def closeness(self) -> Mapping[int, float]:
        """Of each album they rank: how many people rank it along with one's own, and how alike they are. In one pass
        over the neighbours: thousands of albums are compared."""
        mine = set(self.albums)
        closeness: dict[int, float] = defaultdict(float)
        for theirs in self.neighbours:
            nb_common = len(mine.intersection(theirs))
            for album_id in theirs:
                # An album says nothing of itself.
                is_mine = album_id in mine
                if nb_common > is_mine:
                    # Someone who ranks everything says little.
                    closeness[album_id] += (nb_common - is_mine) / math.sqrt((len(mine) - is_mine) * len(theirs))
        return closeness

    def closest_to(self, album_id: int) -> int | None:
        """Which of one's albums the same people rank most."""
        links = Counter(
            other
            for theirs in self.neighbours
            if album_id in theirs
            for other in theirs
            if other in self.albums and other != album_id
        )
        return min(links, key=lambda i: (-links[i], i), default=None)


@dataclass(frozen=True)
class Score:
    total: float
    reason: Literal["friends", "artist", "taste"] | None


def score_album(album_id: int, artist: str, taste: Taste, *, nb_friends: int = 0, nb_people: int = 0) -> Score:
    """How much someone should like to rank an album, and why. Each reason grows less and less, so that none hides the
    others: a friend is worth more than an artist, then than people who rank the same albums."""
    closeness = taste.closeness.get(album_id, 0.0)
    affinity = taste.artists.get(artist, 0.0)
    parts = {
        "friends": 3 * (1 - 0.5**nb_friends),
        "artist": 2 * affinity / (1 + affinity),
        "taste": 1.5 * closeness / (0.5 + closeness),
    }
    reason = max(parts, key=lambda name: parts[name])
    return Score(
        total=sum(parts.values()) + 0.1 * math.log1p(nb_people),
        reason=reason if parts[reason] > 0 else None,
    )


def same_album(title: str, artist: str) -> tuple[str, str]:
    """The same for the editions of one album, which Deezer tells apart: "Blonde", "Blonde (Deluxe)"."""
    short = re.sub(r"\s*[(\[].*|\s+-\s.*", "", title).strip()
    return plain(short or title), plain(artist)


def artist_of_the_day(artists: Mapping[str, float], day: date) -> str | None:
    best = sorted((a for a in artists if a not in NOBODY), key=lambda a: (-artists[a], a))[:ARTISTS_IN_TURN]
    return best[day.toordinal() % len(best)] if best else None


class SuggestionService:
    def suggest(self, db: Session, *, viewer: AppUser) -> SuggestionsResponse:
        """From what is ranked here only: Deezer is not asked."""
        music = self._music(db, viewer)
        mine = {p.album_id: p for p in music if p.album_id is not None}
        # An untouched album says little of one's taste; it has to do for someone who has nothing else.
        played = [p for p in mine.values() if p.nb_comparisons] or list(mine.values())
        artists, _ = self._artists(db, music)
        taste = Taste({p.album_id for p in played}, artists, self._neighbours(db, viewer, played))

        friends: dict[int, list[int]] = defaultdict(list)
        for album_id, user_id in db.execute(
            select(Playlist.album_id, Playlist.user_id)
            .where(Playlist.album_id.is_not(None), ranked_by_friends(viewer))
            .order_by(Playlist.nb_comparisons.desc(), Playlist.playlist_id)
        ):
            friends[album_id].append(user_id)

        def scored(album_id: int, artist: str, nb_people: int) -> Score:
            return score_album(album_id, artist, taste, nb_friends=len(friends.get(album_id, ())), nb_people=nb_people)

        untouched = [
            (p, scored(p.album_id, plain(p.artist or ""), p.album.nb_people))
            for p in mine.values()
            if not p.nb_comparisons and not p.is_archived
        ]
        away = {
            album_id: (title, artist)
            for album_id, title, artist in db.execute(
                select(Album.album_id, Album.title, Album.artist).where(
                    Album.album_id.in_(put_away(viewer.user_id, "album"))
                )
            )
        }
        candidates = self._candidates(db, taste, friends=friends, left_out=mine.keys() | away.keys())
        scores = {a.album_id: scored(a.album_id, a.plain_artist, a.nb_people) for a in candidates}
        owned = {same_album(p.title, p.artist or "") for p in mine.values()}
        # Another edition would be the same suggestion.
        owned |= {same_album(title, artist) for title, artist in away.values()}
        best = []
        for album in sorted(candidates, key=lambda a: (-scores[a.album_id].total, a.album_id)):
            if len(best) == MAX_ALBUMS:
                break
            if same_album(album.title, album.artist) not in owned:
                best.append(album)

        shown = [(p.album_id, score) for p, score in untouched] + [(a.album_id, scores[a.album_id]) for a in best]
        faces = {i for album_id, s in shown if s.reason == "friends" for i in friends[album_id][:FRIENDS_SHOWN]}
        people = {
            u.user_id: UserSummary.model_validate(u)
            for u in db.scalars(select(AppUser).where(AppUser.user_id.in_(faces)))
        }

        def reason(score: Score, album_id: int) -> Reason | None:
            if score.reason is None:
                return None
            fans = friends.get(album_id, []) if score.reason == "friends" else []
            because = taste.closest_to(album_id) if score.reason == "taste" else None
            return Reason(
                kind=score.reason,
                title=mine[because].title if because is not None else None,
                friends=[people[i] for i in fans[:FRIENDS_SHOWN]],
                nb_friends=len(fans),
            )

        mixes = MixService.load(db, user_id=viewer.user_id).shown
        return SuggestionsResponse(
            mixes=[MixSummary(kind=kind, playlist_ids=ids) for kind, ids in mixes.items()],
            to_start=[
                StartSuggestion(playlist_id=p.playlist_id, reason=reason(score, p.album_id))
                for p, score in sorted(untouched, key=lambda found: (-found[1].total, -found[0].playlist_id))
            ],
            albums=[
                AlbumSuggestion(
                    album_id=a.album_id,
                    title=a.title,
                    artist=a.artist,
                    picture_med=a.cover_med,
                    picture_big=a.cover_big,
                    nb_people=a.nb_people,
                    nb_friends=len(friends.get(a.album_id, ())),
                    reason=reason(scores[a.album_id], a.album_id),
                )
                for a in best
            ],
        )

    def more_from_an_artist(self, db: Session, *, viewer: AppUser, deezer: DeezerService) -> ArtistSuggestion | None:
        """Albums that someone does not have yet, by an artist they rank a lot. None when there is nothing to show."""
        music = self._music(db, viewer)
        artists, names = self._artists(db, music)
        artist = artist_of_the_day(artists, datetime.now(UTC).date())
        if artist is None:
            return None
        owned = {same_album(p.title, p.artist or "") for p in music if p.album_id is not None}
        away = set(db.scalars(put_away(viewer.user_id, "album")))
        db.commit()  # gives the connection back while Deezer answers
        found = self._albums_of(names[artist], deezer)
        owned |= {same_album(str(a.get("title") or ""), names[artist]) for a in found if a["id"] in away}
        albums: dict[tuple[str, str], dict[str, Any]] = {}
        for a in found:
            key = same_album(str(a.get("title") or ""), names[artist])
            if key not in owned and key not in albums:
                albums[key] = a
        if not albums:
            return None
        shown = list(albums.values())[:MAX_ALBUMS]
        friends = self._friends_who_rank(db, viewer, [a["id"] for a in shown])
        return ArtistSuggestion(
            artist=names[artist],
            albums=[
                AlbumSuggestion(
                    album_id=a["id"],
                    title=str(a.get("title") or "Untitled"),
                    artist=names[artist],
                    picture_med=a.get("cover_medium"),
                    picture_big=a.get("cover_big"),
                    nb_people=0,
                    nb_friends=len(fans := friends.get(a["id"], [])),
                    reason=Reason(kind="friends", friends=fans[:FRIENDS_SHOWN], nb_friends=len(fans)) if fans else None,
                )
                for a in shown
            ],
        )

    @staticmethod
    def _friends_who_rank(db: Session, viewer: AppUser, album_ids: list[int]) -> dict[int, list[UserSummary]]:
        """Of each album, those who played it most first."""
        friends: dict[int, list[UserSummary]] = defaultdict(list)
        for album_id, friend in db.execute(
            select(Playlist.album_id, AppUser)
            .join(AppUser, AppUser.user_id == Playlist.user_id)
            .where(Playlist.album_id.in_(album_ids), ranked_by_friends(viewer))
            .order_by(Playlist.nb_comparisons.desc(), Playlist.playlist_id)
        ):
            friends[album_id].append(UserSummary.model_validate(friend))
        return friends

    @staticmethod
    def _candidates(
        db: Session, taste: Taste, *, friends: Collection[int], left_out: Collection[int]
    ) -> Sequence[Row[tuple[int, str, str, str, str | None, str | None, int]]]:
        """The albums that have a reason to be shown, and the most ranked ones for those who have too few of them. As in
        the search, an album that is only in hidden rankings must not show."""
        columns = select(
            Album.album_id,
            Album.title,
            Album.artist,
            Album.plain_artist,
            Album.cover_med,
            Album.cover_big,
            Album.nb_people,
        ).where(Album.album_id.not_in(left_out))
        counted = Album.nb_people > 0
        near = or_(Album.album_id.in_(taste.closeness), Album.plain_artist.in_(taste.artists))
        # Some of them are other editions of one's own albums, left out later.
        popular = columns.where(counted).order_by(Album.nb_people.desc(), Album.album_id)
        rows = [
            *db.execute(columns.where(Album.album_id.in_(friends))),
            *db.execute(columns.where(counted, near)),
            *db.execute(popular.limit(MAX_ALBUMS + 2 * len(left_out))),
        ]
        return list({row.album_id: row for row in rows}.values())

    @staticmethod
    def _music(db: Session, viewer: AppUser) -> list[Playlist]:
        return list(db.scalars(select(Playlist).where(accessible_to(viewer.user_id))))

    @staticmethod
    def _artists(db: Session, music: list[Playlist]) -> tuple[dict[str, float], dict[str, str]]:
        """How much each artist counts, by plain name, and how each one is written."""
        weights: dict[str, float] = defaultdict(float)
        names: dict[str, str] = {}
        for p in music:
            if p.artist and p.nb_comparisons:
                names.setdefault(plain(p.artist), p.artist)
                weights[plain(p.artist)] += 1 + p.placement_progress
        ratings = comparable_ratings(db, [p.playlist_id for p in music if p.album_id is None and p.nb_comparisons])
        loved = [track_id for r in ratings.values() for track_id in list(r)[: math.ceil(len(r) * LOVED_SHARE)]]
        for artist in db.scalars(select(Track.artist).where(Track.track_id.in_(loved))) if loved else ():
            names.setdefault(plain(artist), artist)
            weights[plain(artist)] += LOVED_TRACK
        return dict(weights), names

    @staticmethod
    def _neighbours(db: Session, viewer: AppUser, played: list[Playlist]) -> list[set[int]]:
        """What the people who rank the same albums rank, in public: no more than the search shows."""
        # The rarest ones first: they say more, and only a few people have to be read.
        rarest, nb_read = [], 0
        for playlist in sorted(played, key=lambda p: (p.album.nb_people, p.album_id)):
            if rarest and nb_read + playlist.album.nb_people > MOST_NEIGHBOURS_READ:
                break
            rarest.append(playlist.album_id)
            nb_read += playlist.album.nb_people
        others = counted_for_everyone() & (Playlist.user_id != viewer.user_id)
        found = (
            select(Playlist.user_id).where(others, Playlist.album_id.in_(rarest)).limit(MOST_NEIGHBOURS_READ).subquery()
        )
        in_common = (
            select(found.c.user_id)
            .group_by(found.c.user_id)
            .order_by(func.count().desc(), found.c.user_id)
            .limit(NEIGHBOURS)
        )
        albums: dict[int, set[int]] = defaultdict(set)
        for user_id, album_id in db.execute(
            select(Playlist.user_id, Playlist.album_id).where(others, Playlist.user_id.in_(in_common))
        ):
            albums[user_id].add(album_id)
        return list(albums.values())

    @staticmethod
    def _albums_of(artist: str, deezer: DeezerService) -> list[dict[str, Any]]:
        """Best known first. Neither singles, nor someone else with a longer name."""
        key = plain(artist)
        with _lock:
            hit = _albums_of.get(key)
        if hit and time.monotonic() - hit[0] < ARTIST_CACHE_SECONDS:
            return hit[1]
        found = [
            a
            for a in deezer.search_albums(artist, limit=ARTIST_SEARCH)
            if isinstance(a.get("id"), int)
            and a.get("record_type") == "album"
            and int(a.get("nb_tracks") or 0) >= 2
            and plain(str((a.get("artist") or {}).get("name") or "")) == key
        ]
        with _lock:
            while len(_albums_of) >= ARTISTS_CACHED:
                del _albums_of[next(iter(_albums_of))]
            _albums_of[key] = (time.monotonic(), found)
        return found
