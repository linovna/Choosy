from __future__ import annotations

import logging
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from itertools import chain
from typing import Any, Protocol

from fastapi import HTTPException, status
from sqlalchemy import ColumnElement, delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.moderation import why_not_titled
from app.core.names import plain
from app.core.ranking import PODIUM_FROM, is_provisional
from app.models.album import Album
from app.models.album_ranking import AlbumRanking
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.invite_ask import InviteAsk
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.taste import TastePerson
from app.models.track import Track
from app.schemas.playlists import Kind, Role, SongFound
from app.schemas.social import FriendActivity, FriendRanking, UserSummary
from app.schemas.tracks import TrackPublic
from app.services import figures_service
from app.services.access import accessible_to, played_in_groups_of, ranked_by_friends, visible_to
from app.services.catalog_service import (
    ImportIssue,
    ImportIssues,
    catalog_tracks,
    duration_of,
    get_album,
    save_album,
    save_tracks,
    track_values,
)
from app.services.deezer_service import DeezerService
from app.services.put_away_service import not_put_away
from app.services.rating_service import TrackRating, standout_one_in, tie_groups
from app.services.recording_service import RecordingService

logger = logging.getLogger(__name__)

# What friends ranked "lately".
LATELY = timedelta(days=30)
# Rankings read for it, then what a page shows: one row, and a few faces on each.
MAX_LATELY = 60
MAX_ACTIVITY = 12
MAX_FACES = 3
# Songs found in one's own music.
MAX_SONGS = 30


@dataclass
class ImportResult:
    status: str
    playlist: Playlist | None
    skipped: list[ImportIssue] = field(default_factory=list)
    without_preview: list[ImportIssue] = field(default_factory=list)


@dataclass
class SyncResult:
    playlist: Playlist
    added: list[Track]
    returned: list[Track]
    gone: list[Track]


def same_music(kind: Kind, deezer_id: int) -> ColumnElement[bool]:
    return (Playlist.album_id if kind == "album" else Playlist.deezer_playlist_id) == deezer_id


def _creator(info: dict[str, Any]) -> str | None:
    creator = info.get("creator") if isinstance(info.get("creator"), dict) else {}
    return str(creator.get("name") or "").strip() or None


def _deezer_values(deezer_id: int, info: dict[str, Any]) -> dict[str, Any]:
    """The columns of a playlist which its Deezer page gives, apart from its tracks."""
    return {
        "deezer_playlist_id": deezer_id,
        "own_title": str(info.get("title") or "").strip() or f"Deezer playlist {deezer_id}",
        "creator": _creator(info),
        "description": info.get("description") or None,
        "own_picture_med": info.get("picture_medium") or info.get("picture"),
        "own_picture_big": info.get("picture_big") or info.get("picture_xl"),
    }


