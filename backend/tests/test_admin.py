"""The admin pages: who sees them, that their figures are those of what happened, and what is done about a report."""

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from conftest import code_of, sign_up
from sqlalchemy import func, select, update
from test_accounts import delete_account
from test_api import API, NEW_ACCOUNT, answer, guest, import_playlist, undo
from test_cleanup import clean
from test_profiles import befriend
from test_queries import statements  # noqa: F401  (a fixture)

from app.core import config
from app.models import Activity, Album, AppUser, PastDay, Playlist
from app.services import activity_service, visits_service
from app.services.user_service import delete_users

DAY = timedelta(days=1)
TODAY = activity_service.today()


@pytest.fixture
def settings(monkeypatch):
    """Changes the settings for one test."""

    def change(**values):
        changed = config.get_settings().__class__(**{**config.get_settings().__dict__, **values})
        for module in ("app.models.app_user", "app.services.moderation_service", "app.services.visits_service"):
            monkeypatch.setattr(f"{module}.get_settings", lambda: changed)

    return change


@pytest.fixture
def admin(client, settings) -> dict[str, str]:
    headers = sign_up(client, "admin")
    settings(admin_codes=frozenset({code_of("admin")}))
    return headers


def read(client, admin, page, days=30) -> dict:
    res = client.get(f"{API}/admin/{page}", params={"days": days}, headers=admin)
    assert res.status_code == 200, res.text
    return res.json()


def live(session_factory, name, *days_ago, joined=None) -> None:
    """As if this person had come these days, after they joined on one of them."""
    with session_factory() as db:
        user_id = db.scalar(select(AppUser.user_id).where(AppUser.username == name))
        if joined is not None:
            day = TODAY - joined * DAY
            db.execute(update(AppUser).where(AppUser.user_id == user_id).values(joined_on=day))
        for n in days_ago:
            activity_service.played(db, user_id=user_id, duels=2, day=TODAY - n * DAY)
        db.commit()


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "overview"),
        ("GET", "growth"),
        ("GET", "music"),
        ("GET", "visits"),
        ("GET", "system"),
        ("GET", "reports"),
        ("DELETE", "reports/{code}"),
        ("PUT", "suspended/{code}"),
        ("DELETE", "suspended/{code}"),
    ],
)
def test_to_the_others_these_pages_do_not_exist(client, auth, admin, deezer, method, path):
    path = f"{API}/admin/{path.format(code=code_of('lea'))}"
    for who in (auth, guest(client)):
        assert client.request(method, path, headers=who).status_code == 404
    assert client.request(method, path).status_code in (401, 403)
    assert client.request(method, path, headers=admin).status_code in (200, 204)


def test_the_interface_knows_who_runs_choosy(client, auth, admin, settings):
    def is_admin(who):
        return client.get(f"{API}/users/me", headers=who).json()["is_admin"]

    assert (is_admin(auth), is_admin(admin)) == (False, True)
    settings(test_mode=True)
    assert is_admin(auth) and not is_admin(guest(client)), "in development, every account"


def test_a_visit_and_its_duels_are_counted_once(client, auth, playlist_id, session_factory):
    def today():
        with session_factory() as db:
            return db.scalars(select(Activity.nb_duels).join(AppUser).where(AppUser.username == "lea")).all()

    assert today() == []
    for _ in range(2):
        assert client.get(f"{API}/users/me", headers=auth).status_code == 200
    assert today() == [0]
    answer(client, auth, playlist_id, 101, 102, "A")
    last = answer(client, auth, playlist_id, 101, 103, "B")
    assert today() == [2]
    undo(client, auth, last)
    assert today() == [1]
    skipped = answer(client, auth, playlist_id, 101, 103, "S")
    assert today() == [1], "a skipped duel is not one"
    duel = {"playlist_id": playlist_id, "track_a_id": 101, "track_b_id": 103, "result": "A", "replaces": skipped}
    assert client.post(f"{API}/matchups/result", json=duel, headers=auth).status_code == 200
    assert today() == [2], "one that takes the place of a skipped one is"


def test_overview(client, admin, deezer, session_factory):
    for name in ("ana", "bob", "cid"):
        sign_up(client, name)
    live(session_factory, "admin", joined=300)
    live(session_factory, "ana", 0, 3, joined=10)
    live(session_factory, "bob", 9, joined=9)
    live(session_factory, "cid", 40, 41, joined=41)
    page = read(client, admin, "overview")
    assert page["active"] == {"now": 2, "before": 1}
    assert page["accounts"] == {"now": 2, "before": 1}
    assert page["duels"] == {"now": 6, "before": 4}
    # Ana came again seven days after, Bob did not. Cid did, in the period before.
    assert page["came_back"] == {"now": 0.5, "before": 1.0}
    assert (page["nb_accounts"], len(page["days"])) == (4, 30)
    assert page["days"][-1] == {"day": TODAY.isoformat(), "active": 1, "accounts": 0, "duels": 2}
    assert read(client, admin, "overview", days=7)["came_back"]["before"] is None, "nobody joined then"


