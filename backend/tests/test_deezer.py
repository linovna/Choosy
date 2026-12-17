import httpx
import pytest
from fastapi import HTTPException

from app.services import deezer_service
from app.services.deezer_service import MAX_REQUESTS, DeezerGate, DeezerService


class Clock:
    def __init__(self) -> None:
        self.now = 100.0

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.now += seconds


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def answers(monkeypatch, clock) -> list[httpx.Response]:
    """Answers given by Deezer, one per request; an unexpected request fails."""
    queue: list[httpx.Response] = []
    transport = httpx.MockTransport(lambda _request: queue.pop(0))
    monkeypatch.setattr(deezer_service, "_http", httpx.Client(transport=transport))
    monkeypatch.setattr(deezer_service, "_gate", DeezerGate(clock=clock, sleep=clock.sleep))
    return queue


def test_never_more_than_the_allowed_pace(clock):
    gate = DeezerGate(clock=clock, sleep=clock.sleep)
    times = []
    for _ in range(3 * MAX_REQUESTS):
        gate.enter()
        times.append(clock.now)
    for i, start in enumerate(times):
        assert sum(start <= t < start + 5 for t in times[i:]) <= MAX_REQUESTS


@pytest.mark.parametrize(
    ("refusal", "pause"),
    [
        (httpx.Response(200, json={"error": {"type": "Exception", "message": "Quota limit exceeded", "code": 4}}), 10),
        (httpx.Response(403, text="Forbidden"), 300),
    ],
)
def test_a_refusal_stops_every_request_for_a_while(answers, clock, refusal, pause):
    answers.append(refusal)
    for _ in range(3):  # only the first one is sent
        with pytest.raises(HTTPException) as caught:
            DeezerService().get_track(1)
        assert caught.value.status_code == 503
    clock.now += pause
    answers.append(httpx.Response(200, json={"id": 1}))
    assert DeezerService().get_track(1) == {"id": 1}


def test_unknown_playlist_is_not_a_quota_problem(answers):
    answers.append(httpx.Response(200, json={"error": {"message": "no data", "code": 800}}))
    with pytest.raises(HTTPException) as caught:
        DeezerService().get_playlist(1)
    assert caught.value.status_code == 404


@pytest.mark.parametrize(
    ("ref", "expected"),
    [
        ("https://www.deezer.com/fr/playlist/12?utm=x", ("playlist", 12)),
        ("https://www.deezer.com/en/album/302127", ("album", 302127)),
        (" www.deezer.com/album/302127#top ", ("album", 302127)),
    ],
)
def test_parse_link(ref, expected):
    assert DeezerService.parse_link(ref) == expected


@pytest.mark.parametrize(
    "ref",
    [
        "hello",
        "12",
        f"https://www.deezer.com/playlist/{10**20}",
        "https://www.deezer.com/track/12",
        "https://www.deezer.com/album/",
    ],
)
def test_other_links_are_refused(ref):
    with pytest.raises(HTTPException) as caught:
        DeezerService.parse_link(ref)
    assert caught.value.status_code == 400


def album(nb_tracks: int, embedded: int) -> httpx.Response:
    tracks = [{"id": i} for i in range(1, embedded + 1)]
    return httpx.Response(200, json={"title": "Mozart", "nb_tracks": nb_tracks, "tracks": {"data": tracks}})


def test_a_short_album_takes_one_request(answers):
    answers.append(album(12, embedded=12))
    assert len(DeezerService().get_album_with_tracks(1)[1]) == 12


def test_a_long_album_is_complete_and_its_tracks_know_their_album(answers):
    answers += [album(40, embedded=25), httpx.Response(200, json={"data": [{"id": i} for i in range(1, 41)]})]
    _, tracks = DeezerService().get_album_with_tracks(1)
    assert [t["id"] for t in tracks] == list(range(1, 41))
    assert {t["album"]["title"] for t in tracks} == {"Mozart"}


def test_waiting_too_long_is_refused(clock):
    gate = DeezerGate(clock=clock, sleep=lambda _seconds: None)  # always someone else takes the free slot
    for _ in range(MAX_REQUESTS):
        gate.enter()
    gate._sleep = lambda seconds: (clock.sleep(seconds), gate._sent.extend([clock.now] * MAX_REQUESTS))
    with pytest.raises(HTTPException) as caught:
        gate.enter()
    assert caught.value.status_code == 503


@pytest.mark.parametrize(
    "pages",
    [
        [{}],
        [{"data": None}],
        [{"data": [], "total": 12}],
        [{"data": [{"id": 1}], "next": "https://api.deezer.com/next"}, {}],
        [{"data": [{"id": 1}], "next": "https://elsewhere.test/next"}],
    ],
)
def test_an_incomplete_list_is_an_error(answers, pages):
    answers += [httpx.Response(200, json=page) for page in pages]
    with pytest.raises(HTTPException) as caught:
        DeezerService().get_playlist_tracks(1)
    assert caught.value.status_code == 502


def test_an_endless_list_is_refused(monkeypatch):
    page = {"data": [{"id": 1}], "next": "https://api.deezer.com/again"}
    monkeypatch.setattr(DeezerService, "_get_json", lambda _self, _url: page)
    with pytest.raises(HTTPException) as caught:
        DeezerService().get_playlist_tracks(1)
    assert caught.value.status_code == 400


def test_a_search_is_sent_as_text(monkeypatch):
    asked = []
    monkeypatch.setattr(DeezerService, "_get_json", lambda _self, url: asked.append(url) or {"data": [{"id": 1}, None]})
    assert DeezerService().search_albums("AC/DC & é", limit=5) == [{"id": 1}]
    assert asked == ["https://api.deezer.com/search/album?q=AC%2FDC+%26+%C3%A9&limit=5"]


def to(url: str) -> httpx.Response:
    return httpx.Response(302, headers={"location": url})


def test_a_short_link_is_followed_to_what_it_leads_to(answers):
    answers += [to("https://www.deezer.com/open?x=1"), to("https://www.deezer.com/fr/profile/2529?utm_source=x")]
    assert DeezerService().open_link("Listen on Deezer https://link.deezer.com/s/30abCD") == ("profile", 2529)


@pytest.mark.parametrize(
    "answer",
    [
        to("https://www.deezer.com/deezer-links-404"),
        to("https://elsewhere.test/album/12"),
        to("http://www.deezer.com/album/12"),
        httpx.Response(200),
    ],
)
def test_a_short_link_to_nothing_useful_is_refused(answers, answer):
    answers += [answer, httpx.Response(404)]
    with pytest.raises(HTTPException) as caught:
        DeezerService().open_link("https://link.deezer.com/s/30abCD")
    assert caught.value.status_code == 400


def test_a_profile_cannot_be_imported_as_a_playlist():
    with pytest.raises(HTTPException) as caught:
        DeezerService.parse_link("https://www.deezer.com/fr/profile/2529")
    assert caught.value.status_code == 400
