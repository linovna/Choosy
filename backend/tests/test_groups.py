"""Groups: people, friends or not, whose rankings of the same music make one."""

from datetime import UTC, datetime, timedelta

import pytest
from conftest import code_of, deezer_track, sign_up
from fastapi import HTTPException
from sqlalchemy import update
from test_api import API, guest
from test_profiles import hide, show_to
from test_push import apple, key, remember  # noqa: F401
from test_social import ask as befriend
from test_social import my_id
from test_together import ALBUM_ID, LINK, TRACKS, rank

from app.core.limits import Limit
from app.models import Album, AppUser, Playlist, Track
from app.services.auth_service import PHONE_GUEST_TTL
from app.services.cleanup_service import CleanupService
from app.services.deezer_service import DeezerService
from app.services.demo_service import INVITED_GUEST_TTL
from app.services.waiting_service import nb_waiting

MUSIC = {"kind": "album", "deezer_id": ALBUM_ID}


def ask(client, who, method, path, expected=200, **more):
    res = client.request(method, f"{API}/groups{path}", headers=who, **more)
    assert res.status_code == expected, res.text
    return res.json() if res.content else None


def create(client, who, name="Les colocs", **more) -> str:
    return ask(client, who, "POST", "", json={"name": name, **more})["code"]


def join(client, who, code, expected=200):
    return ask(client, who, "POST", f"/{code}/join", expected)


def page(client, who, code):
    return ask(client, who, "GET", f"/{code}")


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def names(people) -> list[str]:
    return [p["username"] for p in people]


@pytest.fixture
def three(client, auth, deezer, monkeypatch):
    """Strangers to each other."""
    monkeypatch.setattr("app.services.rate_limit_service.RateLimitService.hit", lambda *_, **__: None)
    deezer.tracks = [deezer_track(i) for i in TRACKS]
    return auth, sign_up(client, "max"), sign_up(client, "zoe")


def test_strangers_make_one_ranking(client, three):
    lea, max_, zoe = three
    rank(client, lea, [1, 2, 3, 4, 5, 6])
    rank(client, max_, [2, 1, 3, 4, 5, 6])
    code = create(client, lea)
    alone = ask(client, lea, "GET", f"/{code}/ranking", params=MUSIC)
    assert alone == {"people": [], "nb_people": 0, "tracks": []}
    assert join(client, max_, code)["role"] == "member"
    join(client, max_, code)  # twice changes nothing

    mine, theirs, outside = (ask(client, w, "GET", f"/{code}/ranking", params=MUSIC) for w in three)
    assert mine == theirs == outside
    assert mine["nb_people"] == 2 and names(mine["people"]) == ["lea", "max"]
    assert {t["track"]["track_id"] for t in mine["tracks"][:2]} == {1, 2}
    (podium,) = ask(client, zoe, "GET", f"/{code}/podiums")
    assert podium["tracks"] == [t["track"] for t in mine["tracks"][:3]] and names(podium["people"]) == ["lea", "max"]
    curve = ask(client, zoe, "GET", f"/{code}/ranking/history", params=MUSIC)
    assert curve["duels"][-1] == sum(t["matches_played"] for t in mine["tracks"]) / 2

    shown = page(client, lea, code)
    assert [page(client, who, code)["role"] for who in three] == ["manager", "member", None]
    assert [(r["title"], r["nb_people"]) for r in shown["rankings"]] == [(shown["rankings"][0]["title"], 2)]
    assert [g["code"] for g in ask(client, max_, "GET", "/about", params=MUSIC)] == [code]
    assert ask(client, max_, "GET", "/about", params={**MUSIC, "kind": "playlist"}) == []

    # Someone who leaves takes their duels with them.
    ask(client, max_, "POST", f"/{code}/leave", 204)
    assert ask(client, lea, "GET", f"/{code}/ranking", params=MUSIC)["tracks"] == []


def test_the_list_says_what_goes_on_in_each_group(client, three):
    lea, max_, zoe = three
    rank(client, lea, [1, 2, 3, 4, 5, 6])
    rank(client, max_, [2, 1, 3, 4, 5, 6])
    mine = client.get(f"{API}/playlists", headers=lea).json()[0]
    code = create(client, lea, playlist_id=mine["playlist_id"])
    quiet = create(client, zoe, name="Quiet")
    for who in (max_, zoe):
        join(client, who, code)

    def of(who) -> dict:
        return {g["code"]: (g["covers"], [m["title"] for m in g["to_rank"]]) for g in ask(client, who, "GET", "")}

    cover = mine["picture_big"] or mine["picture_med"]
    assert of(lea) == of(max_) == {code: ([cover], [])}
    assert of(zoe) == {quiet: ([], []), code: ([cover], [mine["title"]])}
    ranked = {
        who: page(client, headers, code)["rankings"][0]["is_ranked"] for who, headers in (("lea", lea), ("zoe", zoe))
    }
    assert ranked == {"lea": True, "zoe": False}


