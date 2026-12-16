"""Images that people send. Whatever arrives, only an image made here is stored and served."""

import io

from fastapi import HTTPException, status
from PIL import Image, ImageOps

# A few kilobytes can hold an image of billions of pixels: the size is read before the pixels.
MAX_PIXELS = 20_000_000


def make_square(content: bytes, *, side: int) -> bytes:
    """
    A square WebP of at most `side` pixels, drawn again from the pixels: nothing else of the file is left, neither
    the place where a photo was taken nor a script hidden behind the image.
    """
    try:
        with Image.open(io.BytesIO(content), formats=("JPEG", "PNG", "WEBP")) as image:
            if image.width * image.height > MAX_PIXELS:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This image is too large")
            image.draft("RGB", (side * 2, side * 2))  # a JPEG is read directly at a smaller size
            image = ImageOps.exif_transpose(image).convert("RGBA")
            side = min(side, *image.size)
            image = ImageOps.fit(image, (side, side), Image.Resampling.LANCZOS)
            square = Image.new("RGB", image.size)
            square.paste(image, mask=image.getchannel("A"))
            result = io.BytesIO()
            square.save(result, "WEBP", quality=82)
            return result.getvalue()
    except HTTPException:
        raise
    except Exception as exc:  # Pillow raises nearly any kind of error on a broken file
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="This file is not a JPEG, PNG or WebP image"
        ) from exc