class PlaylistService:
    def list_playlists(self, db: Session, *, user_id: int) -> list[Playlist]:
        return list(db.scalars(select(Playlist).where(accessible_to(user_id)).order_by(Playlist.playlist_id.desc())))

    def search_songs(self, db: Session, *, user_id: int, text: str) -> list[SongFound]:
        """
        The songs with every word in their title, one per ranking, those that start with the text first. The music of
        one person is small enough to be read whole: the database could not ignore accents without a column for it.
        """
        words = plain(text).split()
        if not words:
            return []
        # Those without any duel come last, as in the interface.
        place = func.row_number().over(
            partition_by=PlaylistTrack.playlist_id, order_by=(PlaylistTrack.matches_played == 0, *RANKING_ORDER)
        )
        rows = db.execute(
            select(PlaylistTrack.playlist_id, Track.title, Track.artist, PlaylistTrack.matches_played, place)
            .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
            .join(Track, Track.track_id == PlaylistTrack.track_id)
            .where(accessible_to(user_id), PlaylistTrack.hidden.is_(None))
        )
        found: dict[int, SongFound] = {}
        for playlist_id, title, artist, played, at in rows:
            name = plain(title)
            if not all(word in name for word in words):
                continue
            song = SongFound(playlist_id=playlist_id, title=title, artist=artist, place=at if played else None)
            best = found.get(playlist_id)
            if best is None or self._closeness(song, words) < self._closeness(best, words):
                found[playlist_id] = song
        return sorted(found.values(), key=lambda s: self._closeness(s, words))[:MAX_SONGS]

    @staticmethod
    def _closeness(song: SongFound, words: list[str]) -> tuple[bool, int, int]:
        """The smallest first."""
        return not plain(song.title).startswith(" ".join(words)), song.place or 10_000, song.playlist_id

    def list_friend_rankings(self, db: Session, *, viewer: AppUser, kind: Kind, deezer_id: int) -> list[FriendRanking]:
        """The friends who rank the same music on their side, most duels first."""
        rankings = db.scalars(
            select(Playlist)
            .where(same_music(kind, deezer_id), ranked_by_friends(viewer))
            .order_by(Playlist.nb_comparisons.desc(), Playlist.playlist_id)
        )
        return self._rankings_of(rankings)

    @staticmethod
    def _rankings_of(rankings: Iterable[Playlist]) -> list[FriendRanking]:
        return [
            FriendRanking(
                **UserSummary.model_validate(p.owner).model_dump(),
                playlist_id=p.playlist_id,
                nb_comparisons=p.nb_comparisons,
                placement_progress=p.placement_progress,
            )
            for p in rankings
        ]

    def list_friend_activity(self, db: Session, *, viewer: AppUser) -> list[FriendActivity]:
        """What friends ranked lately, far enough to have a top three: the latest first, each music once."""
        # Not `last_duel_at`: skipping a duel says nothing new about the ranking.
        last_answer = (
            select(func.max(Comparison.created_at))
            .where(Comparison.playlist_id == Playlist.playlist_id, Comparison.result != "S")
            .correlate(Playlist)
            .scalar_subquery()
        )
        rankings = db.scalars(
            select(Playlist)
            .where(
                ranked_by_friends(viewer),
                Playlist.placement_progress >= PODIUM_FROM,
                last_answer > datetime.now(UTC) - LATELY,
                not_put_away(viewer.user_id),
            )
            .order_by(last_answer.desc(), Playlist.playlist_id.desc())
            .limit(MAX_LATELY)
        )
        by_music: dict[tuple[Kind, int], list[Playlist]] = {}
        for ranking in rankings:
            by_music.setdefault((ranking.kind, ranking.deezer_id), []).append(ranking)
        return [
            FriendActivity(
                kind=latest.kind,
                deezer_id=latest.deezer_id,
                title=latest.title,
                artist=latest.artist,
                picture_med=latest.picture_med,
                picture_big=latest.picture_big,
                playlist_id=latest.playlist_id,
                friends=[UserSummary.model_validate(p.owner) for p in (latest, *others)[:MAX_FACES]],
                nb_friends=1 + len(others),
            )
            for latest, *others in list(by_music.values())[:MAX_ACTIVITY]
        ]

    def get_owned_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> Playlist:
        playlist = db.scalar(select(Playlist).where(accessible_to(user_id), Playlist.playlist_id == playlist_id))
        if not playlist:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")
        return playlist

    def get_visible_playlist(self, db: Session, *, user: AppUser, playlist_id: int) -> tuple[Playlist, Role]:
        """To look at only. Anything else goes through get_owned_playlist."""
        playlist = db.scalar(select(Playlist).where(visible_to(user), Playlist.playlist_id == playlist_id))
        if not playlist:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")
        return playlist, "owner" if playlist.user_id == user.user_id else "viewer"

    def songs_in_order(
        self,
        db: Session,
        *,
        viewer: AppUser,
        deezer_id: int,
        deezer: DeezerService,
        count_opening: Callable[[], None] = lambda: None,
    ) -> list[TrackPublic]:
        """
        The songs of a playlist of Deezer, for someone who does not rank it. From a ranking whose songs they may already
        listen to, if there is one: Deezer is then not asked. Otherwise nothing is saved: the previews come with the
        answer, and the device renews them (ADR-003). ``count_opening``: called before Deezer is asked. Raises when it
        is too many.
        """
        # What its owner took out is still in the playlist.
        is_in_it = or_(PlaylistTrack.hidden.is_(None), PlaylistTrack.hidden == "removed")
        known = db.scalar(
            select(Playlist.playlist_id)
            .where(
                same_music("playlist", deezer_id),
                or_(visible_to(viewer), played_in_groups_of(viewer)),
                select(PlaylistTrack.track_id)
                .where(PlaylistTrack.playlist_id == Playlist.playlist_id, is_in_it)
                .exists(),
            )
            .order_by(Playlist.synced_at.desc(), Playlist.playlist_id)
            .limit(1)
        )
        if known is not None:
            songs = db.scalars(
                select(Track)
                .join(PlaylistTrack, PlaylistTrack.track_id == Track.track_id)
                .where(PlaylistTrack.playlist_id == known, is_in_it)
                .order_by(PlaylistTrack.position, PlaylistTrack.track_id)
            )
            return [TrackPublic.model_validate(track) for track in songs]
        count_opening()
        db.commit()  # gives the connection back while Deezer answers
        rows = catalog_tracks(deezer.get_playlist_tracks(deezer_id), ImportIssues())
        return [TrackPublic(track_id=track_id, **track_values(t)) for track_id, t in rows.items()]

    def update_playlist(
        self,
        db: Session,
        *,
        user_id: int,
        playlist_id: int,
        title: str | None,
        is_hidden: bool | None,
        is_archived: bool | None = None,
    ) -> Playlist:
        playlist = self.get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        self.lock(db, playlist_id)
        if playlist.album_id is not None and title is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="An album has the same title and cover for everyone"
            )
        # The title brought from Deezer is taken as it is.
        if title is not None and title != " ".join((playlist.own_title or "").split()):
            if refusal := why_not_titled(title):
                raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=refusal)
            playlist.own_title = title
        if is_archived is not None:
            playlist.is_archived = is_archived
        if is_hidden is not None:
            playlist.is_hidden = is_hidden
            figures_service.recount(db, Playlist.playlist_id == playlist_id)
            if is_hidden:
                db.execute(delete(TastePerson).where(TastePerson.user_id == user_id))

        db.add(playlist)
        db.commit()
        db.refresh(playlist)
        return playlist

    def delete_playlist(self, db: Session, *, user_id: int, playlist_id: int) -> None:
        self.get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        figures_service.delete_rankings(db, Playlist.playlist_id == playlist_id)
        db.commit()

    def import_from_deezer(
        self,
        db: Session,
        *,
        user_id: int,
        link: str,
        overwrite: bool,
        deezer: DeezerService,
        is_hidden: bool | None = None,
        count_songs: Callable[[int], None] = lambda _songs: None,
    ) -> ImportResult:
        """
        ``is_hidden``: None when the person did not choose. The favourites of a profile are then hidden, being personal.
        ``count_songs``: told how many a playlist brings, before they are saved. Raises when it is too many.
        """
        kind, deezer_id = deezer.parse_link(link)
        same = select(Playlist).where(Playlist.user_id == user_id, same_music(kind, deezer_id))
        existing = db.scalar(same)
        if existing and not overwrite:
            return ImportResult(status="exists", playlist=existing)

        # Everything Deezer-side is fetched before touching the ranking, so a network
        # failure never leaves the user without the one they asked to overwrite.
        db.commit()  # gives the connection back meanwhile
        issues = ImportIssues()
        rows: dict[int, dict[str, Any]] = {}
        is_personal = False
        if kind == "album":
            if overwrite:
                # Before the album, in the same order as an update: they would block each other.
                db.scalar(same.with_only_columns(Playlist.playlist_id).with_for_update())
            album = get_album(db, deezer_id, deezer=deezer, issues=issues)
            durations = {t.track_id: t.duration_sec for t in album.tracks}
            values = {"album_id": deezer_id, "synced_at": album.synced_at}
        else:
            info = deezer.get_playlist(deezer_id)
            rows = catalog_tracks(deezer.get_playlist_tracks(deezer_id), issues)
            count_songs(len(rows))
            durations = {track_id: duration_of(t) for track_id, t in rows.items()}
            values = _deezer_values(deezer_id, info)
            is_personal = bool(info.get("is_loved_track"))

        try:
            existing = db.scalar(same) if overwrite else None
            if is_hidden is None:
                is_hidden = existing.is_hidden if existing else is_personal
            # The links already sent still work, and remember who was asked and who answered.
            links, answers, asks = self._links(db, existing.playlist_id) if existing else ([], [], [])
            if existing:
                figures_service.delete_rankings(db, Playlist.playlist_id == existing.playlist_id)

            playlist = Playlist(
                user_id=user_id,
                nb_tracks=len(durations),
                duration_sec=sum(durations.values()),
                is_hidden=is_hidden,
                **values,
            )
            db.add(playlist)
            db.flush()

            save_tracks(db, rows)
            db.add_all(
                PlaylistTrack(playlist_id=playlist.playlist_id, track_id=track_id, position=position)
                for position, track_id in enumerate(durations, start=1)
            )
            db.add_all(Invite(playlist_id=playlist.playlist_id, **link) for link in links)
            db.flush()
            db.add_all(InviteAnswer(**answer) for answer in answers)
            db.add_all(InviteAsk(**ask) for ask in asks)
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            # Sent twice: the other request was faster.
            if not overwrite and (existing := db.scalar(same)):
                return ImportResult(status="exists", playlist=existing)
            logger.exception("Import of %s %s failed", kind, deezer_id)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="This import is already running. Try again in a moment"
            ) from exc
        except Exception as exc:
            db.rollback()
            logger.exception("Import of %s %s failed", kind, deezer_id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not save the playlist"
            ) from exc

        db.refresh(playlist)
        return ImportResult(
            status="imported", playlist=playlist, skipped=issues.skipped, without_preview=issues.without_preview
        )

    @staticmethod
    def _links(db: Session, playlist_id: int) -> tuple[list[dict[str, Any]], ...]:
        """Those of a playlist, their answers, and the friends asked."""
        links = db.execute(
            select(Invite.token, Invite.user_id, Invite.befriends, Invite.created_at).where(
                Invite.playlist_id == playlist_id
            )
        )
        answers, asks = (
            db.execute(
                select(*model.__table__.columns)
                .join(Invite, Invite.token == model.token)
                .where(Invite.playlist_id == playlist_id)
            )
            for model in (InviteAnswer, InviteAsk)
        )
        return tuple([dict(row) for row in rows.mappings()] for rows in (links, answers, asks))

    def same_for(self, db: Session, *, source: Playlist, user_id: int) -> Playlist:
        """Someone's own ranking of the same music, not started yet, or the one they have. Deezer is not asked."""
        same = select(Playlist).where(Playlist.user_id == user_id, same_music(source.kind, source.deezer_id))
        if existing := db.scalar(same):
            return existing
        columns = (
            "album_id",
            "deezer_playlist_id",
            "own_title",
            "creator",
            "description",
            "own_picture_med",
            "own_picture_big",
            "nb_tracks",
            "duration_sec",
            "synced_at",
        )
        playlist = Playlist(user_id=user_id, **{name: getattr(source, name) for name in columns})
        tracks = db.execute(
            select(PlaylistTrack.track_id, PlaylistTrack.position).where(
                PlaylistTrack.playlist_id == source.playlist_id, PlaylistTrack.hidden.is_(None)
            )
        ).all()
        db.add(playlist)
        try:
            db.flush()
            db.add_all(
                PlaylistTrack(playlist_id=playlist.playlist_id, track_id=track_id, position=position)
                for track_id, position in tracks
            )
            db.commit()
        except IntegrityError:
            # Sent twice: the other request was faster.
            db.rollback()
            if existing := db.scalar(same):
                return existing
            raise
        db.refresh(playlist)
        return playlist

    @staticmethod
    def without_tracks(source: Album | dict[str, Any], *, user_id: int, deezer_id: int) -> Playlist:
        """A playlist to show in a list, quick to create: `load_tracks` does the rest when someone opens it."""
        if isinstance(source, Album):
            return Playlist(
                user_id=user_id,
                album_id=deezer_id,
                nb_tracks=len(source.tracks),
                duration_sec=sum(t.duration_sec for t in source.tracks),
                synced_at=source.synced_at,
            )
        return Playlist(
            user_id=user_id,
            nb_tracks=int(source.get("nb_tracks") or 0),
            duration_sec=int(source.get("duration") or 0),
            **_deezer_values(deezer_id, source),
        )

    def load_tracks(self, db: Session, *, playlist: Playlist, deezer: DeezerService) -> None:
        """Gives its tracks to a playlist made by `without_tracks`. Harmless if another request just did."""
        playlist_id, album_id, deezer_id = playlist.playlist_id, playlist.album_id, playlist.deezer_id
        rows: dict[int, dict[str, Any]] = {}
        if album_id is None:
            # Asked before the lock, like an update, and without keeping a connection.
            db.commit()
            rows = catalog_tracks(deezer.get_playlist_tracks(deezer_id), ImportIssues())
        for last_try in (False, True):
            self.lock(db, playlist_id)
            if db.scalar(select(PlaylistTrack.track_id).where(PlaylistTrack.playlist_id == playlist_id).limit(1)):
                db.commit()
                return
            track_ids = list(rows)
            if album_id is not None:
                track_ids = [t.track_id for t in get_album(db, album_id, deezer=deezer, issues=ImportIssues()).tracks]
            try:
                save_tracks(db, rows)
                db.flush()
                db.add_all(
                    PlaylistTrack(playlist_id=playlist_id, track_id=track_id, position=position)
                    for position, track_id in enumerate(track_ids, start=1)
                )
                self._update_totals(db, playlist)
                if album_id is None:
                    playlist.synced_at = func.current_timestamp()
                db.commit()
                return
            except IntegrityError:
                # The same new song, saved at the same moment for someone else: it is known now.
                db.rollback()
                if last_try:
                    raise

    def sync_from_deezer(self, db: Session, *, user_id: int, playlist_id: int, deezer: DeezerService) -> SyncResult:
        """
        Follows the Deezer playlist without losing the ranking: ratings and duels are never erased.
        The title and the cover of a playlist are left alone, since the user can change them here.
        A song that Deezer only gave another number is the same one: it is neither gone nor added.
        """
        playlist = self.get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        album_id, deezer_id = playlist.album_id, playlist.deezer_id
        # Asked before the lock: duels must not wait for Deezer. Nor must other requests wait for a connection.
        db.commit()
        if album_id is not None:
            info, payload = deezer.get_album_with_tracks(album_id)
        else:
            info, payload = None, deezer.get_playlist_tracks(deezer_id)
        rows = catalog_tracks(payload, ImportIssues())

        recordings = RecordingService()
        replaced = recordings.find(db, playlist=playlist, rows=rows, deezer=deezer)

        same_rankings = recordings.rankings_of(db, playlist) if replaced else []
        self.lock(db, playlist_id)
        if info:
            # Corrected for everyone; the others get the change in their ranking when they update it.
            save_album(db, album_id, info, rows)
        else:
            save_tracks(db, rows)
        db.flush()
        if replaced:
            recordings.replace(db, playlist_ids=same_rankings, found=replaced)
            # The common ranking is computed again at the next visit, with the new numbers.
            db.execute(delete(AlbumRanking).where(AlbumRanking.album_id == album_id))
        links = {
            pt.track_id: pt
            for pt in db.scalars(
                select(PlaylistTrack)
                .where(
                    PlaylistTrack.playlist_id == playlist_id,
                    # A chart leaves many hidden tracks behind: only those that come back matter here.
                    or_(PlaylistTrack.hidden.is_(None), PlaylistTrack.track_id.in_(rows)),
                )
                .order_by(PlaylistTrack.position, PlaylistTrack.track_id)
                .execution_options(populate_existing=True)
            )
        }

        positions = {track_id: position for position, track_id in enumerate(rows, start=1)}
        added = [track_id for track_id in rows if track_id not in links]
        returned = [pt for pt in links.values() if pt.hidden and pt.track_id in rows]
        gone = [pt for pt in links.values() if pt.hidden is None and pt.track_id not in rows]
        db.add_all(
            PlaylistTrack(playlist_id=playlist_id, track_id=track_id, position=positions[track_id])
            for track_id in added
        )
        for track_id in links.keys() & positions.keys():
            links[track_id].position = positions[track_id]
        for pt in returned:
            pt.hidden = None
        for pt in gone:
            pt.hidden = "gone"
        self._update_totals(db, playlist)
        playlist.synced_at = func.current_timestamp()
        changes = added, [pt.track_id for pt in returned], [pt.track_id for pt in gone]
        db.commit()
        db.refresh(playlist)
        # All at once: after the commit, each one would be read again on its own.
        tracks = {t.track_id: t for t in db.scalars(select(Track).where(Track.track_id.in_(chain(*changes))))}
        added, returned, gone = ([tracks[track_id] for track_id in track_ids] for track_ids in changes)
        return SyncResult(playlist=playlist, added=added, returned=returned, gone=gone)

    def remove_track(self, db: Session, *, user_id: int, playlist_id: int, track_id: int) -> Playlist:
        playlist = self.get_owned_playlist(db, user_id=user_id, playlist_id=playlist_id)
        self.lock(db, playlist_id)
        pt = db.get(PlaylistTrack, (playlist_id, track_id), populate_existing=True)
        if not pt or pt.hidden:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Track not found in playlist")
        # Hidden, not deleted: its duels shaped the ratings of the others, and the history must explain them.
        # The next update from Deezer brings it back, with its rating, if it is still in the playlist there.
        pt.hidden = "removed"
        self._update_totals(db, playlist)
        db.commit()
        db.refresh(playlist)
        return playlist

    @staticmethod
    def lock(db: Session, playlist_id: int) -> None:
        """One change at a time to the list of tracks or to the ratings."""
        found = db.scalar(
            select(Playlist.playlist_id).where(Playlist.playlist_id == playlist_id).with_for_update(key_share=True)
        )
        if found is None:  # deleted while Deezer was answering
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Playlist not found")

    @staticmethod
    def _update_totals(db: Session, playlist: Playlist) -> None:
        figures_service.tracks_changed(db, Playlist.playlist_id == playlist.playlist_id)
        playlist.nb_tracks, playlist.duration_sec = db.execute(
            select(func.count(), func.coalesce(func.sum(Track.duration_sec), 0))
            .select_from(PlaylistTrack)
            .join(Track)
            .where(PlaylistTrack.playlist_id == playlist.playlist_id, PlaylistTrack.hidden.is_(None))
        ).one()

    def list_ranked_tracks(
        self, db: Session, *, user: AppUser, playlist_id: int, deezer: DeezerService
    ) -> list[PlaylistTrack]:
        playlist, _ = self.get_visible_playlist(db, user=user, playlist_id=playlist_id)
        return self.tracks_of(db, playlist=playlist, deezer=deezer)

    def tracks_of(self, db: Session, *, playlist: Playlist, deezer: DeezerService) -> list[PlaylistTrack]:
        """The tracks in the ranking, best first; taken from Deezer if the playlist was never opened."""
        query = (
            select(PlaylistTrack)
            .where(PlaylistTrack.playlist_id == playlist.playlist_id, PlaylistTrack.hidden.is_(None))
            .options(joinedload(PlaylistTrack.track))
            .order_by(*RANKING_ORDER)
        )
        rows = list(db.scalars(query))
        if not rows and playlist.nb_tracks:
            self.load_tracks(db, playlist=playlist, deezer=deezer)
            rows = list(db.scalars(query))
        return rows


class RankedRow(Protocol):
    """A track in a ranking: that of a playlist, or the one that friends make together."""

    track_id: Any
    elo_rating: Any
    doubt: Any
    matches_played: Any


def precision_of(ranked: Sequence[RankedRow]) -> tuple[list[int | None], int | None]:
    """What the duels do not say yet, and what they already say: the groups of ties, then how rare the favourite is."""
    played = [pt for pt in ranked if pt.matches_played]
    groups = dict(
        zip(
            (pt.track_id for pt in played),
            tie_groups([TrackRating(pt.elo_rating, pt.doubt) for pt in played]),
            strict=True,
        )
    )
    one_in = None
    # Tracks not placed yet are all in the middle: anything would stand out among them.
    if ranked and not any(is_provisional(pt.matches_played) for pt in ranked):
        one_in = standout_one_in([pt.elo_rating for pt in ranked], ranked[0].doubt)
    return [groups.get(pt.track_id) for pt in ranked], one_in
