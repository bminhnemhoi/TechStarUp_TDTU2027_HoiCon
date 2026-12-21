#!/usr/bin/env bash
# Dựng app SafePause cho Android (bản tải từ web, spec 062) và đặt vào trang Cài lên điện thoại.
#   bash scripts/build-safepause-apk.sh https://may-chu-safepause [--booth]
#   bash scripts/build-safepause-apk.sh --model-only   # chuẩn bị mô hình cho :app:assembleDemo
# Bản phát hành khóa cứng địa chỉ máy chủ (bác không sửa được, kẻ gian không dụ đổi được) nên bắt buộc https://.
# Mô hình tiếng Việt Vosk (Apache-2.0, ~33 MB nén) không nằm trong git: tải một lần, kiểm SHA-256 rồi mới dùng.
# Khóa ký: đặt SAFEPAUSE_KEYSTORE_FILE/_PASSWORD/SAFEPAUSE_KEY_ALIAS/SAFEPAUSE_KEY_PASSWORD. Thiếu khóa thì dừng, trừ khi
# thêm --booth (gian trưng bày: ký bằng khóa debug, ai có khóa debug cũng ký được bản "cập nhật" ⇒ không phát hành rộng).
set -euo pipefail
cd "$(dirname "$0")/.."

url=${1:-}
case "$url" in
  https://*|--model-only) ;;
  *) echo "Cần địa chỉ máy chủ https://… (ví dụ: bash $0 https://safepause.example)" >&2; exit 2 ;;
esac
if [ "$url" != --model-only ] && [ -z "${SAFEPAUSE_KEYSTORE_FILE:-}" ] && [ "${2:-}" != "--booth" ]; then
  echo "Thiếu khóa ký phát hành (SAFEPAUSE_KEYSTORE_*). Chỉ dựng cho gian trưng bày thì thêm --booth." >&2
  exit 2
fi

MODEL_URL=https://alphacephei.com/vosk/models/vosk-model-small-vn-0.4.zip
MODEL_SHA256=efe5c8494212110471a79befc48c79da679e5b1fc52a4ffb500222ff86d622e5
MODEL_DIR=apps/android/callguard/model/model-vn

if [ ! -f "$MODEL_DIR/uuid" ]; then
  if [ -e "$MODEL_DIR" ]; then
    echo "Thư mục mô hình chưa hoàn chỉnh. Hãy đổi tên nó trước khi tải lại." >&2
    exit 1
  fi
  mkdir -p "$(dirname "$MODEL_DIR")"
  tmp=$(mktemp -d)
  curl -fsSL --max-time 600 -o "$tmp/vn.zip" "$MODEL_URL"
  if command -v sha256sum >/dev/null; then
    echo "$MODEL_SHA256  $tmp/vn.zip" | sha256sum -c -
  else
    echo "$MODEL_SHA256  $tmp/vn.zip" | shasum -a 256 -c -
  fi
  unzip -q "$tmp/vn.zip" -d "$tmp"
  mv "$tmp/vosk-model-small-vn-0.4" "$MODEL_DIR"
  rm -f "$MODEL_DIR/README"
  echo "vosk-model-small-vn-0.4" >"$MODEL_DIR/uuid" # Ears.kt so tệp này để biết khi nào chép lại mô hình
  unlink "$tmp/vn.zip"
  rmdir "$tmp"
fi

for part in uuid am/final.mdl conf/mfcc.conf graph/HCLr.fst graph/Gr.fst ivector/final.ie; do
  test -s "$MODEL_DIR/$part" || { echo "Thiếu tệp mô hình $part" >&2; exit 1; }
done
if [ "$url" = --model-only ]; then
  echo "Mô hình tiếng Việt đã sẵn sàng."
  exit 0
fi

if [ -z "${JAVA_HOME:-}" ] && [ -d /d/Android/jdk-21 ]; then export JAVA_HOME='D:\Android\jdk-21'; fi
(cd apps/android && ./gradlew --no-daemon -q :callguard-core:testDebugUnitTest :callguard:testDebugUnitTest :callguard:assembleRelease "-PsafepauseApiBaseUrl=$url")

mkdir -p apps/web/public/tai
cp apps/android/callguard/build/outputs/apk/release/callguard-release.apk apps/web/public/tai/SafePause.apk
echo "Đã đặt apps/web/public/tai/SafePause.apk ($(du -h apps/web/public/tai/SafePause.apk | cut -f1))"
sha256sum apps/web/public/tai/SafePause.apk
# Vân tay chứng chỉ ký: trang /cai-dat in ra để ai cũng so được bản mình tải có đúng do SafePause ký không.
signer=$(ls -d "${ANDROID_HOME:-/d/Android/Sdk}"/build-tools/*/ | tail -1)apksigner
[ -f "$signer" ] || signer="$signer.bat"
"$signer" verify --print-certs apps/web/public/tai/SafePause.apk | sed -n 's/.*certificate SHA-256 digest: //p' | head -1 \
  >apps/web/public/tai/SafePause.cert.txt
echo "Vân tay khóa ký (SHA-256): $(cat apps/web/public/tai/SafePause.cert.txt)"
echo "Dựng lại web (next build) để trang /cai-dat in đúng kích thước và mã SHA-256."
