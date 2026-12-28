import hashlib
import json
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest

from hoicon.mcp_servers.threat import ThreatVerdict
from hoicon.services import phone_feeds as feeds
from hoicon.services import verification_service as vs


async def test_automated_calls_cannot_raise_an_incident_or_hide_fraud(monkeypatch: pytest.MonkeyPatch) -> None:
    raw = b"\n".join(f"+1202555{i:04d}".encode() for i in range(1000))
    h1 = hashlib.sha256(b"hoicon:v1:+12025550101").hexdigest()
    snapshot = feeds.parse_automated(raw)
    monkeypatch.setattr(feeds, "_automated", snapshot)
    assert bytes.fromhex(h1) not in snapshot.keys
    assert feeds.automated_version(h1) == snapshot.version
    assert feeds.automated_version("01" * 32) is None
    monkeypatch.setattr(vs, "hmac_h1", lambda _: (1, "mock"))
    lookup = AsyncMock(return_value=ThreatVerdict(verdict="unknown", list_version="none"))
    monkeypatch.setattr(vs, "lookup_h1", lookup)
    hit = (await vs.verify_phone(MagicMock(), h1, "101")).decision
    assert (hit.verdict, hit.floor, hit.code) == ("unknown", None, "automated_call")
    lookup.return_value = ThreatVerdict(verdict="flagged", list_version="v2", confidence=0.9)
    assert (await vs.verify_phone(MagicMock(), h1, "101")).decision.verdict == "dangerous"
    monkeypatch.setattr(time, "time", lambda: snapshot.fetched + 49 * 3600)
    assert feeds.automated_version(h1) is None


def test_reject_unusable_feeds(tmp_path: Path) -> None:
    with pytest.raises(ValueError):
        feeds.parse_automated(b"<html>invalid</html>")
    path = tmp_path / "reviewed.json"
    item = {"h1": "f" * 64, "confidence": 0.8, "source": "approved fixture"}
    valid = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    for expiry in (None, "bad", "2000-01-01T00:00:00Z", "2099-01-01T00:00:00Z", valid):
        doc = {"is_demo": False, "version": "v1", "indicators": [dict(item, expires_at=expiry)]}
        path.write_text(json.dumps(doc))
        if expiry == valid:
            assert feeds.reviewed_seed(path) == doc
        else:
            with pytest.raises(ValueError):
                feeds.reviewed_seed(path)
    path.write_text(json.dumps({"is_demo": True, "indicators": [dict(item, expires_at=valid)]}))
    with pytest.raises(ValueError):
        feeds.reviewed_seed(path)
