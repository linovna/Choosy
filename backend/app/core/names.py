"""Comparing what someone types with names."""

import unicodedata

# Shorter, one mistake leaves too little to recognise a name.
TYPO_FROM = 4


def plain(text: str) -> str:
    """Without accents or capitals, like `normalize` in the interface."""
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c)).casefold()


def closeness(typed: str, name: str) -> int | None:
    """
    How well a name answers what is typed, both `plain`; the lowest is the best, None is not at all.
    In order: the name itself, its start, the start of one of its words, a part of it, its start with one mistake.
    """
    if typed == name:
        return 0
    if name.startswith(typed):
        return 1
    at = name.find(typed)
    while at > 0:
        if not name[at - 1].isalnum():
            return 2
        at = name.find(typed, at + 1)
    if len(typed) >= 2 and typed in name:
        return 3
    return 4 if len(typed) >= TYPO_FROM and _starts_with_a_typo(typed, name) else None


def _starts_with_a_typo(typed: str, name: str) -> bool:
    same = 0
    while same < min(len(typed), len(name)) and typed[same] == name[same]:
        same += 1
    a, b = typed[same:], name[same:]
    return (
        b[1:].startswith(a[1:])  # a wrong letter
        or b.startswith(a[1:])  # one too many
        or b[1:].startswith(a)  # one missing
        or (a[:2] == b[:2][::-1] and b[2:].startswith(a[2:]))  # two swapped
    )
