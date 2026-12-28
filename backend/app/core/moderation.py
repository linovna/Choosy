"""Whether a text holds words of hurtful_words.py, however they are disguised."""

import re
import unicodedata
from functools import cache
from itertools import groupby

from app.core import hurtful_words as lists
from app.core.language import Said

# Letters of other alphabets that look like ours: Cyrillic, Greek, others, small capitals.
TWINS = {
    **dict(zip("авекмнорстухіїјѕԁԛԝһӏ", "abekmhopctyxiijsdqwhl", strict=True)),
    **dict(zip("αβεικνορτυχηωΗΝΥ", "abeikvoptuxnwHNY", strict=True)),
    **dict(zip("ıłøđðħŧƒɑɡɩʟ", "iloddhtfagil", strict=True)),
    **dict(zip("ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ", "abcdefghijkmnoprstuvwyz", strict=True)),
    # In a square, in a disc, and those of the flags.
    **{chr(start + n): chr(ord("a") + n) for start in (0x1F130, 0x1F150, 0x1F170, 0x1F1E6) for n in range(26)},
}
# What is written instead of a letter. A star hides a vowel.
LOOKS = {"a": "4@*", "b": "8", "e": "3€*", "i": "1!|*", "l": "1!|", "o": "0*", "s": "5$z", "t": "7+", "u": "*"}
# "ni99er", "niqqa": too far from a "g" when there is only one.
LOOKS_TWICE = {"g": "96q"}
# Whatever is between two words, unless it may be a letter.
SEPARATORS = r"(?:[^\w@$!|*+€]|_)+"
# "f a g", three letters or more.
SPELLED = r"(?<![^\W_])(?:[^\W_][\W_]+){2,}[^\W_](?![^\W_])"
# An "x" on either side is an ornament: xXnameXx. So is a number.
START, END = "(?<![a-wyz])", "(?![a-wyz])"


def _words(text: str) -> list[str]:
    return [" ".join(word.split()) for word in text.split(",")]


def _pattern(word: str, between: str = "") -> str:
    """Each letter as many times as written, or more, up to what `_readings` leaves."""
    parts = []
    for letter, same in groupby(word):
        n = len(list(same))
        looks = LOOKS.get(letter, "") + (LOOKS_TWICE.get(letter, "") if n > 1 else "")
        parts.append(" ?" if letter == " " else f"(?:{between}[{letter}{looks}]){{{n},4}}")
    # 1488, not 21488.
    before = r"(?<!\d)" if word[0].isdigit() else ""
    after = r"(?!\d)" if word[-1].isdigit() else ""
    return before + "".join(parts) + after


def _any(words: list[str], between: str = "") -> str:
    return f"(?:{'|'.join(_pattern(word, between) for word in words)})"


@cache
def _hurtful() -> re.Pattern[str]:
    anywhere = [word for theme in lists.ANYWHERE.values() for word in _words(theme)]
    alone = [word for theme in lists.WORDS.values() for word in _words(theme)]
    people = _any(_words(lists.PEOPLE)) + "[sxz]*"
    before, after = _any(_words(lists.HATRED_BEFORE)), _any(_words(lists.HATRED_AFTER))
    whole = [f"(?:{_any(anywhere, ' ?')}|{_any(alone)})[s5$z]*", f"{before} ?{people}", f"{people} ?{after}"]
    return re.compile(f"{_any(anywhere)}|{START}(?:{'|'.join(whole)}){END}")


@cache
def _innocent() -> re.Pattern[str]:
    return re.compile(rf"\b(?:{'|'.join(word.replace(' ', ' ?') for word in _words(lists.INNOCENT))})\b")


@cache
def _official() -> re.Pattern[str]:
    named, alone = _any(_words(lists.OFFICIAL)), _any(_words(lists.OFFICIAL_ALONE))
    return re.compile(rf"{_pattern(lists.APP)}|{START}{named}s*{END}|^[ \d]*{alone}[ \d]*$")


def _fold(text: str) -> str:
    """In our letters, without accents."""
    text = "".join(TWINS.get(c, c) for c in unicodedata.normalize("NFKD", text))
    return "".join(c for c in text if not unicodedata.combining(c))


def _readings(text: str) -> set[str]:
    """As it is read, in small letters: with its words as they are, and cut before their capitals."""
    text = _fold(text)
    return {_read(text), _read(re.sub(r"(?<=[a-z])(?=[A-Z])", " ", text))}


def _read(text: str) -> str:
    # "P.D. James" keeps its initials.
    text = re.sub(SPELLED, _together, _fold(text.casefold()))
    # The shorter it is, the fewer ways there are to compare it: a long title made of signs would take a second.
    return re.sub(r"(.)\1{3,}", r"\1\1\1", re.sub(SEPARATORS, " ", text))


def _together(spelled: re.Match[str]) -> str:
    return re.sub(r"[\W_]+", "", spelled[0])


def is_hurtful(text: str) -> bool:
    # What is innocent leaves a mark that is neither a letter nor a space, so that nothing is read across it.
    return any(_hurtful().search(_innocent().sub("2", reading)) for reading in _readings(text))


def speaks_for_choosy(name: str) -> bool:
    """Whether people would take this name for the app or for those who run it."""
    return any(_official().search(reading) for reading in _readings(name))


def why_not_named(name: str) -> Said | None:
    """What to answer to whoever wants this name, None when they can have it."""
    if is_hurtful(name):
        return Said("This name could hurt someone: choose another")
    if speaks_for_choosy(name):
        return Said("This name is kept for the Choosy team: choose another")
    return None


def why_not_titled(title: str) -> Said | None:
    return Said("This title could hurt someone: choose another") if is_hurtful(title) else None
