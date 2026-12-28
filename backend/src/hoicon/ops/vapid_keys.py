"""Sinh một cặp khóa VAPID cho thông báo đẩy của SafePause và in ra màn hình. Không ghi tệp nào.

    uv run --directory backend python -m hoicon.ops.vapid_keys

Đặt hai dòng in ra vào cấu hình của máy chủ. Đổi khóa thì mọi máy phải bật lại thông báo.
"""

from hoicon.safepause.services.push import generate_vapid


def main() -> int:
    public, private = generate_vapid()
    print(f"HOICON_VAPID_PUBLIC_KEY={public}")
    print(f"HOICON_VAPID_PRIVATE_KEY={private}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
