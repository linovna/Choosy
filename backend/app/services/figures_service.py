"""The figures kept on the rankings, the albums and the playlists of Deezer, so that no page counts them again over all.

They are saved along with what changes them, in the same transaction: a figure late by a minute would show a ranking
that was just hidden. Whoever changes the tracks of a ranking, or who sees it, calls one of these.
Each test ends by comparing the figures with a full count (`tests/conftest.py`).

Locks are always taken in the same order, the ranking, its owner, then the music: two changes at once wait for each
other instead of missing each other.
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Sequence

from sqlalchemy import ColumnElement, Float, ScalarSelect, case, cast, func, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.ranking import PLACEMENT_MATCH_THRESHOLD, PODIUM_FROM, RECORDS, record_progress
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.deezer_playlist import DeezerPlaylist
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.services.access import shown_to_everyone

UNSYNCED = {"synchronize_session": False}

# What a ranking is of, to find it again once it is deleted.
MUSIC = (Playlist.album_id, Playlist.deezer_playlist_id)


def duels_played(db: Session, playlist: Playlist, tracks: Iterable[PlaylistTrack]) -> None:
    """After a duel, or one less, in a locked ranking whose `tracks` are all in memory, hidden ones too."""
    tracks = list(tracks)
    shown = [t.matches_played for t in tracks if t.hidden is None]
    # Every duel adds one to `matches_played` on both of its tracks, unless it was skipped.
    playlist.nb_comparisons = sum(t.matches_played for t in tracks) // 2
    before = playlist.placement_progress
    placed = sum(min(played, PLACEMENT_MATCH_THRESHOLD) for played in shown)
    playlist.placement_progress = placed / (PLACEMENT_MATCH_THRESHOLD * len(shown)) if shown else 0.0
    playlist.nb_rounds = min(shown, default=0)
    playlist.record_progress = record_progress(shown)
    # Only what crosses the line can change who counts: most duels stop here.
    if (before >= PODIUM_FROM) != (playlist.placement_progress >= PODIUM_FROM):
        recount(db, Playlist.playlist_id == playlist.playlist_id)


def tracks_changed(db: Session, *which: ColumnElement[bool]) -> None:
    """After any other change of the tracks of these rankings, which are locked: all their figures, from the start."""
    db.flush()
    db.execute(update(Playlist).where(*which).values(computed_figures()), execution_options=UNSYNCED)
    recount(db, *which)


def computed_figures() -> dict[str, ScalarSelect]:
    """What the figures of a ranking must be, from its tracks."""

    def over_tracks(figure: ColumnElement, *conditions: ColumnElement[bool]) -> ScalarSelect:
        mine = PlaylistTrack.playlist_id == Playlist.playlist_id
        return select(figure).where(mine, *conditions).correlate(Playlist).scalar_subquery()

    played, shown = PlaylistTrack.matches_played, PlaylistTrack.hidden.is_(None)
    settled = case((played >= PLACEMENT_MATCH_THRESHOLD, PLACEMENT_MATCH_THRESHOLD), else_=played)
    return {
        # Hidden tracks too: their duels stay.
        "nb_comparisons": over_tracks(func.coalesce(func.sum(played), 0) // 2),
        "placement_progress": over_tracks(
            func.coalesce(func.avg(cast(settled, Float)) / PLACEMENT_MATCH_THRESHOLD, 0.0), shown
        ),
        "nb_rounds": over_tracks(func.coalesce(func.min(played), 0), shown),
        "record_progress": over_tracks(func.coalesce(_record_progress(played), 0.0), shown),
    }


def _record_progress(played: ColumnElement[int]) -> ColumnElement[float]:
    """`record_progress`, over the tracks of a ranking."""
    since, steps = 0, []
    for until in sorted(RECORDS.values()):
        share = func.avg(cast(case((played >= until, until), else_=played) - since, Float)) / (until - since)
        steps.append((func.min(played) < until, share))
        since = until
    return case(*steps, (func.min(played) >= since, 1.0))


def should_count() -> ColumnElement[bool]:
    """The rule behind `Playlist.is_counted`: a music ranked far enough, that anyone with an account may see.
    Guests see the common ratings but do not count in them."""
    return shown_to_everyone() & (Playlist.placement_progress >= PODIUM_FROM)


def recount(db: Session, *which: ColumnElement[bool]) -> None:
    """Who counts for everyone, among these rankings: after what they show, or to whom, has changed."""
    db.flush()
    owners = select(Playlist.user_id).where(*which)
    # Someone closing their profile right now goes first, or waits.
    db.execute(select(AppUser.user_id).where(AppUser.user_id.in_(owners)).with_for_update(read=True))
    changed = db.execute(
        update(Playlist)
        .where(*which, Playlist.is_counted != should_count())
        .values(is_counted=~Playlist.is_counted)
        .returning(*MUSIC),
        execution_options=UNSYNCED,
    ).all()
    recount_people(db, changed)


def recount_people(db: Session, music: Iterable[Sequence[int | None]]) -> None:
    """How many people count on each `MUSIC`. After `recount`, or once some of their rankings are deleted."""
    music = list(music)
    db.flush()
    if album_ids := {album_id for album_id, _ in music if album_id is not None}:
        _recount_albums(db, album_ids)
    if deezer_ids := {deezer_id for _, deezer_id in music if deezer_id is not None}:
        _recount_playlists(db, deezer_ids)


def _recount_albums(db: Session, album_ids: Collection[int]) -> None:
    # One at a time on an album, then counted by a second statement, which sees what the others saved meanwhile.
    here = Album.album_id.in_(album_ids)
    db.execute(select(Album.album_id).where(here).order_by(Album.album_id).with_for_update(key_share=True))
    people = select(func.count()).where(Playlist.album_id == Album.album_id, Playlist.is_counted)
    db.execute(
        update(Album).where(here).values(nb_people=people.correlate(Album).scalar_subquery()),
        execution_options=UNSYNCED,
    )


def _recount_playlists(db: Session, deezer_ids: Collection[int]) -> None:
    dialect = sqlite if db.get_bind().dialect.name == "sqlite" else postgresql
    rows = [{"deezer_playlist_id": i} for i in sorted(deezer_ids)]
    db.execute(dialect.insert(DeezerPlaylist.__table__).on_conflict_do_nothing(), rows)
    # As above.
    here = DeezerPlaylist.deezer_playlist_id.in_(deezer_ids)
    locked = select(DeezerPlaylist.deezer_playlist_id).where(here).order_by(DeezerPlaylist.deezer_playlist_id)
    db.execute(locked.with_for_update(key_share=True))
    people = select(func.count()).where(
        Playlist.deezer_playlist_id == DeezerPlaylist.deezer_playlist_id, Playlist.is_counted
    )
    db.execute(
        update(DeezerPlaylist).where(here).values(nb_people=people.correlate(DeezerPlaylist).scalar_subquery()),
        execution_options=UNSYNCED,
    )


def lock_rankings_of(db: Session, *user_ids: int) -> None:
    """Before a change to the account that changes who counts: see the order of the locks above."""
    theirs = select(Playlist.playlist_id).where(Playlist.user_id.in_(user_ids)).order_by(Playlist.playlist_id)
    db.execute(theirs.with_for_update(key_share=True))
