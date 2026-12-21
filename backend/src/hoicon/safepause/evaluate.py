"""Đo máy kiểm trên tin nhắn thật và tin nhóm tự soạn (spec 060 SC-7). Gọi thẳng máy kiểm trong tiến trình, dùng dữ liệu
tên miền trong DB đang cấu hình. Không hỏi tuổi tên miền (RDAP): hàng trăm lượt liền nhau là lạm dụng máy chủ công cộng.

    uv run --directory backend python -X utf8 -m hoicon.safepause.evaluate            # cần HOICON_ANTHROPIC_API_KEY
    uv run --directory backend python -X utf8 -m hoicon.safepause.evaluate --no-ai    # chỉ luật + dữ liệu
    … --tuning-only --notes ghi-chu.jsonl    # soi lỗi ở tập tinh chỉnh: chỉ mức và lý do, không có nội dung tin

Mỗi bộ chia đôi ổn định theo băm của `id` (tin gần trùng đi cùng tin gốc). Không bao giờ in nội dung tin; tập KHÓA chỉ
in số gộp: chỉnh luật theo nó là tự lừa mình. Tin lừa đảo ra "Chưa đủ để kết luận" tính là BỎ SÓT.
Thoát 1 nếu tập khóa của tin thật có recall < 0,90 hoặc báo nhầm > 0,10.
"""

import argparse
import asyncio
import hashlib
import json
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from statistics import quantiles
from typing import Any

from hoicon.db.session import get_sessionmaker
from hoicon.domain.pii import mask_text
from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine import RANK
from hoicon.safepause.engine.check import CheckInput, Outcome, run

SETS = {"Tin thật": "real_messages.vn.jsonl", "Tin nhóm soạn": "composed_messages.vn.jsonl"}
GATE_SET = "Tin thật"
MIN_RECALL, MAX_FALSE_ALARM = 0.90, 0.10
CONCURRENCY = 4
LATENCY_SAMPLE = 20


@dataclass(frozen=True)
class Result:
    row: dict[str, Any]
    outcome: Outcome

    @property
    def flagged(self) -> bool:
        return RANK[self.outcome.verdict.level] >= RANK["medium"]

    @property
    def correct(self) -> bool:
        return self.flagged == (self.row["label"] == "scam")


def is_locked(row: dict[str, Any]) -> bool:
    root = row.get("near_dup_of") or row["id"]
    return hashlib.sha256(f"sp-eval:{root}".encode()).digest()[0] % 2 == 1


