"""The admin pages: who sees them, that their figures are those of what happened, and what is done about a report."""

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from conftest import code_of, sign_up
from sqlalchemy import func, select, update
from test_accounts import delete_account
from test_api import API, NEW_ACCOUNT, answer, guest, import_playlist, play, undo
from test_cleanup import clean
from test_profiles import befriend
from test_queries import statements  # noqa: F401  (a fixture)

from app.core import config
from app.core.devices import device_of_site, family_and_model
from app.models import Activity, Album, AppUser, DeezerOpening, Origin, PastDay, Playlist
from app.services import activity_service, visits_service
from app.services.user_service import delete_users

DAY = timedelta(days=1)
TODAY = activity_service.today()


@pytest.fixture
def settings(monkeypatch):
    """Changes the settings for one test."""

    def change(**values):
        changed = config.get_settings().__class__(**{**config.get_settings().__dict__, **values})
        for module in (
            "app.core.dependencies",
            "app.models.app_user",
            "app.services.visits_service",
        ):
            monkeypatch.setattr(f"{module}.get_settings", lambda: changed)

    return change


@pytest.fixture
def admin(client, settings) -> dict[str, str]:
    headers = sign_up(client, "admin")
    settings(admin_emails=frozenset({"admin@example.com"}))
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
        ("GET", "origins"),
        ("GET", "evolution?figure=visits"),
        ("GET", "deezer"),
        ("GET", "system"),
        ("GET", "featured/album"),
        ("GET", "featured/track/search?q=air"),
        ("PUT", "featured/track/{today}"),
        ("DELETE", "featured/track/{today}"),
        ("POST", "featured/track/{today}/draw"),
        ("GET", "reports"),
        ("DELETE", "reports/{code}"),
        ("GET", "feedback"),
        ("DELETE", "feedback/1"),
        ("PUT", "suspended/{code}"),
        ("DELETE", "suspended/{code}"),
    ],
)
def test_to_the_others_these_pages_do_not_exist(client, auth, admin, deezer, method, path):
    path = f"{API}/admin/{path.format(code=code_of('lea'), today=TODAY)}"
    body = {"deezer_id": 101} if "featured" in path and method == "PUT" else None
    for who in (auth, guest(client)):
        assert client.request(method, path, headers=who, json=body).status_code == 404
    assert client.request(method, path).status_code in (401, 403)
    assert client.request(method, path, headers=admin, json=body).status_code in (200, 204)


def test_the_interface_knows_who_runs_choosy(client, auth, admin, settings):
    def is_admin(who):
        return client.get(f"{API}/users/me", headers=who).json()["is_admin"]

    assert (is_admin(auth), is_admin(admin)) == (False, True)
    settings(test_mode=True)
    assert is_admin(auth), "to try these pages with any account"
    assert not is_admin(guest(client))
    assert client.put(f"{API}/admin/suspended/{code_of('lea')}", headers=admin).status_code == 204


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


def test_openings_of_deezer(client, auth, admin, session_factory):
    with session_factory() as db:
        db.add(DeezerOpening(day=TODAY - 7 * DAY, kind="track", times=4))
        db.add(DeezerOpening(day=TODAY - 20 * DAY, kind="track", times=9))
        db.commit()
    for kind in ("album", "album", "track"):
        assert client.post(f"{API}/tracks/deezer/{kind}", headers=auth).status_code == 204
    assert client.post(f"{API}/tracks/deezer/artist", headers=auth).status_code == 422
    shown = read(client, admin, "deezer", days=7)
    assert shown["all"] == {"now": 3, "before": 4} and len(shown["days"]) == 7
    assert shown["days"][-1] == {"day": str(TODAY), "album": 2, "playlist": 0, "track": 1}
    assert shown["days"][0] == {"day": str(TODAY - 6 * DAY), "album": 0, "playlist": 0, "track": 0}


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


def test_visits_come_from_vercel(client, admin, settings, monkeypatch):
    assert read(client, admin, "visits")["is_connected"] is False
    settings(admin_emails=frozenset({"admin@example.com"}), vercel_token="secret", vercel_team="us")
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


IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)"
CHROME = "(KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36"


@pytest.mark.parametrize(
    ("user_agent", "device"),
    [
        (IPHONE, "iPhone"),
        ("Mozilla/5.0 (iPad; CPU OS 27_0 like Mac OS X) AppleWebKit/605.1.15", "iPad"),
        ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15", "Mac"),
        ("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0", "Windows"),
        ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36", "Linux"),
        ("Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/142.0.0.0", "Chromebook"),
        (f"Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 {CHROME}", "Android"),
        ("Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0", "Android"),
        ("Mozilla/5.0 (Android 15; Mobile) Gecko", "Android"),
        (f"Mozilla/5.0 (Linux; Android 14; SM-S911B Build/UP1A.231005.007; wv) {CHROME}", "Android SM-S911B"),
        (f"Mozilla/5.0 (Linux; Android 13; CUBOT X20 Pro) AppleWebKit/537.36 {CHROME}", "Android CUBOT X20 Pro"),
        (f"Mozilla/5.0 (Linux; Android 14; <script>x</script>) {CHROME}", "Android"),
        (f"Mozilla/5.0 (Linux; Android 14; {'A' * 60}) {CHROME}", "Android"),
        ("something else", ""),
        ("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", None),
        ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 HeadlessChrome/142.0.0.0 Safari/537.36", None),
        ("curl/8.7.1", None),
        ("", None),
    ],
)
def test_what_a_browser_says_of_its_device(user_agent, device):
    assert device_of_site(user_agent) == device


@pytest.mark.parametrize(
    ("device", "shown"),
    [
        ("iPhone18,1", ("iPhone", "iPhone 17 Pro")),
        ("iPhone19,2", ("iPhone", "iPhone 18 Pro")),
        ("iPhone19,4", ("iPhone", "iPhone Duo")),
        ("iPhone99,9", ("iPhone", "iPhone99,9")),
        ("iPhone", ("iPhone", "")),
        ("iPad19,1", ("iPad", "iPad19,1")),
        ("Android SM-S911B", ("Android", "SM-S911B")),
        ("Android", ("Android", "")),
        ("Windows", ("Computer", "Windows")),
        ("Mac16,1", ("Computer", "Mac")),
        ("", ("", "")),
    ],
)
def test_a_device_has_a_name_or_its_number(device, shown):
    assert family_and_model(device) == shown


def origins(session_factory) -> dict[tuple[str, str], int]:
    with session_factory() as db:
        return {(o.kind, o.name): o.people for o in db.scalars(select(Origin))}


def opens(client, who, **headers) -> None:
    headers = {name.replace("_", "-"): value for name, value in headers.items()}
    assert client.get(f"{API}/users/me", headers={"User-Agent": IPHONE, **who, **headers}).status_code == 200


def test_a_person_counts_once_a_day_with_their_first_device(client, auth, playlist_id, settings, session_factory):
    # An app left open plays before it asks who one is.
    answer(client, auth, playlist_id, 101, 102, "A")
    assert origins(session_factory) == {}
    settings(app_env="production")
    opens(client, auth, X_Device_Model="iPhone19,4", X_App_Version="1.0.0", X_Vercel_IP_Country="FR")
    opens(client, auth, X_Vercel_IP_Country="BE")
    first = {("country", "FR"): 1, ("app", "iPhone19,4"): 1}
    assert origins(session_factory) == first
    opens(client, sign_up(client, "max"), X_Vercel_IP_Country="FR")
    assert origins(session_factory) == first | {("country", "FR"): 2, ("site", "iPhone"): 1}
    assert delete_account(client, auth).status_code == 204
    assert origins(session_factory)["country", "FR"] == 2, "a total does not know who left"


