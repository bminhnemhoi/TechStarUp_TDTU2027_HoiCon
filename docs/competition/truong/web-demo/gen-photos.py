"""Sinh photos.js cho trang giới thiệu: ảnh nền (assets/photos/photos.json), ảnh chân dung (assets/team),
và ảnh chụp bài báo (../assets/news/news.json — chỉ chép những ảnh thật sự dùng vào assets/news/).

Trang mở trực tiếp bằng file:// nên không fetch được JSON; vì vậy dữ liệu được đóng thành một file .js.
Chạy:  python -X utf8 gen-photos.py      (chạy lại mỗi khi đổi photos.json, news.json hoặc thêm ảnh đội)
"""

import json
import pathlib
import shutil

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
PHOTOS = HERE / "assets" / "photos"
TEAM = HERE / "assets" / "team"
NEWS_SRC = HERE.parent / "assets" / "news"
NEWS_OUT = HERE / "assets" / "news"

# "Báo chí ghi nhận" ở phần Vấn đề, xếp kiểu masonry 3 cột: (số trong news.json, bản ảnh, chú thích thêm, mở cột mới?).
# Bản "page"  = trang báo có ảnh chính của bài; chỉ dùng cho bài đã soát là không có người bị nhận diện là nạn nhân/nghi phạm.
# Bản "title" = chỉ tiêu đề, bắt buộc khi sapo nêu đầy đủ tên bị cáo (05, 08, 15, 38 theo NEWS-BRIEF).
# Mỗi vụ chỉ một ảnh (06 = 12 = 19; 14 = 24; 05 = 20). Không dùng bản page của 06, 10, 19, 26, 33, 35 (có người).
NEWS_STRIP = [
    (1, "page", "bài tâm sự độc giả", False),
    (11, "page", "", True),
    (3, "", "số liệu nội bộ của MoMo", False),
    (27, "page", "", True),
    (2, "", "", False),
    (5, "title", "", False),
]
ONLY_TITLE = {5, 8, 15, 38}
NO_PAGE = {6, 10, 19, 26, 33, 35}
# Phần "Dành cho ai": mỗi nhóm một bài báo liên quan, chỉ dùng dòng chữ (tiêu đề + báo + ngày), không dùng ảnh.
NEWS_WHO = {"who1": 10, "who2": 12, "who3": 18, "who4": 37, "who5": 26}

out, team, news = {}, {}, {"strip": [], "who": {}}
manifest = PHOTOS / "photos.json"
if manifest.is_file():
    for it in json.loads(manifest.read_text("utf-8"))["photos"]:
        for key in ("file", "file_960"):
            if not (PHOTOS / it[key]).is_file():
                raise FileNotFoundError(it[key])
        out[pathlib.PurePosixPath(it["file"]).stem] = {
            "src1920": f"assets/photos/{it['file']}",
            "src960": f"assets/photos/{it['file_960']}",
            "pos": it["object_position"],
            "alt": it["description"],
            "author": it["author"],
            "source": it["source"],
            "license": it["license"],
            "url": it["source_url"],
        }
else:
    print("Chưa có assets/photos/photos.json — trang hiện mảng tối giữ chỗ.")

if TEAM.is_dir():
    for f in sorted(TEAM.iterdir()):
        if f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            team[f.stem.lower()] = f.relative_to(HERE).as_posix()

if (NEWS_SRC / "news.json").is_file():
    by_n = {x["n"]: x for x in json.loads((NEWS_SRC / "news.json").read_text("utf-8"))}

    def article(n: int) -> dict:
        x = by_n[n]
        if not x["url"].startswith(
            "https://"
        ):  # URL này thành href trên trang: chỉ nhận liên kết https
            raise ValueError(f"news.json #{n}: URL không phải https")
        return {
            "n": n,
            "paper": x["bao"],
            "title": x["tieu_de"],
            "date": x["ngay_dang"],
            "url": x["url"],
        }

    NEWS_OUT.mkdir(parents=True, exist_ok=True)
    used = [n for n, *_ in NEWS_STRIP] + list(NEWS_WHO.values())
    if len(set(used)) != len(used):
        raise ValueError("một bài báo đang được dùng hai lần trên trang")
    for n, variant, note, col in NEWS_STRIP:
        x = by_n[n]
        if (n in ONLY_TITLE and variant != "title") or (
            n in NO_PAGE and variant == "page"
        ):
            raise ValueError(
                f"news.json #{n}: không được dùng bản '{variant or 'thường'}' (xem NEWS-BRIEF)"
            )
        name = (
            x["file_title"]
            if variant == "title"
            else x["file_page"]
            if variant == "page"
            else x["file"]
        )
        shutil.copyfile(
            NEWS_SRC / name, NEWS_OUT / name
        )  # giữ nguyên ảnh chụp, không sửa chữ
        w, h = Image.open(NEWS_OUT / name).size
        news["strip"].append(
            {
                **article(n),
                "img": f"assets/news/{name}",
                "w": w,
                "h": h,
                "note": note,
                "page": variant == "page",
                "col": col,
            }
        )
    news["who"] = {slot: article(n) for slot, n in NEWS_WHO.items()}
    keep = {pathlib.PurePosixPath(a["img"]).name for a in news["strip"]}
    for f in NEWS_OUT.iterdir():  # chỉ giữ đúng những ảnh trang đang dùng
        if f.is_file() and f.name not in keep:
            f.unlink()
else:
    print("Chưa có ../assets/news/news.json — phần báo chí hiện bốn tiêu đề dạng chữ.")

(HERE / "photos.js").write_text(
    "// Sinh tự động bằng gen-photos.py từ assets/photos/photos.json, assets/team và ../assets/news/news.json — không sửa tay.\n"
    f"window.PHOTOS = {json.dumps(out, ensure_ascii=False, indent=2)};\n"
    f"window.TEAM_PHOTOS = {json.dumps(team, ensure_ascii=False)};\n"
    f"window.NEWS = {json.dumps(news, ensure_ascii=False, indent=2)};\n",
    "utf-8",
)
print(
    f"photos.js: {len(out)} ảnh nền, {len(team)} ảnh đội, {len(news['strip'])} ảnh báo, {len(news['who'])} bài cho từng nhóm"
)