def test_a_playlist_together(client, three):
    lea, max_, _ = three
    rank(client, lea, [1, 2, 3, 4, 5, 6], ref=LINK)
    rank(client, max_, [1, 2, 3, 4, 5, 6], ref=LINK)
    code = create(client, lea)
    join(client, max_, code)
    found = ask(client, max_, "GET", f"/{code}/ranking", params={**MUSIC, "kind": "playlist"})
    assert [t["track"]["track_id"] for t in found["tracks"]] == [1, 2, 3, 4, 5, 6]
    assert [t["track_id"] for t in ask(client, max_, "GET", f"/{code}/podiums")[0]["tracks"]] == [1, 2, 3]


def test_a_playlist_that_changed_follows_the_most_members(client, three, deezer):
    lea, max_, zoe = three
    code = create(client, lea)
    for who, songs in ((lea, [1, 2, 3, 4]), (max_, [4, 3, 2, 1]), (zoe, [5, 6, 7, 8])):
        deezer.tracks = [deezer_track(i) for i in songs]
        rank(client, who, songs, ref=LINK)
        join(client, who, code)
    found = ask(client, zoe, "GET", f"/{code}/ranking", params={**MUSIC, "kind": "playlist"})
    assert names(found["people"]) == ["lea", "max"], "the latest copy, that of Zoe, has none of their songs"


def test_a_closed_profile_counts_and_is_named_to_members_only(client, three):
    lea, max_, zoe = three
    rank(client, lea, [1, 2, 3, 4, 5, 6])
    theirs = rank(client, max_, [2, 1, 3, 4, 5, 6])
    code = create(client, lea)
    join(client, max_, code)
    show_to(client, max_, "private")
    assert names(page(client, lea, code)["members"]) == ["lea", "max"]
    outside = page(client, zoe, code)
    assert names(outside["members"]) == names(outside["people"]) == ["lea"] and outside["nb_people"] == 2
    found = ask(client, zoe, "GET", f"/{code}/ranking", params=MUSIC)
    assert found["nb_people"] == 2 and names(found["people"]) == ["lea"]
    assert names(client.get(f"{API}/groups/{code}/preview").json()["people"]) == ["lea"]

    hide(client, max_, theirs)
    assert ask(client, lea, "GET", f"/{code}/ranking", params=MUSIC)["nb_people"] == 0


def test_an_open_group_is_found_and_the_others_need_the_link(client, three):
    lea, max_, _ = three
    code = create(client, lea, "Été à Lyon")
    assert [g["code"] for g in ask(client, max_, "GET", "/search?q=ete")] == [code]
    profile = {"code": code_of("lea")}
    assert names_of_groups(client.get(f"{API}/profiles", params=profile, headers=max_)) == ["Été à Lyon"]

    changed = ask(client, lea, "PATCH", f"/{code}", json={"is_open": False, "name": "Hiver"})
    assert (changed["is_open"], changed["name"]) == (False, "Hiver")
    assert ask(client, max_, "GET", "/search?q=hiver") == []
    assert names_of_groups(client.get(f"{API}/profiles", params=profile, headers=max_)) == []
    assert page(client, max_, code)["name"] == "Hiver"
    join(client, max_, code)
    assert [g["code"] for g in ask(client, max_, "GET", "/search?q=hiver")] == [code]
    assert [g["code"] for g in ask(client, max_, "GET", "")] == [code]


def names_of_groups(res) -> list[str]:
    return [g["name"] for g in res.json()["groups"]]


