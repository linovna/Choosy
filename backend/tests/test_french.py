"""What the server says to who reads French: docs/french.md."""

import ast
import json
import re
from collections.abc import Iterator
from pathlib import Path

import pytest
from conftest import sign_up
from test_api import API
from test_invites import ranked, token  # noqa: F401
from test_push import OTHER, PHONE, apple, key, remember  # noqa: F401
from test_social import ask

from app.core.french import FRENCH
from app.core.language import Said, language_among, say

APP = Path(__file__).parents[1] / "app"
FR = {"Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8"}
# What only the administrators read, whose pages are in English, and what nobody reads.
IN_ENGLISH = {"services/moderation_service.py", "services/visits_service.py", "core/security.py"}
# What these are given first is said.
SAID = {"Said", "say", "Skin", "ValueError"}


def _texts(node: ast.AST | None, where: str) -> Iterator[str]:
    """Written there. What comes from elsewhere is found where it is written."""
    if isinstance(node, ast.IfExp):
        yield from _texts(node.body, where)
        yield from _texts(node.orelse, where)
    elif isinstance(node, ast.JoinedStr):
        pytest.fail(f"{where}:{node.lineno}: a text with values is `Said`")
    elif isinstance(node, ast.Constant) and isinstance(node.value, str):
        yield node.value


def said_by(source: str, where: str) -> Iterator[str]:
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Call):
            name = node.func.id if isinstance(node.func, ast.Name) else ""
            for given in node.args[:1] if name in SAID else node.args if name == "_and_others" else []:
                yield from _texts(given, where)
            for given in node.keywords:
                if given.arg in ("detail", "refusal", "reason"):
                    yield from _texts(given.value, where)
        elif isinstance(node, ast.Assign) and ast.unparse(node.targets[0]) in ("detail", "refusal"):
            yield from _texts(node.value, where)


def test_every_sentence_has_its_french_and_no_other():
    said: set[str] = set()
    for path in APP.rglob("*.py"):
        where = path.relative_to(APP).as_posix()
        if where not in IN_ENGLISH:
            said.update(said_by(path.read_text(), where))
    assert sorted(said - FRENCH.keys()) == [], "write them in app/core/french.py"
    assert sorted(FRENCH.keys() - said) == [], "nobody says them any more"


def test_the_same_values_are_in_both_languages():
    slots = re.compile(r"\{\w+\}")
    assert [en for en, fr in FRENCH.items() if set(slots.findall(en)) != set(slots.findall(fr))] == []


def test_a_sentence_keeps_its_values():
    told = Said("You already asked {name} for {n} rankings. Wait for an answer first", name="{n} title", n=3)
    assert told == say(told, None) == "You already asked {n} title for 3 rankings. Wait for an answer first"
    assert say(told, "fr") == "Tu as déjà demandé 3 classements à {n} title. Attends d’abord une réponse"
    assert say(Said("The cover of {title}", title="AM"), "fr") == "La pochette d’AM"
    assert say(Said("The cover of {title}", title="Hunky Dory"), "fr") == "La pochette de Hunky Dory"
    assert say("Play 1,000 duels", "fr") == "Joue 1\u202f000 duels"
    assert say("Answer “Much better” 100 times", "fr") == "Réponds «\u202fBien mieux\u202f» 100 fois"


@pytest.mark.parametrize(
    ("wanted", "language"),
    [("", "en"), ("fr", "fr"), ("FR-ca,en;q=0.8", "fr"), ("de, fr;q=0.5", "fr"), ("en-GB,fr", "en"), ("*", "en")],
)
def test_the_language_is_the_first_that_choosy_speaks(wanted, language):
    assert language_among(wanted) == language


def test_a_refusal_is_in_the_language_of_the_request(client, auth):
    def refused(headers: dict) -> str:
        return client.get(f"{API}/playlists/999", headers={**auth, **headers}).json()["detail"]

    assert [refused(FR), refused({}), refused({"Accept-Language": "de"})] == [
        "Playlist introuvable",
        "Playlist not found",
        "Playlist not found",
    ]


@pytest.mark.parametrize(
    ("sent", "says"),
    [
        ({"email": "lea", "password": "password123"}, "Cette adresse e-mail n’est pas valide"),
        ({"email": "a@b.fr", "password": "short"}, "Il faut au moins 8 caractères pour le mot de passe"),
        ({"email": "a@b.fr"}, "Cette valeur n’est pas valide"),
    ],
)
def test_what_is_wrong_in_a_request(client, sent, says):
    answer = client.post(f"{API}/auth/register", json=sent, headers=FR)
    assert answer.status_code == 422 and answer.json()["errors"][0]["msg"] == says


def test_the_name_that_is_too_long(client, auth):
    answer = client.patch(f"{API}/users/me", json={"username": "a" * 21}, headers={**auth, **FR})
    assert answer.json()["errors"][0]["msg"] == "Il faut de 1 à 20 caractères pour le nom"


def test_the_feats_of_the_skins(client, auth):
    def feats(headers: dict) -> dict[str, str]:
        return {s["name"]: s["how"] for s in client.get(f"{API}/skins", headers={**auth, **headers}).json()}

    assert feats(FR)["turntable"] == "Gagne l’or avec un album d’avant 1990"
    assert feats({})["turntable"] == "Earn gold on an album from before 1990"


def test_a_notice_is_in_the_language_of_each_phone(client, auth, apple):  # noqa: F811
    remember(client, auth, language="fr")
    remember(client, auth, OTHER)
    # Whoever asks may read another language.
    ask(client, sign_up(client, "max"), "lea")
    ask(client, sign_up(client, "zoe"), "lea")
    said = [(r.url.path.rsplit("/", 1)[1], json.loads(r.content)["aps"]["alert"]) for r in apple.heard]
    assert [f"{a['title']} {a['body']}" for phone, a in said if phone == PHONE] == [
        "max veut t’ajouter à ses amis",
        "zoe et 1 autre veulent t’ajouter à leurs amis",
    ]
    assert [f"{a['title']} {a['body']}" for phone, a in said if phone == OTHER][0] == "max wants to be your friend"
    apple.heard.clear()
    remember(client, auth, language="en")
    ask(client, sign_up(client, "tom"), "lea")
    assert "tom and 2 others want to be your friends" in apple.said
    assert not any("veut" in words or "veulent" in words for words in apple.said)


def test_the_preview_of_a_link(client, token):  # noqa: F811
    page = client.get(f"/i/{token}", headers=FR).text
    assert '<html lang="fr">' in page and "lea a classé Discovery. Tu es d’accord\u202f?" in page
    assert f"/invites/{token}/card.jpg?language=fr" in page
    card = f"{API}/invites/{token}/card.jpg"
    french, english = (client.get(f"{card}?language={language}").content for language in ("fr", "en"))
    assert french != english == client.get(card, headers=FR).content, "its address says the language, for the caches"
    assert "Classe les titres que tu aimes, deux par deux." in client.get("/i/nothing", headers=FR).text
