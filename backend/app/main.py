from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError

from app.api.link_preview import router as link_preview_router
from app.api.router import api_router
from app.core.config import get_settings
from app.core.language import HearLanguage, say, spoken, what_is_wrong


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
    )

    app.add_middleware(HearLanguage)

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code, content={"detail": say(exc.detail, spoken())}, headers=exc.headers
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Without what was sent, which can be a password.
        errors = [{"type": e["type"], "loc": e["loc"], "msg": what_is_wrong(e, spoken())} for e in exc.errors()]
        return JSONResponse(status_code=422, content={"detail": say("Validation error", spoken()), "errors": errors})

    @app.exception_handler(DataError)
    async def data_error_handler(_: Request, exc: DataError) -> JSONResponse:
        """A value the database cannot hold, such as a number that is too large."""
        return JSONResponse(status_code=422, content={"detail": say("Invalid value", spoken())})

    @app.get("/api/health", include_in_schema=False)
    def health() -> dict:
        return {"status": "ok", "version": settings.app_version}

    app.include_router(api_router)
    app.include_router(link_preview_router)
    return app


app = create_app()
