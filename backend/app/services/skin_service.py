from collections import Counter
from collections.abc import Iterable
from datetime import UTC, datetime, tzinfo

from fastapi import HTTPException, status
from sqlalchemy import Integer, delete, exists, extract, func, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.ranking import RECORDS
from app.core.skins import CLASSIC, OLD, SKINS, UNBEATEN, Feats, earned, habits
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.final_comparison import FinalComparison
from app.models.invite import Invite
from app.models.playlist import Playlist
from app.models.playlist_track import PlaylistTrack
from app.models.user_skin import UserSkin
from app.schemas.skins import SkinPublic
from app.services.friend_service import friends_of
from app.services.playlist_service import accessible_to


class SkinService:
    def collection(self, db: Session, *, user: AppUser, zone: tzinfo = UTC) -> list[SkinPublic]:
        """Every skin, after giving those just earned: no other moment has to think of it. `zone`: where they live."""
        seen = self._owned(db, user.user_id)
        if missing := [name for name in earned(self._feats(db, user.user_id, zone)) if name not in seen]:
            self._give(db, user.user_id, missing)
            seen |= dict.fromkeys(missing, False)
        return [
            SkinPublic(name=CLASSIC, is_earned=True),
            *(
                SkinPublic(name=name, how=skin.how, is_earned=name in seen, is_new=seen.get(name) is False)
                for name, skin in SKINS.items()
            ),
        ]

    def mark_seen(self, db: Session, *, user: AppUser) -> None:
        db.execute(update(UserSkin).where(UserSkin.user_id == user.user_id).values(is_seen=True))
        db.commit()

    def unlock_all(self, db: Session, *, user: AppUser) -> None:
        """For the test mode."""
        self._give(db, user.user_id, SKINS)
        self.mark_seen(db, user=user)

    def keep_earned(self, db: Session, *, user: AppUser) -> None:
        """Undoes `unlock_all`. One earned by a ranking deleted since goes too: nothing tells it from the others."""
        kept = earned(self._feats(db, user.user_id))
        db.execute(delete(UserSkin).where(UserSkin.user_id == user.user_id, UserSkin.skin.not_in(kept)))
        if user.record_skin not in kept:
            user.record_skin = None
        db.commit()

    def choose(self, db: Session, *, user: AppUser, skin: str) -> AppUser:
        if skin != CLASSIC and skin not in self._owned(db, user.user_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You haven't earned this skin yet")
        user.record_skin = skin
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def _give(db: Session, user_id: int, names: Iterable[str]) -> None:
        dialect = postgresql if db.get_bind().dialect.name == "postgresql" else sqlite
        # Two pages may ask at the same time.
        db.execute(
            dialect.insert(UserSkin)
            .values([{"user_id": user_id, "skin": name} for name in names])
            .on_conflict_do_nothing()
        )
        db.commit()

    @staticmethod
    def earned_by(db: Session, user_id: int) -> list[str]:
        """Oldest first. Those earned since this person last opened the home page are not given yet."""
        query = select(UserSkin.skin).where(UserSkin.user_id == user_id).order_by(UserSkin.earned_at, UserSkin.skin)
        return list(db.scalars(query))

    @staticmethod
    def _owned(db: Session, user_id: int) -> dict[str, bool]:
        """The skins someone earned, and whether they have seen each one."""
        rows = db.execute(select(UserSkin.skin, UserSkin.is_seen).where(UserSkin.user_id == user_id))
        return {name: is_seen for name, is_seen in rows}

    @staticmethod
    def _feats(db: Session, user_id: int, zone: tzinfo = UTC) -> Feats:
        answered = (Comparison.user_id == user_id, Comparison.result != "S")
        # By quarter of an hour, since no time zone is finer: far fewer rows than duels.
        quarter = [extract(part, Comparison.created_at).cast(Integer) for part in ("year", "month", "day", "hour")]
        quarter.append(extract("minute", Comparison.created_at).cast(Integer) // 15)
        played = [
            (ranking, datetime(year, month, day, hour, part * 15, tzinfo=UTC).astimezone(zone), duels)
            for ranking, year, month, day, hour, part, duels in db.execute(
                select(Comparison.playlist_id, *quarter, func.count())
                .where(*answered)
                .group_by(Comparison.playlist_id, *quarter)
            )
        ]
        on_one: Counter = Counter()
        for ranking, _, duels in played:
            on_one[ranking] += duels

        # As on the home page: their rankings, and those they share.
        playlists = db.scalars(select(Playlist).where(accessible_to(user_id))).all()
        mine = Playlist.user_id == user_id
        undecided, friends, has_final, has_unbeaten, has_own_cover, has_own_avatar, has_invited = db.execute(
            select(
                select(func.count()).where(Comparison.user_id == user_id, Comparison.result == "D").scalar_subquery(),
                select(func.count()).select_from(friends_of(user_id).subquery()).scalar_subquery(),
                exists().where(FinalComparison.user_id == user_id, FinalComparison.is_last),
                exists().where(
                    PlaylistTrack.playlist_id.in_([p.playlist_id for p in playlists]),
                    PlaylistTrack.wins >= UNBEATEN,
                    PlaylistTrack.losses == 0,
                ),
                exists().where(mine, Playlist.cover_url.is_not(None)),
                exists().where(AppUser.user_id == user_id, AppUser.avatar_design.is_not(None)),
                exists().where(mine, Invite.playlist_id == Playlist.playlist_id),
            )
        ).one()
        gold = [p for p in playlists if p.nb_rounds >= RECORDS["gold"]]
        artists = Counter(p.artist for p in gold if p.artist)
        return Feats(
            habits=habits(played),
            duels_on_one=max(on_one.values(), default=0),
            undecided=undecided,
            gold=len(gold),
            platinum=sum(p.nb_rounds >= RECORDS["platinum"] for p in gold),
            diamond=sum(p.nb_rounds >= RECORDS["diamond"] for p in gold),
            shared=sum(p.nb_members > 0 for p in gold),
            artists=len(artists),
            same_artist=max(artists.values(), default=0),
            decades=len({p.release_date.year // 10 for p in gold if p.release_date}),
            most_tracks=max((p.nb_tracks for p in gold), default=0),
            hours=sum(p.duration_sec for p in gold) / 3600,
            has_old=any(p.release_date.year < OLD for p in gold if p.release_date),
            friends=friends,
            has_final=has_final,
            has_unbeaten=has_unbeaten,
            has_own_cover=has_own_cover,
            has_own_avatar=has_own_avatar,
            has_invited=has_invited,
        )
