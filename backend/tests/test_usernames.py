import pytest

from app.core.usernames import FIRST_WORDS, SECOND_WORDS
from app.schemas.text import clean_username


def test_no_word_comes_twice_and_every_name_is_a_valid_one():
    words = [*FIRST_WORDS, *SECOND_WORDS]
    assert len(words) == len(set(words))
    for first in FIRST_WORDS:
        for second in SECOND_WORDS:
            assert clean_username(f"{first} {second}") == f"{first} {second}"


def test_a_name_has_20_characters_at_most():
    longest = "Maximilien Rochefort"
    assert clean_username(f" {longest} ") == longest
    with pytest.raises(ValueError, match="1 to 20 characters"):
        clean_username(f"{longest}s")


@pytest.mark.parametrize("name", ["Hitler", "h1tl3r", "N i g g e r", "Lea la Négresse", "FAGGOTS", "niggggger"])
def test_a_name_that_could_hurt_is_refused(name):
    with pytest.raises(ValueError, match="could hurt someone"):
        clean_username(name)


@pytest.mark.parametrize(
    "name", ["Montenegro", "Van Dyke", "Spice Girl", "Niger", "Scunthorpe", "Pedro", "Fuck it", "Kike", "Retard"]
)
def test_an_innocent_name_that_looks_like_it_is_not(name):
    assert clean_username(name) == name
