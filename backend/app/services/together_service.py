"""What someone and their friends, or a group, think of an album or a playlist together: one ranking from all their
duels, one voice each. Nothing is stored: it follows each duel. See docs/social-rules.md, docs/ranking-rules.md."""

from collections import Counter, defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Select, false, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.ranking import PLACEMENT_MATCH_THRESHOLD, PODIUM_FROM
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.playlists import Kind
from app.schemas.social import UserSummary
from app.services.access import counted_in_group, ranked_by_friends
from app.services.matchup_service import ANSWERS, SKIPPED, UNDO_SWEEPS
from app.services.playlist_service import same_music
from app.services.rating_service import Ranking, Tally, TrackRating, refit

# Alone, there is nothing to put together.
FROM = 2
# Those who played last. Beyond, one more voice no longer moves anything.
MOST_PEOPLE = 50
# Of the chart, today included: each costs a calculation.
MOST_MOMENTS = 60
# From one moment to the next, the ratings move little: they start from the former ones.
MOMENT_SWEEPS = 5
# Two copies of a playlist can be of different days. A friend who lacks more of mine than this share is left out: only
# the songs that everyone has are ranked, and theirs would take too many away.
MOST_MISSING = 1 / 4
# Fewer make no duel.
MIN_SONGS = 2
PODIUM = 3

# Who, the two tracks and what they answered.
Duel = tuple[int, int, int, int]


@dataclass
class CommonTrack:
    """A track as several people rank it, with the columns of ``PlaylistTrack`` that a ranking shows."""

    track: Track
    track_id: int
    position: int
    elo_rating: float
    doubt: float
    matches_played: int = 0
    wins: int = 0
    losses: int = 0
    draws: int = 0


@dataclass(frozen=True)
class Together:
    people: list[UserSummary]
    """Whose duels count, the current user first if theirs do. Empty with too few of them, like the tracks."""
    tracks: list[CommonTrack]


@dataclass(frozen=True)
class TogetherHistory:
    duels: list[int]
    ratings: dict[int, list[int]]


def to_reveal(viewer: AppUser) -> Select[tuple[int, int]]:
    """Those who answered a link of mine and whose ranking I have not seen yet, each with the ranking of the link: what
    is said of them there would tell part of it before."""
    return (
        select(InviteAnswer.user_id, Invite.playlist_id)
        .join(InviteAnswer.invite)
        .join(Invite.playlist)
        .where(
            Invite.user_id == viewer.user_id,
            InviteAnswer.answered_at.is_not(None),
            InviteAnswer.seen_at.is_(None),
        )
    )


