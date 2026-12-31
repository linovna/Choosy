"""What the home page chooses once a day: for each person a duel that divides people and a song that a friend loves, and
the song of the day, the same for everyone. With it, a group of theirs in which people play. The rules:
docs/ranking-rules.md for the duel and the song of the day, docs/social-rules.md for friends and groups."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Collection, Mapping
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from functools import cached_property
from typing import Any

from sqlalchemy import ColumnElement, and_, exists, func, or_, select, true
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, aliased

from app.core.ranking import COMPARABLE_FROM, MIN_TRACKS_TO_STAND_OUT, PLACEMENT_MATCH_THRESHOLD, STANDOUT_BELOW
from app.models.album import Album
from app.models.app_user import AppUser
from app.models.comparison import Comparison
from app.models.home_day import HomeDay
from app.models.invite import Invite
from app.models.invite_answer import InviteAnswer
from app.models.playlist import Playlist
from app.models.playlist_track import RANKING_ORDER, PlaylistTrack
from app.models.track import Track
from app.schemas.home import DayTrack, DividingDuel, HomeToday, LovedSong, SongOfTheDay
from app.schemas.matchups import TrackInMatchup
from app.schemas.social import UserSummary
from app.schemas.tracks import TrackPublic
from app.services.access import accessible_to, counted_for_everyone, ranked_by_friends
from app.services.activity_service import today
from app.services.compatibility_service import compare_all
from app.services.division_service import Division, division_of_the_day, divisions
from app.services.featured_service import FeaturedService
from app.services.final_service import chance_of, placed_among
from app.services.group_service import GroupService
from app.services.playlist_service import same_music
from app.services.put_away_service import not_put_away
from app.services.rating_service import TrackRating
from app.services.suggestion_service import same_album
from app.services.together_service import to_reveal

# The latest rankings of friends: however many friends someone has, no more is read.
MOST_RANKINGS = 150
# My own: those I played last.
MOST_OF_MINE = 40
# A duel answered since then would only be asked again.
RESTS = timedelta(days=7)
# Of an album that many people rank, enough of them to tell how everyone is divided.
MOST_PEOPLE = 200
# So many who clearly prefer one of the two, or a share would mean nothing.
ENOUGH_PEOPLE = 20
# Of them, the smaller camp has at least this much.
EVEN_FROM = 0.45
# How many of my albums are looked at each day, to find a duel that divides everyone.
ALBUMS_TRIED = 3
# The friends whose taste is the closest, one each day.
FRIENDS_IN_TURN = 5
# And as many of their songs, one each time their turn comes.
SONGS_IN_TURN = 3
# A song that I put this high is one of my first ones.
TOP = 3

Music = tuple[int | None, int | None]


def _kept(best: Division, *, camps: list[list[int]] | None = None, share: float | None = None) -> dict[str, Any]:
    return {"playlist_id": best.playlist_id, "pair": list(best.pair), "camps": camps, "share": share}


def _in_duel(row: PlaylistTrack, track: Track) -> TrackInMatchup:
    return TrackInMatchup(
        track=TrackPublic.model_validate(track), elo_rating=row.elo_rating, matches_played=row.matches_played
    )


def _new_to(viewer: AppUser) -> tuple[ColumnElement[bool], ...]:
    """The rankings of friends whose music someone neither has nor put away."""
    mine = aliased(Playlist)
    has_it = exists().where(
        mine.user_id == viewer.user_id,
        or_(mine.album_id == Playlist.album_id, mine.deezer_playlist_id == Playlist.deezer_playlist_id),
    )
    return ranked_by_friends(viewer), ~has_it, not_put_away(viewer.user_id)


@dataclass
class Shared:
    """My rankings, and those that my friends have of the same music."""

    mine: dict[Music, int]
    theirs: dict[int, dict[Music, int]]
    """Of each friend."""
    ratings: Mapping[int, Mapping[int, TrackRating]]
    """Of each ranking, all its tracks, in the order of its page."""
    duels: Mapping[int, Mapping[int, int]] = field(repr=False)
    """How many each of these tracks played."""
    archived: Collection[int] = ()
    """Of my rankings, those not to ask about. They still tell my taste."""

    def rated(self, playlist_id: int, at_least: int) -> dict[int, TrackRating]:
        played = self.duels.get(playlist_id, {})
        return {t: r for t, r in self.ratings.get(playlist_id, {}).items() if played[t] >= at_least}

    @cached_property
    def closeness(self) -> dict[int, float]:
        """How alike each friend and I are, from this music alone. Without those who have too little in common."""
        mine, *friends = (
            {music: self.rated(i, COMPARABLE_FROM) for music, i in rankings.items()}
            for rankings in (self.mine, *self.theirs.values())
        )
        found = compare_all(mine, dict(zip(self.theirs, friends, strict=True)))
        return {friend_id: likeness.score for friend_id, likeness in found.items()}

    def closest(self, friend_id: int) -> tuple[float, int]:
        """To sort friends by."""
        return -self.closeness.get(friend_id, 0.0), friend_id


class HomeService:
    def today(self, db: Session, *, viewer: AppUser) -> HomeToday:
        day = today()
        duel, song, shared = self._mine(db, viewer, day)
        return HomeToday(
            duel=duel,
            song=song,
            day_song=self._day_song(db, viewer, shared),
            group=GroupService().lately(db, user=viewer),
        )

    def _mine(
        self, db: Session, viewer: AppUser, day: date
    ) -> tuple[DividingDuel | None, LovedSong | None, Shared | None]:
        """
        Chosen at the first visit of the day, then only read: neither my answer nor the duels of my friends change it.
        What can no longer be shown, or was put away since, gives way to another. Last, what they were chosen from, if
        it was at this visit.
        """
        kept = db.get(HomeDay, viewer.user_id)
        chosen = kept if kept and kept.day == day else None
        duel = self._duel(db, viewer, chosen.duel, day) if chosen and chosen.duel else None
        song = self._song(db, viewer, chosen.song) if chosen and chosen.song else None
        if duel and song:
            return duel, song, None

        shared = self._shared(db, viewer)
        # That of the day before, or the one that has just gone.
        last_duel, last_song = (kept.duel, kept.song) if kept else (None, None)
        choice = {"duel": chosen.duel if duel else None, "song": chosen.song if song else None}
        if not duel and (found := self._choose_duel(db, viewer, shared, day, last_duel)):
            choice["duel"], duel = found, self._duel(db, viewer, found, day)
        if not song and (found := self._choose_song(db, viewer, shared, day, last_song)):
            choice["song"], song = found, self._song(db, viewer, found)
        if chosen is None or choice != {"duel": chosen.duel, "song": chosen.song}:
            self._keep(db, viewer.user_id, day, choice)
        return duel, song, shared

    @staticmethod
    def _keep(db: Session, user_id: int, day: date, choice: dict[str, Any]) -> None:
        db.merge(HomeDay(user_id=user_id, day=day, **choice))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # two first visits at once: both chose the same

    # --- The duel ---

    def _choose_duel(
        self, db: Session, viewer: AppUser, shared: Shared, day: date, last: dict[str, Any] | None
    ) -> dict[str, Any] | None:
        """Among my friends, or else among everyone. Not on a ranking that I archived."""
        pair = tuple(last["pair"]) if last else None
        since = datetime.now(UTC) - RESTS
        played: dict[int, set[frozenset[int]]] = defaultdict(set)
        for playlist_id, *duel in db.execute(
            select(Comparison.playlist_id, Comparison.track_a_id, Comparison.track_b_id).where(
                Comparison.playlist_id.in_(shared.mine.values()), Comparison.created_at > since
            )
        ):
            played[playlist_id].add(frozenset(duel))

        hidden = {tuple(row) for row in db.execute(to_reveal(viewer))}
        asked = {music: i for music, i in shared.mine.items() if i not in shared.archived}
        found = []
        for music, playlist_id in asked.items():
            friends = {
                friend_id: shared.rated(rankings[music], PLACEMENT_MATCH_THRESHOLD)
                for friend_id, rankings in shared.theirs.items()
                if music in rankings and (friend_id, playlist_id) not in hidden
            }
            found += divisions(playlist_id, shared.ratings.get(playlist_id, {}), friends, played=played[playlist_id])
        if best := division_of_the_day(found, day, last=pair):
            return _kept(best, camps=[sorted(camp, key=shared.closest) for camp in best.camps])

        for album_id, playlist_id in self._albums_of_the_day(db, asked, day):
            people = self._people(db, viewer, album_id)
            mine = shared.ratings.get(playlist_id, {})
            found = [
                d
                for d in divisions(playlist_id, mine, people, played=played[playlist_id])
                if sum(map(len, d.camps)) >= ENOUGH_PEOPLE and EVEN_FROM <= d.share <= 1 - EVEN_FROM
            ]
            if best := division_of_the_day(found, day, last=pair):
                return _kept(best, share=best.share)
        return None

    @staticmethod
    def _albums_of_the_day(db: Session, asked: Mapping[Music, int], day: date) -> list[tuple[int, int]]:
        """Those that enough people rank, starting with another one each day."""
        mine = {album_id: playlist_id for (album_id, _), playlist_id in asked.items() if album_id is not None}
        rows = db.execute(
            select(Playlist.album_id)
            .where(Playlist.playlist_id.in_(mine.values()), Playlist.album.has(Album.nb_people >= ENOUGH_PEOPLE))
            .order_by(Playlist.playlist_id)
        )
        albums = [(album_id, mine[album_id]) for (album_id,) in rows]
        start = day.toordinal() % len(albums) if albums else 0
        return (albums[start:] + albums[:start])[:ALBUMS_TRIED]

    @staticmethod
    def _people(db: Session, viewer: AppUser, album_id: int) -> dict[int, dict[int, TrackRating]]:
        """What people think of the tracks of an album. Without any name: only their number is shown."""
        rankings = (
            select(Playlist.playlist_id)
            .where(counted_for_everyone(), Playlist.album_id == album_id, Playlist.user_id != viewer.user_id)
            .limit(MOST_PEOPLE)
        )
        people: dict[int, dict[int, TrackRating]] = defaultdict(dict)
        for playlist_id, track_id, rating, doubt in db.execute(
            select(
                PlaylistTrack.playlist_id, PlaylistTrack.track_id, PlaylistTrack.elo_rating, PlaylistTrack.doubt
            ).where(
                PlaylistTrack.playlist_id.in_(rankings),
                PlaylistTrack.hidden.is_(None),
                PlaylistTrack.matches_played >= COMPARABLE_FROM,
            )
        ):
            people[playlist_id][track_id] = TrackRating(rating, doubt)
        return people

    @staticmethod
    def _duel(db: Session, viewer: AppUser, kept: dict[str, Any], day: date) -> DividingDuel | None:
        """What is kept of the day, as it can be shown now. None when it no longer can."""
        rows = db.execute(
            select(PlaylistTrack, Track, Playlist)
            .join(Track, Track.track_id == PlaylistTrack.track_id)
            .join(Playlist, Playlist.playlist_id == PlaylistTrack.playlist_id)
            .where(
                accessible_to(viewer.user_id),
                Playlist.is_archived.is_(False),
                PlaylistTrack.playlist_id == kept["playlist_id"],
                PlaylistTrack.track_id.in_(kept["pair"]),
                PlaylistTrack.hidden.is_(None),
            )
        ).all()
        sides = {track.track_id: (pt, track) for pt, track, _ in rows}
        if len(sides) < 2:
            return None
        mine: Playlist = rows[0][2]
        latest = select(func.max(Comparison.comparison_id)).where(Comparison.playlist_id == mine.playlist_id)
        a, b = kept["pair"]
        voted = db.execute(
            select(Comparison.comparison_id, Comparison.track_a_id, Comparison.result, latest.scalar_subquery())
            .where(
                Comparison.playlist_id == mine.playlist_id,
                Comparison.created_at >= datetime.combine(day, time(), UTC),
                or_(
                    and_(Comparison.track_a_id == a, Comparison.track_b_id == b),
                    and_(Comparison.track_a_id == b, Comparison.track_b_id == a),
                ),
                Comparison.result.in_(("A+", "A", "B", "B+")),
            )
            .order_by(Comparison.comparison_id.desc())
            .limit(1)
        ).first()
        chosen = comparison_id = None
        if voted:
            answer_id, first, result, latest_id = voted
            # The two may have been the other way round in an ordinary duel.
            chosen = "A" if (result[0] == "A") == (first == a) else "B"
            comparison_id = answer_id if answer_id == latest_id else None

        camps: list[list[UserSummary]] = [[], []]
        if kept["camps"]:
            same = Playlist.album_id if mine.album_id is not None else Playlist.deezer_playlist_id
            ids = [i for camp in kept["camps"] for i in camp]
            hidden = to_reveal(viewer).where(Invite.playlist_id == mine.playlist_id)
            people = {
                p.user_id: UserSummary.model_validate(p)
                for p in db.scalars(
                    select(AppUser).where(
                        AppUser.user_id.in_(
                            select(Playlist.user_id).where(
                                ranked_by_friends(viewer),
                                Playlist.user_id.in_(ids),
                                Playlist.user_id.not_in(hidden.with_only_columns(InviteAnswer.user_id)),
                                same == mine.deezer_id,
                            )
                        )
                    )
                )
            }
            camps = [[people[i] for i in camp if i in people] for camp in kept["camps"]]
            if not all(camps) and not chosen:
                return None
        return DividingDuel(
            playlist_id=mine.playlist_id,
            track_a=_in_duel(*sides[a]),
            track_b=_in_duel(*sides[b]),
            friends_a=camps[0],
            friends_b=camps[1],
            share_a=kept["share"],
            chosen=chosen,
            comparison_id=comparison_id,
        )

    # --- The song of a friend ---

    @staticmethod
    def _choose_song(
        db: Session, viewer: AppUser, shared: Shared, day: date, last: dict[str, Any] | None
    ) -> dict[str, Any] | None:
        """The first song of a friend, the closest ones in turn, if it stands out from the others of its ranking."""
        new = db.execute(
            select(Playlist.playlist_id)
            .where(*_new_to(viewer))
            .order_by(Playlist.last_duel_at.desc(), Playlist.playlist_id)
            .limit(MOST_RANKINGS)
        ).scalars()
        rankings = list(new)
        if not rankings:
            return None
        placed = placed_among(Playlist.playlist_id.in_(rankings))
        mine = select(PlaylistTrack.track_id).join(PlaylistTrack.playlist).where(accessible_to(viewer.user_id))
        # Another edition of an album of mine is not new to me.
        owned = {
            same_album(title, artist)
            for title, artist in db.execute(
                select(Album.title, Album.artist)
                .join(Playlist, Playlist.album_id == Album.album_id)
                .where(accessible_to(viewer.user_id))
            )
        }
        firsts = db.execute(
            select(placed, Playlist.user_id, Album.title, Album.artist)
            .join(Playlist, Playlist.playlist_id == placed.c.playlist_id)
            .outerjoin(Album, Album.album_id == Playlist.album_id)
            .join(Track, Track.track_id == placed.c.track_id)
            .where(
                placed.c.place == 1,
                placed.c.size >= MIN_TRACKS_TO_STAND_OUT,
                Track.preview_url.is_not(None),
                Track.track_id.not_in(mine),
            )
        ).all()
        songs: dict[int, list[tuple[float, int, int]]] = defaultdict(list)
        for row in firsts:
            if row.title is not None and same_album(row.title, row.artist) in owned:
                continue
            if (chance := chance_of(row)) < STANDOUT_BELOW:
                songs[row.user_id].append((chance, row.track_id, row.playlist_id))
        if not songs:
            return None
        friends = sorted(songs, key=shared.closest)[:FRIENDS_IN_TURN]
        turn, whose = divmod(day.toordinal(), len(friends))
        best = {i: [song[1:] for song in sorted(songs[i])[:SONGS_IN_TURN]] for i in friends}
        # The one shown before only comes back when it is alone.
        before = last["track_id"] if last else None
        others = {i: kept for i in friends if (kept := [song for song in best[i] if song[0] != before])} or best
        friend_id = next(i for i in friends[whose:] + friends[:whose] if i in others)
        track_id, playlist_id = others[friend_id][turn % len(others[friend_id])]
        return {"playlist_id": playlist_id, "track_id": track_id}

    @staticmethod
    def _song(db: Session, viewer: AppUser, kept: dict[str, Any]) -> LovedSong | None:
        """The same conditions as when it was chosen: I may have put it away since, or lost the friend."""
        ranking = db.scalar(select(Playlist).where(*_new_to(viewer), Playlist.playlist_id == kept["playlist_id"]))
        track = db.get(Track, kept["track_id"])
        if ranking is None or track is None:
            return None
        return LovedSong(
            friend=UserSummary.model_validate(ranking.owner),
            track=TrackPublic.model_validate(track),
            playlist_id=ranking.playlist_id,
            kind=ranking.kind,
            deezer_id=ranking.deezer_id,
            title=ranking.title,
        )

    # --- The song of the day ---

    def _day_song(self, db: Session, viewer: AppUser, shared: Shared | None) -> SongOfTheDay | None:
        """The song of everyone, with the places that the closest friend and I give it, or else a song like it."""
        song = FeaturedService().of_today(db, "track")
        if not song:
            return None
        hidden = to_reveal(viewer).where(same_music("album", song.album_id))
        placed = placed_among(
            same_music("album", song.album_id),
            or_(
                accessible_to(viewer.user_id),
                ranked_by_friends(viewer) & Playlist.user_id.not_in(hidden.with_only_columns(InviteAnswer.user_id)),
            ),
        )
        rows = db.execute(
            select(AppUser, placed.c.place)
            .join(Playlist, Playlist.user_id == AppUser.user_id)
            .join(placed, placed.c.playlist_id == Playlist.playlist_id)
            .where(placed.c.track_id == song.deezer_id, placed.c.matches_played >= COMPARABLE_FROM)
        )
        places = {person.user_id: (person, place) for person, place in rows}
        _, my_place = places.pop(viewer.user_id, (None, None))
        friend = friend_place = like = None
        if places:
            if len(places) > 1:
                shared = shared or self._shared(db, viewer, among=places)
            friend, friend_place = places[min(places, key=shared.closest if shared else None)]
        elif my_place is None:
            like = self._like(db, viewer, song)
        return SongOfTheDay(
            track=DayTrack(
                track_id=song.deezer_id,
                title=song.title,
                artist=song.artist,
                cover_url=song.cover_url,
            ),
            album_id=song.album_id,
            title=song.album,
            friend=UserSummary.model_validate(friend) if friend else None,
            friend_place=friend_place,
            my_place=my_place,
            like_title=like[0] if like else None,
            like_place=like[1] if like else None,
        )

    @staticmethod
    def _like(db: Session, viewer: AppUser, track: Track) -> tuple[str, int] | None:
        """Of my first songs, one by the same artist, and its place: the highest, then the one that stands out most."""
        placed = placed_among(accessible_to(viewer.user_id))
        rows = db.execute(
            select(placed, Track.title, Track.artist)
            .join(Track, Track.track_id == placed.c.track_id)
            .where(
                placed.c.place <= TOP,
                placed.c.size >= MIN_TRACKS_TO_STAND_OUT,
                placed.c.matches_played >= COMPARABLE_FROM,
                Track.artist == track.artist,
            )
        )
        # Another edition of the song itself resembles it too much.
        others = [row for row in rows if same_album(row.title, row.artist) != same_album(track.title, track.artist)]
        best = min(others, key=lambda row: (row.place, chance_of(row), row.track_id), default=None)
        return (best.title, best.place) if best else None

    # --- Both rankings, mine and theirs ---

    @staticmethod
    def _shared(db: Session, viewer: AppUser, *, among: Collection[int] | None = None) -> Shared:
        """``among``: these friends only."""
        mine: dict[Music, int] = {}
        archived = set()
        for playlist_id, is_archived, *music in db.execute(
            select(Playlist.playlist_id, Playlist.is_archived, Playlist.album_id, Playlist.deezer_playlist_id)
            .where(accessible_to(viewer.user_id), Playlist.nb_comparisons > 0)
            .order_by(Playlist.last_duel_at.desc(), Playlist.playlist_id)
            .limit(MOST_OF_MINE)
        ):
            mine[tuple(music)] = playlist_id
            if is_archived:
                archived.add(playlist_id)
        theirs: dict[int, dict[Music, int]] = defaultdict(dict)
        for playlist_id, user_id, *music in db.execute(
            select(Playlist.playlist_id, Playlist.user_id, Playlist.album_id, Playlist.deezer_playlist_id)
            .where(
                ranked_by_friends(viewer),
                true() if among is None else Playlist.user_id.in_(among),
                or_(
                    Playlist.album_id.in_([album for album, _ in mine if album is not None]),
                    Playlist.deezer_playlist_id.in_([deezer for _, deezer in mine if deezer is not None]),
                ),
            )
            .order_by(Playlist.last_duel_at.desc(), Playlist.playlist_id)
            .limit(MOST_RANKINGS)
        ):
            theirs[user_id][tuple(music)] = playlist_id
        read = [*mine.values(), *(i for rankings in theirs.values() for i in rankings.values())]
        ratings: dict[int, dict[int, TrackRating]] = defaultdict(dict)
        duels: dict[int, dict[int, int]] = defaultdict(dict)
        for playlist_id, track_id, rating, doubt, played in db.execute(
            select(
                PlaylistTrack.playlist_id,
                PlaylistTrack.track_id,
                PlaylistTrack.elo_rating,
                PlaylistTrack.doubt,
                PlaylistTrack.matches_played,
            )
            .where(PlaylistTrack.playlist_id.in_(read), PlaylistTrack.hidden.is_(None))
            .order_by(*RANKING_ORDER)
        ):
            ratings[playlist_id][track_id] = TrackRating(rating, doubt)
            duels[playlist_id][track_id] = played
        return Shared(mine, theirs, ratings, duels, archived)
