"""What to rank next: which of one's untouched albums, and which new ones. The rules are in docs/pages.md."""

from __future__ import annotations

import math
import re
import threading
import time
from collections import Counter, defaultdict
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from typing import Any, Literal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.names import plain
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.track import Track
from app.schemas.albums import AlbumPublic
from app.schemas.social import UserSummary
from app.schemas.suggestions import AlbumSuggestion, ArtistSuggestion, Reason, StartSuggestion, SuggestionsResponse
from app.services.deezer_service import DeezerService
from app.services.playlist_service import accessible_to, counted_for_everyone, ranked_by_friends
from app.services.taste_service import comparable_ratings

MAX_ALBUMS = 12
FRIENDS_SHOWN = 3
# Those who share the most albums are enough to tell what goes with them.
NEIGHBOURS = 200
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
    neighbours: Iterable[Collection[int]] = ()


@dataclass(frozen=True)
class Score:
    total: float
    reason: Literal["friends", "artist", "taste"] | None
    # For "taste": which of their albums is the closest.
    because: int | None = None


def score_album(album_id: int, artist: str, taste: Taste, *, nb_friends: int = 0, nb_people: int = 0) -> Score:
    """How much someone should like to rank an album, and why. Each reason grows less and less, so that none hides the
    others: a friend is worth more than an artist, then than people who rank the same albums."""
    closeness = 0.0
    links: Counter[int] = Counter()
    mine = set(taste.albums) - {album_id}
    for theirs in taste.neighbours:
        if album_id in theirs and (common := mine.intersection(theirs)):
            # Someone who ranks everything says little.
            closeness += len(common) / math.sqrt(len(mine) * len(theirs))
            links.update(common)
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
        because=min(links, key=lambda i: (-links[i], i)) if reason == "taste" and links else None,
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

        friends: dict[int, list[AppUser]] = defaultdict(list)
        for playlist in db.scalars(
            select(Playlist)
            .where(Playlist.album_id.is_not(None), ranked_by_friends(viewer))
            .order_by(Playlist.nb_comparisons.desc(), Playlist.playlist_id)
        ):
            friends[playlist.album_id].append(playlist.owner)
        # As in the search: an album that is only in hidden rankings must not show.
        people = Counter(db.scalars(select(Playlist.album_id).where(counted_for_everyone())))
        labels = {
            a.album_id: a
            for a in db.execute(
                select(Album.album_id, Album.title, Album.artist).where(
                    Album.album_id.in_({*people, *friends, *(p.album_id for p in played)})
                )
            )
        }

        def scored(album_id: int, artist: str) -> Score:
            return score_album(
                album_id,
                plain(artist),
                taste,
                nb_friends=len(friends.get(album_id, ())),
                nb_people=people[album_id],
            )

        def reason(score: Score, album_id: int) -> Reason | None:
            if score.reason is None:
                return None
            fans = friends.get(album_id, []) if score.reason == "friends" else []
            return Reason(
                kind=score.reason,
                title=labels[score.because].title if score.because is not None else None,
                friends=[UserSummary.model_validate(f) for f in fans[:FRIENDS_SHOWN]],
                nb_friends=len(fans),
            )

        untouched = [(p, scored(p.album_id, p.artist or "")) for p in mine.values() if not p.nb_comparisons]
        owned = {same_album(p.title, p.artist or "") for p in mine.values()}
        new = [
            (album_id, scored(album_id, labels[album_id].artist))
            for album_id in {*people, *friends}
            if album_id not in mine and same_album(labels[album_id].title, labels[album_id].artist) not in owned
        ]
        best = sorted(new, key=lambda found: (-found[1].total, found[0]))[:MAX_ALBUMS]
        albums = {a.album_id: a for a in db.scalars(select(Album).where(Album.album_id.in_([i for i, _ in best])))}
        return SuggestionsResponse(
            to_start=[
                StartSuggestion(playlist_id=p.playlist_id, reason=reason(score, p.album_id))
                for p, score in sorted(untouched, key=lambda found: (-found[1].total, -found[0].playlist_id))
            ],
            albums=[
                AlbumSuggestion(
                    album_id=album_id,
                    title=albums[album_id].title,
                    artist=albums[album_id].artist,
                    picture_med=albums[album_id].cover_med,
                    picture_big=albums[album_id].cover_big,
                    nb_people=people[album_id],
                    nb_friends=len(friends.get(album_id, ())),
                    reason=reason(score, album_id),
                )
                for album_id, score in best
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
        db.commit()  # gives the connection back while Deezer answers
        albums: dict[tuple[str, str], AlbumPublic] = {}
        for a in self._albums_of(names[artist], deezer):
            key = same_album(str(a.get("title") or ""), names[artist])
            if key not in owned and key not in albums:
                albums[key] = AlbumPublic(
                    album_id=a["id"],
                    title=str(a.get("title") or "Untitled"),
                    artist=names[artist],
                    picture_med=a.get("cover_medium"),
                    picture_big=a.get("cover_big"),
                    nb_people=0,
                    nb_friends=0,
                )
        return ArtistSuggestion(artist=names[artist], albums=list(albums.values())[:MAX_ALBUMS]) if albums else None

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
        others = counted_for_everyone() & (Playlist.user_id != viewer.user_id)
        in_common = (
            select(Playlist.user_id)
            .where(others, Playlist.album_id.in_([p.album_id for p in played]))
            .group_by(Playlist.user_id)
            .order_by(func.count().desc(), Playlist.user_id)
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