def test_only_what_has_the_right_shape_is_kept(client, settings, session_factory):
    opens(client, sign_up(client, "ana"), X_Vercel_IP_Country="FR")
    assert origins(session_factory) == {("country", ""): 1, ("site", "iPhone"): 1}, "written by anyone, out of Vercel"
    settings(app_env="production")
    forged = ("<b>iPhone</b>", "iPhone19,4\t", "iPhone" * 50 + "1,1", "lea@example.com", "")
    for n, model in enumerate(forged):
        opens(
            client, sign_up(client, f"bob{n}"), X_Device_Model=model, X_App_Version="1.0.0", X_Vercel_IP_Country="fr'--"
        )
    opens(client, sign_up(client, "cid"), User_Agent="Googlebot/2.1", X_Vercel_IP_Country="FR")
    assert origins(session_factory) == {("country", ""): 6, ("site", "iPhone"): 1, ("app", ""): 5}


def test_countries_and_devices(client, admin, session_factory):
    empty = {"people": {"now": 0, "before": 0}, "by_app": 0, "by_site": 0, "countries": [], "devices": []}
    assert read(client, admin, "origins") == empty
    counted = [
        (0, "country", "FR", 5),
        (6, "country", "BE", 1),
        (7, "country", "FR", 3),
        (14, "country", "FR", 9),
        (0, "app", "iPhone19,3", 1),
        (6, "app", "iPhone19,7", 2),
        (7, "app", "iPhone19,7", 3),
        (0, "site", "iPhone", 1),
        (0, "site", "Mac", 1),
        (0, "site", "Windows", 1),
    ]
    with session_factory() as db:
        db.add_all(
            Origin(day=TODAY - n * DAY, kind=kind, name=name, people=people) for n, kind, name, people in counted
        )
        db.commit()
    page = read(client, admin, "origins", days=7)
    assert page["people"] == {"now": 6, "before": 3}
    assert (page["by_app"], page["by_site"]) == (3, 3)
    assert page["countries"] == [{"name": "FR", "people": 5}, {"name": "BE", "people": 1}]
    assert page["devices"] == [
        {
            "name": "iPhone",
            "people": 4,
            "models": [{"name": "iPhone 18 Pro Max", "people": 3}, {"name": "", "people": 1}],
        },
        {"name": "Computer", "people": 2, "models": [{"name": "Mac", "people": 1}, {"name": "Windows", "people": 1}]},
    ]


def evolution(client, admin, figure, days=30) -> list:
    res = client.get(f"{API}/admin/evolution", params={"figure": figure, "days": days}, headers=admin)
    assert res.status_code == 200, res.text
    assert [row["day"] for row in res.json()] == [str(TODAY - n * DAY) for n in reversed(range(days))]
    return [row["value"] for row in res.json()]


def test_each_figure_day_by_day_adds_up_to_it(client, auth, admin, deezer, session_factory):
    album = import_playlist(client, auth, ref="https://www.deezer.com/album/302127").json()["playlist"]["playlist_id"]
    answer(client, auth, album, 101, 102, "A")
    gone = guest(client)
    answer(client, gone, import_playlist(client, gone).json()["playlist"]["playlist_id"], 101, 102, "A")
    befriend(client, auth, admin)
    with session_factory() as db:
        guest_id = db.scalar(select(AppUser.user_id).where(AppUser.is_guest))
        delete_users(db, [guest_id])
        db.add(PastDay(day=TODAY - 40 * DAY, duels=7))
        db.add(Origin(day=TODAY - 3 * DAY, kind="country", name="FR", people=5))
        db.add(Origin(day=TODAY - 3 * DAY, kind="app", name="iPhone19,3", people=5))
        db.commit()
    pages = {
        "overview": ["accounts", "duels"],
        "growth": ["guests", "guests_playing", "guests_joining", "direct_accounts", "links_sent", "links_opened"]
        + ["links_answered", "links_joining", "friendships"],
        "music": ["nb_albums", "nb_playlists", "nb_finished"],
        "origins": ["by_app", "by_site"],
    }
    for name, figures in pages.items():
        page = read(client, admin, name)
        for figure in figures:
            whole = page[figure]["now"] if isinstance(page[figure], dict) else page[figure]
            assert sum(evolution(client, admin, figure)) == whole, figure
    assert sum(evolution(client, admin, "visits")) == read(client, admin, "origins")["people"]["now"]
    assert evolution(client, admin, "visits", days=7)[3] == 5
    assert evolution(client, admin, "active", days=7)[-1] == 2
    assert evolution(client, admin, "all_duels", days=7) == [7] * 6 + [9], "with those of who left, and of before"
    assert evolution(client, admin, "duels")[-1] == 2