class TogetherService:
    def get(self, db: Session, *, viewer: AppUser, kind: Kind, deezer_id: int) -> Together:
        return self._rank(db, *self._of_friends(db, viewer, kind, deezer_id))

    def get_of_group(self, db: Session, *, group_id: int, kind: Kind, deezer_id: int) -> Together:
        return self._rank(db, *self._of_group(db, group_id, kind, deezer_id))

    def nb_people_of_group(self, db: Session, *, group_id: int, kind: Kind, deezer_id: int) -> int:
        """Without computing anything: of a playlist, those whose copy is too different do not count."""
        return len(self._of_group(db, group_id, kind, deezer_id)[0])

    def podiums_of_group(
        self, db: Session, *, group_id: int, music: Sequence[tuple[Kind, int]]
    ) -> dict[tuple[Kind, int], tuple[list[int], list[Track]]]:
        """Of several rankings at once: whose duels count, and the first songs. The same as `get_of_group` says."""
        albums = {deezer_id for kind, deezer_id in music if kind == "album"}
        by_album: dict[int, list[Playlist]] = defaultdict(list)
        for playlist in db.scalars(
            select(Playlist).where(
                Playlist.album_id.in_(albums), Playlist.placement_progress >= PODIUM_FROM, counted_in_group(group_id)
            )
        ):
            by_album[playlist.album_id].append(playlist)
        songs = {
            album.album_id: list(album.tracks)
            for album in db.scalars(select(Album).where(Album.album_id.in_(albums)).options(selectinload(Album.tracks)))
        }
        found = {
            (kind, deezer_id): (by_album[deezer_id], songs.get(deezer_id, []))
            if kind == "album"
            else self._of_group(db, group_id, kind, deezer_id)
            for kind, deezer_id in music
        }
        duels: dict[int, list[tuple[Duel, int]]] = defaultdict(list)
        for who, first, second, result, times in db.execute(
            select(
                Comparison.playlist_id, Comparison.track_a_id, Comparison.track_b_id, Comparison.result, func.count()
            )
            .where(
                Comparison.playlist_id.in_([p.playlist_id for rankings, _ in found.values() for p in rankings]),
                Comparison.result != SKIPPED,
            )
            .group_by(Comparison.playlist_id, Comparison.track_a_id, Comparison.track_b_id, Comparison.result)
        ):
            duels[who].append(((who, first, second, ANSWERS[result]), times))
        podiums = {}
        for one, (rankings, tracks) in found.items():
            if len(rankings) < FROM:
                continue
            known = {t.track_id for t in tracks}
            played = Counter[Duel]()
            for p in rankings:
                played.update({duel: n for duel, n in duels[p.playlist_id] if known.issuperset(duel[1:3])})
            podiums[one] = [p.user_id for p in rankings], _order(tracks, played)[:PODIUM]
        return podiums

    def rankings_of_group(
        self, db: Session, *, group_id: int, kind: Kind, deezer_id: int
    ) -> tuple[list[Playlist], list[Track]]:
        """Those that count, and the songs they are about: what `lately` needs. Without computing anything."""
        return self._of_group(db, group_id, kind, deezer_id)

    def lately(
        self, db: Session, rankings: list[Playlist], songs: list[Track], *, since: datetime
    ) -> list[tuple[Track, int]]:
        """The ranking, best first, and how many places each song won since then: see `places_won`."""
        duels = self._dated_duels(db, rankings, songs, since=since)
        order = _order(songs, [duel for duel, _ in duels])
        won = places_won(order, songs, [duel for duel, is_new in duels if not is_new])
        return [(song, won.get(song.track_id, 0)) for song in order]

    def _rank(self, db: Session, rankings: list[Playlist], songs: list[Track]) -> Together:
        if not rankings:
            return Together([], [])
        duels = self._duels(db, rankings, songs)
        ranking = _rated(songs, duels)
        played = Counter[tuple[int, int]]()
        for _, first, second, answer in duels:
            for track_id, side in ((first, answer), (second, -answer)):
                played[track_id, (side > 0) - (side < 0)] += 1
        tracks = [
            CommonTrack(
                track=track,
                track_id=track.track_id,
                position=position,
                elo_rating=ranking.tracks[track.track_id].rating,
                doubt=ranking.tracks[track.track_id].doubt,
                matches_played=sum(played[track.track_id, side] for side in (1, 0, -1)),
                wins=played[track.track_id, 1],
                losses=played[track.track_id, -1],
                draws=played[track.track_id, 0],
            )
            for position, track in enumerate(songs, start=1)
        ]
        return Together(
            people=[UserSummary.model_validate(p.owner) for p in rankings],
            tracks=sorted(tracks, key=lambda t: -t.elo_rating),
        )

    def history(self, db: Session, *, viewer: AppUser, kind: Kind, deezer_id: int) -> TogetherHistory:
        """The ratings along all the duels, in the order they were played. Neither when, nor by whom."""
        return self._move(db, *self._of_friends(db, viewer, kind, deezer_id))

    def history_of_group(self, db: Session, *, group_id: int, kind: Kind, deezer_id: int) -> TogetherHistory:
        return self._move(db, *self._of_group(db, group_id, kind, deezer_id))

    def _move(self, db: Session, rankings: list[Playlist], songs: list[Track]) -> TogetherHistory:
        return history_of(self._duels(db, rankings, songs), _start(songs)) if rankings else TogetherHistory([], {})

    def _of_group(self, db: Session, group_id: int, kind: Kind, deezer_id: int) -> tuple[list[Playlist], list[Track]]:
        """In an order that does not depend on who looks. Of a playlist, the latest copy that one of them took."""
        rankings = list(
            db.scalars(
                select(Playlist)
                .where(
                    same_music(kind, deezer_id), Playlist.placement_progress >= PODIUM_FROM, counted_in_group(group_id)
                )
                .order_by(Playlist.synced_at.desc(), Playlist.playlist_id)
                .limit(MOST_PEOPLE)
            )
        )
        return self._with_songs(db, rankings, kind, deezer_id, mine=None)

    def _of_friends(
        self, db: Session, viewer: AppUser, kind: Kind, deezer_id: int
    ) -> tuple[list[Playlist], list[Track]]:
        """The rankings that count, mine first, and the songs they are about. Nothing with too few of either."""
        rankings = list(
            db.scalars(
                select(Playlist)
                .where(
                    same_music(kind, deezer_id),
                    Playlist.placement_progress >= PODIUM_FROM,
                    or_(
                        Playlist.user_id == viewer.user_id,
                        ranked_by_friends(viewer)
                        & Playlist.user_id.not_in(
                            to_reveal(viewer).where(same_music(kind, deezer_id)).with_only_columns(InviteAnswer.user_id)
                        ),
                    ),
                )
                .order_by(
                    (Playlist.user_id == viewer.user_id).desc(), Playlist.last_duel_at.desc(), Playlist.playlist_id
                )
                .limit(MOST_PEOPLE)
            )
        )
        # Of a playlist, my copy says which songs, even when I have not played enough for it to count.
        mine = None
        if kind == "playlist" and len(rankings) >= FROM:
            mine = db.scalar(
                select(Playlist.playlist_id).where(
                    Playlist.user_id == viewer.user_id, same_music(kind, deezer_id), Playlist.nb_tracks > 0
                )
            )
        return self._with_songs(db, rankings, kind, deezer_id, mine=mine)

    def _with_songs(
        self, db: Session, rankings: list[Playlist], kind: Kind, deezer_id: int, *, mine: int | None
    ) -> tuple[list[Playlist], list[Track]]:
        if len(rankings) < FROM:
            return [], []
        if kind == "album":
            return rankings, list(db.get_one(Album, deezer_id).tracks)
        rankings, songs = self._same_version(db, rankings, mine=mine)
        return (rankings, songs) if len(rankings) >= FROM and len(songs) >= MIN_SONGS else ([], [])

    @staticmethod
    def _same_version(db: Session, rankings: list[Playlist], *, mine: int | None) -> tuple[list[Playlist], list[Track]]:
        """
        Of a playlist, everyone has the songs of the day they took it. Those who have nearly all of mine, and the songs
        that all of them have, in my order. Without a copy of mine, the version closest to the most rankings stands for
        it, the latest first.
        """
        ids = {mine or rankings[0].playlist_id, *(p.playlist_id for p in rankings)}
        songs: dict[int, dict[int, int]] = {playlist_id: {} for playlist_id in ids}
        for playlist_id, track_id, position in db.execute(
            select(PlaylistTrack.playlist_id, PlaylistTrack.track_id, PlaylistTrack.position).where(
                PlaylistTrack.playlist_id.in_(ids), PlaylistTrack.hidden.is_(None)
            )
        ):
            songs[playlist_id][track_id] = position
        # One that was never opened has no songs yet.
        close = [
            (version, [p for p in rankings if p.playlist_id == of or _is_near(version, songs[p.playlist_id])])
            for of in ([mine] if mine and songs[mine] else [p.playlist_id for p in rankings])
            if (version := songs[of])
        ]
        if not close:
            return [], []
        version, kept = max(close, key=lambda found: len(found[1]))
        common = set(version).intersection(*(songs[p.playlist_id] for p in kept))
        tracks = db.scalars(select(Track).where(Track.track_id.in_(common)))
        return kept, sorted(tracks, key=lambda t: (version[t.track_id], t.track_id))

    def _duels(self, db: Session, rankings: Sequence[Playlist], songs: Iterable[Track]) -> list[Duel]:
        return [duel for duel, _ in self._dated_duels(db, rankings, songs)]

    @staticmethod
    def _dated_duels(
        db: Session, rankings: Sequence[Playlist], songs: Iterable[Track], *, since: datetime | None = None
    ) -> list[tuple[Duel, bool]]:
        """Those between two of the songs: the others left the album since, or are not in the version of everyone.
        Each with whether it was played after ``since``."""
        known = {song.track_id for song in songs}
        rows = db.execute(
            select(
                Comparison.playlist_id,
                Comparison.track_a_id,
                Comparison.track_b_id,
                Comparison.result,
                false() if since is None else Comparison.created_at > since,
            )
            .where(Comparison.playlist_id.in_([p.playlist_id for p in rankings]), Comparison.result != SKIPPED)
            .order_by(Comparison.comparison_id)
        )
        return [
            ((who, *pair, ANSWERS[result]), is_new) for who, *pair, result, is_new in rows if known.issuperset(pair)
        ]


