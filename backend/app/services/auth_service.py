from app.core.security import verify_password


class AuthService:
    """Authentication service skeleton for future DB-backed credential checks."""

    def verify_user_password(self, plain_password: str, password_hash: str) -> bool:
        return verify_password(plain_password, password_hash)
