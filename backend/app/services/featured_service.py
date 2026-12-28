"""The album of the week and the song of the day, the same for everyone: those that an administrator planned, or else
those that `featured_choice` picks."""

from __future__ import annotations

import logging
from dataclasses import asdict
from datetime import date, timedelta
from secrets import token_hex
from typing import Any

from fastapi import BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.names import plain
from app.db.session import get_db
from app.models.album import Album
from app.models.featured import Featured
from app.schemas.featured import ComingFeatured, FeaturedMusic
from app.services.activity_service import today
from app.services.catalog_service import ImportIssues, get_album
from app.services.deezer_service import DeezerService
from app.services.featured_choice import ARTIST_RESTS, Kind, Music, Shown, candidates_for, choose

STEP: dict[Kind, timedelta] = {"album": timedelta(days=7), "track": timedelta(days=1)}
# How many administrators see and may plan, the current one included.
SEEN: dict[Kind, int] = {"album": 10, "track": 21}
# The apps know the weeks to come: a phone tells of them while it is closed.
WEEKS_AHEAD = 4
MAX_FOUND = 12
# Those that are already here, the current one included, for nobody to wait for Deezer. More than the next one: days may
# go by without anyone.
READY: dict[Kind, int] = {"album": 2, "track": 7}

logger = logging.getLogger(__name__)

# The last day when this copy of the API looked at them.
_looked_on: date | None = None


def current(kind: Kind) -> date:
    """The Monday of this week, or today."""
    day = today()
    return day - timedelta(days=day.weekday()) if kind == "album" else day


def _turn(kind: Kind, day: date) -> int:
    return day.toordinal() // STEP[kind].days


def _shown(kind: Kind, day: date, music: Music | Featured) -> Shown:
    return Shown(_turn(kind, day), music.deezer_id, music.artist)


