"""Diễn bản mẫu SafePause Connect: "Ngân hàng Minh Họa" (HƯ CẤU) gọi MCP server `connect` ngay trong tiến trình này.

    uv run --directory backend python -X utf8 ../scripts/connect-demo.py [--out <thư mục>]

Không cần Postgres, không cần mạng, không LLM. `--out` ghi thêm connect-demo.txt (đúng những gì in ra) và
connect-demo.json (các cặp yêu cầu/phản hồi + số đo). Mọi dữ liệu là hư cấu.
"""

import argparse
import asyncio
import contextlib
import json
import platform
import sys
import time
from pathlib import Path
from statistics import quantiles
from typing import Any

from mcp.client import Client

from hoicon.mcp_servers.connect import mcp

RUNS = 200
PARTNER = "Ngân hàng Minh Họa"
# Đuôi `.example` không ai đăng ký được (RFC 2606).
CALLS: list[tuple[str, str, dict[str, Any]]] = [
    (
        "Khách dán một tin nhắn vào khung chat của ngân hàng",
        "check_message",
        {
            "text": "Công an phường đây. Chú chuyển ngay 50 triệu vào tài khoản tạm giữ để kiểm tra, đừng nói với ai. "
            "Xác minh tại http://bocongan-xacminh.example"
        },
    ),
    (
        "Khách đang nghe số lạ, mở app và chuyển cho người nhận mới",
        "pause_advice",
        {"in_call": True, "caller_unknown": True, "new_recipient": True},
    ),
    ("Khách nói con vừa gọi video xin tiền", "video_call_checklist", {}),
    ("Khách hỏi về cuộc gọi bảo kích hoạt VNeID", "official_channel", {"topic": "vneid"}),
]


def show(value: Any) -> None:
    print(json.dumps(value, ensure_ascii=False, indent=2))


async def measure(client: Client, tool: str, arguments: dict[str, Any]) -> dict[str, float]:
    times = []
    for _ in range(RUNS):
        started = time.perf_counter()
        await client.call_tool(tool, arguments)
        times.append((time.perf_counter() - started) * 1000)
    cuts = quantiles(times, n=20)
    return {"p50_ms": round(cuts[9], 2), "p95_ms": round(cuts[18], 2)}


async def demo() -> dict[str, Any]:
    async with Client(mcp) as client:
        print(f"{PARTNER} (hư cấu) gọi SafePause Connect. Bản mẫu, chưa có đối tác thật.\n")
        tools = [
            {"name": tool.name, "title": tool.title, "input_schema": tool.input_schema}
            for tool in (await client.list_tools()).tools
        ]
        print("== Các công cụ ==")
        for tool in tools:
            print(f"  {tool['name']:22}{tool['title']}")
        steps, first = [], {}
        for number, (situation, tool, arguments) in enumerate(CALLS, 1):
            started = time.perf_counter()
            result = await client.call_tool(tool, arguments)
            first[tool] = round((time.perf_counter() - started) * 1000, 2)
            if result.is_error:
                raise SystemExit(f"{tool}: {result.content[0].text}")
            print(f"\n== {number}. {situation} ==\n\n{PARTNER} hỏi: {tool}")
            show(arguments)
            print("\nSafePause trả lời:")
            show(result.structured_content)
            steps.append(
                {"situation": situation, "tool": tool, "request": arguments, "response": result.structured_content}
            )
        timing = {
            tool: {**await measure(client, tool, arguments), "first_call_ms": first[tool]}
            for _, tool, arguments in CALLS
        }
    how = (
        f"{RUNS} lượt tuần tự mỗi công cụ, qua client MCP trong bộ nhớ, cùng một tiến trình, sau khi đã nạp dữ liệu; "
        "gồm cả đóng gói MCP và kiểm schema, KHÔNG gồm mạng, HTTP, TLS, xác thực; một máy, không tải đồng thời. "
        "Lượt đầu là lượt đầu tiên của công cụ trong tiến trình (có nạp luật và dữ liệu từ đĩa)"
    )
    print("\n== Thời gian xử lý ==")
    for tool, cut in timing.items():
        p50, p95, first_call = cut["p50_ms"], cut["p95_ms"], cut["first_call_ms"]
        print(f"  {tool:22}p50 {p50:7.2f} ms   p95 {p95:7.2f} ms   lượt đầu {first_call:7.2f} ms")
    print(f"  Cách đo: {how}.")
    machine = {"os": platform.platform(), "python": platform.python_version(), "cpu": platform.processor()}
    return {
        "note": f"Bản mẫu. {PARTNER} và mọi dữ liệu là hư cấu; chưa có đối tác thật.",
        "tools": tools,
        "steps": steps,
        "timing": {"how": how, "runs_per_tool": RUNS, "machine": machine, "tools": timing},
    }


class Tee:
    """Vừa in ra màn hình vừa giữ lại để ghi tệp."""

    def __init__(self) -> None:
        self.screen, self.text = sys.stdout, ""

    def write(self, chunk: str) -> int:
        self.text += chunk
        return self.screen.write(chunk)

    def flush(self) -> None:
        self.screen.flush()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, help="thư mục ghi connect-demo.txt và connect-demo.json")
    args = parser.parse_args()
    tee = Tee()
    with contextlib.redirect_stdout(tee):
        record = asyncio.run(demo())
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
        (args.out / "connect-demo.txt").write_text(tee.text, encoding="utf-8")
        body = json.dumps(record, ensure_ascii=False, indent=2)
        (args.out / "connect-demo.json").write_text(body + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
