from collections import Counter, defaultdict
from collections.abc import Iterable
from datetime import UTC, datetime, tzinfo

from fastapi import HTTPException, status
from sqlalchemy import Integer, Row, and_, delete, exists, extract, func, or_, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.ranking import RECORDS
from app.core.skins import CLASSIC, LONG, OLD, SKINS, UNBEATEN, UPSET, Feats, earned
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.final_comparison import FinalComparison
from app.models.invite import Invite
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.track import Track
from app.models.user_skin import UserSkin
from app.schemas.skins import SkinPublic
from app.services.friend_service import friends_of
from app.services.playlist_service import accessible_to, ranked_by_friends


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
        mine = Comparison.user_id == user_id
        # By quarter of an hour, since no time zone is finer: far fewer rows than duels.
        quarter = [extract(part, Comparison.created_at).cast(Integer) for part in ("year", "month", "day", "hour")]
        quarter.append(extract("minute", Comparison.created_at).cast(Integer) // 15)
        by_day, by_ranking = Counter(), Counter()
        played_at_night = False
        for ranking, year, month, day, hour, part, duels in db.execute(
            select(Comparison.playlist_id, *quarter, func.count())
            .where(mine, Comparison.result != "S")
            .group_by(Comparison.playlist_id, *quarter)
        ):
            at = datetime(year, month, day, hour, part * 15, tzinfo=UTC).astimezone(zone)
            by_day[at.date()] += duels
            by_ranking[ranking] += duels
            played_at_night |= 2 <= at.hour < 6

        # As on the home page: their rankings, and those they share.
        playlists = db.scalars(select(Playlist).where(accessible_to(user_id))).all()
        gap = Comparison.rating_a_before - Comparison.rating_b_before
        duels_like = select(func.count()).where(mine)
        owned = Playlist.user_id == user_id
        told = db.execute(
            select(
                duels_like.where(Comparison.result == "D").scalar_subquery().label("undecided"),
                duels_like.where(Comparison.result.in_(("A+", "B+"))).scalar_subquery().label("much_better"),
                select(func.count()).select_from(friends_of(user_id).subquery()).scalar_subquery().label("friends"),
                exists().where(FinalComparison.user_id == user_id, FinalComparison.is_last).label("has_final"),
                exists()
                .where(
                    PlaylistTrack.playlist_id.in_([p.playlist_id for p in playlists]),
                    PlaylistTrack.wins >= UNBEATEN,
                    PlaylistTrack.losses == 0,
                )
                .label("has_unbeaten"),
                exists()
                .where(
                    mine,
                    or_(
                        and_(Comparison.result.in_(("A", "A+")), gap <= -UPSET),
                        and_(Comparison.result.in_(("B", "B+")), gap >= UPSET),
                    ),
                )
                .label("has_upset"),
                exists().where(owned, Playlist.cover_url.is_not(None)).label("has_own_cover"),
                exists().where(owned, Invite.playlist_id == Playlist.playlist_id).label("has_invited"),
            )
        ).one()
        gold = [p for p in playlists if p.nb_rounds >= RECORDS["gold"]]
        songs = SkinService._songs(db, gold)
        albums = [p for p in gold if p.kind == "album"]
        dated = [p.release_date.year for p in gold if p.release_date]
        artists = Counter(p.artist for p in gold if p.artist)
        user = db.get_one(AppUser, user_id)
        return Feats(
            **told._mapping,
            duels=by_day.total(),
            duels_in_a_day=max(by_day.values(), default=0),
            duels_on_one=max(by_ranking.values(), default=0),
            gold=len(gold),
            platinum=sum(p.nb_rounds >= RECORDS["platinum"] for p in gold),
            diamond=sum(p.nb_rounds >= RECORDS["diamond"] for p in gold),
            shared=sum(p.nb_members > 0 for p in gold),
            partners=max((p.nb_members for p in playlists), default=0),
            artists=len(artists),
            same_artist=max(artists.values(), default=0),
            same_year=max(Counter(dated).values(), default=0),
            decades=len({year // 10 for year in dated}),
            most_tracks=max((p.nb_tracks for p in gold), default=0),
            hours=sum(p.duration_sec for p in gold) / 3600,
            has_old=any(year < OLD for year in dated),
            has_long_song=any(song.duration_sec > LONG * 60 for ranked in songs.values() for song in ranked),
            has_last_first=any(
                ranked[0].position == max(song.position for song in ranked)
                for p in albums
                if len(ranked := songs[p.playlist_id]) > 1
            ),
            has_all_winners=any(all(song.wins for song in songs[p.playlist_id]) for p in albums),
            has_shared_favourite=SkinService._shares_a_favourite(db, user, gold, songs),
            has_own_avatar=user.avatar_design is not None,
            has_deezer=user.deezer_profile_id is not None,
            played_at_night=played_at_night,
        )

    @staticmethod
    def _songs(db: Session, rankings: list[Playlist]) -> dict[int, list[Row]]:
        """The songs of each ranking, from the first to the last."""
        songs = defaultdict(list)
        rows = db.execute(
            select(
                PlaylistTrack.playlist_id,
                PlaylistTrack.track_id,
                PlaylistTrack.position,
                PlaylistTrack.wins,
                Track.duration_sec,
            )
            .join(Track, Track.track_id == PlaylistTrack.track_id)
            .where(PlaylistTrack.playlist_id.in_([p.playlist_id for p in rankings]), PlaylistTrack.hidden.is_(None))
            .order_by(PlaylistTrack.playlist_id, *RANKING_ORDER)
        )
        for row in rows:
            songs[row.playlist_id].append(row)
        return songs

    @staticmethod
    def _shares_a_favourite(db: Session, user: AppUser, gold: list[Playlist], songs: dict[int, list[Row]]) -> bool:
        """Among the rankings of friends this person may see, finished too."""
        favourites = {(p.kind, p.deezer_id): songs[p.playlist_id][0].track_id for p in gold if songs[p.playlist_id]}
        same = or_(
            Playlist.album_id.in_([p.album_id for p in gold if p.album_id]),
            Playlist.deezer_playlist_id.in_([p.deezer_playlist_id for p in gold if p.deezer_playlist_id]),
        )
        theirs = db.scalars(
            select(Playlist).where(ranked_by_friends(user), same, Playlist.nb_rounds >= RECORDS["gold"])
        ).all()
        first = SkinService._songs(db, theirs)
        return any(
            first[p.playlist_id][0].track_id == favourites.get((p.kind, p.deezer_id))
            for p in theirs
            if first[p.playlist_id]
        )
