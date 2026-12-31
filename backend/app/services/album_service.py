"""Albums as everyone ranks them: search, and common ratings."""

from __future__ import annotations

import math
import random
from collections.abc import Callable, Collection, Sequence
from datetime import UTC, date, datetime, timedelta
from itertools import zip_longest
from typing import Any

from sqlalchemy import func, or_, select, union_all
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.names import plain
from app.core.ranking import COMPARABLE_FROM
from app.models.album import Album
from app.models.album_ranking import AlbumRanking as SavedRanking
from app.models.app_user import AppUser
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.albums import AlbumPublic, AlbumRanking, AlbumTrackPublic, ArtistAlbum
from app.schemas.tracks import TrackPublic
from app.services.access import counted_for_everyone, ranked_by_friends
from app.services.catalog_service import ImportIssues, get_album
from app.services.common_ranking import CommonTrack, common_ranking_of_rows
from app.services.deezer_service import DeezerService
from app.services.put_away_service import put_away
from app.services.rating_service import TrackRating, count_favourites, tie_groups

MAX_RESULTS = 24
# Among those that Deezer finds for the name of an artist, to tell the one meant from those that look like it.
ARTISTS_COMPARED = 10
# What the page of the search shows before a word: a draw of those that many people rank, and of all the others.
MOST_RANKED = 200
DRAWN_AMONG_MOST_RANKED = 20
# Neighbours in the draw always come together: a few of them, in several places.
PLACES_DRAWN, DRAWN_AT_EACH = 5, 2
# Up to this many people, the common ranking of an album is computed at each visit: each can see what they change in it.
# Beyond, nobody could, and the last one computed is shown until it is this old.
COMPUTED_FOR_EACH_VISIT = 200
KEPT = timedelta(hours=1)
# Beyond, people drawn by lot stand for everyone: with so many, the ratings are already within a few points.
MOST_PEOPLE = 5000