def test_its_manager(client, three):
    lea, max_, zoe = three
    code = create(client, lea)
    join(client, max_, code)
    join(client, zoe, code)
    for method, path, body in (("PATCH", "", {"name": "Mine"}), ("DELETE", "", None), ("DELETE", "/members/1", None)):
        ask(client, max_, method, f"/{code}{path}", 403, json=body)
    ask(client, lea, "DELETE", f"/{code}/members/{my_id(client, lea)}", 400)
    left = ask(client, lea, "DELETE", f"/{code}/members/{my_id(client, zoe)}")
    assert names(left["members"]) == ["lea", "max"]
    join(client, zoe, code, 403)

    ask(client, lea, "POST", f"/{code}/leave", 204)
    assert page(client, max_, code)["role"] == "manager"
    ask(client, max_, "POST", f"/{code}/leave", 204)
    ask(client, max_, "GET", f"/{code}", 404)

    other = create(client, lea)
    join(client, max_, other)
    ask(client, lea, "DELETE", f"/{other}", 204)
    ask(client, max_, "GET", f"/{other}", 404)


def test_several_managers(client, three):
    lea, max_, zoe = three
    code = create(client, lea)
    join(client, max_, code)
    join(client, zoe, code)
    ids = {who: my_id(client, headers) for who, headers in (("lea", lea), ("max", max_), ("zoe", zoe))}

    def managers(seen):
        return [m["username"] for m in seen["members"] if m["is_manager"]]

    def manager(who, method, whom, expected=200):
        return ask(client, who, method, f"/{code}/managers/{ids[whom]}", expected)

    manager(max_, "PUT", "max", 403)
    manager(lea, "DELETE", "lea", 400)
    assert managers(manager(lea, "PUT", "zoe")) == ["lea", "zoe"]
    ask(client, zoe, "PATCH", f"/{code}", json={"name": "Ours"})
    assert managers(manager(zoe, "DELETE", "lea")) == ["zoe"]
    manager(lea, "PUT", "lea", 403)

    # The last one leaves: the oldest member takes over, and stays a manager once another one is named.
    ask(client, zoe, "POST", f"/{code}/leave", 204)
    assert page(client, lea, code)["role"] == "manager"
    assert managers(manager(lea, "PUT", "max")) == ["lea", "max"]
    ask(client, max_, "DELETE", f"/{code}/members/{ids['lea']}")
    assert managers(page(client, max_, code)) == ["max"]

    someone = {"Authorization": f"Bearer {ask(client, None, 'POST', f'/{code}/guest', 201)['access_token']}"}
    ask(client, max_, "PUT", f"/{code}/managers/{my_id(client, someone)}", 404)


def test_a_music_is_proposed_until_it_is_ranked_together(client, three):
    lea, max_, zoe = three
    mine = rank(client, lea, [1, 2, 3, 4, 5, 6])
    code = create(client, lea, playlist_id=mine)
    ask(client, max_, "POST", "", 404, json={"name": "Theirs", "playlist_id": mine})
    seen = client.get(f"{API}/groups/{code}/preview").json()
    assert seen["music"]["deezer_id"] == ALBUM_ID and seen["nb_people"] == 1 and not seen["is_full"]
    assert ask(client, lea, "GET", "/proposed", params=MUSIC) == [code]
    assert page(client, max_, code)["proposed"] == [], "only for the members"

    [proposed] = join(client, max_, code)["proposed"]
    assert (proposed["title"], proposed["by"]["username"]) == ("Discovery", "lea")
    assert (proposed["nb_people"], proposed["is_ranked"], proposed["can_remove"]) == (1, False, False)
    [proposed] = page(client, lea, code)["proposed"]
    assert proposed["is_ranked"] and proposed["can_remove"], "it waits for a second person"
    rank(client, max_, [2, 1, 3, 4, 5, 6])
    assert page(client, max_, code)["proposed"] == page(client, lea, code)["proposed"] == []
    join(client, zoe, code)
    assert page(client, zoe, code)["proposed"][0]["nb_people"] == 2, "she still has to rank it"
    assert [r["deezer_id"] for r in page(client, zoe, code)["rankings"]] == [ALBUM_ID]


def test_any_album_is_proposed_and_a_guest_starts_with_it(client, three, session_factory, deezer):
    lea, max_, _ = three
    code = create(client, lea)
    [proposed] = ask(client, lea, "POST", f"/{code}/music", json={"album_id": ALBUM_ID})["proposed"]
    assert (proposed["title"], proposed["is_ranked"], proposed["nb_people"]) == ("Discovery", False, 0)
    ask(client, lea, "POST", f"/{code}/music", 422, json={})
    ask(client, max_, "POST", f"/{code}/music", 403, json={"album_id": ALBUM_ID + 1})
    assert "album" in deezer.calls
    deezer.calls.clear()
    # Nobody ranks it: it is kept all the same, for whoever comes.
    with session_factory() as db:
        db.execute(update(Album).values(synced_at=datetime.now(UTC) - timedelta(days=30)))
        db.commit()
    joined = ask(client, None, "POST", f"/{code}/guest", 201)
    duel = client.get(
        f"{API}/matchups/next", params={"playlist_id": joined["playlist_id"]}, headers=bearer(joined["access_token"])
    )
    assert duel.status_code == 200 and deezer.calls == []


