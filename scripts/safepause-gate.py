"""Cổng kiểm SafePause (spec 060): một lệnh, chạy đủ các tầng, thoát 0 chỉ khi mọi mục bắt buộc ĐẠT.

    python -X utf8 scripts/safepause-gate.py            # kiểm tĩnh + test + quét riêng tư
    python -X utf8 scripts/safepause-gate.py --e2e      # thêm Playwright (cần API 18000 và web 3100 đang chạy)
    python -X utf8 scripts/safepause-gate.py --ai       # thêm bộ đo với Claude thật (cần HOICON_ANTHROPIC_API_KEY)

Thứ tự có chủ ý: kiểm tĩnh không đụng DB nên chạy cùng lúc; test dùng chung `hoicon_test` nên chạy một mình;
bộ đo AI chạy cuối, một mình, vì nó đo thời gian.
Mục bị bỏ qua in [BỎ QUA] và không bao giờ được tính là ĐẠT.
"""

import argparse
import os
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
_BIN = BACKEND / ".venv" / ("Scripts" if os.name == "nt" else "bin")
PY = str(_BIN / ("python.exe" if os.name == "nt" else "python"))
PNPM = shutil.which("pnpm") or "pnpm"

Step = tuple[str, list[str], Path]

STATIC: list[Step] = [
    ("Backend: ruff", [PY, "-m", "ruff", "check", "src", "tests"], BACKEND),
    ("Web: kiểu dữ liệu", [PNPM, "--dir", "apps/web", "typecheck"], ROOT),
    ("Web: lint", [PNPM, "--dir", "apps/web", "lint"], ROOT),
]
TESTS: Step = ("Backend: toàn bộ test (gồm quét số điện thoại thô)", [PY, "-X", "utf8", "-m", "pytest", "-q"], BACKEND)
E2E: Step = ("Web: e2e iPhone + Android", [PNPM, "--dir", "apps/web", "exec", "playwright", "test", "e2e/sp-"], ROOT)
AI: Step = ("AI: tin thật với Claude thật", [PY, "-X", "utf8", "-m", "hoicon.safepause.evaluate"], BACKEND)


def run(step: Step) -> bool:
    name, cmd, cwd = step
    started = time.monotonic()
    done = subprocess.run(  # noqa: S603 - lệnh cố định ở trên
        cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False
    )
    ok = done.returncode == 0
    print(f"[{'ĐẠT' if ok else 'TRƯỢT'}] {name} ({time.monotonic() - started:.0f} s)", flush=True)
    if not ok:
        print("\n".join("    " + line for line in (done.stdout + done.stderr).splitlines()[-30:]), flush=True)
    return ok


def main() -> int:
    parser = argparse.ArgumentParser(description="Cổng kiểm SafePause (spec 060)")
    parser.add_argument("--e2e", action="store_true")
    parser.add_argument("--ai", action="store_true")
    args = parser.parse_args()
    if args.ai and not os.environ.get("HOICON_ANTHROPIC_API_KEY"):
        print("--ai cần HOICON_ANTHROPIC_API_KEY trong môi trường của tiến trình (không ghi ra tệp)", file=sys.stderr)
        return 2

    with ThreadPoolExecutor(max_workers=2) as pool:  # 2: máy dev chỉ còn khoảng 4 GB RAM trống
        results = list(pool.map(run, STATIC))
    results.append(run(TESTS))
    for wanted, step in ((args.e2e, E2E), (args.ai, AI)):
        if wanted:
            results.append(run(step))
        else:
            print(f"[BỎ QUA] {step[0]}")
    failed = results.count(False)
    print(f"KẾT QUẢ: {'ĐẠT' if not failed else f'TRƯỢT {failed} mục'}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
