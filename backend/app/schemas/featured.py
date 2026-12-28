from datetime import date

from pydantic import BaseModel, Field


class FeaturedMusic(BaseModel):
    """An album of the week, or a song of the day and its album."""

    day: date | None = Field(description="Of an album, the Monday from which it shows. Null in a search")
    deezer_id: int
    title: str
    artist: str
    album_id: int = Field(description="Of a song, the album that it leads to")
    album: str
    cover_url: str | None


class ComingFeatured(FeaturedMusic):
    is_planned: bool = Field(description="By an administrator, and not shown yet")


class FeaturedChoice(BaseModel):
    deezer_id: int = Field(gt=0, lt=2**63)