def test_who_proposes_and_withdraws(client, three):
    lea, max_, zoe = three
    code = create(client, lea)
    theirs = rank(client, max_, [1, 2, 3, 4, 5, 6])
    ask(client, max_, "POST", f"/{code}/music", 403, json={"playlist_id": theirs})
    for who in (max_, zoe):
        join(client, who, code)
    for _ in range(2):
        shown = ask(client, max_, "POST", f"/{code}/music", json={"playlist_id": theirs})
        assert len(shown["proposed"]) == 1, "twice changes nothing"
    ask(client, zoe, "DELETE", f"/{code}/music", 403, params=MUSIC)
    assert ask(client, lea, "DELETE", f"/{code}/music", params=MUSIC)["proposed"] == []


@pytest.fixture
def friends(client, three):
    """Lea is a friend of Max. Zoe is nobody's."""
    lea, max_, zoe = three
    befriend(client, lea, "max")
    befriend(client, max_, "lea")
    return lea, max_, zoe


def invite(client, who, code, *people, expected=200):
    ids = [my_id(client, p) for p in people]
    return ask(client, who, "POST", f"/{code}/invites", expected, json={"user_ids": ids})


def invited(client, who) -> list[str]:
    return [f"{i['sender']['username']}: {i['group']['name']}" for i in ask(client, who, "GET", "/invites")]


def test_a_friend_is_invited_then_joins(client, friends, apple, session_factory):  # noqa: F811
    lea, max_, zoe = friends
    remember(client, max_)
    code = create(client, lea, is_open=False, invite=[my_id(client, max_)])
    shown = page(client, lea, code)
    assert names(shown["waiting"]) == ["max"] and names(shown["members"]) == ["lea"], "they count once they accept"
    assert invited(client, max_) == ["lea: Les colocs"]
    assert apple.said == ["lea invites you to Les colocs"]
    with session_factory() as db:
        assert nb_waiting(db, user=db.get(AppUser, my_id(client, max_))) == 1
    invite(client, lea, code, zoe, expected=403)

    assert names(join(client, max_, code)["members"]) == ["lea", "max"]
    assert invited(client, max_) == [] and page(client, lea, code)["waiting"] == []


def waiting(client, who, code) -> dict[str, bool]:
    """Those invited, and whether they declined."""
    return {p["username"]: p["is_declined"] for p in page(client, who, code)["waiting"]}


def test_an_invitation_taken_back_or_put_away(client, friends, apple):  # noqa: F811
    lea, max_, _ = friends
    remember(client, max_)
    code = create(client, lea)
    invite(client, lea, code, max_)
    assert ask(client, lea, "DELETE", f"/{code}/invites/{my_id(client, max_)}")["waiting"] == []
    assert invited(client, max_) == []
    invite(client, lea, code, max_)
    assert invited(client, max_) == ["lea: Les colocs"]
    assert ask(client, max_, "DELETE", f"/{code}/invite") == []
    assert waiting(client, lea, code) == {"max": True}, "whoever invited sees it declined"
    invite(client, lea, code, max_)
    assert invited(client, max_) == [] and len(apple.said) == 1, "declined for good, and told once"
    ask(client, lea, "DELETE", f"/{code}/invites/{my_id(client, max_)}")
    assert waiting(client, lea, code) == {}


def test_an_invitation_ends_with_the_friendship_or_the_membership(client, friends):
    lea, max_, zoe = friends
    befriend(client, zoe, "max")
    befriend(client, max_, "zoe")
    code = create(client, lea)
    join(client, zoe, code)
    for who in (lea, zoe):
        invite(client, who, code, max_)
    assert len(invited(client, max_)) == 1, "one group is one invitation"
    assert waiting(client, lea, code) == {"max": False}
    assert names(page(client, zoe, code)["waiting"]) == ["max"]
    ask(client, zoe, "POST", f"/{code}/leave", 204)
    assert invited(client, max_) == ["lea: Les colocs"]
    client.delete(f"{API}/friends/{my_id(client, max_)}", headers=lea)
    assert invited(client, max_) == []


