from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.text import Writable

ReportReason = Literal["content", "impersonation", "harassment", "spam", "other"]


class BlockRequest(BaseModel):
    code: str


class ReportRequest(BaseModel):
    code: str
    reason: ReportReason
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500), Writable] | None = Field(
        default=None, description="In their own words"
    )
