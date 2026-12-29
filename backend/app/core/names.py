"""Comparing what someone types with names."""

import unicodedata
from collections.abc import Iterable

import choosy_native  # compiled from native/, see its README

# Shorter, one mistake leaves too little to recognise a name.
TYPO_FROM = 4


def plain(text: str) -> str:
    """Without accents or capitals, like `normalize` in the interface."""
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).casefold()


def closenesses(typed: str, names: Iterable[str]) -> list[int | None]:
    """
    How well each name answers what is typed, itself `plain`; the lowest is the best, None is not at all.
    In order: the name itself, its start, the start of one of its words, a part of it, its start with one mistake.
    In Rust, `native/src/names.rs`: every name is compared at each search.
    """
    # Most names have no accent: Rust lowers their capitals by itself.
    readable = [name if name.isascii() else plain(name) for name in names]
    return choosy_native.closenesses(typed, readable, typo_from=TYPO_FROM)
