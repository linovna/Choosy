"""What the server writes, in the language of whoever reads it. The English sentence is the key; the French ones are in
`french.py`, and docs/french.md says how to write them. As shared/src/i18n.ts does for the apps."""

import re
from contextvars import ContextVar
from typing import Any, Literal, get_args

from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.french import FRENCH, OF_THE_LIBRARY

Language = Literal["en", "fr"]

_spoken: ContextVar[Language] = ContextVar("spoken", default="en")


def spoken() -> Language:
    """That of the request being answered."""
    return _spoken.get()


def language_among(wanted: str) -> Language:
    """The first that Choosy speaks, in an `Accept-Language`: "fr-CA,en;q=0.8"."""
    tags = (tag.strip()[:2].lower() for tag in wanted.split(","))
    return next((tag for tag in tags if tag in get_args(Language)), "en")


class HearLanguage:
    """Keeps the language of each request for `spoken`."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http":
            _spoken.set(language_among(dict(scope["headers"]).get(b"accept-language", b"").decode("latin-1")))
        await self.app(scope, receive, send)


class Said(str):
    """A sentence with values in it, which can still be said in another language. It is the English one everywhere else.
    A value that is itself `Said` is translated too, the others stay as they are: a name, a title."""

    template: str
    values: dict[str, object]

    def __new__(cls, template: str, /, **values: object) -> "Said":
        said = super().__new__(cls, template.format(**values))
        said.template, said.values = template, values
        return said


def say(sentence: str, language: str | None) -> str:
    """``sentence``: one written in the code, never a name or a title alone, which could be the key of another."""
    template, values = (sentence.template, sentence.values) if isinstance(sentence, Said) else (sentence, {})
    french = FRENCH.get(template) if language == "fr" else None
    return str(sentence) if french is None else fill(french, values)


def what_is_wrong(error: dict[str, Any], language: str | None) -> str:
    """Of one thing in a request: a `ValueError` of ours, or what the library found."""
    values = error.get("ctx", {})
    if isinstance(ours := values.get("error"), ValueError):
        return say(ours.args[0], language)
    if language != "fr":
        return error["msg"]
    french = OF_THE_LIBRARY.get(error["type"])
    return fill(french, values) if french else say("Invalid value", language)


def fill(french: str, values: dict[str, object]) -> str:
    def value(slot: re.Match[str]) -> str:
        before, given = slot[1] or "", values[slot[2]]
        words = say(given, "fr") if isinstance(given, Said) else str(given)
        # "de Ana" → "d’Ana", "que Ana" → "qu’Ana". Neither before a "y" nor before an "h".
        if before and isinstance(given, str) and re.match("[aeiouàâäéèêëîïôöùûüœæ]", words, re.I):
            before = f"{before[:-2]}’"
        return before + words

    return re.sub(r"(\b(?:d|qu|jusqu|lorsqu|puisqu)e )?\{(\w+)\}", value, typeset(french), flags=re.I)


def typeset(french: str) -> str:
    """What a keyboard does not give: the narrow spaces that no line breaks, and the real apostrophe."""
    french = french.replace("'", "’").replace("...", "…").replace("« ", "«\u202f")
    return re.sub(r" (?=[:;?!»%])|(?<=\d) (?=\d)", "\u202f", french)
