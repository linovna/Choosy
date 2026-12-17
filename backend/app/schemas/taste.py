from pydantic import BaseModel, Field

from app.schemas.social import UserSummary

Coordinate = Field(ge=-1, le=1)


class Landmark(BaseModel):
    """An artist, where most of those who rank it are."""

    name: str
    x: float = Coordinate
    y: float = Coordinate


class FriendOnMap(UserSummary):
    x: float = Coordinate
    y: float = Coordinate


class TastePlace(BaseModel):
    """Where the current user is, from all they ranked alone, hidden rankings included: nobody else gets this."""

    x: float = Coordinate
    y: float = Coordinate
    rarity: float = Field(description="Part of the people whose taste is more common, 0 to 1")
    share: float = Field(description="Part of the people who share this taste, 0 to 1")
    is_sure: bool = Field(description="Enough tracks for the place not to move much any more")


class TasteMapPublic(BaseModel):
    """Everyone as a dot: two close dots are two close tastes, and the axes mean nothing."""

    nb_people: int
    people_needed: int = Field(description="Below this number of people, there is no map")
    dots: list[int] = Field(
        default_factory=list, description="x, y, x, y… in thousandths; a sample when there are many"
    )
    names: list[str | None] = Field(
        default_factory=list, description="Of each dot, in the same order; null for those who may not be named"
    )
    landmarks: list[Landmark] = Field(default_factory=list)
    friends: list[FriendOnMap] = Field(default_factory=list)
    me: TastePlace | None = Field(default=None, description="Null until enough tracks are ranked")
