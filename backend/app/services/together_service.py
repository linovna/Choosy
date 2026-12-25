"""What someone and their friends think of an album together: one ranking from all their duels, as if they shared it.
Nothing is stored: it follows each duel. The rules are in docs/social-rules.md and docs/ranking-rules.md."""

from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from sqlalchemy import Select, and_, or_, select
from sqlalchemy.orm import Session

from app.core.ranking import PODIUM_FROM
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.track import Track
from app.schemas.social import UserSummary
from app.services.access import ranked_by_friends
from app.services.matchup_service import ANSWERS, SKIPPED, UNDO_SWEEPS
from app.services.playlist_service import PlaylistService
from app.services.rating_service import Ranking, Tally, TrackRating, refit
from app.services.sharing_service import PersonalTrack

# Alone, there is nothing to put together.
FROM = 2
# Those who played last. Beyond, one more voice no longer moves anything.
MOST_PEOPLE = 50
# Of the chart, today included: each costs a calculation.
MOST_MOMENTS = 60
# From one moment to the next, the ratings move little: they start from the former ones.
MOMENT_SWEEPS = 5

# Who, the two tracks and what they answered.
Duel = tuple[int, int, int, int]


@dataclass(frozen=True)
class Together:
    people: list[UserSummary]
    """Whose duels count, the current user first if theirs do. Empty with too few of them, like the tracks."""
    tracks: list[PersonalTrack]


@dataclass(frozen=True)
class TogetherHistory:
    duels: list[int]
    ratings: dict[int, list[int]]


class TogetherService:
    def get(self, db: Session, *, viewer: AppUser, album_id: int) -> Together:
        rankings = self._rankings(db, viewer, album_id)
        if len(rankings) < FROM:
            return Together([], [])
        album = db.get_one(Album, album_id)
        duels = self._duels(db, rankings)
        ranking = _start(album.tracks)
        refit(ranking, _tallies(duels), sweeps=UNDO_SWEEPS)
        played = Counter[tuple[int, int]]()
        for _, first, second, answer in duels:
            for track_id, side in ((first, answer), (second, -answer)):
                played[track_id, (side > 0) - (side < 0)] += 1
        tracks = [
            PersonalTrack(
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
            for position, track in enumerate(album.tracks, start=1)
        ]
        return Together(
            people=[UserSummary.model_validate(p.owner) for p in rankings],
            tracks=sorted(tracks, key=lambda t: -t.elo_rating),
        )

    def history(self, db: Session, *, viewer: AppUser, album_id: int) -> TogetherHistory:
        """The ratings along all the duels, in the order they were played. Neither when, nor by whom."""
        rankings = self._rankings(db, viewer, album_id)
        if len(rankings) < FROM:
            return TogetherHistory([], {})
        album = db.get_one(Album, album_id)
        return history_of(self._duels(db, rankings), _start(album.tracks))

    def history_of_mine(self, db: Session, *, viewer: AppUser, playlist_id: int) -> TogetherHistory:
        """In a playlist ranked together, how my own ranking moved, from my duels only."""
        PlaylistService().get_playlist(db, user_id=viewer.user_id, playlist_id=playlist_id)
        track_ids = db.scalars(select(PlaylistTrack.track_id).where(PlaylistTrack.playlist_id == playlist_id))
        rows = db.execute(
            select(Comparison.track_a_id, Comparison.track_b_id, Comparison.result)
            .where(
                Comparison.playlist_id == playlist_id,
                Comparison.user_id == viewer.user_id,
                Comparison.result != SKIPPED,
            )
            .order_by(Comparison.comparison_id)
        )
        duels = [(viewer.user_id, first, second, ANSWERS[result]) for first, second, result in rows]
        if not duels:
            return TogetherHistory([], {})
        return history_of(duels, Ranking(tracks={track_id: TrackRating() for track_id in track_ids}))

    def _rankings(self, db: Session, viewer: AppUser, album_id: int) -> list[Playlist]:
        """Those that count: far enough to say something, mine first."""
        rankings = db.scalars(
            select(Playlist)
            .where(
                Playlist.album_id == album_id,
                Playlist.placement_progress >= PODIUM_FROM,
                or_(
                    and_(Playlist.user_id == viewer.user_id, ~Playlist.members.any()),
                    and_(ranked_by_friends(viewer), Playlist.user_id.not_in(self._to_reveal(viewer, album_id))),
                ),
            )
            .order_by((Playlist.user_id == viewer.user_id).desc(), Playlist.last_duel_at.desc(), Playlist.playlist_id)
            .limit(MOST_PEOPLE)
        )
        return list(rankings)

    @staticmethod
    def _to_reveal(viewer: AppUser, album_id: int) -> Select[tuple[int]]:
        """Those who answered a link of mine and whose ranking I have not seen yet: it would tell part of it before."""
        return (
            select(InviteAnswer.user_id)
            .join(InviteAnswer.invite)
            .join(Invite.playlist)
            .where(
                Invite.user_id == viewer.user_id,
                Playlist.album_id == album_id,
                InviteAnswer.answered_at.is_not(None),
                InviteAnswer.seen_at.is_(None),
            )
        )

    @staticmethod
    def _duels(db: Session, rankings: Sequence[Playlist]) -> list[Duel]:
        rows = db.execute(
            select(Comparison.playlist_id, Comparison.track_a_id, Comparison.track_b_id, Comparison.result)
            .where(Comparison.playlist_id.in_([p.playlist_id for p in rankings]), Comparison.result != SKIPPED)
            .order_by(Comparison.comparison_id)
        )
        return [(who, first, second, ANSWERS[result]) for who, first, second, result in rows]


def history_of(duels: Sequence[Duel], ranking: Ranking) -> TogetherHistory:
    # A track that left the album since is no longer in it.
    duels = [duel for duel in duels if duel[1] in ranking.tracks and duel[2] in ranking.tracks]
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


def _start(tracks: Iterable[Track]) -> Ranking:
    return Ranking(tracks={track.track_id: TrackRating() for track in tracks})


def _tallies(duels: Iterable[Duel]) -> list[Tally]:
    return _of(Counter(duels))


def _of(counts: Counter[Duel]) -> list[Tally]:
    # In the same order whatever that of the duels: the last figures of a calculation depend on it.
    return [Tally(*duel, count) for duel, count in sorted(counts.items())]
