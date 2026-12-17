from pydantic import BaseModel, Field


class SkinPublic(BaseModel):
    name: str
    how: str | None = Field(default=None, description="What earns it; null for the one everybody has")
    is_earned: bool
    is_new: bool = Field(default=False, description="Earned since the collection was last opened")


class SkinChoice(BaseModel):
    skin: str = Field(max_length=30)
