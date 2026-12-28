"""Hai gói (giá theo thuyết minh đã nộp: 49.000 đồng/tháng, 490.000 đồng/năm). Chưa có pháp nhân nên chưa thu tiền."""

from typing import Any

PLANS: dict[str, dict[str, Any]] = {
    "free": {
        "id": "free",
        "name": "Miễn phí",
        "price_month_vnd": 0,
        "price_year_vnd": 0,
        "ai_checks_per_day": 60,
        "features": [
            "Kiểm tin nhắn, đường link, ảnh chụp, số điện thoại, số tài khoản",
            "Nhờ người thân xem giúp bằng link hoặc thông báo",
            "Vòng tin cậy tới 3 người",
            "Khoảng dừng khi mở app ngân hàng",
            "Giờ vàng: từng việc cần làm khi lỡ chuyển tiền",
        ],
    },
    "family": {
        "id": "family",
        "name": "Gia đình",
        "price_month_vnd": 49_000,
        "price_year_vnd": 490_000,
        "ai_checks_per_day": 300,
        "features": [
            "Mọi thứ trong gói Miễn phí",
            "300 lượt trợ lý AI đọc tin mỗi ngày",
            "Vòng tin cậy tới 8 người",
            "Diễn tập nhiều hơn mỗi ngày",
        ],
    },
}
PAYMENT_NOTE = "SafePause chưa thu tiền. Đăng ký giữ chỗ để được báo khi gói Gia đình mở."
