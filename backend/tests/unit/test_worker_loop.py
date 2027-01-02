"""Vòng lặp worker sống qua lúc cơ sở dữ liệu chớp tắt (P2-27)."""

import asyncio

import pytest
from sqlalchemy.exc import OperationalError

from hoicon.jobs import worker


async def test_one_database_blip_does_not_end_the_worker(monkeypatch: pytest.MonkeyPatch) -> None:
    stop = asyncio.Event()
    polls = 0

    async def run_once(*_: object) -> bool:
        nonlocal polls
        polls += 1
        if polls == 1:
            raise OperationalError("select", {}, Exception("mất kết nối"))
        stop.set()
        return False

    monkeypatch.setattr(worker, "run_once", run_once)
    monkeypatch.setattr(worker, "RETRY_S", 0.01)
    await asyncio.wait_for(worker.run_worker(None, {}, stop, poll_s=0.01), 2)  # type: ignore[arg-type]
    assert polls == 2
