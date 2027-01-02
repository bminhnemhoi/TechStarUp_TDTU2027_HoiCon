#!/usr/bin/env bash
# Sao lưu mã hóa Postgres của HỏiCon (spec 034). Chạy từ thư mục gốc repo:
#   bash scripts/backup.sh               # sao lưu + xoay vòng (giữ 7 bản ngày + 4 bản tuần)
#   bash scripts/backup.sh restore-check # khôi phục bản mới nhất vào DB tạm hoicon_restore_check rồi kiểm
#   bash scripts/backup.sh restore --to <csdl_rỗng> [--file <tệp>]   # khôi phục THẬT (docs/setup/BACKUP.md)
# Cần: docker (container Postgres, tên trong HOICON_BACKUP_CONTAINER), HOICON_BACKUP_KEY_<kid> trong backend/.env.
# Lịch chạy (cron/systemd timer) và nơi lưu ngoài máy thuộc spec 012; xem docs/setup/BACKUP.md.
set -euo pipefail
cd "$(dirname "$0")/.."

# --frozen --no-dev: trên VPS không tự giải lại lockfile và không cài nhóm dev khi chỉ để sao lưu (review 012 L-6).
run() { uv run --frozen --no-dev --directory backend python -m hoicon.ops.backup "$@"; }

case "${1:-backup}" in
  backup)
    run backup
    run rotate
    ;;
  restore-check)
    run restore-check
    ;;
  restore)
    run restore "${@:2}"
    ;;
  rotate)
    run rotate "${@:2}"
    ;;
  *)
    echo "Dùng: scripts/backup.sh [backup|restore-check|restore --to <csdl_rỗng> [--file <tệp>]|rotate [--dry-run]]" >&2
    exit 2
    ;;
esac
