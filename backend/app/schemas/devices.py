from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from app.core.language import Language


class DeviceRequest(BaseModel):
    token: Annotated[str, StringConstraints(pattern=r"^[0-9a-f]+$", min_length=32, max_length=200)] = Field(
        description="The address that Apple gave to the app on this phone"
    )
    is_test: bool = Field(default=False, description="An app built to be tried, not one of the store")
    utc_offset: int | None = Field(
        default=None, ge=-14 * 60, le=14 * 60, description="Minutes the clock of the phone is ahead of UTC"
    )
    language: Language | None = Field(default=None, description="What the app speaks there. Null: English")
