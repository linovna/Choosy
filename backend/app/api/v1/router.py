from fastapi import APIRouter

from app.api.v1.endpoints.admin import router as admin_router
from app.api.v1.endpoints.albums import router as albums_router
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.avatars import router as avatars_router
from app.api.v1.endpoints.covers import router as covers_router
from app.api.v1.endpoints.feedback import router as feedback_router
from app.api.v1.endpoints.final import router as final_router
from app.api.v1.endpoints.friends import router as friends_router
from app.api.v1.endpoints.groups import router as groups_router
from app.api.v1.endpoints.home import router as home_router
from app.api.v1.endpoints.invites import router as invites_router
from app.api.v1.endpoints.matchups import router as matchups_router
from app.api.v1.endpoints.playlists import router as playlists_router
from app.api.v1.endpoints.profiles import router as profiles_router
from app.api.v1.endpoints.put_away import router as put_away_router
from app.api.v1.endpoints.safety import router as safety_router
from app.api.v1.endpoints.skins import router as skins_router
from app.api.v1.endpoints.suggestions import router as suggestions_router
from app.api.v1.endpoints.taste import router as taste_router
from app.api.v1.endpoints.tracks import router as tracks_router
from app.api.v1.endpoints.users import router as users_router

router = APIRouter()
router.include_router(auth_router, prefix="/auth", tags=["auth"])
router.include_router(playlists_router, prefix="/playlists", tags=["playlists"])
router.include_router(albums_router, prefix="/albums", tags=["albums"])
router.include_router(covers_router, tags=["covers"])
router.include_router(avatars_router, tags=["avatars"])
router.include_router(skins_router, tags=["skins"])
router.include_router(matchups_router, prefix="/matchups", tags=["matchups"])
router.include_router(final_router, prefix="/final", tags=["final"])
router.include_router(home_router, prefix="/home", tags=["home"])
router.include_router(suggestions_router, prefix="/suggestions", tags=["suggestions"])
router.include_router(taste_router, prefix="/taste", tags=["taste"])
router.include_router(tracks_router, prefix="/tracks", tags=["tracks"])
router.include_router(friends_router, prefix="/friends", tags=["friends"])
router.include_router(invites_router, tags=["invites"])
router.include_router(groups_router, prefix="/groups", tags=["groups"])
router.include_router(profiles_router, prefix="/profiles", tags=["profiles"])
router.include_router(safety_router, tags=["safety"])
router.include_router(put_away_router, prefix="/put-away", tags=["put away"])
router.include_router(feedback_router, tags=["feedback"])
router.include_router(users_router, prefix="/users", tags=["users"])
router.include_router(admin_router, prefix="/admin", tags=["admin"])
