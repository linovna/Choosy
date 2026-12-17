import pytest

from app.core import usernames
from app.core.usernames import FIRST_WORDS, SECOND_WORDS, draw_username
from app.schemas.text import clean_username

API = "/api/v1"


def sign_up(client, email: str) -> str:
    token = client.post(f"{API}/auth/register", json={"email": email, "password": "password123"}).json()["access_token"]
    return client.get(f"{API}/users/me", headers={"Authorization": f"Bearer {token}"}).json()["username"]


def test_no_word_comes_twice_and_every_name_is_a_valid_one():
    words = [*FIRST_WORDS, *SECOND_WORDS]
    assert len(words) == len(set(words))
    for first in FIRST_WORDS:
        for second in SECOND_WORDS:
            assert clean_username(f"{first} {second}") == f"{first} {second}"
    assert clean_username(draw_username(numbered=True))


def test_a_name_has_30_characters_at_most():
    longest = "Maximilien de La Rochefoucauld"
    assert clean_username(f" {longest} ") == longest
    with pytest.raises(ValueError, match="1 to 30 characters"):
        clean_username(f"{longest}s")


def test_a_name_already_taken_gets_a_number(client, monkeypatch):
    monkeypatch.setattr(usernames, "FIRST_WORDS", ("Velvet",))
    monkeypatch.setattr(usernames, "SECOND_WORDS", ("Encore",))
    assert sign_up(client, "lea@example.com") == "Velvet Encore"
    second = sign_up(client, "tom@example.com")
    assert second.startswith("Velvet Encore ")
    assert second.split()[-1].isdigit()
