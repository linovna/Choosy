"""The picture of an invitation, as messages show it: the cover, the question, and the eyes of Choosy on the cover."""

import io
from functools import lru_cache
from pathlib import Path

from fastapi import HTTPException
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps
from sqlalchemy.orm import Session

from app.core.language import Language, say
from app.services.cover_service import COVERS_PATH, CoverService
from app.services.deezer_service import DeezerService

CARD_SIZE = (1200, 630)
COVER = 462
MARGIN = 84
RADIUS = 36
# The radius of an eye, and the width of both.
EYE = 60
EYES = round(EYE * 4.11)
FONT = Path(__file__).parent.parent / "assets" / "bricolage-grotesque-800.ttf"

# As in frontend/src/index.css.
PAGE = (15, 13, 19)
FOREGROUND = (253, 252, 254)
# As in docs/brand/choosy-logo-on-light.svg.
INK = (23, 20, 29)
PURPLE = (162, 56, 255)
SHADE = (138, 36, 230)
DEEP = (116, 21, 204)
WHITE = (255, 255, 255)
# Drawn larger, then reduced: Pillow does not smooth the edges of circles.
SMOOTH = 3


@lru_cache
def _font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT, size)


class InviteCard:
    def draw(self, db: Session, *, picture: str | None, language: Language = "en") -> bytes:
        """Without any name: they are in the title of the link, and may need letters that the font lacks."""
        cover = self._cover(db, picture)
        card = self._ground(cover)
        top = (CARD_SIZE[1] - COVER) // 2
        draw = ImageDraw.Draw(card)
        question, font = say("Do we hear\nthe same\nthing?", language), _font(88)
        if cover:
            card.paste(cover, (MARGIN, top), self._rounded())
            left = MARGIN + COVER + 68
            draw.multiline_text((left, top + 160), question, FOREGROUND, font, spacing=2)
        else:
            middle = CARD_SIZE[0] // 2
            left = middle - EYES // 2
            draw.multiline_text((middle, top + 160), question, INK, font, anchor="ma", spacing=2, align="center")
        self._eyes(card, left=left, top=top, radius=EYE)
        result = io.BytesIO()
        card.save(result, "JPEG", quality=86, optimize=True)
        return result.getvalue()

    @staticmethod
    def _cover(db: Session, picture: str | None) -> Image.Image | None:
        if not picture:
            return None
        try:
            if picture.startswith(f"{COVERS_PATH}/"):
                content = CoverService().read(db, token=picture.rsplit("/", 1)[-1])
            else:
                db.commit()  # gives the connection back while the image comes
                content = DeezerService.get_image(picture)
            if not content:
                return None
            with Image.open(io.BytesIO(content), formats=("JPEG", "PNG", "WEBP")) as image:
                return ImageOps.fit(image.convert("RGB"), (COVER, COVER), Image.Resampling.LANCZOS)
        except (HTTPException, OSError, Image.DecompressionBombError):
            return None

    @staticmethod
    def _ground(cover: Image.Image | None) -> Image.Image:
        """The colours of the cover melting into the page, like the halo of the app. Without a cover, as the icons."""
        if not cover:
            return Image.new("RGB", CARD_SIZE, FOREGROUND)
        page = Image.new("RGB", CARD_SIZE, PAGE)
        # Blurred small, then enlarged: quick, and as soft.
        halo = cover.resize((60, 32)).filter(ImageFilter.GaussianBlur(7)).resize(CARD_SIZE, Image.Resampling.BICUBIC)
        return Image.blend(page, ImageEnhance.Color(halo).enhance(1.5), 0.42)

    @staticmethod
    def _rounded() -> Image.Image:
        mask = Image.new("L", (COVER * SMOOTH, COVER * SMOOTH), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, *(side - 1 for side in mask.size)), RADIUS * SMOOTH, fill=255)
        return mask.resize((COVER, COVER), Image.Resampling.LANCZOS)

    @staticmethod
    def _eyes(card: Image.Image, *, left: int, top: int, radius: int) -> None:
        """The symbol of docs/brand/choosy-symbol.svg, looking at the cover."""
        r = radius * SMOOTH
        gap = round(r * 0.11)
        layer = Image.new("RGBA", (4 * r + gap, 2 * r), (*PURPLE, 0))
        draw = ImageDraw.Draw(layer)

        def disc(x: float, y: float, size: float, colour: tuple[int, int, int]) -> None:
            draw.ellipse((x - size, y - size, x + size, y + size), fill=(*colour, 255))

        for centre in (r, 3 * r + gap):
            # The reflection at the bottom: each tone leaves only what is below its curve.
            disc(centre, r, r - 1, DEEP)
            for curve, colour in ((0.91, SHADE), (0.75, PURPLE)):
                box = (centre - r + 1, r - curve * r, centre + r - 1, r + curve * r)
                draw.chord(box, 0, 180, fill=(*colour, 255))
            draw.pieslice((centre - r + 1, 1, centre + r - 1, 2 * r - 1), 180, 360, fill=(*PURPLE, 255))
            disc(centre - 0.34 * r, r + 0.16 * r, 0.36 * r, PAGE)
            disc(centre - 0.46 * r, r + 0.03 * r, 0.11 * r, WHITE)
            # The white one: a comma along the rim, with round ends, and its dot.
            rim = 0.88 * r
            draw.arc((centre - rim, r - rim, centre + rim, r + rim), 195, 249, fill=WHITE, width=round(0.085 * r))
            for x, y in ((0.81, 0.2175), (0.3, 0.7825), (0.115, 0.83)):
                disc(centre - x * r, r - y * r, 0.0425 * r, WHITE)
        layer = layer.resize((layer.width // SMOOTH, layer.height // SMOOTH), Image.Resampling.LANCZOS)
        card.paste(layer, (left, top), layer)
