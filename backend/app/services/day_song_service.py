"""The song of the day, the same for everyone: one that people put first in an album. Rules: docs/ranking-rules.md."""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection, Mapping
from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.names import plain
from app.models.album import Album
from app.models.day_song import DaySong
from app.models.track import Track
from app.services.album_service import AlbumService
from app.services.common_ranking import CommonTrack
from app.services.rating_service import tie_groups

# The most ranked albums: the others wait until more people rank them.
MOST_ALBUMS = 200
# Of each album, its first songs, one each time its turn comes.
SONGS_PER_ALBUM = 3
# An artist does not come back before.
ARTIST_RESTS = timedelta(days=14)
# How many albums are looked at, to find a song that is clearly ahead: each may cost a calculation.
ALBUMS_TRIED = 5


@dataclass(frozen=True)
class Candidate:
    track_id: int
    was_shown: bool
    is_clear: bool
    """Neither tied with another song, nor in an album some songs of which too few people ranked."""


def candidate_of(
    common: Mapping[int, CommonTrack], *, nb_tracks: int, playable: Collection[int], shown: Mapping[int, date]
) -> Candidate | None:
    """The first song of an album that was not shown yet, or else the one shown the longest ago."""
    order = sorted(common, key=lambda t: (-common[t].score, t))
    alone = {t: tie is None for t, tie in zip(order, tie_groups([common[t].track for t in order]), strict=True)}
    first = [t for t in order[:SONGS_PER_ALBUM] if t in playable]
    if not first:
        return None
    track_id = next((t for t in first if t not in shown), None) or min(first, key=lambda t: shown[t])
    return Candidate(track_id, track_id in shown, alone[track_id] and len(common) == nb_tracks)


class DaySongService:
    def get(self, db: Session, day: date) -> tuple[Track, Album] | None:
        """Chosen at the first visit of anyone, then only read."""
        if found := self._read(db, day):
            return found
        chosen = self._choose(db, day)
        if not chosen:
            return None
        track_id, album_id = chosen
        db.add(DaySong(day=day, track_id=track_id, album_id=album_id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # two first visits at once: the song is that of the other one
        return self._read(db, day)

    @staticmethod
    def _read(db: Session, day: date) -> tuple[Track, Album] | None:
        row = db.execute(
            select(Track, Album)
            .join(DaySong, DaySong.track_id == Track.track_id)
            .join(Album, Album.album_id == DaySong.album_id)
            .where(DaySong.day == day)
        ).first()
        return (row[0], row[1]) if row else None

    @staticmethod
    def _choose(db: Session, day: date) -> tuple[int, int] | None:
        """The track and its album. It takes as many people as the common scores, or it would be the taste of a few."""
        albums = db.scalars(
            select(Album)
            .where(Album.nb_people >= get_settings().min_people_for_common_scores)
            .order_by(Album.nb_people.desc(), Album.album_id)
            .limit(MOST_ALBUMS)
        ).all()
        if not albums:
            return None
        times, last = Counter[int](), dict[int, date]()
        shown: dict[int, date] = {}
        resting = set()
        for past, track_id, album_id, artist in db.execute(
            select(DaySong.day, DaySong.track_id, DaySong.album_id, Track.artist)
            .join(Track, Track.track_id == DaySong.track_id)
            .order_by(DaySong.day)
        ):
            times[album_id] += 1
            last[album_id] = shown[track_id] = past
            if past > day - ARTIST_RESTS:
                resting.add(plain(artist))

        # The sort keeps the most ranked first.
        in_turn = sorted(
            albums,
            key=lambda a: (
                times[a.album_id] >= SONGS_PER_ALBUM,
                a.plain_artist in resting,
                times[a.album_id],
                last.get(a.album_id, date.min),
            ),
        )
        found = []
        for album in in_turn[:ALBUMS_TRIED]:
            common = AlbumService().common(db, album)
            tracks = {t.track_id: t for t in album.tracks}
            song = candidate_of(
                common,
                nb_tracks=len(tracks),
                playable=[i for i, t in tracks.items() if t.preview_url],
                shown=shown,
            )
            if not song:
                continue
            flaws = (song.was_shown, plain(tracks[song.track_id].artist) in resting, not song.is_clear)
            if not any(flaws):
                return song.track_id, album.album_id
            found.append((flaws, len(found), song.track_id, album.album_id))
        return min(found)[2:] if found else None