def history_of(duels: Sequence[Duel], ranking: Ranking) -> TogetherHistory:
    step = max(1, -(-len(duels) // (MOST_MOMENTS - 1)))
    moments = [*range(0, len(duels), step), len(duels)]
    ratings: dict[int, list[int]] = {track_id: [round(t.rating)] for track_id, t in ranking.tracks.items()}
    counts = Counter[Duel]()
    for before, now in zip(moments, moments[1:], strict=False):
        counts.update(duels[before:now])
        # The last one is the ranking that the list shows.
        refit(ranking, _of(counts), sweeps=UNDO_SWEEPS if now == len(duels) else MOMENT_SWEEPS)
        for track_id, track in ranking.tracks.items():
            ratings[track_id].append(round(track.rating))
    return TogetherHistory(moments, ratings)


def places_won(order: Sequence[Track], songs: Sequence[Track], before: Iterable[Duel]) -> dict[int, int]:
    """
    From the ranking that the duels ``before`` made to ``order``, best first; negative when lost. Only those who had
    played enough by then counted in it. Nothing for a song that had not played, nor for any when too few counted.
    """
    before = list(before)
    played = Counter((who, track_id) for who, first, second, _ in before for track_id in (first, second))
    settled = Counter[int]()
    for (who, _), nb_duels in played.items():
        settled[who] += min(nb_duels, PLACEMENT_MATCH_THRESHOLD)
    counted = {who for who, n in settled.items() if n >= PODIUM_FROM * PLACEMENT_MATCH_THRESHOLD * len(songs)}
    if len(counted) < FROM:
        return {}
    known = {track_id for who, track_id in played if who in counted}
    then = _order(songs, [duel for duel in before if duel[0] in counted])
    places = {song.track_id: place for place, song in enumerate(then)}
    return {s.track_id: places[s.track_id] - place for place, s in enumerate(order) if s.track_id in known}


def _rated(songs: Iterable[Track], duels: Iterable[Duel] | Counter[Duel]) -> Ranking:
    ranking = _start(songs)
    refit(ranking, _tallies(duels), sweeps=UNDO_SWEEPS)
    return ranking


def _order(songs: Sequence[Track], duels: Iterable[Duel] | Counter[Duel]) -> list[Track]:
    """Best first, as the page of the ranking shows them."""
    ratings = _rated(songs, duels).tracks
    return sorted(songs, key=lambda song: -ratings[song.track_id].rating)


def _start(tracks: Iterable[Track]) -> Ranking:
    return Ranking(tracks={track.track_id: TrackRating() for track in tracks})


def _tallies(duels: Iterable[Duel] | Counter[Duel]) -> list[Tally]:
    return _of(Counter(duels))


def _of(counts: Counter[Duel]) -> list[Tally]:
    # In the same order whatever that of the duels: the last figures of a calculation depend on it.
    return [Tally(*duel, count) for duel, count in sorted(counts.items())]


def _is_near(version: dict[int, int], songs: dict[int, int]) -> bool:
    """Whether a copy of a playlist has nearly all the songs of a version of it."""
    return len(version.keys() - songs.keys()) <= MOST_MISSING * len(version)
