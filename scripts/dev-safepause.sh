#!/usr/bin/env bash
# Chạy API SafePause ở máy dev (cổng 18000, DB hoicon ở 15432). Không đọc và không ghi tệp .env.
#
#   bash scripts/dev-safepause.sh
#   HOICON_ANTHROPIC_API_KEY=... bash scripts/dev-safepause.sh     # bật trợ lý AI; thiếu khóa vẫn chạy bằng luật + dữ liệu
#
# Khóa băm và khóa ký sinh NGẪU NHIÊN mỗi lần chạy, chỉ nằm trong bộ nhớ tiến trình: khởi động lại thì số điện thoại đã
# băm ở lần trước không khớp nữa. Cần giữ thì tự đặt HOICON_PHONE_PEPPER_1, HOICON_DATA_KEY_1 và HOICON_DEVICE_JWT_SECRET.
set -euo pipefail
cd "$(dirname "$0")/../backend"

export UV_CACHE_DIR="${UV_CACHE_DIR:-D:/.uv-cache}"
export HOICON_ENV="${HOICON_ENV:-dev}"
export HOICON_WEB_BASE_URL="${HOICON_WEB_BASE_URL:-http://localhost:3100}"
# App Android bản debug trên máy ảo gọi thẳng máy này qua 10.0.2.2: thiếu dòng này thì mọi lệnh ghi của app bị chặn (CSRF).
export HOICON_WEB_ORIGINS="${HOICON_WEB_ORIGINS:-http://10.0.2.2:${PORT:-18000}}"
export HOICON_RUN_WORKER="${HOICON_RUN_WORKER:-false}"
random() { uv run --no-sync python -c 'import base64, secrets; print(base64.b64encode(secrets.token_bytes(32)).decode())'; }
export HOICON_PHONE_PEPPER_1="${HOICON_PHONE_PEPPER_1:-$(random)}"
export HOICON_DATA_KEY_1="${HOICON_DATA_KEY_1:-$(random)}"
export HOICON_DEVICE_JWT_SECRET="${HOICON_DEVICE_JWT_SECRET:-$(random)}"

uv run --no-sync alembic upgrade head
# Windows: psycopg async cần SelectorEventLoop. Một tiến trình (ADR-002), không --reload.
exec uv run --no-sync uvicorn hoicon.api.main:app --host 127.0.0.1 --port "${PORT:-18000}" \
  --loop asyncio:SelectorEventLoop --no-access-log --timeout-graceful-shutdown 3  # luồng /v2/events không tự đóng
