from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.social import UserSummary
from app.schemas.text import Writable

FeedbackKind = Literal["idea", "problem"]


class FeedbackRequest(BaseModel):
    kind: FeedbackKind
    words: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000), Writable]


class FeedbackPublic(BaseModel):
    """For those who run Choosy."""

    feedback_id: int
    kind: FeedbackKind
    words: str
    app: str | None = Field(description="Its version and the model of the phone. Null from the site")
    author: UserSummary | None = Field(description="Null for a guest, who has no name")
    created_at: datetime
