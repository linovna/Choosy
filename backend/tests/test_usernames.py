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
