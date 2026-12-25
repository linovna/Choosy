"""What nobody may call themselves or a playlist, as others read it: slurs, calls to hatred, sexual violence.

Coarse words are let through, songs are full of them. What the list misses is reported (docs/social-rules.md)."""

import re
import unicodedata

# On their own only: "Montenegro", "spice" and "Pakistan" are fine, and so are surnames such as "Van Dyke".
WORDS = frozenset(
    """
    bicot bicots bougnoule bougnoules chinetoque chinetoques chink chinks fag fags gook gooks hitler kkk negre negres
    negresse nigga niggas paki pakis pede pedes pedo pedos rapist rapists spic spics tranny trannies violeur violeurs
    wetback wetbacks youpin youpine youpins youtre
    """.split()  # noqa: SIM905
)
# Wherever they are, even cut by spaces or dots: no other word holds them.
PARTS = ("nigger", "faggot", "bougnoul", "siegheil", "heilhitler", "pedophil", "childporn", "gasthejews", "whitepower")

LOOKALIKES = str.maketrans("013457@$!", "oieastasi")


def _plain(text: str) -> str:
    """As it is read: no accents nor capitals, "h1tl3r" is "hitler", and no letter is repeated more than twice."""
    text = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c)).lower()
    return re.sub(r"(.)\1{2,}", r"\1\1", text.translate(LOOKALIKES))


def is_hurtful(text: str) -> bool:
    words = re.findall(r"[a-z]+", _plain(text))
    together = "".join(words)
    return any(word in WORDS for word in words) or any(part in together for part in PARTS)
