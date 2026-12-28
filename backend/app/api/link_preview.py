"""
The page that messaging apps read to draw a link: they do not run the app, so its title and picture are written here.
Only for them: people get the app at the same address (`vercel.json`, `nginx.conf`).
"""

import os
from html import escape

from fastapi import APIRouter, Depends, HTTPException, Path, Request
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from app.core.language import Said, say, spoken
from app.db.session import get_db
from app.services.group_service import GroupService
from app.services.invite_card import CARD_SIZE
from app.services.invite_service import InviteService

router = APIRouter(include_in_schema=False)


def _site(request: Request) -> str:
    """The public address of the site: pictures need a whole one."""
    # The site of a branch, such as `dev`, has its own database: production does not know its links.
    is_branch = os.getenv("VERCEL_ENV") == "preview"
    if domain := os.getenv("VERCEL_BRANCH_URL" if is_branch else "VERCEL_PROJECT_PRODUCTION_URL"):
        return f"https://{domain}"
    scheme = request.headers.get("x-forwarded-proto", request.url.scheme)
    return f"{scheme}://{request.headers.get('host', '')}"


GENERAL = Said("Rank the songs you love, two at a time.")


@router.get("/i/{token}", response_class=HTMLResponse)
def preview_invite(request: Request, token: str = Path(..., max_length=64), db: Session = Depends(get_db)):
    site = _site(request)
    try:
        invite = InviteService().show(db, token=token)
    except HTTPException:
        return _page(site, f"/i/{token}", None)
    width, height = CARD_SIZE
    return _page(
        site,
        f"/i/{token}",
        {
            "og:title": Said(
                "{name} ranked {title}. Would you agree?", name=invite.sender.username, title=invite.title
            ),
            "og:description": Said(
                "Pick your favourites two songs at a time, then see how alike your tastes are. No account needed."
            ),
            "og:image": f"{site}/api/v1/invites/{token}/card.jpg"
            + ("" if spoken() == "en" else f"?language={spoken()}"),
            "og:image:type": "image/jpeg",
            "og:image:width": str(width),
            "og:image:height": str(height),
            "og:image:alt": Said("The cover of {title}", title=invite.title),
        },
    )


@router.get("/g/{code}", response_class=HTMLResponse)
def preview_group(request: Request, code: str = Path(..., max_length=64), db: Session = Depends(get_db)):
    site = _site(request)
    try:
        group = GroupService().preview(db, code=code)
    except HTTPException:
        return _page(site, f"/g/{code}", None)
    music = group.music
    return _page(
        site,
        f"/g/{code}",
        {
            "og:title": Said("Rank {title} with {group}", title=music.title, group=group.name)
            if music
            else Said("Join {group} on Choosy", group=group.name),
            "og:description": Said(
                "Pick your favourites two songs at a time: together, you make one ranking. No account needed."
            ),
            "og:image": (music and music.picture_big) or f"{site}/share.png",
        },
    )


def _page(site: str, path: str, about: dict[str, str] | None) -> HTMLResponse:
    """`about`: nothing when the link leads nowhere any more."""
    tags = {"og:site_name": "Choosy", "og:type": "website"}
    tags |= (
        {"og:url": f"{site}{path}", **about}
        if about
        else {"og:title": "Choosy", "og:description": GENERAL, "og:image": f"{site}/share.png"}
    )
    # Not the names alone: only what is `Said`.
    tags = {name: say(value, spoken()) if isinstance(value, Said) else value for name, value in tags.items()}
    title, description = tags["og:title"], tags["og:description"]
    metas = "".join(f'<meta property="{name}" content="{escape(value)}">' for name, value in tags.items())
    page = (
        f'<!doctype html><html lang="{spoken()}"><head><meta charset="utf-8"><title>{escape(title)}</title>'
        f'<meta name="description" content="{escape(description)}"><meta name="robots" content="noindex">'
        f'<meta name="twitter:card" content="summary_large_image">{metas}'
        # Some apps show the icon of the site next to its name.
        '<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png">'
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2"></head>'
        # For a person taken for a robot: this address is always the app.
        f'<body><a href="{escape(path)}/open">{escape(title)}</a></body></html>'
    )
    headers = {"Content-Security-Policy": "default-src 'none'; img-src 'self'", "Cache-Control": "no-store"}
    return HTMLResponse(page, status_code=200 if about else 404, headers=headers)