def test_what_people_did_stays_after_they_leave(client, admin, deezer, session_factory):
    lea, one, two = sign_up(client, "lea"), guest(client), guest(client)
    playlist_id = import_playlist(client, lea).json()["playlist"]["playlist_id"]
    answer(client, lea, playlist_id, 101, 102, "A")
    client.get(f"{API}/users/me", headers=lea)
    playlist_id = client.get(f"{API}/playlists", headers=one).json()[0]["playlist_id"]
    client.get(f"{API}/playlists/{playlist_id}/tracks", headers=one)
    answer(client, one, playlist_id, 101, 102, "A")
    res = client.post(f"{API}/auth/convert", json=NEW_ACCOUNT, headers=two)
    assert res.status_code == 200, res.text

    before = [read(client, admin, "overview")["days"], read(client, admin, "growth")]
    assert before[0][-1] == {"day": TODAY.isoformat(), "active": 1, "accounts": 3, "duels": 2}
    funnel = ("guests", "guests_playing", "guests_joining", "direct_accounts")
    assert [before[1][name] for name in funnel] == [2, 1, 1, 2]

    assert delete_account(client, lea).status_code == 204
    with session_factory() as db:
        old = select(AppUser.user_id).where(AppUser.is_guest)
        guests = db.scalars(old).all()
        delete_users(db, guests)
        db.commit()
        [past] = db.scalars(select(PastDay))
        assert (past.guests, past.guests_playing, past.guests_joining) == (1, 1, 0)
        assert (past.accounts, past.active, past.duels) == (1, 1, 2)
    after = [read(client, admin, "overview")["days"], read(client, admin, "growth")]
    assert after[0] == before[0]
    assert [after[1][name] for name in funnel[:3]] == [2, 1, 1]


def test_the_cleanup_of_guests_keeps_the_count(client, admin, deezer, session_factory):
    guest(client)
    with session_factory() as db:
        db.execute(update(AppUser).where(AppUser.is_guest).values(created_at=datetime.now(UTC) - 3 * DAY))
        db.commit()
    clean(session_factory)
    with session_factory() as db:
        assert db.scalar(select(func.count()).where(AppUser.is_guest)) == 0
    assert read(client, admin, "growth", days=7)["guests"] == 1


def test_cohorts_follow_each_person_week_after_week(client, admin, session_factory):
    monday = TODAY - timedelta(days=TODAY.weekday() + 28)
    ago = (TODAY - monday).days
    for name in ("ana", "bob"):
        sign_up(client, name)
    live(session_factory, "admin", joined=300)
    live(session_factory, "ana", ago, ago - 7, ago - 8, ago - 14, joined=ago)
    # On the Sunday: their second week begins on the Sunday after, not the next day.
    live(session_factory, "bob", ago - 6, ago - 7, ago - 13, joined=ago - 6)
    [cohort] = read(client, admin, "growth")["cohorts"]
    assert (cohort["week"], cohort["people"]) == (monday.isoformat(), 2)
    assert cohort["active"][:2] == [2, 1]
    # Only the weeks that all of them have had in full.
    assert len(cohort["active"]) == (TODAY - monday - timedelta(days=6)).days // 7 - 1


def test_music(client, auth, admin, deezer, session_factory):
    album = import_playlist(client, auth, ref="https://www.deezer.com/album/302127").json()["playlist"]["playlist_id"]
    playlist = import_playlist(client, auth).json()["playlist"]["playlist_id"]
    assert read(client, admin, "music")["nb_albums"] == {"now": 0, "before": 0}, "nothing is ranked yet"
    for _ in range(6):
        for a, b in ((101, 102), (103, 104), (101, 103), (102, 104)):
            answer(client, auth, album, a, b, "A")
    answer(client, auth, playlist, 101, 102, "A")
    page = read(client, admin, "music")
    assert [page[name]["now"] for name in ("nb_albums", "nb_playlists", "nb_finished")] == [1, 1, 1]
    [top] = page["top"]
    assert (top["title"], top["nb_new"], top["nb_people"]) == ("Discovery", 1, 1)
    with session_factory() as db:
        db.execute(update(Playlist).values(is_hidden=True, is_counted=False))
        db.execute(update(AppUser).where(AppUser.username == "lea").values(visibility="private"))
        db.execute(update(Album).values(nb_people=0))
        db.commit()
    assert read(client, admin, "music")["top"] == [], "a hidden ranking is not told, even here"


