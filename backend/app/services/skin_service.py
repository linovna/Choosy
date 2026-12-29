from collections import Counter, defaultdict
from collections.abc import Iterable
from datetime import UTC, datetime, tzinfo

from fastapi import HTTPException, status
from sqlalchemy import Integer, Row, and_, delete, exists, extract, func, or_, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from app.core.language import say, spoken
from app.core.ranking import PODIUM_FROM, RECORDS
from app.core.skins import (
    CLASSIC,
    CLASSIC_EYES,
    EYES,
    OLD,
    ONE_OF_EACH,
    SKINS,
    UNBEATEN,
    UPSET,
    Dressed,
    Feats,
    earned,
    is_for_eyes,
    one_of_each,
)
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.final_comparison import FinalComparison
from app.models.invite import Invite
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.user_skin import UserSkin
from app.schemas.skins import SkinPublic
from app.services.access import accessible_to, played_by, ranked_by_friends
from app.services.friend_service import friends_of
from app.services.playlist_service import PlaylistService


class SkinService:
    def collection(self, db: Session, *, user: AppUser, zone: tzinfo = UTC) -> list[SkinPublic]:
        """Every skin, after giving those just earned: no other moment has to think of it. `zone`: where they live."""
        seen = self._owned(db, user.user_id)
        if missing := [name for name in earned(self._feats(db, user.user_id, zone)) if name not in seen]:
            self._give(db, user.user_id, missing)
            seen |= dict.fromkeys(missing, False)
        self.give_one_of_each(db, user_id=user.user_id)
        return [
            public
            for classic, skins in ((CLASSIC, SKINS), (CLASSIC_EYES, EYES))
            for public in (
                SkinPublic(name=classic, is_earned=True),
                *(
                    SkinPublic(
                        name=name, how=say(skin.how, spoken()), is_earned=name in seen, is_new=seen.get(name) is False
                    )
                    for name, skin in skins.items()
                ),
            )
        ]

    def mark_seen(self, db: Session, *, user: AppUser, names: Iterable[str] = (*SKINS, *EYES)) -> None:
        mine = and_(UserSkin.user_id == user.user_id, UserSkin.skin.in_(list(names)))
        db.execute(update(UserSkin).where(mine).values(is_seen=True))
        db.commit()

    def unlock_all(self, db: Session, *, user: AppUser) -> None:
        """For the test mode."""
        self._give(db, user.user_id, SKINS | EYES)
        self.mark_seen(db, user=user)

    def keep_earned(self, db: Session, *, user: AppUser) -> None:
        """Undoes `unlock_all`. One earned by a ranking deleted since goes too: nothing tells it from the others."""
        kept = earned(self._feats(db, user.user_id))
        db.execute(delete(UserSkin).where(UserSkin.user_id == user.user_id, UserSkin.skin.not_in(kept)))
        if user.record_skin not in (ONE_OF_EACH, *kept):
            user.record_skin = None
        if user.eyes_skin not in kept:
            user.eyes_skin = None
        db.execute(
            update(Playlist)
            .where(Playlist.user_id == user.user_id, Playlist.record_skin.not_in([CLASSIC, *kept]))
            .values(record_skin=None)
        )
        db.commit()
        self.give_one_of_each(db, user_id=user.user_id)

    def choose(self, db: Session, *, user: AppUser, skin: str) -> AppUser:
        if skin not in (CLASSIC, CLASSIC_EYES, ONE_OF_EACH) and skin not in self._owned(db, user.user_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You haven't earned this skin yet")
        if is_for_eyes(skin):
            user.eyes_skin = skin
        else:
            user.record_skin = skin
        db.commit()
        if skin == ONE_OF_EACH:
            self.give_one_of_each(db, user_id=user.user_id)
        db.refresh(user)
        return user

    @staticmethod
    def give_one_of_each(db: Session, *, user_id: int) -> None:
        """To each ranking begun, whether or not this person wears "One of each": it shows at once when they do."""
        gold = Playlist.nb_rounds >= RECORDS["gold"]
        rows = db.execute(
            select(Playlist.playlist_id, Playlist.record_skin, Playlist.mixed_skin, gold)
            .where(Playlist.user_id == user_id, Playlist.nb_comparisons > 0)
            # The rarest first, then those with the most duels: the order of the records on a profile.
            .order_by(
                gold.desc(),
                *((Playlist.nb_rounds >= RECORDS[record]).desc() for record in ("diamond", "platinum")),
                Playlist.nb_comparisons.desc(),
                Playlist.playlist_id,
            )
        )
        rankings = [Dressed(*row) for row in rows]
        found = [CLASSIC, *(name for name in SkinService._owned(db, user_id) if name in SKINS)]
        given = one_of_each(rankings, found)
        changed = [
            {"playlist_id": r.playlist_id, "mixed_skin": given[r.playlist_id]}
            for r in sorted(rankings, key=lambda r: r.playlist_id)
            if given[r.playlist_id] != r.given
        ]
        if changed:
            db.execute(update(Playlist), changed)
        db.commit()

    def choose_for(self, db: Session, *, user: AppUser, playlist_id: int, skin: str | None) -> None:
        """The skin of one record, which its owner chooses for everyone who sees it. None: the one they wear."""
        playlist = PlaylistService().get_owned_playlist(db, user_id=user.user_id, playlist_id=playlist_id)
        if skin is not None and skin != CLASSIC:
            if skin not in SKINS:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not a skin of records")
            if skin not in self._owned(db, user.user_id):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You haven't earned this skin yet")
        playlist.record_skin = skin
        db.commit()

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
        mine = played_by(user_id)
        # By quarter of an hour, since no time zone is finer: far fewer rows than duels.
        quarter = [extract(part, Comparison.created_at).cast(Integer) for part in ("year", "month", "day", "hour")]
        quarter.append(extract("minute", Comparison.created_at).cast(Integer) // 15)
        by_day = Counter()
        played_at_night = False
        for year, month, day, hour, part, duels in db.execute(
            select(*quarter, func.count()).where(mine, Comparison.result != "S").group_by(*quarter)
        ):
            at = datetime(year, month, day, hour, part * 15, tzinfo=UTC).astimezone(zone)
            by_day[at.date()] += duels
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
                exists().where(Invite.user_id == user_id).label("has_invited"),
            )
        ).one()
        gold = [p for p in playlists if p.nb_rounds >= RECORDS["gold"]]
        songs = SkinService._songs(db, gold)
        albums = [p for p in gold if p.kind == "album"]
        dated = [p.release_date for p in gold if p.release_date]
        artists = Counter(p.artist for p in gold if p.artist)
        platinum = [p for p in gold if p.nb_rounds >= RECORDS["platinum"]]
        diamond = [p for p in platinum if p.nb_rounds >= RECORDS["diamond"]]
        user = db.get_one(AppUser, user_id)
        in_common = SkinService._favourites_in_common(db, user, gold, songs)
        with_friends = SkinService._friends_by_music(db, user)
        return Feats(
            **told._mapping,
            duels=by_day.total(),
            duels_in_a_day=max(by_day.values(), default=0),
            days=len(by_day),
            gold=len(gold),
            platinum=len(platinum),
            diamond=len(diamond),
            gold_with_friends=sum(with_friends[p.kind, p.deezer_id] > 0 for p in gold),
            friends_on_one=max(
                (with_friends[p.kind, p.deezer_id] for p in playlists if p.placement_progress >= PODIUM_FROM), default=0
            ),
            albums=len(albums),
            artists=len(artists),
            same_artist=max(artists.values(), default=0),
            platinum_artist=max(Counter(p.artist for p in platinum if p.kind == "album").values(), default=0),
            diamond_decades=len({p.release_date.year // 10 for p in diamond if p.release_date}),
            same_year=max(Counter(day.year for day in dated).values(), default=0),
            decades=len({day.year // 10 for day in dated}),
            seventies=sum(1970 <= day.year < 1980 for day in dated),
            most_tracks=max((p.nb_tracks for p in gold), default=0),
            hours=sum(p.duration_sec for p in gold) / 3600,
            has_old=any(day.year < OLD for day in dated),
            has_summer=any(6 <= day.month <= 8 for day in dated),
            has_all_winners=any(all(song.wins for song in songs[p.playlist_id]) for p in albums),
            has_shared_favourite=bool(in_common),
            favourites_in_common=len(in_common),
            friends_alike=len({friend for friend, *_ in in_common}),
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
                PlaylistTrack.wins,
            )
            .where(PlaylistTrack.playlist_id.in_([p.playlist_id for p in rankings]), PlaylistTrack.hidden.is_(None))
            .order_by(PlaylistTrack.playlist_id, *RANKING_ORDER)
        )
        for row in rows:
            songs[row.playlist_id].append(row)
        return songs

    @staticmethod
    def _friends_by_music(db: Session, user: AppUser) -> Counter[tuple[str, int]]:
        """How many friends rank each music, far enough to have a top three, as far as this person may see."""
        music = Playlist.album_id, Playlist.deezer_playlist_id
        rows = db.execute(
            select(*music, func.count())
            .where(ranked_by_friends(user), Playlist.placement_progress >= PODIUM_FROM)
            .group_by(*music)
        )
        return Counter({("playlist", deezer) if album is None else ("album", album): nb for album, deezer, nb in rows})

    @staticmethod
    def _favourites_in_common(
        db: Session, user: AppUser, gold: list[Playlist], songs: dict[int, list[Row]]
    ) -> set[tuple[int, str, int]]:
        """The friends with the same first song, and on what both finished, as far as this person may see."""
        favourites = {(p.kind, p.deezer_id): songs[p.playlist_id][0].track_id for p in gold if songs[p.playlist_id]}
        same = or_(
            Playlist.album_id.in_([p.album_id for p in gold if p.album_id]),
            Playlist.deezer_playlist_id.in_([p.deezer_playlist_id for p in gold if p.deezer_playlist_id]),
        )
        theirs = db.scalars(
            select(Playlist).where(ranked_by_friends(user), same, Playlist.nb_rounds >= RECORDS["gold"])
        ).all()
        first = SkinService._songs(db, theirs)
        return {
            (p.user_id, p.kind, p.deezer_id)
            for p in theirs
            if first[p.playlist_id] and first[p.playlist_id][0].track_id == favourites.get((p.kind, p.deezer_id))
        }
