#!/usr/bin/env bash
# Dựng app SafePause cho Android (bản tải từ web, spec 062) và đặt vào trang Cài lên điện thoại.
#   bash scripts/build-safepause-apk.sh https://may-chu-safepause [--booth]
#   bash scripts/build-safepause-apk.sh --model-only   # chuẩn bị mô hình cho :app:assembleDemo
# Bản phát hành khóa cứng địa chỉ máy chủ (bác không sửa được, kẻ gian không dụ đổi được) nên bắt buộc https://.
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

# Nhận dạng tiếng Việt ngay trên máy: sherpa-onnx (Apache-2.0) + Zipformer luyện ~70 nghìn giờ (zzasdf/viet_iter3_pseudo_label,
# Apache-2.0). Không nằm trong git (~130 MB); tải một lần, kiểm SHA-256 rồi mới dùng.
# Vì sao không còn Vosk: đo bằng scripts/asr-keyword-bench.py, âm thanh giả lập loa ngoài Vosk bắt 0–2/6 câu lừa đảo, mô hình này 5/6.
REL=https://github.com/k2-fsa/sherpa-onnx/releases/download
CG=apps/android/callguard
fetch() { # url sha256 đích
  [ -f "$3" ] && echo "$2  $3" | sha256sum -c --quiet - 2>/dev/null && return 0
  mkdir -p "$(dirname "$3")"
  curl -fsSL --max-time 900 -o "$3.part" "$1"
  echo "$2  $3.part" | sha256sum -c --quiet -
  mv "$3.part" "$3"
}
fetch "$REL/v2.0.4/sherpa-onnx-2.0.4.aar" 1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc "$CG/libs/sherpa-onnx-2.0.4.aar"
if [ ! -f "$CG/model/asr/tokens.txt" ]; then
  tmp=$(mktemp -d)
  fetch "$REL/asr-models/sherpa-onnx-zipformer-vi-int8-2025-04-20.tar.bz2" \
    48d0fdc9b3515eb9b00c4dfec2883207ee5ebe5c95b1959e7afce87fc3391938 "$tmp/vi.tar.bz2"
  tar xjf "$tmp/vi.tar.bz2" -C "$tmp"
  src="$tmp/sherpa-onnx-zipformer-vi-int8-2025-04-20"
  mkdir -p "$CG/model/asr.tmp"
  cp "$src/encoder-epoch-12-avg-8.int8.onnx" "$CG/model/asr.tmp/encoder.onnx"
  cp "$src/decoder-epoch-12-avg-8.onnx" "$CG/model/asr.tmp/decoder.onnx"
  cp "$src/joiner-epoch-12-avg-8.int8.onnx" "$CG/model/asr.tmp/joiner.onnx"
  cp "$src/tokens.txt" "$CG/model/asr.tmp/tokens.txt" # tệp cuối: có tokens.txt nghĩa là đã chép đủ
  mv "$CG/model/asr.tmp" "$CG/model/asr"
  rm -f "$tmp/vi.tar.bz2" && rm -r "$tmp"
fi
[ -d "$CG/model/model-vn" ] && rm -r "$CG/model/model-vn" # mô hình Vosk của bản trước, không còn dùng
[ -d "$CG/model/vad" ] && rm -r "$CG/model/vad"
if [ "$url" = --model-only ]; then
  echo "Mô hình tiếng Việt và sherpa-onnx đã sẵn sàng."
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