class AlbumService:
    def search(self, db: Session, *, viewer: AppUser, text: str) -> list[AlbumPublic]:
        """
        The albums with every word in their title or artist, the most ranked first.
        Only those that someone ranks in public, or a friend: the others would reveal that a hidden ranking exists.
        """
        friends = self._friends(db, viewer)
        found = [
            or_(Album.plain_title.contains(word, autoescape=True), Album.plain_artist.contains(word, autoescape=True))
            for word in plain(text).split()
        ]
        of_friends = db.scalars(select(Album).where(Album.album_id.in_(friends), *found))
        others = db.scalars(
            select(Album)
            .where(Album.nb_people > 0, Album.album_id.not_in(friends), *found)
            .order_by(Album.nb_people.desc(), Album.plain_title, Album.album_id)
            .limit(MAX_RESULTS)
        )
        best = sorted(
            [*of_friends, *others],
            key=lambda a: (-a.nb_people, -friends.get(a.album_id, 0), a.plain_title, a.album_id),
        )
        return [self._public(a, friends) for a in best[:MAX_RESULTS]]

    def discover(self, db: Session, *, viewer: AppUser) -> list[AlbumPublic]:
        """
        Another draw each time, without what the viewer has or put away: mostly among the most ranked albums, those that
        more people rank coming more often, then among all that are here. An album can be here because someone only
        looked at it: showing it tells nothing of a hidden ranking.
        """
        theirs = select(Playlist.album_id).where(Playlist.user_id == viewer.user_id, Playlist.album_id.is_not(None))
        is_new = Album.album_id.not_in(theirs), Album.album_id.not_in(put_away(viewer.user_id, "album"))
        most_ranked = db.execute(
            select(Album.album_id, Album.nb_people)
            .where(Album.nb_people > 0, *is_new)
            .order_by(Album.nb_people.desc())
            .limit(MOST_RANKED)
        ).all()
        # Twice as many people do not make it twice as frequent: the same few would always be there.
        drawn = sorted(most_ranked, key=lambda a: random.random() ** (1 / math.sqrt(a.nb_people)), reverse=True)
        places = [
            select(Album.album_id)
            .where(Album.lot >= random.random(), *is_new)
            .order_by(Album.lot)
            .limit(DRAWN_AT_EACH)
            .subquery()
            for _ in range(PLACES_DRAWN)
        ]
        ids = {a.album_id for a in drawn[:DRAWN_AMONG_MOST_RANKED]}
        ids.update(db.scalars(union_all(*(select(place.c.album_id) for place in places))))
        friends = self._friends(db, viewer, among=ids)
        albums = [self._public(a, friends) for a in db.scalars(select(Album).where(Album.album_id.in_(ids)))]
        random.shuffle(albums)
        return albums

    def search_deezer(self, db: Session, *, viewer: AppUser, text: str, deezer: DeezerService) -> Sequence[AlbumPublic]:
        db.commit()  # gives the connection back while Deezer answers
        # A single has nothing to rank.
        found = {
            a["id"]: a
            for a in deezer.search_albums(text, limit=MAX_RESULTS)
            if isinstance(a.get("id"), int) and int(a.get("nb_tracks") or 0) >= 2
        }
        return self._of_deezer(db, viewer, found)

    def of_artist(self, db: Session, *, viewer: AppUser, name: str, deezer: DeezerService) -> list[ArtistAlbum]:
        """
        Everything an artist released but the singles, which have nothing to rank: the albums, then the shorter records,
        the latest first. A track only keeps the name of its artist: of those who share it, the one most people follow.
        """
        db.commit()  # gives the connection back while Deezer answers
        meant = [
            a
            for a in deezer.search_artists(name, limit=ARTISTS_COMPARED)
            if isinstance(a.get("id"), int) and plain(str(a.get("name") or "")) == plain(name)
        ]
        if not meant:
            return []
        # Its accents and capitals first: "Tanaë" is not "Tanae".
        artist = max(meant, key=lambda a: (a.get("name") == name, int(a.get("nb_fan") or 0)))
        released = [
            {**a, "artist": artist}
            for a in deezer.get_artist_albums(artist["id"])
            if isinstance(a.get("id"), int) and a.get("record_type") != "single"
        ]
        released.sort(key=lambda a: str(a.get("release_date") or ""), reverse=True)
        released.sort(key=lambda a: a.get("record_type") != "album")
        return self._of_deezer(db, viewer, {a["id"]: a for a in released})

    def _of_deezer(self, db: Session, viewer: AppUser, found: dict[int, dict[str, Any]]) -> list[ArtistAlbum]:
        """By their id, with who ranks them here."""
        known = db.execute(select(Album.album_id, Album.nb_people).where(Album.album_id.in_(found)))
        people = {known_id: nb_people for known_id, nb_people in known}
        friends = self._friends(db, viewer, among=found)
        return [
            ArtistAlbum(
                album_id=album_id,
                title=str(a.get("title") or "Untitled"),
                artist=str((a.get("artist") or {}).get("name") or "Unknown artist"),
                picture_med=a.get("cover_medium"),
                picture_big=a.get("cover_big"),
                nb_people=people.get(album_id, 0),
                nb_friends=friends.get(album_id, 0),
                release_date=_day(a.get("release_date")),
            )
            for album_id, a in found.items()
        ]

    def get_ranking(
        self,
        db: Session,
        *,
        viewer: AppUser,
        album_id: int,
        deezer: DeezerService,
        count_opening: Callable[[], None] = lambda: None,
    ) -> AlbumRanking:
        """
        Any album of Deezer: one that is not here yet is taken from there, with its tracks, and goes with the cleanup if
        nobody ranks it. The answer is the same when only hidden rankings exist: it tells nothing of them.
        ``count_opening``: called before Deezer is asked. Raises when it is too many.
        """
        album = db.get(Album, album_id)
        if not album or not album.tracks:
            count_opening()
            album = get_album(db, album_id, deezer=deezer, issues=ImportIssues())

        common = self.common(db, album)
        # The sort keeps the order of the album between equal scores.
        tracks = sorted(album.tracks, key=lambda t: -common[t.track_id].score if t.track_id in common else 1)
        places = {t.track_id: i for i, t in enumerate(album.tracks, start=1)}
        ranked = [common[t.track_id] for t in tracks if t.track_id in common]
        ties = tie_groups([c.track for c in ranked])
        # Not before every track has its score: the missing one may be a favourite.
        nb_favourites = count_favourites([c.track for c in ranked]) if len(ranked) == len(tracks) else 0
        return AlbumRanking(
            **self._public(album, self._friends(db, viewer, among=[album_id])).model_dump(),
            release_date=album.release_date,
            people_needed=get_settings().min_people_for_common_scores,
            nb_favourites=nb_favourites,
            tracks=[
                AlbumTrackPublic(
                    track=TrackPublic.model_validate(t),
                    position=places[t.track_id],
                    score=c.score if c else None,
                    tie_group=tie if c else None,
                )
                for t, c, tie in zip_longest(tracks, ranked, ties)
            ],
        )

    def common(self, db: Session, album: Album) -> dict[int, CommonTrack]:
        """What everyone thinks of its tracks, those that too few people ranked left out."""
        if album.nb_people <= COMPUTED_FOR_EACH_VISIT:
            return self._compute(db, album.album_id)
        saved = db.get(SavedRanking, album.album_id)
        if saved and not _is_old(saved):
            return _read(saved)
        if saved:
            # One visitor computes it again; the others do not wait, and see the former one.
            query = select(SavedRanking).where(SavedRanking.album_id == album.album_id)
            mine = db.scalar(query.with_for_update(skip_locked=True).execution_options(populate_existing=True))
            if not mine or not _is_old(mine):
                return _read(mine or saved)
            saved = mine
        else:
            saved = SavedRanking(album_id=album.album_id)
            db.add(saved)
        common = self._compute(db, album.album_id)
        saved.computed_at = datetime.now(UTC)
        saved.tracks = [[i, c.track.rating, c.track.doubt, c.score] for i, c in common.items()]
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # two first visits at once
        return common

    @staticmethod
    def _compute(db: Session, album_id: int) -> dict[int, CommonTrack]:
        rankings = list(
            db.scalars(
                select(Playlist.playlist_id)
                .where(counted_for_everyone(), Playlist.album_id == album_id)
                .order_by(Playlist.playlist_id)
            )
        )
        if len(rankings) > MOST_PEOPLE:
            # The same lot each time: a rating must not move when nothing happened.
            rankings = random.Random(album_id).sample(rankings, MOST_PEOPLE)
        rows = db.execute(
            select(
                PlaylistTrack.playlist_id,
                PlaylistTrack.track_id,
                PlaylistTrack.elo_rating,
                PlaylistTrack.doubt,
                Playlist.spread,
            )
            .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
            .where(
                PlaylistTrack.playlist_id.in_(rankings),
                # Someone who has not updated may still rank a track that left the album.
                PlaylistTrack.track_id.in_(select(Track.track_id).where(Track.album_id == album_id)),
                PlaylistTrack.hidden.is_(None),
                PlaylistTrack.matches_played >= COMPARABLE_FROM,
            )
        ).all()
        return common_ranking_of_rows(rows, at_least=get_settings().min_people_for_common_scores)

    @staticmethod
    def _friends(db: Session, viewer: AppUser, *, among: Collection[int] | None = None) -> dict[int, int]:
        """How many friends rank each album; those without any are left out."""
        query = (
            select(Playlist.album_id, func.count())
            .where(Playlist.album_id.is_not(None), ranked_by_friends(viewer))
            .group_by(Playlist.album_id)
        )
        if among is not None:
            query = query.where(Playlist.album_id.in_(among))
        return {album_id: nb_friends for album_id, nb_friends in db.execute(query)}

    @staticmethod
    def _public(album: Album, friends: dict[int, int]) -> AlbumPublic:
        return AlbumPublic(
            album_id=album.album_id,
            title=album.title,
            artist=album.artist,
            picture_med=album.cover_med,
            picture_big=album.cover_big,
            nb_people=album.nb_people,
            nb_friends=friends.get(album.album_id, 0),
        )


def _day(text: object) -> date | None:
    """Deezer writes 0000-00-00 for a date it does not know."""
    try:
        return date.fromisoformat(str(text))
    except ValueError:
        return None


def _is_old(saved: SavedRanking) -> bool:
    computed_at = saved.computed_at
    # SQLite, in the tests, forgets the time zone.
    return datetime.now(UTC) - (computed_at if computed_at.tzinfo else computed_at.replace(tzinfo=UTC)) > KEPT


def _read(saved: SavedRanking) -> dict[int, CommonTrack]:
    return {int(i): CommonTrack(TrackRating(rating, doubt), score) for i, rating, doubt, score in saved.tracks}