class FeaturedService:
    def of_today(self, db: Session, kind: Kind) -> Featured | None:
        """Chosen at the first visit of anyone, then only read."""
        day = current(kind)
        if found := db.get(Featured, (kind, day)):
            return found
        music = self._ahead(db, kind, 1).get(day)
        if not music:
            return None
        db.add(Featured(kind=kind, day=day, is_planned=False, **_columns(music)))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # two first visits at once: it is that of the other one
        return db.get(Featured, (kind, day))

    def weeks(self, db: Session) -> list[FeaturedMusic]:
        """The albums of last week, of this one and of the next: it may be another week where the visitor is."""
        self.of_today(db, "album")
        monday = current("album")
        last = db.get(Featured, ("album", monday - STEP["album"]))
        found = {**({last.day: last} if last else {}), **self._ahead(db, "album", 1 + WEEKS_AHEAD)}
        return [_public(day, music) for day, music in sorted(found.items())]

    def coming(self, db: Session, kind: Kind) -> list[ComingFeatured]:
        """For the administrators: what shows now, then what will unless they plan something else."""
        self.of_today(db, kind)
        return [
            ComingFeatured(
                **_public(day, music).model_dump(),
                is_planned=isinstance(music, Featured) and music.is_planned and day > current(kind),
            )
            for day, music in self._ahead(db, kind, SEEN[kind]).items()
        ]

    @staticmethod
    def _ahead(db: Session, kind: Kind, count: int) -> dict[date, Music | Featured]:
        """From the current one on. What is not kept yet is chosen in turn, each knowing those before it."""
        rows = {row.day: row for row in db.scalars(select(Featured).where(Featured.kind == kind))}
        shown = [_shown(kind, day, row) for day, row in rows.items()]
        found: dict[date, Music | Featured] = {}
        for n in range(count):
            day = current(kind) + n * STEP[kind]
            music = rows.get(day)
            if music is None:
                if (music := choose(kind, _turn(kind, day), candidates_for(kind), shown)) is None:
                    continue
                shown.append(_shown(kind, day, music))
            found[day] = music
        return found

    def prepare(self, db: Session, *, deezer: DeezerService) -> bool:
        """Takes from Deezer the albums that show now or soon, and that nobody ranks here yet. Never raises: nobody
        asked for it. Whether they are all here."""
        ids = {music.album_id: None for kind in READY for day, music in self._ahead(db, kind, READY[kind]).items()}
        missing = [i for i in ids if i not in set(db.scalars(select(Album.album_id).where(Album.album_id.in_(ids))))]
        for album_id in missing:
            try:
                get_album(db, album_id, deezer=deezer, issues=ImportIssues())
            except HTTPException as exc:
                logger.warning("The featured album %s is not here yet: %s", album_id, exc.detail)
                return False
            finally:
                db.commit()
        return True

    # --- For the administrators ---

    def plan(self, db: Session, *, kind: Kind, day: date, deezer_id: int, deezer: DeezerService) -> None:
        """Instead of what was planned or would have been chosen, today included."""
        _check(kind, day)
        db.commit()  # gives the connection back while Deezer answers
        music = self._from_deezer(kind, deezer_id, deezer)
        # Drawn again before, and now too close to this one: the usual choice has its turn back.
        drawn = select(Featured).where(Featured.kind == kind, Featured.day > current(kind), ~Featured.is_planned)
        for row in db.scalars(drawn):
            is_near = abs(_turn(kind, row.day) - _turn(kind, day)) < ARTIST_RESTS
            if row.deezer_id == music.deezer_id or (is_near and plain(row.artist) == plain(music.artist)):
                db.execute(delete(Featured).where(Featured.kind == kind, Featured.day == row.day))
        db.merge(Featured(kind=kind, day=day, is_planned=True, **_columns(music)))
        db.commit()

    def leave(self, db: Session, *, kind: Kind, day: date) -> None:
        """It will be chosen as the others are. What already shows stays."""
        row = db.get(Featured, (kind, day))
        if row and day > current(kind):
            db.delete(row)
            db.commit()

    def draw_again(self, db: Session, *, kind: Kind, day: date) -> None:
        """Another one than the one there, planned or not, today included."""
        _check(kind, day)
        self._draw(db, kind, [day])

    def draw_all_again(self, db: Session, *, kind: Kind) -> None:
        """Those to come. What already shows stays, and what is planned too."""
        ahead = self._ahead(db, kind, SEEN[kind])
        planned = {day for day, music in ahead.items() if isinstance(music, Featured) and music.is_planned}
        self._draw(db, kind, [day for day in ahead if day > current(kind) and day not in planned])

    def _draw(self, db: Session, kind: Kind, days: list[date]) -> None:
        """Each one goes with all the others there, which stay as they are: they are now kept too."""
        ahead = self._ahead(db, kind, SEEN[kind])
        kept = {row.day: row for row in db.scalars(select(Featured).where(Featured.kind == kind))}
        around: dict[date, Music | Featured] = {**kept, **ahead}
        for day in days:
            shown = [_shown(kind, other, music) for other, music in around.items() if other != day]
            others = [c for c in candidates_for(kind) if c.deezer_id != around[day].deezer_id]
            around[day] = choose(kind, _turn(kind, day), others, shown, draw=token_hex(8)) or around[day]
        for day, music in around.items():
            if not isinstance(music, Featured):
                db.merge(Featured(kind=kind, day=day, is_planned=False, **_columns(music)))
        db.commit()

    def search(self, *, kind: Kind, text: str, deezer: DeezerService) -> list[FeaturedMusic]:
        """Among all the music of Deezer."""
        if kind == "album":
            found = [a for a in deezer.search_albums(text, limit=MAX_FOUND) if int(a.get("nb_tracks") or 0) >= 2]
            # Deezer often has the same one several times: the best match only.
            once: dict[tuple[str, str], Music] = {}
            for album in map(_album, found):
                once.setdefault((plain(album.title), plain(album.artist)), album)
            return [_public(None, album) for album in once.values()]
        return [_public(None, _song(t)) for t in deezer.search_tracks(text, limit=MAX_FOUND)]

    @staticmethod
    def _from_deezer(kind: Kind, deezer_id: int, deezer: DeezerService) -> Music:
        if kind == "album":
            return _album(deezer.get_album(deezer_id))
        return _song(deezer.get_track(deezer_id))


def _check(kind: Kind, day: date) -> None:
    if day not in [current(kind) + n * STEP[kind] for n in range(SEEN[kind])]:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Not a day to plan")


def get_ready(background: BackgroundTasks, db: Session = Depends(get_db)) -> None:
    """For the routes that show them: once answered, the first visit of the day prepares the next ones."""
    if _looked_on != today():
        background.add_task(_prepare, db)


def prepare_now(background: BackgroundTasks, db: Session = Depends(get_db)) -> None:
    """For those that change them."""
    background.add_task(_prepare, db)


def _prepare(db: Session) -> None:
    global _looked_on
    if FeaturedService().prepare(db, deezer=DeezerService()):
        _looked_on = today()


def _columns(music: Music) -> dict[str, Any]:
    return {name: asdict(music)[name] for name in Music.__dataclass_fields__}


def _public(day: date | None, music: Music | Featured) -> FeaturedMusic:
    return FeaturedMusic(day=day, **{name: getattr(music, name) for name in Music.__dataclass_fields__})


def _album(info: dict[str, Any]) -> Music:
    title = str(info.get("title") or "Untitled")
    return Music(info["id"], title, _artist(info), info["id"], title, info.get("cover_big"))


def _song(info: dict[str, Any]) -> Music:
    album = info.get("album") or {}
    return Music(
        info["id"],
        str(info.get("title") or "Untitled"),
        _artist(info),
        album["id"],
        str(album.get("title") or "Untitled"),
        album.get("cover_big"),
    )


def _artist(info: dict[str, Any]) -> str:
    return str((info.get("artist") or {}).get("name") or "Unknown artist")
