"""Which account opens for whom Apple says this is. The rules are in docs/social-rules.md."""

from dataclasses import dataclass

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.language import Said
from app.core.security import no_password, verify_password
from app.models.app_user import AppUser
from app.models.apple_account import AppleAccount
from app.schemas.auth import AppleProof
from app.services.apple_service import identify
from app.services.auth_service import AuthService, signed_in
from app.services.guest_service import GuestService, guest_of


@dataclass(frozen=True)
class Entered:
    user: AppUser
    is_new: bool
    guest_came_along: bool | None


class AppleSignInService:
    def enter(self, db: Session, *, proof: AppleProof, password: str | None, guest: str | None) -> Entered:
        """
        Signs in to the account that this Apple account opens, or creates it. When its address already has an account,
        the password of that one is asked, once: an address may have been given to someone else since, or typed here by
        someone who does not have it, since we do not check them.
        """
        identity = identify(proof)
        if user := self._opened_by(db, identity.sub):
            return self._sign_in(db, user, guest)
        if identity.email is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Apple gave no address for you. Use your email instead",
            )
        if user := db.scalar(select(AppUser).where(AppUser.email == identity.email)):
            if not user.has_password:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Another Apple account opens the one with this address",
                )
            if password is None:
                detail = Said("{email} already has an account", email=user.email)
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)
            if not verify_password(password, user.password_hash):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Wrong password")
            _must_be_active(user)
            db.merge(AppleAccount(sub=identity.sub, user_id=user.user_id))
            return self._sign_in(db, user, guest)
        try:
            user = AuthService().open_account(
                db,
                email=identity.email,
                password_hash=no_password(),
                guest_id=guest_of(db, guest),
                apple_sub=identity.sub,
            )
        except HTTPException:
            # Sent twice: the other request was faster.
            if user := self._opened_by(db, identity.sub):
                return self._sign_in(db, user, guest)
            raise
        return Entered(user=user, is_new=True, guest_came_along=None)

    @staticmethod
    def _opened_by(db: Session, sub: str) -> AppUser | None:
        return db.scalar(select(AppUser).join(AppleAccount).where(AppleAccount.sub == sub))

    @staticmethod
    def _sign_in(db: Session, user: AppUser, guest: str | None) -> Entered:
        _must_be_active(user)
        signed_in(db, user)
        came = GuestService().bring(db, token=guest, user_id=user.user_id)
        return Entered(user=user, is_new=False, guest_came_along=came)


def _must_be_active(user: AppUser) -> None:
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is suspended")