def test_system(client, admin, playlist_id, auth):
    answer(client, auth, playlist_id, 101, 102, "A")
    page = read(client, admin, "system")
    assert (page["nb_duels"], page["nb_guests"], page["tastes_people"]) == (1, 0, 0)


def test_a_report_is_handled(client, auth, admin):
    max_, zoe = sign_up(client, "max"), sign_up(client, "zoe")
    befriend(client, auth, max_)
    for who, name, reason in ((auth, "max", "spam"), (zoe, "max", "harassment"), (max_, "zoe", "other")):
        body = {"code": code_of(name), "reason": reason, "details": "Look"}
        assert client.post(f"{API}/reports", json=body, headers=who).status_code == 204

    def shown():
        page = client.get(f"{API}/admin/reports", headers=admin).json()
        return [(p["person"]["username"], p["is_active"], len(p["reports"])) for p in page]

    assert shown() == [("max", True, 2), ("zoe", True, 1)]
    assert "@" not in client.get(f"{API}/admin/reports", headers=admin).text, "no email, even here"
    codes = {name: code_of(name) for name in ("max", "zoe", "admin")}
    assert client.delete(f"{API}/admin/reports/{codes['zoe']}", headers=admin).status_code == 204
    assert client.put(f"{API}/admin/suspended/{codes['max']}", headers=admin).status_code == 204
    assert shown() == [("max", False, 2)]
    assert client.get(f"{API}/users/me", headers=max_).status_code == 403
    login = {"email": "max@example.com", "password": "password123"}
    assert client.post(f"{API}/auth/login", json=login).status_code in (401, 403)
    # Their reports erased, someone suspended can still be found to be restored.
    assert client.delete(f"{API}/admin/reports/{codes['max']}", headers=admin).status_code == 204
    assert shown() == [("max", False, 0)]
    assert client.delete(f"{API}/admin/suspended/{codes['max']}", headers=admin).status_code == 204
    assert shown() == []
    assert client.get(f"{API}/users/me", headers=max_).status_code == 200
    assert client.put(f"{API}/admin/suspended/{codes['admin']}", headers=admin).status_code == 409
    assert client.put(f"{API}/admin/suspended/nobody", headers=admin).status_code == 404


def test_in_development_everyone_but_oneself_can_be_suspended(client, auth, settings):
    sign_up(client, "max")
    settings(test_mode=True)
    codes = [client.put(f"{API}/admin/suspended/{code_of(name)}", headers=auth).status_code for name in ("max", "lea")]
    assert codes == [204, 409]


def test_visits_come_from_vercel(client, admin, settings, monkeypatch):
    assert read(client, admin, "visits")["is_connected"] is False
    settings(admin_codes=frozenset({code_of("admin")}), vercel_token="secret", vercel_team="us")
    asked = []

    def vercel(request: httpx.Request) -> httpx.Response:
        asked.append(request)
        by = request.url.params["by"]
        name = {"timestamp": f"{TODAY}T00:00:00.000Z"} if by == "day" else {by: "FR"}
        return httpx.Response(200, json={"data": [{**name, "visitors": 7, "pageviews": 93}]})

    monkeypatch.setattr(visits_service, "_http", httpx.Client(transport=httpx.MockTransport(vercel)))
    visits_service._kept.clear()
    for days in (30, 90):
        page = read(client, admin, "visits", days=days)
        assert page["days"] == [{"day": TODAY.isoformat(), "visitors": 7, "pageviews": 93}]
        assert page["countries"] == [{"name": "FR", "visitors": 7}]
    assert len(asked) == 5, "asked once, then kept"
    assert {r.headers["Authorization"] for r in asked} == {"Bearer secret"}
    assert {r.url.params["since"] for r in asked} == {(TODAY - 29 * DAY).isoformat()}

    visits_service._kept.clear()
    monkeypatch.setattr(
        visits_service, "_http", httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(403)))
    )
    assert client.get(f"{API}/admin/visits", headers=admin).status_code == 502


def test_pages_take_few_statements(client, admin, statements):  # noqa: F811
    assert statements("GET", "/users/me", admin) == 2
    assert statements("GET", "/admin/overview", admin) <= 9
    assert statements("GET", "/admin/growth", admin) <= 14
    assert statements("GET", "/admin/music", admin) <= 3
    assert statements("GET", "/admin/reports", admin) <= 3
