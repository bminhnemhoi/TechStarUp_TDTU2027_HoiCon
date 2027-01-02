#!/usr/bin/env bash
# Mở SafePause ra HTTPS bằng đường hầm Cloudflare TẠM: thử trên điện thoại thật và gian trưng bày (spec 061, việc O1).
#
#   HOICON_ANTHROPIC_API_KEY=... bash scripts/public-safepause.sh
#
# Địa chỉ đổi mỗi lần chạy lại, nên phím tắt iOS trỏ vào nó cũng phải sửa theo. Dùng lâu dài thì cần tên miền riêng và
# infra/compose.prod.yml. Bản build production, CSDL riêng `safepause_public` (test và bản dev không đụng tới), hạn mức
# thật, cookie Secure. Ctrl+C dừng cả ba tiến trình. Khóa chỉ nằm trong môi trường tiến trình, không ghi ra tệp.
set -euo pipefail
cd "$(dirname "$0")/.."

# SAFEPAUSE_NO_AI=1: chạy thử không có khóa (nghe cuộc gọi, báo người thân chỉ dùng luật); trợ lý AI rơi về câu soạn sẵn.
[[ -n "${SAFEPAUSE_NO_AI:-}" ]] \
  || : "${HOICON_ANTHROPIC_API_KEY:?Thiếu khóa Claude. Gian cần trợ lý AI; chỉ thử app thì đặt SAFEPAUSE_NO_AI=1.}"
CLOUDFLARED="${CLOUDFLARED:-$(command -v cloudflared || ls "$HOME"/AppData/Local/Microsoft/WinGet/Packages/Cloudflare.cloudflared*/cloudflared.exe | head -1)}"
API_PORT="${API_PORT:-18001}" WEB_PORT="${WEB_PORT:-3101}"
LOGS="$(mktemp -d)"
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT

# Khóa băm số, khóa mã hóa, khóa ký phiên, khóa VAPID: sinh MỘT lần, để ngoài repo, chỉ tài khoản máy này đọc được.
# Gian mở nhiều ngày; sinh lại mỗi lần chạy thì số đã báo không khớp nữa và đăng ký thông báo đẩy hỏng hết.
KEYS="${SAFEPAUSE_KEYS:-$HOME/.safepause-public/keys.sh}"
if [[ ! -s "$KEYS" ]]; then
  mkdir -p "$(dirname "$KEYS")"
  (
    umask 077
    for name in HOICON_PHONE_PEPPER_1 HOICON_DATA_KEY_1 HOICON_DEVICE_JWT_SECRET; do echo "export $name=$(openssl rand -base64 32)"; done
    (cd backend && UV_CACHE_DIR="${UV_CACHE_DIR:-D:/.uv-cache}" uv run --no-sync python -m hoicon.ops.vapid_keys) | sed 's/^/export /'
  ) >"$KEYS.tmp"
  mv "$KEYS.tmp" "$KEYS"
fi
# shellcheck source=/dev/null
source "$KEYS"

"$CLOUDFLARED" tunnel --no-autoupdate --url "http://127.0.0.1:$WEB_PORT" >"$LOGS/tunnel.log" 2>&1 &
for _ in $(seq 60); do
  URL="$(grep -oEm1 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOGS/tunnel.log" || true)"
  [[ -n "$URL" ]] && break
  sleep 1
done
[[ -n "${URL:-}" ]] || { tail -5 "$LOGS/tunnel.log"; echo "Không mở được đường hầm."; exit 1; }

# HOICON_CONSENT_STRICT=false CHỈ cho gian và tổng duyệt, với tài khoản thử: chữ đồng ý còn là bản nháp nên máy chủ nghiêm
# từ chối "Tôi đồng ý" của app, ghép máy xong vẫn không báo được người thân. Có người dùng thật thì phải duyệt chữ trước.
# `staging` không thuộc nhóm dev ⇒ cookie Secure, không nhận localhost, không có dữ liệu mẫu.
HOICON_ENV=staging HOICON_WEB_BASE_URL="$URL" HOICON_VAPID_SUBJECT="$URL" PORT="$API_PORT" \
  HOICON_CONSENT_STRICT=false \
  HOICON_DATABASE_URL="${HOICON_DATABASE_URL:-postgresql+psycopg://hoicon:hoicon_dev@127.0.0.1:15432/safepause_public}" \
  bash scripts/dev-safepause.sh >"$LOGS/api.log" 2>&1 &