def test_only_a_manager_brings_someone_back(client, friends):
    lea, max_, zoe = friends
    befriend(client, zoe, "max")
    befriend(client, max_, "zoe")
    code = create(client, lea)
    for who in (max_, zoe):
        join(client, who, code)
    ask(client, lea, "DELETE", f"/{code}/members/{my_id(client, max_)}")
    join(client, max_, code, 403)
    invite(client, zoe, code, max_, expected=403)
    invite(client, lea, code, max_)
    assert "max" in names(join(client, max_, code)["members"])


def test_a_guest_joins_then_creates_an_account(client, three):
    lea, *_ = three
    mine = rank(client, lea, [1, 2, 3, 4, 5, 6])
    code = create(client, lea, playlist_id=mine)
    joined = ask(client, None, "POST", f"/{code}/guest", 201)
    someone = {"Authorization": f"Bearer {joined['access_token']}"}
    rank(client, someone, [6, 5, 4, 3, 2, 1])
    assert ask(client, lea, "GET", f"/{code}/ranking", params=MUSIC)["nb_people"] == 2
    assert names(page(client, lea, code)["members"]) == ["lea", "Guest"]

    # They sign in to an account they had: it takes their place in the group.
    sign_up(client, "tom")
    credentials = {"email": "tom@example.com", "password": "password123", "guest": joined["access_token"]}
    assert client.post(f"{API}/auth/login", json=credentials).json()["guest_came_along"] is True
    assert names(page(client, lea, code)["members"]) == ["lea", "tom"]


def test_limits(client, three, monkeypatch):
    lea, max_, _ = three
    monkeypatch.setattr("app.services.group_service.MOST_PEOPLE", 1)
    code = create(client, lea)
    join(client, max_, code, 409)
    ask(client, lea, "POST", "", 422, json={"name": "Choosy team"})
    ask(client, guest(client), "POST", "", 403, json={"name": "Us"})


def test_the_last_account_takes_the_group_with_it(client, three):
    lea, max_, _ = three
    code = create(client, lea)
    body = {"current_password": "password123"}
    assert client.request("DELETE", f"{API}/users/me", json=body, headers=lea).status_code in (200, 204)
    ask(client, max_, "GET", f"/{code}", 404)


def test_blocked_people_do_not_see_each_other(client, three):
    lea, max_, _ = three
    code = create(client, lea)
    join(client, max_, code)
    res = client.post(f"{API}/blocks", json={"code": code_of("max")}, headers=lea)
    assert res.status_code < 300, res.text
    shown = page(client, lea, code)
    assert names(shown["members"]) == ["lea"] and shown["nb_people"] == 2


def test_messaging_apps_draw_its_link(client, three):
    lea, *_ = three
    code = create(client, lea, name="Les <colocs>")
    page = client.get(f"/g/{code}")
    assert page.status_code == 200
    assert "Join Les &lt;colocs&gt; on Choosy" in page.text
    assert client.get("/g/nothing").status_code == 404


def test_a_guest_of_a_group_is_kept_a_month(client, three, session_factory):
    """Like whoever answered a link: the others would lose them the next day."""
    lea, *_ = three
    code = create(client, lea)
    guest_id = my_id(client, bearer(ask(client, None, "POST", f"/{code}/guest", 201)["access_token"]))
    for days, left in ((2, ["lea", "Guest"]), (31, ["lea"])):
        with session_factory() as db:
            made = datetime.now(UTC) - timedelta(days=days)
            db.execute(update(AppUser).where(AppUser.user_id == guest_id).values(created_at=made))
            db.commit()
            CleanupService().run(
                db, guest_ttl=timedelta(days=1), invited_ttl=INVITED_GUEST_TTL, phone_ttl=PHONE_GUEST_TTL
            )
        assert names(page(client, lea, code)["members"]) == left


def test_a_cover_of_ones_own_stays_out_of_the_group(client, three, session_factory):
    lea, *_ = three
    mine = rank(client, lea, [1, 2, 3, 4, 5, 6], ref=LINK)
    with session_factory() as db:
        db.execute(update(Playlist).where(Playlist.playlist_id == mine).values(cover_url="/api/v1/covers/mine"))
        db.commit()
    [proposed] = page(client, lea, create(client, lea, playlist_id=mine))["proposed"]
    assert proposed["picture_big"] != "/api/v1/covers/mine"


