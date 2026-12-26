"""What the people who run Choosy see. Totals only, except for those who were reported."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.safety import ReportReason
from app.schemas.social import UserSummary


class Figure(BaseModel):
    now: float | None = Field(description="Over the period; null when there is nobody to measure it on")
    before: float | None = Field(description="Over the same number of days just before")


# Those that have a past. How many guests there are now, or how large the database is, is not kept.
FigureName = Literal[
    "active",
    "accounts",
    "duels",
    "came_back",
    "guests",
    "guests_playing",
    "guests_joining",
    "direct_accounts",
    "links_sent",
    "links_opened",
    "links_answered",
    "links_joining",
    "friendships",
    "nb_albums",
    "nb_playlists",
    "nb_finished",
    "visits",
    "by_app",
    "by_site",
    "all_duels",
]


class DayFigure(BaseModel):
    day: date
    value: float | None = Field(description="Null when there is nobody to measure it on")


class Day(BaseModel):
    day: date
    active: int = Field(description="Accounts that came")
    accounts: int = Field(description="Accounts created")
    duels: int = Field(description="Duels played, guests included")


class Overview(BaseModel):
    active: Figure
    accounts: Figure
    duels: Figure
    came_back: Figure = Field(description="Share of the new accounts that came again within a week, 0 to 1")
    nb_accounts: int = Field(description="All those there are")
    days: list[Day]


class Cohort(BaseModel):
    week: date = Field(description="Its Monday")
    people: int
    active: list[int] = Field(description="How many came in their second week, then the third… Complete weeks only")


class Growth(BaseModel):
    guests: int
    guests_playing: int
    guests_joining: int
    direct_accounts: int = Field(description="Created without trying as a guest first")
    links_sent: int
    links_opened: int
    links_answered: int
    links_joining: int = Field(description="Accounts of people who came by a link")
    friendships: int
    cohorts: list[Cohort]


class PopularAlbum(BaseModel):
    album_id: int
    title: str
    artist: str
    cover_url: str | None
    nb_new: int = Field(description="People who started to rank it in the period, among those counted for everyone")
    nb_people: int


class Music(BaseModel):
    nb_albums: Figure = Field(description="Rankings of an album started by accounts")
    nb_playlists: Figure
    nb_finished: Figure = Field(description="Of both, those whose ranking is complete")
    top: list[PopularAlbum]


class DeezerDay(BaseModel):
    """How many times Deezer was opened from here, for each kind of thing to listen to."""

    day: date
    album: int = 0
    playlist: int = 0
    track: int = 0


class DeezerOpenings(BaseModel):
    all: Figure
    days: list[DeezerDay]


class ReportDetail(BaseModel):
    reporter: UserSummary
    reason: ReportReason
    details: str | None
    created_at: datetime


class ReportedPerson(BaseModel):
    person: UserSummary
    is_active: bool
    reports: list[ReportDetail] = Field(description="The latest first; none for someone suspended and dismissed")


class VisitDay(BaseModel):
    day: date
    visitors: int
    pageviews: int


class VisitShare(BaseModel):
    name: str
    visitors: int


class Visits(BaseModel):
    is_connected: bool = Field(description="False without a token to ask Vercel")
    days: list[VisitDay] = []
    sources: list[VisitShare] = []
    countries: list[VisitShare] = []
    devices: list[VisitShare] = []
    pages: list[VisitShare] = []


class PeopleShare(BaseModel):
    name: str = Field(description="Empty: not known")
    people: int


class DeviceFamily(PeopleShare):
    models: list[PeopleShare]


class Origins(BaseModel):
    """Everyone counts once a day, with or without an account: over the period, once for each day they came."""

    people: Figure
    by_app: int
    by_site: int
    countries: list[PeopleShare] = Field(description="By their code of two letters, the largest first")
    devices: list[DeviceFamily]


class TableSize(BaseModel):
    name: str
    megabytes: float


class System(BaseModel):
    version: str
    commit: str | None
    database_mb: float | None
    database_limit_mb: int
    tables: list[TableSize]
    tastes_learned_at: datetime | None
    tastes_people: int
    nb_duels: int
    nb_guests: int