# Chờ /healthz chứ không /readyz: /readyz đòi Zalo thật của phần HỏiCon cũ, SafePause không dùng Zalo.
# ponytail: HOICON_RUN_WORKER=false nên job dọn dữ liệu hết hạn không chạy; đủ cho vài ngày gian, chạy thật lâu dài thì
# dùng infra/compose.prod.yml (có worker).
for _ in $(seq 90); do curl -fsS "http://127.0.0.1:$API_PORT/healthz" >/dev/null 2>&1 && break; sleep 1; done
curl -fsS "http://127.0.0.1:$API_PORT/healthz" >/dev/null || { tail -15 "$LOGS/api.log"; echo "API chưa sẵn sàng."; exit 1; }

# App Android (spec 062) khóa cứng địa chỉ máy chủ, mà địa chỉ đường hầm đổi mỗi lần chạy ⇒ dựng lại APK trỏ đúng link này
# TRƯỚC khi dựng web (Next chỉ phục vụ tệp có trong public/ lúc build). Hỏng thì gỡ APK cũ (trỏ link chết) và chạy tiếp.
# SAFEPAUSE_SKIP_APK=1: bỏ bước dựng cho nhanh. APK của lần chạy trước trỏ link chết nên cũng gỡ.
if [[ -n "${SAFEPAUSE_SKIP_APK:-}" ]]; then
  rm -f apps/web/public/tai/SafePause.apk apps/web/public/tai/SafePause.cert.txt
else
  bash scripts/build-safepause-apk.sh "$URL" --booth >"$LOGS/apk.log" 2>&1 \
    || { tail -10 "$LOGS/apk.log"; rm -f apps/web/public/tai/SafePause.apk apps/web/public/tai/SafePause.cert.txt
         echo "Chưa dựng được app Android, trang Cài đặt sẽ hiện 'đang chuẩn bị'."; }
fi

# Bản mẫu giao diện app của Tiến (#32) xem tại /ban-mau/index.html; chép lúc dựng, không vào git.
rm -rf apps/web/public/ban-mau && cp -r docs/design/safepause-app apps/web/public/ban-mau

export HOICON_API_URL="http://127.0.0.1:$API_PORT" SAFEPAUSE_SITE_URL="$URL"
pnpm --dir apps/web exec next build >"$LOGS/build.log" 2>&1 || { tail -30 "$LOGS/build.log"; echo "Build web hỏng."; exit 1; }
# Không có Caddy che log ở đây: Next ghi "Failed to proxy <URL đầy đủ>" khi API lỗi, nên che token trước khi ghi ra tệp.
pnpm --dir apps/web exec next start -H 127.0.0.1 -p "$WEB_PORT" 2>&1 \
  | sed -uE 's#(/+(login|a|join|x|moi|v1/action|v2/shared|v2/invites)/)[^/?#[:space:]]+#\1REDACTED#g; s#(tiep=(%2F|/)+(moi|x)(%2F|/))[^&#[:space:]]+#\1REDACTED#gI' \
  >"$LOGS/web.log" &
for _ in $(seq 60); do curl -fsS "http://127.0.0.1:$WEB_PORT/dung" >/dev/null 2>&1 && break; sleep 1; done

echo "SafePause: $URL"
echo "Nhật ký: $LOGS"
# Mạng máy này chớp tắt vài phút là Cloudflare xóa đường hầm tạm, còn cloudflared thì cứ thử lại mãi mà không thoát
# (đã gặp sáng 21/12). Thấy vậy thì báo và thoát để chạy lại lấy link mới, đừng treo im lặng.
( until grep -q "Tunnel not found" "$LOGS/tunnel.log"; do sleep 15; done
  echo "Đường hầm đã mất (mạng chớp tắt). Chạy lại script để lấy link mới, rồi sửa phím tắt và mã QR theo link đó." ) &
wait -n
echo "Một tiến trình đã dừng, xem nhật ký ở $LOGS"
exit 1
