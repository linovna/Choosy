from sqlalchemy import ForeignKey, LargeBinary, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class UserPhoto(Base):
    """The photo someone sent of themselves. Apart from the account, which is read at each request."""

    __tablename__ = "user_photo"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("app_user.user_id", ondelete="CASCADE", name="fk_user_photo_user"), primary_key=True
    )
    # Random, and new for each photo: the address cannot be guessed, and browsers can keep the image.
    token: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    content: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
