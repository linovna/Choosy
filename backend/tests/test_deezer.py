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
