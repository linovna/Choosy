from pydantic import BaseModel, Field

from app.schemas.social import UserSummary

Coordinate = Field(ge=-1, le=1)


class Landmark(BaseModel):
    """An artist, where most of those who rank it are."""

    name: str
    x: float = Coordinate
    y: float = Coordinate


Rarity = Field(ge=0, le=1, description="Part of the people whose taste is more common")


class FriendOnMap(UserSummary):
    """From what everyone may count: without what this friend hides."""

    x: float = Coordinate
    y: float = Coordinate
    rarity: float = Rarity


class TastePlace(BaseModel):
    """Where the current user is, from all they ranked alone, hidden rankings included: nobody else gets this."""

    x: float = Coordinate
    y: float = Coordinate
    rarity: float = Rarity
    is_sure: bool = Field(description="Enough tracks for the place not to move much any more")


class DotPerson(BaseModel):
    code: str
    username: str


class TasteDots(BaseModel):
    """The people of one square of the map, at one level."""

    dots: list[int] = Field(default_factory=list, description="x, y, x, y… in ten-thousandths")
    people: list[DotPerson | None] = Field(
        default_factory=list, description="Of each dot, in the same order; null for those who may not be named"
    )


class TasteMapPublic(BaseModel):
    """Everyone on a map: two close places are two close tastes, and the axes mean nothing."""

    nb_people: int
    people_needed: int = Field(description="Below this number of people, there is no map")
    version: int = Field(
        default=0, description="Changes when the map is drawn again: the dots of another do not fit it"
    )
    crowd: list[int] = Field(
        default_factory=list, description="cell, people, cell, people… of a grid of 160 by 160, without the empty ones"
    )
    levels: int = Field(default=0, description="Of dots, each with those of the people who are on none before")
    landmarks: list[Landmark] = Field(default_factory=list)
    friends: list[FriendOnMap] = Field(default_factory=list)
    me: TastePlace | None = Field(default=None, description="Null until enough tracks are ranked")
