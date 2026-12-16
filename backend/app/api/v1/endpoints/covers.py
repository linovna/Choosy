from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_registered_user, limit_by_user
from app.db.session import get_db
from app.models.app_user import AppUser
from app.schemas.playlists import PlaylistPublic
from app.services.cover_service import MAX_UPLOAD_BYTES, CoverService

router = APIRouter()


async def image_body(request: Request) -> bytes:
    """The file itself, as the body of the request. Reading stops at the limit, whatever the headers say."""
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=f"This image is too heavy: {MAX_UPLOAD_BYTES // 1024**2} MB at most",
            )
    return bytes(content)


@router.put(
    "/playlists/{playlist_id}/cover",
    response_model=PlaylistPublic,
    dependencies=[Depends(limit_by_user("cover", 20))],
    openapi_extra={"requestBody": {"required": True, "content": {"image/*": {}}}},
)
def upload_cover(
    playlist_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    # Before the body: a guest or a stranger sends nothing.
    current_user: AppUser = Depends(get_registered_user),
    content: bytes = Depends(image_body),
):
    """Replaces the cover by the image sent. Not for guests: the image is public, so someone must answer for it."""
    return CoverService().upload(db, user_id=current_user.user_id, playlist_id=playlist_id, content=content)


@router.get("/covers/{token}", response_class=Response, responses={200: {"content": {"image/webp": {}}}})
def get_cover(token: str = Path(..., max_length=64), db: Session = Depends(get_db)) -> Response:
    """Without a session: a page shows it as an image. The address, impossible to guess, is the only key."""
    return Response(
        CoverService().read(db, token=token),
        media_type="image/webp",
        headers={
            # A new image has a new address. The cache of Vercel lets go of it sooner than the browsers.
            "Cache-Control": "public, max-age=31536000, s-maxage=86400, immutable",
            "Content-Security-Policy": "default-src 'none'",
            "X-Content-Type-Options": "nosniff",
        },
    )
