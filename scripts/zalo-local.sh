#!/usr/bin/env bash
# Run on the Mac, in a terminal. Never put the token in command history or a URL.
set -euo pipefail
set +x
cd "$(dirname "$0")/.."
if [[ $# -ne 1 || -z "$1" ]]; then
  echo 'Cách dùng: bash scripts/zalo-local.sh "bí danh gia đình thử"' >&2
  exit 2
fi
if [[ ! -t 0 ]]; then
  echo 'Cần Terminal để nhập token riêng tư.' >&2
  exit 2
fi
export HOICON_ENV=dev HOICON_ZALO_MODE=live HOICON_ZALO_LOCAL_POLL=true
export HOICON_RUN_WORKER=true HOICON_SIM_ENABLED=false
export HOICON_WEB_BASE_URL="${HOICON_WEB_BASE_URL:-http://localhost:3100}"
if [[ -z "${HOICON_ZALO_BOT_TOKEN:-}" ]]; then
  read -r -s -p "Dán Bot Token rồi nhấn Enter (ký tự sẽ ẩn): " HOICON_ZALO_BOT_TOKEN
  printf '\n'
  export HOICON_ZALO_BOT_TOKEN
fi
[[ -n "$HOICON_ZALO_BOT_TOKEN" ]] || { echo "Thiếu Bot Token." >&2; exit 2; }
run_backend() { uv run --directory backend --frozen "$@"; }
# Isolate chats from other bots and earlier simulated sessions, even with the same local database.
HOICON_ZALO_BOT_ID=$(run_backend python -c 'import hashlib, os
print("local-" + hashlib.sha256(os.environ["HOICON_ZALO_BOT_TOKEN"].encode()).hexdigest()[:24])')
export HOICON_ZALO_BOT_ID
run_backend python - <<'PY'
import asyncio
import socket
from sqlalchemy.engine import make_url
from hoicon.api.main import missing_keys
from hoicon.channels.zalo import LiveZaloClient, ZaloError
from hoicon.config import get_settings

settings = get_settings()
database = make_url(settings.database_url.get_secret_value())
if database.host not in {"127.0.0.1", "localhost", "::1"}:
    raise SystemExit("Chỉ kết nối cơ sở dữ liệu cục bộ.")
if missing_keys():
    raise SystemExit("Thiếu cấu hình cục bộ. Xem docs/setup/ZALO-LOCAL.md.")
with socket.socket() as sock:
    try:
        sock.bind(("127.0.0.1", 18000))
    except OSError:
        raise SystemExit("Cổng 18000 đang bận. Hãy dừng API thử trước khi đổi bot.") from None
try:
    if (asyncio.run(LiveZaloClient(settings.zalo_bot_token).get_webhook_info())).get("url"):
        raise SystemExit("Bot đang dùng webhook. Chọn bot thử riêng.")
except (RuntimeError, ZaloError):
    raise SystemExit("Không kiểm tra được bot. Xem lại token và mạng.") from None
PY
run_backend python -m hoicon.ops.pairing_code --family "$1"
echo "Chờ API khởi động xong rồi nhắn /start kèm mã cho bot. Nhấn Ctrl+C để dừng."
exec uv run --directory backend --frozen uvicorn hoicon.api.main:app --host 127.0.0.1 --port 18000 --no-access-log
