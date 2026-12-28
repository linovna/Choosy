from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

PutAwayKind = Literal["album", "playlist", "person"]
TargetId = Annotated[int, Field(gt=0, lt=2**63)]
FriendId = Annotated[int, Field(ge=0, lt=2**31)]


class PutAwayPublic(BaseModel):
    """What someone no longer wants to be suggested."""

    kind: PutAwayKind
    target_id: TargetId = Field(description="On Deezer for a music, `user_id` for a person")
    friend_id: FriendId = Field(
        default=0, description="The friend one no longer wants to ask to rank it. 0: it was offered to oneself"
    )

    model_config = {"from_attributes": True}


class PutAwayRequest(PutAwayPublic):
    @model_validator(mode="after")
    def _a_person_is_put_away_alone(self) -> "PutAwayRequest":
        if self.kind == "person" and self.friend_id:
            raise ValueError("Nobody is asked to rank a person")
        return self
