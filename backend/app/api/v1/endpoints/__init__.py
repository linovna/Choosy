from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.friends import router as friends_router
from app.api.v1.endpoints.matchups import router as matchups_router
from app.api.v1.endpoints.playlists import router as playlists_router
from app.api.v1.endpoints.users import router as users_router

__all__ = ["auth_router", "friends_router", "playlists_router", "matchups_router", "users_router"]
