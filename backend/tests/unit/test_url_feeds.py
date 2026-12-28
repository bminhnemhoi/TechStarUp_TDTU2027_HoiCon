"""P2-11. Không dùng mạng hoặc dữ liệu thật trong bộ kiểm thử."""

import asyncio
import logging
import time
from pathlib import Path
from unittest.mock import MagicMock, patch
from urllib.parse import urlsplit

import pytest

from hoicon.services import url_feeds as feeds
from hoicon.services.verification_service import _inspect_url, _url_decision

DOMAINS = "".join(f"site{i}.example\n" for i in range(1000)).encode()
CSV = (
    "phish_id,url,phish_detail_url,submission_time,verified,verification_time,online,target\n"
    + "".join(f'{i},"https://site1.example/path,{i}",,now,yes,now,yes,fixture\n' for i in range(1000))
    + "1001,https://site2.example/offline,,now,yes,now,no,fixture\n"
    + "1002,https://site2.example/unverified,,now,no,now,yes,fixture\n"
).encode()


@pytest.fixture(autouse=True)
def snapshots(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(feeds, "_snapshots", {})


def test_url_match_is_exact_and_domain_match_cannot_lower_a_stronger_rule() -> None:
    feeds._snapshots[feeds.PHISHTANK] = feeds.parse(feeds.PHISHTANK, CSV)
    feeds._snapshots[feeds.DESTROY] = feeds.parse(feeds.DESTROY, DOMAINS)
    matched = _url_decision(*_inspect_url("https://SITE1.example:443/path,5"))
    assert (matched.verdict, matched.floor, matched.code) == ("dangerous", "critical", "phishing_url")
    assert [s["name"] for s in matched.sources] == ["PhishTank", "PhishDestroy"]
    for link in ("site1.example/other", "https://site1.example/path,5?other", "https://site1.example:8080/path,5"):
        decision = _url_decision(*_inspect_url(link))
        assert (decision.code, decision.verdict, decision.floor) == ("phishing_host", "warning", "high")
    assert _url_decision(*_inspect_url("https://site1.example/a.apk")).code == "app_download"
    assert _url_decision(*_inspect_url("https://other.site1.example/path,5")).verdict == "unknown"
    assert _url_decision(*_inspect_url("https://site2.example/offline")).code == "phishing_host"
    assert _url_decision(*_inspect_url("https://site2.example/unverified")).code == "phishing_host"


def test_stale_and_missing_lists_keep_rules_and_never_claim_safe() -> None:
    snapshot = feeds.parse(feeds.DESTROY, DOMAINS)
    feeds._snapshots[feeds.DESTROY] = feeds.Snapshot(snapshot.keys, snapshot.version, time.time() - feeds.MAX_AGE)
    assert _url_decision(*_inspect_url("site1.example")).verdict == "unknown"
    assert _url_decision(*_inspect_url("http://site1.example/")).code == "no_tls"
    assert feeds.url_key(urlsplit("https://site1.example:bad/"), "site1.example") is None


@pytest.mark.parametrize("bad", [b"", b"<html>error</html>", b"site.example\n" * 1200, b"\xff" * 1000])
def test_reject_malformed_or_truncated_feeds(bad: bytes) -> None:
    for feed in (feeds.DESTROY, feeds.PHISHTANK):
        with pytest.raises(ValueError):
            feeds.parse(feed, bad)


def test_cache_contains_no_urls_and_detects_corruption(tmp_path: Path) -> None:
    path = tmp_path / "snapshot"
    snapshot = feeds.parse(feeds.PHISHTANK, CSV)
    feeds._save(path, snapshot)
    stored = feeds._load(path)
    assert stored and stored.keys == snapshot.keys and stored.version == snapshot.version
    data = path.read_bytes()
    assert b"site1.example" not in data and b"path," not in data
    path.write_bytes(data[:-32])
    with pytest.raises(ValueError):
        feeds._load(path)


@pytest.fixture
def refreshes(monkeypatch: pytest.MonkeyPatch) -> asyncio.Queue[float]:
    waits: asyncio.Queue[float] = asyncio.Queue()

    async def pause(delay: float) -> None:
        waits.put_nowait(delay)
        await asyncio.Event().wait()

    monkeypatch.setattr(feeds, "asyncio", MagicMock(wraps=asyncio, sleep=pause))
    return waits


async def test_network_failure_per_source_keeps_previous_data(
    refreshes: asyncio.Queue[float], tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    def fake_download(feed: feeds.Feed) -> bytes:
        if feed == feeds.PHISHTANK:
            raise TimeoutError("must-not-appear")
        return DOMAINS

    monkeypatch.setattr(feeds, "download", fake_download)
    prev = feeds.parse(feeds.PHISHTANK, CSV)
    feeds._snapshots[feeds.PHISHTANK] = prev
    with caplog.at_level(logging.WARNING):
        async with feeds.background_feeds(True, tmp_path), asyncio.timeout(5):
            assert {await refreshes.get(), await refreshes.get()} == {900, 43200}
            assert "TimeoutError" in caplog.text
            assert feeds._snapshots[feeds.PHISHTANK] is prev
            assert _url_decision(*_inspect_url("site1.example")).code == "phishing_host"
    assert not feeds._snapshots and "must-not-appear" not in caplog.text


async def test_restart_respects_refresh_period_and_opt_out(tmp_path: Path, refreshes: asyncio.Queue[float]) -> None:
    for feed, data in ((feeds.PHISHTANK, CSV), (feeds.DESTROY, DOMAINS)):
        feeds._save(tmp_path / f"{feed.name}.v1", feeds.parse(feed, data))
    with patch.object(feeds, "download") as download:
        async with feeds.background_feeds(False, tmp_path):
            assert not feeds._snapshots
        async with feeds.background_feeds(True, tmp_path), asyncio.timeout(5):
            assert min(await refreshes.get(), await refreshes.get()) > 0
            assert len(feeds._snapshots) == 2
        download.assert_not_called()


def response(status: int, location: str = "") -> MagicMock:
    mock = MagicMock(status=status, length=len(CSV))
    mock.__enter__.return_value = mock
    mock.getheader.return_value = location
    mock.read1.side_effect = [CSV, b""]
    return mock


def test_download_restricts_redirects_and_checks_size(monkeypatch: pytest.MonkeyPatch) -> None:
    with patch.object(feeds, "HTTPSConnection") as connection:
        get = connection.return_value.getresponse
        get.side_effect = [response(302, "https://cdn.phishtank.com/ok"), response(200)]
        assert feeds.download(feeds.PHISHTANK) == CSV
        assert connection.call_args.args[0] == "cdn.phishtank.com"
        get.side_effect = [response(302, "https://other.example/")]
        with pytest.raises(ValueError, match="redirect"):
            feeds.download(feeds.PHISHTANK)
        assert connection.call_count == 3
        monkeypatch.setattr(feeds, "MAX_BYTES", 20)
        get.side_effect = [response(200)]
        with pytest.raises(ValueError, match="size"):
            feeds.download(feeds.PHISHTANK)
