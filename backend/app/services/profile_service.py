from collections import Counter, defaultdict
from collections.abc import Iterable

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.ranking import PODIUM_FROM, record_of
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.track import Track
from app.schemas.playlists import Kind
from app.schemas.profiles import (
    ComparedRanking,
    ComparedTrack,
    ComparisonResponse,
    CompatibilityPublic,
    HiddenProfile,
    PodiumTrack,
    ProfilePlaylist,
    ProfileResponse,
    Records,
)
from app.schemas.social import UserSummary
from app.schemas.tracks import TrackPublic
from app.schemas.users import Socials
from app.services.access import open_to
from app.services.compatibility_service import SharedTrack
from app.services.final_service import FinalService
from app.services.friend_service import FriendService, blocked_with, friends_of
from app.services.group_service import GroupService
from app.services.skin_service import SkinService
from app.services.taste_service import InCommon, TasteService

# Of each kind, on the first page of a profile.
PREVIEW = 5
PODIUM = 3
EXAMPLES = 3


class ProfileService:
    def get_profile(self, db: Session, *, viewer: AppUser, code: str) -> ProfileResponse | HiddenProfile:
        person, is_open = self._person(db, viewer, code)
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
                select(func.count())
                .where(Comparison.user_id == person.user_id, Comparison.result != "S")
                .scalar_subquery(),
            )
        ).one()
        final = FinalService().load(db, user_id=person.user_id)
        favourites = self._tracks(db, final.favourites)
        return ProfileResponse(
            user=UserSummary.model_validate(person),
            relation=relation,
            socials=Socials.model_validate(person),
            member_since=person.created_at,
            nb_friends=nb_friends,
            nb_comparisons=nb_comparisons,
            nb_albums=len(by_kind["album"]),
            nb_playlists=len(by_kind["playlist"]),
            records=Records(**Counter(record for p in playlists if (record := record_of(p.nb_rounds)))),
            skins=SkinService.earned_by(db, person.user_id),
            mutual_friends=[] if is_me else friends.mutual_friends(db, viewer.user_id, person.user_id),
            albums=self._cards(db, by_kind["album"][:PREVIEW]),
            playlists=self._cards(db, by_kind["playlist"][:PREVIEW]),
            favourites=[favourites[track_id] for track_id in final.favourites],
            favourites_are_chosen=final.is_decided and bool(final.placed),
            groups=GroupService().list_of(db, viewer=viewer, person=person),
            compatibility=None if is_me else self._compatibility(db, viewer=viewer, playlists=playlists),
        )

    def list_playlists(self, db: Session, *, viewer: AppUser, code: str, kind: Kind) -> list[ProfilePlaylist]:
        """Everything of one kind, most ranked first."""
        person, is_open = self._person(db, viewer, code)
        if not is_open:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This profile is private")
        return self._cards(db, [p for p in self._shown(db, viewer, person) if p.kind == kind])

    def compare(self, db: Session, *, viewer: AppUser, code: str) -> ComparisonResponse | None:
        """The viewer and this person. None without enough in common, and with oneself."""
        person, is_open = self._person(db, viewer, code)
        if not is_open:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This profile is private")
        if person.user_id == viewer.user_id:
            return None
        common = TasteService().in_common(db, viewer=viewer, playlists=self._shown(db, viewer, person))
        if not common:
            return None
        found = common.compatibility
        compared = self._compared(db, common, found.tracks)
        rankings = []
        for r in found.rankings:
            mine, theirs = common.mine[r.key], common.theirs[r.key]
            their_first = next(t for t in r.tracks if t.theirs.place == 1)
            rankings.append(
                ComparedRanking(
                    kind=theirs.kind,
                    title=theirs.title,
                    artist=theirs.artist,
                    picture_med=theirs.picture_med,
                    my_playlist_id=mine.playlist_id,
                    their_playlist_id=theirs.playlist_id,
                    score=r.score,
                    nb_compared=len(r.tracks),
                    my_first=compared[r.tracks[0].track_id].track,
                    their_first=compared[their_first.track_id].track,
                )
            )
        return ComparisonResponse(
            score=found.score,
            is_sure=found.is_sure,
            tracks=list(compared.values()),
            both_love=[t.track_id for t in found.loved],
            only_i_love=[t.track_id for t in found.mine_only],
            only_they_love=[t.track_id for t in found.theirs_only],
            neither_loves=[t.track_id for t in found.left],
            disagreements=[t.track_id for t in found.opposed],
            rankings=rankings,
        )

    @staticmethod
    def _person(db: Session, viewer: AppUser, code: str) -> tuple[AppUser, bool]:
        """The person, and whether the viewer may see their profile."""
        row = db.execute(
            select(AppUser, open_to(viewer)).where(
                AppUser.code == code,
                AppUser.is_active,
                AppUser.is_guest.is_(False),
                # Not even a name.
                AppUser.user_id.not_in(blocked_with(viewer.user_id)),
            )
        ).one_or_none()
        if not row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This profile does not exist")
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
        top = self.top_tracks(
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

    def top_tracks(self, db: Session, playlists: list[Playlist]) -> dict[int, list[PodiumTrack]]:
        """The first tracks of each ranking, whether it is reliable or not."""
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

    def _compatibility(self, db: Session, *, viewer: AppUser, playlists: list[Playlist]) -> CompatibilityPublic | None:
        common = TasteService().in_common(db, viewer=viewer, playlists=playlists)
        return self.describe(db, common) if common else None

    def describe(self, db: Session, common: InCommon) -> CompatibilityPublic:
        found = common.compatibility
        loved, opposed = found.loved[:EXAMPLES], found.opposed[:EXAMPLES]
        compared = self._compared(db, common, [*loved, *opposed])
        return CompatibilityPublic(
            score=found.score,
            is_sure=found.is_sure,
            nb_tracks=len(found.tracks),
            both_love=[compared[t.track_id] for t in loved],
            disagreements=[compared[t.track_id] for t in opposed],
        )

    def _compared(self, db: Session, common: InCommon, shared: list[SharedTrack]) -> dict[int, ComparedTrack]:
        tracks = self._tracks(db, {t.track_id for t in shared})
        sizes = {r.key: len(r.tracks) for r in common.compatibility.rankings}
        return {
            t.track_id: ComparedTrack(
                track=tracks[t.track_id],
                my_love=t.mine.love,
                their_love=t.theirs.love,
                my_place=t.mine.place,
                their_place=t.theirs.place,
                nb_compared=sizes[t.ranking],
            )
            for t in shared
        }