def test_the_title_someone_hidden_gave_does_not_show(client, three):
    lea, max_, zoe = three
    renamed = rank(client, lea, [1, 2, 3, 4, 5, 6], ref=LINK)
    client.patch(f"{API}/playlists/{renamed}", json={"title": "My secret"}, headers=lea)
    show_to(client, lea, "private")
    rank(client, max_, [1, 2, 3, 4, 5, 6], ref=LINK)
    code = create(client, lea)
    join(client, max_, code)
    titles = [page(client, who, code)["rankings"][0]["title"] for who in three]
    assert titles[0] == "My secret" and "My secret" not in titles[1:]


def test_nothing_leads_to_an_empty_ranking(client, three, deezer):
    """Two copies of a playlist that are too different make no ranking."""
    lea, max_, _ = three
    code = create(client, lea)
    join(client, max_, code)
    for who, songs in ((lea, [1, 2, 3, 4]), (max_, [5, 6, 7, 8])):
        deezer.tracks = [deezer_track(i) for i in songs]
        rank(client, who, songs, ref=LINK)
    assert page(client, lea, code)["rankings"] == []
    assert ask(client, lea, "GET", "/about", params={**MUSIC, "kind": "playlist"}) == []


def test_a_group_of_suspended_accounts_is_not_found(client, three, session_factory):
    _, max_, zoe = three
    create(client, max_)
    assert len(ask(client, zoe, "GET", "/search?q=colocs")) == 1
    with session_factory() as db:
        db.execute(update(AppUser).where(AppUser.username == "max").values(is_active=False))
        db.commit()
    assert ask(client, zoe, "GET", "/search?q=colocs") == []


def test_a_visitor_hears_the_songs_of_an_open_group(client, three):
    lea, max_, zoe = three
    for who in (lea, max_):
        rank(client, who, [1, 2, 3, 4, 5, 6], ref=LINK)
        show_to(client, who, "private")
    preview = f"{API}/tracks/1/preview"
    assert client.get(preview, headers=zoe).status_code == 404
    create(client, lea)
    assert client.get(preview, headers=zoe).status_code == 200


def songs(client, who, deezer_id=ALBUM_ID, expected=200):
    res = client.get(f"{API}/playlists/deezer/{deezer_id}", headers=who)
    assert res.status_code == expected, res.text
    return [t["track_id"] for t in res.json()] if expected == 200 else res.json()["detail"]


def test_a_playlist_proposed_shows_its_songs_in_order(client, three, deezer):
    lea, max_, zoe = three
    playlist_id = rank(client, lea, [6, 5, 4, 3, 2, 1], ref=LINK)
    client.delete(f"{API}/playlists/{playlist_id}/tracks/3", headers=lea)
    code = create(client, lea, playlist_id=playlist_id)
    join(client, max_, code)
    deezer.calls.clear()
    assert songs(client, max_) == list(TRACKS), "what its owner took out is still in it"
    assert client.get(f"{API}/tracks/1/preview", headers=max_).status_code == 200
    assert client.get(f"{API}/playlists", headers=max_).json() == [], "looking adds nothing"
    assert deezer.calls == [], "the group knows them"

    # A hidden ranking is not read, nor told: the songs are those of Deezer.
    hide(client, lea, playlist_id)
    assert songs(client, zoe) == list(TRACKS) and deezer.calls == ["tracks"]


def test_a_playlist_nobody_ranks_comes_from_deezer(client, auth, deezer, session_factory, monkeypatch):
    monkeypatch.setattr("app.api.v1.endpoints.playlists.OPENED_ALBUM", Limit("open-album", person={60: 2}))
    res = client.get(f"{API}/playlists/deezer/777", headers=auth).json()
    assert [t["track_id"] for t in res] == [t["id"] for t in deezer.tracks]
    assert res[0]["preview_url"] == deezer.tracks[0]["preview"] and res[0]["title"] == "Track 101"
    with session_factory() as db:
        assert db.query(Track).count() == 0, "nothing is saved"

    def private(_self, _id):
        raise HTTPException(status_code=404, detail="Not found on Deezer, or not public")

    monkeypatch.setattr(DeezerService, "get_playlist_tracks", private)
    assert songs(client, auth, 778, expected=404) == "Not found on Deezer, or not public"
    songs(client, auth, 779, expected=429)
