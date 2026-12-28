"""Receiving and serving the images of people, the same way for all."""

from fastapi import HTTPException, Request, Response, status

from app.core.language import Said

# Vercel refuses a request above 4.5 MB.
MAX_UPLOAD_BYTES = 4 * 1024 * 1024
# For the documentation of a route that takes `image_body`.
IMAGE_BODY = {"requestBody": {"required": True, "content": {"image/*": {}}}}


async def image_body(request: Request) -> bytes:
    """The file itself, as the body of the request. Reading stops at the limit, whatever the headers say."""
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=Said("This image is too heavy: {n} MB at most", n=MAX_UPLOAD_BYTES // 1024**2),
            )
    return bytes(content)


def image_response(content: bytes) -> Response:
    return Response(
        content,
        media_type="image/webp",
        headers={
            # A new image has a new address. The cache of Vercel lets go of it sooner than the browsers.
            "Cache-Control": "public, max-age=31536000, s-maxage=86400, immutable",
            "Content-Security-Policy": "default-src 'none'",
            "X-Content-Type-Options": "nosniff",
        },
    )
