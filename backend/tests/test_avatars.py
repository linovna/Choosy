import pytest
from conftest import code_of, sign_up
from test_api import API, guest

AVATAR = f"{API}/users/me/avatar"


def test_a_drawing_is_kept_and_shown_to_others(client, auth):
    me = client.put(AVATAR, json={"design": "waves.emerald.42"}, headers=auth).json()
    assert me["avatar_design"] == "waves.emerald.42"
    assert client.get(f"{API}/users/me", headers=auth).json() == me
    seen = client.get(f"{API}/profiles?code={code_of('lea')}", headers=sign_up(client, "max")).json()["user"]
    assert seen["avatar_design"] == "waves.emerald.42"


@pytest.mark.parametrize(
    "design", ["", "waves", "waves.emerald", "waves.emerald.12345", "a.b.1\n", "<b>.a.1", "x" * 99]
)
def test_a_drawing_is_only_a_few_words(client, auth, design):
    assert client.put(AVATAR, json={"design": design}, headers=auth).status_code == 422


def test_guests_keep_the_drawing_they_have(client, deezer):
    assert client.put(AVATAR, json={"design": "waves.emerald.42"}, headers=guest(client)).status_code == 403
