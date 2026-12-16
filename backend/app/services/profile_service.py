from collections import defaultdict
from collections.abc import Iterable

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.ranking import COMPARABLE_FROM, PLACEMENT_MATCH_THRESHOLD, PODIUM_FROM
from app.models.app_user import AppUser, has_username
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.track import Track
from app.schemas.playlists import Kind
from app.schemas.profiles import (
    AgreementPublic,
    Disagreement,
    HiddenProfile,
    PodiumTrack,
    ProfilePlaylist,
    ProfileResponse,
)
from app.schemas.social import UserSummary
from app.schemas.tracks import TrackPublic
from app.services.agreement_service import LOVED, MIN_TRACKS, OPPOSED, count_pairs, ranks
from app.services.friend_service import FriendService, friends_of
from app.services.playlist_service import open_to

# Of each kind, on the first page of a profile.
PREVIEW = 5
PODIUM = 3
FAVOURITES = 5
EXAMPLES = 3


class ProfileService:
    def get_profile(self, db: Session, *, viewer: AppUser, username: str) -> ProfileResponse | HiddenProfile:
        person, is_open = self._person(db, viewer, username)
        friends = FriendService()
        relation = friends.relation(db, viewer.user_id, person.user_id)
        if not is_open:
            return HiddenProfile(user=UserSummary.model_validate(person), relation=relation)
        is_me = relation == "self"

        playlists = self._shown(db, viewer, person)
        by_kind = {kind: [p for p in playlists if p.kind == kind] for kind in ("album", "playlist")}
        nb_friends, nb_comparisons = db.execute(
            select(
                select(func.count()).select_from(friends_of(person.user_id).subquery()).scalar_subquery(),
                select(func.count()).where(Comparison.user_id == person.user_id).scalar_subquery(),
            )
        ).one()
        return ProfileResponse(
            user=UserSummary.model_validate(person),
            relation=relation,
            member_since=person.created_at,
            nb_friends=nb_friends,
            nb_comparisons=nb_comparisons,
            nb_albums=len(by_kind["album"]),
            nb_playlists=len(by_kind["playlist"]),
            mutual_friends=[] if is_me else friends.mutual_friends(db, viewer.user_id, person.user_id),
            albums=self._cards(db, by_kind["album"][:PREVIEW]),
            playlists=self._cards(db, by_kind["playlist"][:PREVIEW]),
            favourites=self._favourites(db, playlists),
            agreement=None if is_me else self._agreement(db, viewer=viewer, playlists=playlists),
        )

    def list_playlists(self, db: Session, *, viewer: AppUser, username: str, kind: Kind) -> list[ProfilePlaylist]:
        """Everything of one kind, most ranked first."""
        person, is_open = self._person(db, viewer, username)
        if not is_open:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This profile is private")
        return self._cards(db, [p for p in self._shown(db, viewer, person) if p.kind == kind])

    @staticmethod
    def _person(db: Session, viewer: AppUser, username: str) -> tuple[AppUser, bool]:
        """The person, and whether the viewer may see their profile."""
        row = db.execute(
            select(AppUser, open_to(viewer)).where(
                has_username(username), AppUser.is_active, AppUser.is_guest.is_(False)
            )
        ).one_or_none()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Nobody has this name")
        person, is_open = row
        return person, is_open

    @staticmethod
    def _shown(db: Session, viewer: AppUser, person: AppUser) -> list[Playlist]:
        """What an open profile lists. One sees one's own hidden playlists too."""
        query = select(Playlist).where(Playlist.user_id == person.user_id)
        if viewer.user_id != person.user_id:
            query = query.where(Playlist.is_hidden.is_(False))
        return list(db.scalars(query.order_by(Playlist.nb_comparisons.desc(), Playlist.playlist_id.desc())))

    def _cards(self, db: Session, playlists: list[Playlist]) -> list[ProfilePlaylist]:
        top = self._top_tracks(
            db, [p for p in playlists if p.kind == "playlist" and p.placement_progress >= PODIUM_FROM]
        )
        return [ProfilePlaylist.model_validate(p).model_copy(update={"podium": top[p.playlist_id]}) for p in playlists]

    @staticmethod
    def _tracks(db: Session, track_ids: Iterable[int]) -> dict[int, TrackPublic]:
        rows = db.scalars(select(Track).where(Track.track_id.in_(track_ids)))
        return {t.track_id: TrackPublic.model_validate(t) for t in rows}

    @staticmethod
    def _ranked(playlists: list[Playlist]):
        """Every track of these playlists with its place, in the order of the playlist page."""
        return (
            select(
                PlaylistTrack.playlist_id,
                PlaylistTrack.track_id,
                PlaylistTrack.matches_played,
                func.row_number()
                .over(
                    partition_by=PlaylistTrack.playlist_id,
                    order_by=RANKING_ORDER,
                )
                .label("place"),
            )
            .where(PlaylistTrack.playlist_id.in_([p.playlist_id for p in playlists]), PlaylistTrack.hidden.is_(None))
            .subquery()
        )

    def _top_tracks(self, db: Session, playlists: list[Playlist]) -> dict[int, list[PodiumTrack]]:
        top: dict[int, list[PodiumTrack]] = defaultdict(list)
        if not playlists:
            return top
        ranked = self._ranked(playlists)
        rows = db.execute(
            select(ranked.c.playlist_id, Track.track_id, Track.title, Track.cover_url)
            .join(Track, Track.track_id == ranked.c.track_id)
            .where(ranked.c.place <= PODIUM)
            .order_by(ranked.c.playlist_id, ranked.c.place)
        )
        for row in rows:
            top[row.playlist_id].append(PodiumTrack.model_validate(row))
        return top

    def _favourites(self, db: Session, playlists: list[Playlist]) -> list[TrackPublic]:
        """Best placed tracks. First of a hundred comes before first of ten."""
        alone = {
            p.playlist_id: p.nb_tracks for p in playlists if p.nb_members == 0 and p.placement_progress >= PODIUM_FROM
        }
        if not alone:
            return []
        ranked = self._ranked([p for p in playlists if p.playlist_id in alone])
        rows = db.execute(
            select(ranked.c.playlist_id, ranked.c.track_id, ranked.c.place).where(
                ranked.c.place <= FAVOURITES, ranked.c.matches_played >= PLACEMENT_MATCH_THRESHOLD
            )
        ).all()
        ordered = sorted(rows, key=lambda r: (r.place / alone[r.playlist_id], r.track_id))
        best = list(dict.fromkeys(r.track_id for r in ordered))[:FAVOURITES]
        tracks = self._tracks(db, best)
        return [tracks[track_id] for track_id in best]

    def _agreement(self, db: Session, *, viewer: AppUser, playlists: list[Playlist]) -> AgreementPublic | None:
        """`playlists` are those the viewer may see: a hidden one must not show through the score."""
        theirs = {(p.kind, p.deezer_id): p.playlist_id for p in playlists if p.nb_members == 0}
        mine = {
            (p.kind, p.deezer_id): p.playlist_id
            for p in db.scalars(
                select(Playlist).where(
                    Playlist.user_id == viewer.user_id,
                    or_(
                        Playlist.album_id.in_([i for kind, i in theirs if kind == "album"]),
                        Playlist.deezer_playlist_id.in_([i for kind, i in theirs if kind == "playlist"]),
                    ),
                    ~Playlist.members.any(),
                )
            )
        }
        if not mine:
            return None
        ratings: dict[int, dict[int, float]] = defaultdict(dict)
        rows = db.execute(
            select(PlaylistTrack.playlist_id, PlaylistTrack.track_id, PlaylistTrack.elo_rating).where(
                PlaylistTrack.playlist_id.in_([*mine.values(), *(theirs[source] for source in mine)]),
                PlaylistTrack.hidden.is_(None),
                PlaylistTrack.matches_played >= COMPARABLE_FROM,
            )
        )
        for playlist_id, track_id, rating in rows:
            ratings[playlist_id][track_id] = rating

        same = opposite = 0
        seen: set[int] = set()
        loved: dict[int, float] = {}
        opposed: dict[int, tuple[float, int, int]] = {}
        for source, my_playlist in mine.items():
            a, b = ratings[my_playlist], ratings[theirs[source]]
            common = a.keys() & b.keys()
            if len(common) < MIN_TRACKS:
                continue
            seen |= common
            s, o = count_pairs(a, b)
            same, opposite = same + s, opposite + o
            my_ranks, their_ranks = ranks(a, common), ranks(b, common)
            for track_id in common:
                places = my_ranks[track_id], their_ranks[track_id]
                worst, gap = max(places) / len(common), abs(places[0] - places[1]) / len(common)
                if worst <= LOVED:
                    loved[track_id] = min(worst, loved.get(track_id, 1))
                if gap >= OPPOSED:
                    opposed[track_id] = max((gap, *places), opposed.get(track_id, (0, 0, 0)))
        if same + opposite == 0:
            return None

        best = sorted(loved, key=lambda t: (loved[t], t))[:EXAMPLES]
        worst = sorted(opposed, key=lambda t: (-opposed[t][0], t))[:EXAMPLES]
        tracks = self._tracks(db, {*best, *worst})
        return AgreementPublic(
            share=same / (same + opposite),
            nb_tracks=len(seen),
            both_love=[tracks[t] for t in best],
            disagreements=[
                Disagreement(track=tracks[t], my_rank=opposed[t][1], their_rank=opposed[t][2]) for t in worst
            ],
        )
