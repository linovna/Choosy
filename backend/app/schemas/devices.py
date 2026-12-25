from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints


class DeviceRequest(BaseModel):
    token: Annotated[str, StringConstraints(pattern=r"^[0-9a-f]+$", min_length=32, max_length=200)] = Field(
        description="The address that Apple gave to the app on this phone"
    )
    is_test: bool = Field(default=False, description="An app built to be tried, not one of the store")