def load(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


async def measure(row: dict[str, Any], *, use_ai: bool) -> Result:
    text = row["text"].replace("[MONEY]", "500.000đ")  # nguồn đã che số tiền; người dùng thật thì thấy số
    item = CheckInput("text", mask_text(text), ai_block=None if use_ai else "rules_only")
    outcomes = [outcome async for outcome in run(get_sessionmaker(), item, ages=False)]
    return Result(row, outcomes[-1])


def rates(results: list[Result]) -> tuple[float, float]:
    """⇒ (recall, tỉ lệ báo nhầm)."""
    scams = [r for r in results if r.row["label"] == "scam"]
    benign = [r for r in results if r.row["label"] != "scam"]
    return (
        sum(r.flagged for r in scams) / len(scams) if scams else 1.0,
        sum(r.flagged for r in benign) / len(benign) if benign else 0.0,
    )


def report(title: str, results: list[Result], *, locked: bool) -> None:
    scams = [r for r in results if r.row["label"] == "scam"]
    benign = [r for r in results if r.row["label"] != "scam"]
    recall, alarms = rates(results)
    unknown = sum(not r.flagged for r in scams)
    print(
        f"{title}: {len(results)} tin · recall {recall:.3f} ({len(scams) - unknown}/{len(scams)}) · "
        f"báo nhầm {alarms:.3f} ({sum(r.flagged for r in benign)}/{len(benign)}) · "
        f"lừa đảo ra “chưa đủ để kết luận”: {unknown}"
    )
    if locked:
        return
    groups: dict[tuple[str, str], list[Result]] = defaultdict(list)
    for result in results:
        groups[result.row["label"], result.row["category"]].append(result)
    for (label, category), items in sorted(groups.items(), reverse=True):
        print(f"    {label:7}{category:22}đúng {sum(r.correct for r in items)}/{len(items)}")


def note(result: Result) -> dict[str, Any]:
    """Đủ để biết luật hay AI gây ra lỗi, không đủ để đọc lại tin."""
    outcome, row = result.outcome, result.row
    return {
        "id": row["id"],
        "label": row["label"],
        "category": row["category"],
        "level": outcome.verdict.level,
        "rules": outcome.verdict.rule_level,
        "codes": sorted(outcome.codes),
        "ai": outcome.opinion.level,
        "ai_ask": outcome.opinion.ask,
        "ai_grounded": outcome.opinion.grounded,
        "ai_category": outcome.opinion.category,
        "ai_reason": outcome.opinion.reason,
        "ai_signals": [signal.text for signal in outcome.opinion.signals],
    }


async def main_async(args: argparse.Namespace) -> int:
    use_ai = not args.no_ai
    gate = asyncio.Semaphore(CONCURRENCY)

    async def limited(row: dict[str, Any]) -> Result:
        async with gate:
            return await measure(row, use_ai=use_ai)

    passed = True
    everything: list[Result] = []
    tuning_rows: list[dict[str, Any]] = []
    for name, filename in SETS.items():
        rows = await asyncio.to_thread(load, DATA_DIR / "eval" / filename)
        if args.tuning_only:
            rows = [row for row in rows if not is_locked(row)]
        results = await asyncio.gather(*(limited(row) for row in rows))
        everything += results
        print(f"\n== {name} ({filename}) ==")
        for label, title in (("scam", "Lừa đảo"), ("benign", "Hợp lệ")):
            kinds = Counter(row["category"] for row in rows if row["label"] == label)
            print(f"{title}: " + ", ".join(f"{kind} {count}" for kind, count in kinds.most_common()))
        for locked in (False,) if args.tuning_only else (False, True):
            part = [r for r in results if is_locked(r.row) is locked]
            report("Tập khóa" if locked else "Tập tinh chỉnh", part, locked=locked)
            if not locked:
                tuning_rows += [r.row for r in part]
            elif name == GATE_SET:
                recall, alarms = rates(part)
                passed = recall >= MIN_RECALL and alarms <= MAX_FALSE_ALARM

    if args.notes:
        lines = [json.dumps(note(r), ensure_ascii=False) for r in everything if not is_locked(r.row)]
        await asyncio.to_thread(args.notes.write_text, "\n".join(lines), encoding="utf-8")

    if use_ai:
        skipped = Counter(r.outcome.opinion.reason for r in everything if not r.outcome.opinion.used)
        cost = sum((r.outcome.opinion.cost_usd for r in everything), Decimal(0))
        print(f"\nClaude trả lời {len(everything) - skipped.total()}/{len(everything)} tin, chi phí {cost:.4f} USD.")
        if skipped:
            print(f"Không dùng được Claude: {dict(skipped)}")
        if skipped.total() > len(everything) * 0.1:
            print("Quá 10% tin không có ý kiến của Claude: lượt đo này không nói gì về chất lượng AI.")
            passed = False

    if args.tuning_only:
        print("\nChỉ chạy tập tinh chỉnh: không có kết luận đạt hay trượt.")
        return 0

    # Thời gian đo riêng, từng tin một: chạy song song thì số đo là của hàng đợi, không phải của một người dùng.
    times = [(await measure(row, use_ai=use_ai)).outcome.latency_ms for row in tuning_rows[:LATENCY_SAMPLE]]
    cuts = quantiles(times, n=20)
    print(f"Thời gian tới kết quả cuối ({len(times)} tin, tuần tự): p50 {cuts[9]:.0f} ms · p95 {cuts[18]:.0f} ms")
    target = f"recall ≥ {MIN_RECALL:.2f}, báo nhầm ≤ {MAX_FALSE_ALARM:.2f}"
    print(f"\nKẾT QUẢ ({GATE_SET}, tập khóa, {target}): {'ĐẠT' if passed else 'TRƯỢT'}")
    return 0 if passed else 1


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--no-ai", action="store_true", help="chỉ luật + dữ liệu")
    parser.add_argument("--tuning-only", action="store_true", help="bỏ tập khóa, bỏ đo thời gian, không kết luận")
    parser.add_argument("--notes", type=Path, help="ghi mức và lý do từng tin của tập tinh chỉnh ra JSONL")
    return asyncio.run(main_async(parser.parse_args(argv)), loop_factory=asyncio.SelectorEventLoop)


if __name__ == "__main__":
    sys.exit(main())
