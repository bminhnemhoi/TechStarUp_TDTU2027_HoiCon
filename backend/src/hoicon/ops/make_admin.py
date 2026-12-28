"""Cấp quyền quản trị SafePause cho một tài khoản đã đăng ký. Có ghi sổ `sp_audit`.

uv run --directory backend python -m hoicon.ops.make_admin <email>
"""

import argparse
import asyncio
import sys

from sqlalchemy import select

from hoicon.db.session import get_sessionmaker
from hoicon.safepause.models import SpAudit, SpUser


async def run(email: str) -> int:
    async with get_sessionmaker().begin() as session:
        user = await session.scalar(select(SpUser).where(SpUser.email == email.strip().lower()))
        if user is None:
            print("Chưa có tài khoản nào dùng email này. Đăng ký ở trang web trước rồi chạy lại.")
            return 2
        user.role = "admin"
        session.add(SpAudit(action="admin.grant", target=f"user:{user.id}", detail={"by": "cli"}))
    print(f"Đã cấp quyền quản trị cho tài khoản {user.id}.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("email")
    return asyncio.run(run(parser.parse_args(argv).email), loop_factory=asyncio.SelectorEventLoop)


if __name__ == "__main__":
    sys.exit(main())
