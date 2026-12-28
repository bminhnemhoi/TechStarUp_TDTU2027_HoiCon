"""Một lượt kiểm hai chặng: `rules` (luật + dữ liệu, không gọi mạng ngoài) rồi `final` (thêm Claude + tuổi tên miền,
chạy cùng lúc). Dùng chung cho API và bộ đo `hoicon.safepause.evaluate`. Không lưu gì ở đây."""

import asyncio
import time
from collections.abc import AsyncIterator, Sequence
from dataclasses import dataclass, field

from sqlalchemy.ext.asyncio import async_sessionmaker

from hoicon.safepause.engine import Signal, SourceRef, lookups, urls
from hoicon.safepause.engine.judge import Opinion, judge
from hoicon.safepause.engine.lookups import HashedRef
from hoicon.safepause.engine.merge import Verdict, merge
from hoicon.safepause.engine.signals import scan


@dataclass(frozen=True)
class CheckInput:
    """`text` đã qua `mask_text`. `ai_block`: lý do không dùng AI (`quota`, `consent`, `rules_only`);
    rỗng ⇒ được dùng."""

    kind: str
    text: str = ""
    links: Sequence[str] = ()
    refs: Sequence[HashedRef] = ()
    ai_block: str | None = None


@dataclass(frozen=True)
class Outcome:
    stage: str  # "rules" | "final"
    verdict: Verdict
    opinion: Opinion
    latency_ms: int
    codes: frozenset[str] = field(default_factory=frozenset)  # mã luật đã khớp, kể cả luật nhẹ (cho bộ đo)


async def run(sessions: async_sessionmaker, item: CheckInput, *, ages: bool = True) -> AsyncIterator[Outcome]:
    """`ages=False` (bộ đo): không hỏi tuổi tên miền, để không dội máy chủ RDAP công cộng."""
    started = time.monotonic()

    def elapsed() -> int:
        return int((time.monotonic() - started) * 1000)

    links = list(dict.fromkeys([*item.links, *urls.links_in(item.text)]))
    async with sessions() as session:
        report = await urls.inspect(session, links)
        data_signals, data_sources = await lookups.inspect(session, item.refs)
    found = scan(item.text, trusted_links=report.trusted)
    mismatch = report.brand_mismatch() if "claims_brand" in found.codes else None
    if mismatch is not None:
        data_signals.append(mismatch)
    numbers = bool(item.refs) or "***" in item.text

    def combine(opinion: Opinion | None, ages: tuple[list[Signal], list[SourceRef]] = ((), ())) -> Verdict:
        return merge(found, report, [*data_signals, *ages[0]], [*data_sources, *ages[1]], opinion, numbers=numbers)

    pending = Opinion(reason=item.ai_block or "pending")
    yield Outcome("rules", combine(None), pending, elapsed(), found.codes)

    async def ask() -> Opinion:
        if item.ai_block is not None:
            return Opinion(reason=item.ai_block)
        return await judge(kind=item.kind, text=item.text, scan=found, links=report, consented=True)

    wanted = report.age_wanted if ages else []
    opinion, found_ages = await asyncio.gather(ask(), urls.domain_ages(sessions, wanted))
    yield Outcome("final", combine(opinion, found_ages), opinion, elapsed(), found.codes)
