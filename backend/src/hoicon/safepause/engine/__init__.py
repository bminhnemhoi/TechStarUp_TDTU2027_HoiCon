"""Máy kiểm: luật (`signals`) → đường link + dữ liệu (`urls`, `lookups`) → Claude (`judge`) → gộp chỉ nâng (`merge`)."""

from dataclasses import dataclass
from typing import Literal

Level = Literal["unknown", "low", "medium", "high", "critical"]
Category = Literal[
    "gia_danh_co_quan",
    "viec_nhe",
    "dau_tu",
    "link_gia",
    "app_gia",
    "nguoi_than_gia",
    "bien_lai_gia",
    "trung_thuong",
    "bat_coc_online",
    "lay_lai_tien",
    "khac",
]
RANK: dict[str, int] = {"unknown": 0, "low": 0, "medium": 2, "high": 3, "critical": 4}


def highest(*levels: str) -> str:
    """Mức nguy cơ cao nhất. `low` (khớp trang chính thức) chỉ do `merge` đặt, nên ở đây ngang `unknown`."""
    return max(levels, key=lambda level: RANK[level], default="unknown")


@dataclass(frozen=True)
class Signal:
    code: str
    text: str
    by: Literal["rule", "data", "ai"]
    quote: str | None = None
    weight: int = 0
    floor: str = "unknown"  # mức sàn của riêng dấu hiệu này (dữ liệu khớp, link giả)
    category: str | None = None


@dataclass(frozen=True)
class SourceRef:
    name: str
    url: str
    checked_at: str | None = None
