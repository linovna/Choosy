"""The visits of the site, as Vercel counts them: also those of people without an account, whom nothing here knows."""

from __future__ import annotations

import logging
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings
from app.schemas.admin import VisitDay, Visits, VisitShare
from app.services.activity_service import today

logger = logging.getLogger(__name__)
ADDRESS = "https://api.vercel.com/v1/query/web-analytics/visits/aggregate"
# What the free plan keeps.
MOST_DAYS = 30
SHOWN = 8
KEPT_SECONDS = 10 * 60
SHARES = {"sources": "referrerHostname", "countries": "country", "devices": "deviceType", "pages": "requestPath"}

_http = httpx.Client(timeout=10)
_kept: dict[int, tuple[float, Visits]] = {}


class VisitsService:
    def get(self, *, days: int) -> Visits:
        if not get_settings().vercel_token:
            return Visits(is_connected=False)
        days = min(days, MOST_DAYS)
        kept_at, visits = _kept.get(days, (0.0, None))
        if visits is None or time.monotonic() - kept_at > KEPT_SECONDS:
            visits = self._ask_all(days)
            _kept[days] = (time.monotonic(), visits)
        return visits

    def _ask_all(self, days: int) -> Visits:
        with ThreadPoolExecutor(len(SHARES) + 1) as team:
            by_day = team.submit(self._ask, "day", days)
            shares = {name: team.submit(self._ask, by, days) for name, by in SHARES.items()}
            return Visits(
                is_connected=True,
                days=[
                    VisitDay(day=row["timestamp"][:10], visitors=row["visitors"], pageviews=row["pageviews"])
                    for row in by_day.result()
                ],
                **{
                    name: [
                        VisitShare(name=row.get(SHARES[name]) or "", visitors=row["visitors"]) for row in rows.result()
                    ]
                    for name, rows in shares.items()
                },
            )

    @staticmethod
    def _ask(by: str, days: int) -> list[dict]:
        settings = get_settings()
        team = {"slug": settings.vercel_team} if settings.vercel_team else {}
        since = today() - timedelta(days=days - 1)
        try:
            answer = _http.get(
                ADDRESS,
                headers={"Authorization": f"Bearer {settings.vercel_token}"},
                params={
                    "projectId": settings.vercel_project,
                    **team,
                    "by": by,
                    "since": since.isoformat(),
                    "until": today().isoformat(),
                    "limit": 100 if by == "day" else SHOWN,
                },
            )
            answer.raise_for_status()
            return answer.json()["data"]
        except (httpx.HTTPError, ValueError, KeyError) as exc:
            # Without the address, nor the token that goes with it.
            logger.warning("No visits from Vercel: %s", type(exc).__name__)
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Vercel does not answer") from None
