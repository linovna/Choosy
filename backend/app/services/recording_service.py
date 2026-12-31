"""The songs that Deezer put online again under another number: they keep their place in the rankings.

Deezer replaces the number of a song now and then, in a playlist or in an album. Its ISRC names the recording and stays
the same: a live, a remix or a remaster has another one, and is another song. When unsure, nothing changes: the former
number leaves the ranking and the new one starts in it, as two songs would. docs/adr/005-playlist-update.md."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass, replace
from itertools import batched
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import Select, and_, case, delete, func, insert, or_, select, update
from sqlalchemy.orm import Session, aliased

from app.models.comparison import Comparison
from app.models.final_comparison import FinalComparison
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.playlists import Kind
from app.services import figures_service
from app.services.catalog_service import isrc_of, track_values
from app.services.deezer_service import DeezerService

# Songs saved before their ISRC was kept, that one update asks Deezer for. The others wait for the next one.
MAX_ASKED = 10
# Between two numbers of the same recording, when only the name tells.
CLOSE_SECONDS = 2
# Songs of one statement.
AT_ONCE = 500

UNSYNCED = {"synchronize_session": False}
# A line of `playlist_track`.
Row = dict[str, Any]


@dataclass(frozen=True)
class Song:
    track_id: int
    isrc: str | None
    title: str
    artist: str
    duration_sec: int
    # Of the ranking, and not hidden in it.
    is_shown: bool = True
    # Deezer no longer knows this number.
    is_dead: bool = False

    @property
    def name(self) -> tuple[str, str]:
        """With the version, which Deezer writes in the title."""
        return self.title.casefold(), self.artist.casefold()


def find_replaced(former: Iterable[Song], present: Collection[Song], added: Collection[int]) -> dict[int, int]:
    """Which song of today each ``former`` one is, by number. ``added``: those of ``present`` that the ranking does not
    have yet. Pure function."""
    by_isrc: dict[str, list[int]] = defaultdict(list)
    for song in present:
        if song.isrc:
            by_isrc[song.isrc].append(song.track_id)
    found: dict[int, int] = {}
    unnamed: list[Song] = []
    for song in former:
        if song.isrc:
            same = by_isrc[song.isrc]
            if len(same) > 1:  # the same recording twice, from a single and from an album: the one that just came
                same = [track_id for track_id in same if track_id in added]
            if len(same) == 1:
                found[song.track_id] = same[0]
        elif song.is_dead:
            unnamed.append(song)

    by_name: dict[tuple[str, str], list[Song]] = defaultdict(list)
    for song in present:
        by_name[song.name].append(song)
    names = Counter(song.name for song in unnamed)
    taken = set(found.values())
    for song in unnamed:
        same = [s for s in by_name[song.name] if abs(s.duration_sec - song.duration_sec) <= CLOSE_SECONDS]
        if len(same) != 1 or names[song.name] > 1 or same[0].track_id in taken:
            continue
        # Until now, the ranking showed both: they were two songs.
        if song.is_shown and same[0].track_id not in added:
            continue
        found[song.track_id] = same[0].track_id
    return found


def numbers_of_today(pts: Mapping[int, PlaylistTrack], pair: tuple[int, int]) -> tuple[int, int]:
    """Of the songs of a duel, in a ranking whose ``pts`` are all there: a phone may answer with a former number."""
    if pts.keys() >= {*pair}:
        return pair
    today = {pt.former_track_id: track_id for track_id, pt in pts.items() if pt.former_track_id}
    first, second = (t if t in pts else today.get(t, t) for t in pair)
    return first, second


class RecordingService:
    def find(
        self, db: Session, *, playlist: Playlist, rows: Mapping[int, dict[str, Any]], deezer: DeezerService
    ) -> dict[int, int]:
        """The former number of each song of a ranking that ``rows``, just taken from Deezer, give under another one.
        It may wait for Deezer: before any lock, and the session is committed first."""
        playlist_id, kind, deezer_id = playlist.playlist_id, playlist.kind, playlist.deezer_id
        in_it = PlaylistTrack.playlist_id == playlist_id
        isrcs = {isrc for t in rows.values() if (isrc := isrc_of(t))}
        former = [
            Song(track_id, isrc, title, artist, duration, is_shown=hidden is None)
            for track_id, isrc, title, artist, duration, hidden in db.execute(
                select(Track.track_id, Track.isrc, Track.title, Track.artist, Track.duration_sec, PlaylistTrack.hidden)
                .join(PlaylistTrack, PlaylistTrack.track_id == Track.track_id)
                .where(
                    in_it,
                    Track.track_id.not_in(rows),
                    # A chart leaves many hidden songs behind, that nobody played.
                    or_(PlaylistTrack.hidden.is_(None), PlaylistTrack.matches_played > 0, Track.isrc.in_(isrcs)),
                )
                .order_by(PlaylistTrack.hidden.is_not(None), PlaylistTrack.position)
            )
        ]
        if not former:
            return {}
        known = set(db.scalars(select(PlaylistTrack.track_id).where(in_it, PlaylistTrack.track_id.in_(rows))))
        added = rows.keys() - known
        db.commit()
        present = self._present(kind, deezer_id, rows, deezer)
        former = self._completed(db, former, {s.name for s in present}, bool(added), deezer)
        found = find_replaced(former, present, added)
        by_name = {song.track_id: found[song.track_id] for song in former if song.is_dead and song.track_id in found}
        for track_id in self._ranked_together(db, playlist_id, by_name):
            del found[track_id]
        return found

    @staticmethod
    def _present(kind: Kind, deezer_id: int, rows: Mapping[int, dict[str, Any]], deezer: DeezerService) -> list[Song]:
        if kind == "album" and not all(isrc_of(t) for t in rows.values()):
            # An album comes with its songs, but without their ISRC, which is saved with the rest.
            for t in deezer.get_album_tracks(deezer_id):
                if t.get("id") in rows:
                    rows[t["id"]]["isrc"] = t.get("isrc")
        songs = []
        for track_id, t in rows.items():
            values = track_values(t)
            songs.append(Song(track_id, values["isrc"], values["title"], values["artist"], values["duration_sec"]))
        return songs

    @staticmethod
    def _ranked_together(db: Session, playlist_id: int, by_name: Mapping[int, int]) -> list[int]:
        """Those that still played once the other one did: two songs of the same name, that the ranking told apart."""
        if not by_name:
            return []
        played: dict[int, list[int]] = defaultdict(list)
        for side in (Comparison.track_a_id, Comparison.track_b_id):
            duels = select(side, func.min(Comparison.comparison_id), func.max(Comparison.comparison_id)).where(
                Comparison.playlist_id == playlist_id, side.in_({*by_name, *by_name.values()})
            )
            for track_id, first, last in db.execute(duels.group_by(side)):
                played[track_id] += [first, last]
        return [
            former
            for former, today in by_name.items()
            if played[former] and played[today] and max(played[former]) > min(played[today])
        ]

    @staticmethod
    def _completed(
        db: Session, former: list[Song], names: set[tuple[str, str]], has_new: bool, deezer: DeezerService
    ) -> list[Song]:
        """With the ISRC that Deezer still gives for those saved without it. Of those that left before, only the ones
        that may be found again."""
        completed, learnt, nb_asked, can_ask = [], {}, 0, True
        for song in former:
            is_worth = (song.is_shown and has_new) or song.name in names
            if can_ask and not song.isrc and is_worth and nb_asked < MAX_ASKED:
                nb_asked += 1
                try:
                    isrc = isrc_of(deezer.get_track(song.track_id))
                    song = replace(song, isrc=isrc)
                    if isrc:
                        learnt[song.track_id] = isrc
                except HTTPException as exc:
                    if exc.status_code == status.HTTP_404_NOT_FOUND:
                        song = replace(song, is_dead=True)
                    else:
                        can_ask = False  # the update itself goes on
            completed.append(song)
        for track_id, isrc in learnt.items():
            db.execute(update(Track).where(Track.track_id == track_id).values(isrc=isrc), execution_options=UNSYNCED)
        db.commit()
        return completed

    @staticmethod
    def rankings_of(db: Session, playlist: Playlist) -> list[int]:
        """Those that everyone has of the same music, locked in the order that every other change follows."""
        same = Playlist.album_id == playlist.album_id
        if playlist.album_id is None:
            same = Playlist.deezer_playlist_id == playlist.deezer_playlist_id
        ids = select(Playlist.playlist_id).where(same).order_by(Playlist.playlist_id)
        return list(db.scalars(ids.with_for_update(key_share=True)))

    def replace(self, db: Session, *, playlist_ids: Collection[int], found: Mapping[int, int]) -> None:
        """Gives each former number of ``found`` the place of today's one in these rankings, which are locked: its
        rating, its duels, and those of the final. Whoever has not updated yet gets it too, or two people would no
        longer have the song in common. The caller commits."""
        here = PlaylistTrack.playlist_id.in_(playlist_ids), PlaylistTrack.track_id.in_({*found, *found.values()})
        groups: dict[tuple[int, int], list[Row]] = defaultdict(list)
        for row in db.execute(select(*PlaylistTrack.__table__.columns).where(*here)).mappings():
            groups[row["playlist_id"], found.get(row["track_id"], row["track_id"])].append(dict(row))
        met = self._met(db, groups, found)
        moves: dict[tuple[int, int], list[int]] = defaultdict(list)
        created, joined = [], set()
        for (playlist_id, today), same in groups.items():
            former = [row["track_id"] for row in same if row["track_id"] != today]
            if not former or (playlist_id, today) in met:
                continue
            values = _as_one(same, today)
            if len(former) == len(same):
                created.append(values)
            else:
                key = PlaylistTrack.playlist_id == playlist_id, PlaylistTrack.track_id == today
                db.execute(update(PlaylistTrack).where(*key).values(values), execution_options=UNSYNCED)
            if sum(row["matches_played"] > 0 for row in same) > 1:
                joined.add(playlist_id)
            for track_id in former:
                moves[track_id, today].append(playlist_id)
        if not moves:
            return

        if created:
            db.execute(insert(PlaylistTrack), created)
        # Nearly always the same rankings for all: a few statements, however many songs changed.
        alike: dict[tuple[int, ...], dict[int, int]] = defaultdict(dict)
        for (former_id, today), where in moves.items():
            alike[tuple(where)][former_id] = today
        for where, numbers in alike.items():
            for some in batched(numbers.items(), AT_ONCE):
                today_of = dict(some)
                for side in (Comparison.track_a_id, Comparison.track_b_id):
                    duels = Comparison.playlist_id.in_(where), side.in_(today_of)
                    changed_side = {side.key: case(today_of, value=side)}
                    db.execute(update(Comparison).where(*duels).values(changed_side), execution_options=UNSYNCED)
                gone = PlaylistTrack.playlist_id.in_(where), PlaylistTrack.track_id.in_(today_of)
                db.execute(delete(PlaylistTrack).where(*gone), execution_options=UNSYNCED)
        if joined:
            # Two sets of duels became one: the next answer computes all the ratings again, as at the end of a round.
            db.execute(
                update(Playlist).where(Playlist.playlist_id.in_(joined)).values(since_refit=Playlist.nb_tracks),
                execution_options=UNSYNCED,
            )
        changed = Playlist.playlist_id.in_({playlist_id for where in moves.values() for playlist_id in where})
        self._replace_in_finals(db, moves.keys(), select(Playlist.user_id).where(changed))
        figures_service.tracks_changed(db, changed)
        shown = (
            select(PlaylistTrack.track_id)
            .join(Track)
            .where(PlaylistTrack.playlist_id == Playlist.playlist_id, PlaylistTrack.hidden.is_(None))
            .correlate(Playlist)
        )
        db.execute(
            update(Playlist)
            .where(changed)
            .values(
                nb_tracks=shown.with_only_columns(func.count()).scalar_subquery(),
                duration_sec=shown.with_only_columns(func.coalesce(func.sum(Track.duration_sec), 0)).scalar_subquery(),
            ),
            execution_options=UNSYNCED,
        )

    @staticmethod
    def _met(
        db: Session, groups: Mapping[tuple[int, int], list[Row]], found: Mapping[int, int]
    ) -> set[tuple[int, int]]:
        """The songs that played against their other number: the ranking showed both, and a song cannot meet itself."""
        several = {key: same for key, same in groups.items() if len(same) > 1}
        numbers = {row["track_id"] for same in several.values() for row in same}
        duels = db.execute(
            select(Comparison.playlist_id, Comparison.track_a_id, Comparison.track_b_id)
            .where(
                Comparison.playlist_id.in_({playlist_id for playlist_id, _ in several}),
                Comparison.track_a_id.in_(numbers),
                Comparison.track_b_id.in_(numbers),
            )
            .distinct()
        )
        return {(playlist_id, found.get(a, a)) for playlist_id, a, b in duels if found.get(a, a) == found.get(b, b)}

    @staticmethod
    def _replace_in_finals(db: Session, moves: Iterable[tuple[int, int]], people: Select[tuple[int]]) -> None:
        """Unless another of their rankings still shows the former number: its duels are then still in the final."""
        sides = FinalComparison.track_a_id, FinalComparison.track_b_id
        theirs = FinalComparison.user_id.in_(people)
        played = {t for side in sides for t in db.scalars(select(side).where(theirs).distinct())}
        for former, today in moves:
            if former not in played:
                continue
            elsewhere = (
                select(Playlist.user_id)
                .join(PlaylistTrack, PlaylistTrack.playlist_id == Playlist.playlist_id)
                .where(PlaylistTrack.track_id == former, PlaylistTrack.hidden.is_(None))
            )
            other = aliased(FinalComparison)
            met = select(other.user_id).where(
                or_(
                    and_(other.track_a_id == former, other.track_b_id == today),
                    and_(other.track_a_id == today, other.track_b_id == former),
                )
            )
            # Read first: the second side must be judged on what the first one saw.
            whose = FinalComparison.user_id.not_in(elsewhere), FinalComparison.user_id.not_in(met)
            here = theirs, *whose, or_(*(side == former for side in sides))
            ids = db.scalars(select(FinalComparison.comparison_id).where(*here)).all()
            for side in sides:
                duels = FinalComparison.comparison_id.in_(ids), side == former
                db.execute(update(FinalComparison).where(*duels).values({side.key: today}), execution_options=UNSYNCED)


def _as_one(same: list[Row], today: int) -> Row:
    """The line of a song in a ranking, from those of all its numbers there."""
    best = max(same, key=lambda row: (row["matches_played"], row["hidden"] is None))
    current = next((row for row in same if row["track_id"] == today), best)
    played = [row for row in same if row["matches_played"]]
    total = sum(row["matches_played"] for row in played)
    # Of two sets of duels, until the ratings are computed again from all of them.
    rating = sum(row["elo_rating"] * row["matches_played"] for row in played) / total if played else best["elo_rating"]
    states = {row["hidden"] for row in same}
    former = max((row for row in same if row["track_id"] != today), key=lambda row: row["hidden"] is None)
    return {
        **best,
        "track_id": today,
        "position": current["position"],
        "elo_rating": rating,
        **{count: sum(row[count] for row in same) for count in ("matches_played", "wins", "losses", "draws")},
        "hidden": None if None in states else "gone" if "gone" in states else "removed",
        "former_track_id": former["track_id"],
    }