def test_the_share_that_came_back_is_that_of_a_week(client, admin, deezer, session_factory):
    sign_up(client, "max")
    sign_up(client, "zoe")
    live(session_factory, "admin", 0, joined=60)
    live(session_factory, "max", 10, 8, joined=10)
    live(session_factory, "zoe", 9, joined=9)
    shares = evolution(client, admin, "came_back", days=7)
    # Their week was over three and two days ago.
    assert shares == [None, None, None, 1, 0.5, 0.5, 0.5]


def test_origins_are_kept_for_a_year(client, session_factory):
    with session_factory() as db:
        db.add_all(Origin(day=TODAY - n * DAY, kind="country", name=str(n), people=1) for n in (0, 365, 366))
        db.commit()
    clean(session_factory)
    assert set(origins(session_factory)) == {("country", "0"), ("country", "365")}


def test_pages_take_few_statements(client, admin, statements):  # noqa: F811
    assert statements("GET", "/users/me", admin) == 3, "the first time of the day"
    assert statements("GET", "/users/me", admin) == 2
    assert statements("GET", "/admin/overview", admin) <= 9
    assert statements("GET", "/admin/growth", admin) <= 14
    assert statements("GET", "/admin/music", admin) <= 3
    assert statements("GET", "/admin/reports", admin) <= 3
    assert statements("GET", "/admin/origins", admin) <= 2
    assert statements("GET", "/admin/evolution?figure=links_opened", admin) <= 3


def test_a_music_is_deleted_for_everyone(client, auth, admin, deezer, session_factory):
    def rank_it(headers):
        return import_playlist(client, headers).json()["playlist"]["playlist_id"]

    mine, theirs = rank_it(auth), rank_it(admin)
    for ranking, headers in ((mine, auth), (theirs, admin)):
        play(client, headers, ranking)
    album = client.post(f"{API}/playlists/import", json={"link": "https://www.deezer.com/album/302127"}, headers=auth)
    group = client.post(f"{API}/groups", json={"name": "Us", "playlist_id": mine}, headers=auth).json()["code"]
    kept = album.json()["playlist"]["playlist_id"]
    assert len(client.get(f"{API}/groups/{group}", headers=auth).json()["proposed"]) == 1

    assert client.delete(f"{API}/admin/music/playlist/12345", headers=auth).status_code == 404, (
        "only for who runs Choosy"
    )
    assert client.get(f"{API}/playlists/{mine}", headers=auth).status_code == 200

    assert client.delete(f"{API}/admin/music/playlist/12345", headers=admin).status_code == 204
    for ranking, headers in ((mine, auth), (theirs, admin)):
        assert client.get(f"{API}/playlists/{ranking}", headers=headers).status_code == 404
    assert [p["playlist_id"] for p in client.get(f"{API}/playlists", headers=auth).json()] == [kept]
    assert client.get(f"{API}/groups/{group}", headers=auth).json()["proposed"] == []
    assert client.delete(f"{API}/admin/music/playlist/12345", headers=admin).status_code == 404

    # An album goes the same way.
    assert client.delete(f"{API}/admin/music/album/302127", headers=auth).status_code == 404, "only for who runs Choosy"
    assert client.delete(f"{API}/admin/music/album/302127", headers=admin).status_code == 204
    assert client.get(f"{API}/playlists", headers=auth).json() == []
    assert client.delete(f"{API}/admin/music/album/302127", headers=admin).status_code == 404

    # It may come back from Deezer, as if it had never been there.
    back = rank_it(auth)
    assert client.get(f"{API}/playlists/{back}", headers=auth).json()["nb_comparisons"] == 0
