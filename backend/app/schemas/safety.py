from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

ReportReason = Literal["content", "impersonation", "harassment", "spam", "other"]


class BlockRequest(BaseModel):
    code: str


class ReportRequest(BaseModel):
    code: str
    reason: ReportReason
    details: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = Field(
        default=None, description="In their own words"
    )
