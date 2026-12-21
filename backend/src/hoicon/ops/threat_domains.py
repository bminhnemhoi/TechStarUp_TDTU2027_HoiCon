"""Nạp tên miền lừa đảo từ nguồn mở và sổ trang chính thức (spec 060 mục 5). Chạy lại bao nhiêu lần cũng được.

    uv run --directory backend python -m hoicon.ops.threat_domains official
    uv run --directory backend python -m hoicon.ops.threat_domains import --source phishing_database --file <tệp>
    uv run --directory backend python -m hoicon.ops.threat_domains import --source chong_lua_dao --file <tệp>

Tệp nguồn: mỗi dòng một tên miền hoặc một URL (chỉ lấy tên máy chủ, không bao giờ tải). Bỏ qua hậu tố công cộng
(`github.io`), nền tảng dùng chung (`facebook.com`) và mọi tên miền thuộc sổ chính thức. Dòng biến mất khỏi tệp ⇒
`active = false`, không xóa. Nạp `official` TRƯỚC để sổ chính thức được loại khỏi danh sách lừa đảo.
"""

import argparse
import asyncio
import json
import sys
from collections import Counter
from collections.abc import Iterable
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

from sqlalchemy import delete, func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from hoicon.db.session import get_engine, get_sessionmaker
from hoicon.safepause import DATA_DIR
from hoicon.safepause.engine.urls import THREAT_SOURCES, blockable, candidates
from hoicon.safepause.models import OfficialDomain, ThreatDomain

OFFICIAL_FILE = DATA_DIR / "official_domains.vn.json"
MIN_KEEP = 0.5  # tệp mới còn dưới nửa số đang có ⇒ nghi tải dở, từ chối


class ImportRefusedError(ValueError):
    """Tệp không dùng được; thông điệp in thẳng ra màn hình."""


def parse(lines: Iterable[str], officials: set[str]) -> tuple[set[str], Counter[str]]:
    """⇒ (tên miền chặn được, số dòng bị bỏ theo lý do)."""
    domains: set[str] = set()
    skipped: Counter[str] = Counter()
    for line in lines:
        raw = line.strip()
        if not raw or raw.startswith("#"):
            continue
        if "/" in raw:
            try:
                raw = urlsplit(raw if "://" in raw else f"//{raw}").hostname or ""
            except ValueError:
                raw = ""
        host = blockable(raw)
        if host is None:
            skipped["dùng chung hoặc sai định dạng"] += 1
        elif any(name in officials for name in candidates(host)):
            skipped["thuộc sổ chính thức"] += 1
        else:
            domains.add(host)
    return domains, skipped


async def import_domains(engine: AsyncEngine, source: str, domains: set[str], *, force: bool = False) -> dict[str, int]:
    """Một giao dịch: COPY vào bảng tạm rồi gộp. Một tên miền có ở nhiều nguồn giữ nguồn đầu tiên còn hiệu lực."""
    async with engine.begin() as connection:
        before = await connection.scalar(
            select(func.count()).where(ThreatDomain.source == source, ThreatDomain.active.is_(True))
        )
        if not domains or (before and len(domains) < before * MIN_KEEP and not force):
            raise ImportRefusedError(
                f"tệp chỉ có {len(domains)} tên miền, đang có {before}. Nghi tải dở; nếu đúng thì thêm --force."
            )
        await connection.execute(text("CREATE TEMP TABLE incoming (domain varchar(253) PRIMARY KEY) ON COMMIT DROP"))
        driver = (await connection.get_raw_connection()).driver_connection
        async with driver.cursor() as cursor, cursor.copy("COPY incoming (domain) FROM STDIN") as copy:
            for domain in domains:
                await copy.write_row((domain,))
        added = await connection.execute(
            text(
                "INSERT INTO threat_domains (domain, source) SELECT domain, :source FROM incoming "
                "ON CONFLICT (domain) DO NOTHING"
            ),
            {"source": source},
        )
        await connection.execute(
            text(
                "UPDATE threat_domains t SET last_seen = now(), active = true, "
                "source = CASE WHEN t.active THEN t.source ELSE :source END "
                "FROM incoming i WHERE i.domain = t.domain"
            ),
            {"source": source},
        )
        gone = await connection.execute(
            text(
                "UPDATE threat_domains t SET active = false WHERE t.source = :source AND t.active "
                "AND NOT EXISTS (SELECT 1 FROM incoming i WHERE i.domain = t.domain)"
            ),
            {"source": source},
        )
        total = await connection.scalar(select(func.count()).where(ThreatDomain.active.is_(True)))
    return {"added": added.rowcount, "deactivated": gone.rowcount, "active_total": total or 0}


async def load_official(sessions: async_sessionmaker, path: Path = OFFICIAL_FILE) -> int:
    """Sổ chính thức đúng bằng nội dung tệp: thêm, sửa, và gỡ dòng không còn trong tệp."""
    rows = json.loads(await asyncio.to_thread(path.read_text, encoding="utf-8"))["domains"]
    values = [
        {
            "domain": row["domain"],
            "org": row["org"],
            "kind": row["kind"],
            "source_url": row["source_url"],
            "checked_at": date.fromisoformat(row["checked_at"]),
        }
        for row in rows
    ]
    statement = insert(OfficialDomain).values(values)
    async with sessions.begin() as session:
        await session.execute(
            statement.on_conflict_do_update(
                index_elements=["domain"],
                set_={name: statement.excluded[name] for name in ("org", "kind", "source_url", "checked_at")},
            )
        )
        await session.execute(delete(OfficialDomain).where(OfficialDomain.domain.not_in([v["domain"] for v in values])))
    return len(values)


async def run(args: argparse.Namespace) -> int:
    if args.cmd == "official":
        print(f"Sổ trang chính thức: {await load_official(get_sessionmaker(), args.file)} tên miền.")
        return 0
    async with get_sessionmaker()() as session:
        officials = set(await session.scalars(select(OfficialDomain.domain)))
    if not officials:
        print("Từ chối: chưa nạp sổ trang chính thức. Chạy lệnh `official` trước.")
        return 2
    content = await asyncio.to_thread(args.file.read_text, encoding="utf-8", errors="replace")
    lines = content.splitlines()
    domains, skipped = parse(lines, officials)
    try:
        result = await import_domains(get_engine(), args.source, domains, force=args.force)
    except ImportRefusedError as exc:
        print(f"Từ chối: {exc}")
        return 2
    print(f"{args.source}: đọc {len(lines)} dòng, {len(domains)} tên miền dùng được, thêm mới {result['added']}.")
    for reason, count in skipped.most_common():
        print(f"  bỏ qua {count} dòng: {reason}")
    print(f"  ngừng hiệu lực {result['deactivated']}; tổng đang hiệu lực {result['active_total']}.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("official", help="nạp sổ trang chính thức").add_argument("--file", type=Path, default=OFFICIAL_FILE)
    importer = sub.add_parser("import", help="nạp một danh sách tên miền lừa đảo")
    importer.add_argument("--source", required=True, choices=sorted(THREAT_SOURCES))
    importer.add_argument("--file", required=True, type=Path)
    importer.add_argument("--force", action="store_true", help="chấp nhận tệp nhỏ bất thường")
    return asyncio.run(run(parser.parse_args(argv)), loop_factory=asyncio.SelectorEventLoop)


if __name__ == "__main__":
    sys.exit(main())
