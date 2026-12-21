"""Nguồn sự thật về mốc thời gian: đọc timeline.json + thời lượng giọng, tính mốc tuyệt đối.

render.py (hình) và mix.py (tiếng) cùng gọi load(); scenes.html đọc bản đã tính qua build/data.js.

  python -X utf8 timeline.py     # in bảng mốc + cảnh báo, ghi build/data.js

Quy ước timeline.json:
  scenes[]: {id, dur?, tail?, nosub?, vo: [{id, at, fx?, gain?}], sfx: [{id, at | cue, gain}]} — "at" tính từ đầu cảnh (giây);
            sfx có "cue": "cụm từ" thì bám theo lúc giọng đọc tới cụm đó (cộng thêm "at" nếu có).
            Bỏ "dur" thì cảnh dài = hết câu thoại cuối + tail (mặc định 0.5 s).
  music[]:  {file, offset (giây trong bản nhạc), from, to, level (LUFS trước khi hạ dưới giọng), fade_in, fade_out}
            from/to: giây tuyệt đối, hoặc mốc theo cảnh "c4", "c4+0.5", "c4-0.3", "end" (id cảnh chỉ gồm chữ, số, _).
"""

import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent
BUILD = HERE / "build"


def _norm(w: str) -> str:
    return re.sub(r"[\W_]", "", w.lower())


def _cue(vo: dict, phrase: str, warn: list) -> float:
    """Giây (tính từ đầu cảnh) lúc giọng đọc tới cụm `phrase`."""
    want, ws = [_norm(x) for x in phrase.split()], [_norm(w[1]) for w in vo["words"]]
    for i in range(len(ws) - len(want) + 1):
        if ws[i : i + len(want)] == want:
            return vo["at"] + vo["words"][i][0]
    warn.append(f'sfx: không thấy cụm "{phrase}" trong lời {vo["id"]}')
    return vo["at"]


def load() -> dict:
    t = json.loads((HERE / "timeline.json").read_text("utf-8"))
    dfile = BUILD / "vo" / "durations.json"
    durs = json.loads(dfile.read_text("utf-8")) if dfile.exists() else {}
    warn, at, prev_end = [], 0.0, 0.0
    for s in t["scenes"]:
        s["start"] = round(at, 3)
        for c in s.setdefault("vo", []):
            d = durs.get(c["id"])
            if d is None:
                warn.append(f"thiếu giọng {c['id']} (chạy tts.py)")
                d = {"dur": 0.0, "words": []}
            c.update(dur=d["dur"], words=d.get("words", []), t=round(at + c["at"], 3))
            # Phụ đề: "|" trong script.json là chỗ ngắt; mỗi cụm bắt đầu ở mốc từ đầu tiên của nó
            chunks, words, i = (
                [x.strip() for x in d.get("text", "").split("|") if x.strip()],
                c["words"],
                0,
            )
            total = sum(len(x.split()) for x in chunks)
            if words and total != len(words):
                warn.append(
                    f"{c['id']}: {total} từ trong lời nhưng {len(words)} mốc từ — phụ đề chia theo tỷ lệ"
                )
            # Chữ hiển thị lấy từ "sub" khi phụ đề khác lời đọc (vd. lời nói "giải pháp của chúng tôi", phụ đề ghi tên)
            shown = [x.strip() for x in d.get("sub", "").split("|") if x.strip()]
            if len(shown) != len(chunks):
                if shown:
                    warn.append(
                        f"{c['id']}: sub có {len(shown)} cụm, text có {len(chunks)} cụm — dùng text làm phụ đề"
                    )
                shown = chunks
            c["subs"] = []
            for x, show in zip(chunks, shown, strict=True):
                k = min(round(i * len(words) / total), len(words) - 1) if words else 0
                c["subs"].append([words[k][0] if words else 0.0, show])
                i += len(x.split())
            if c["t"] < prev_end:
                warn.append(
                    f"{c['id']} bắt đầu {c['t']:.2f}s khi câu trước chưa dứt ({prev_end:.2f}s)"
                )
            prev_end = c["t"] + c["dur"]
        if "dur" not in s:
            s["dur"] = round(
                max((c["at"] + c["dur"] for c in s["vo"]), default=2.0)
                + s.get("tail", 0.5),
                3,
            )
        for c in s.setdefault("sfx", []):
            if (
                "cue" in c
            ):  # bám theo lời đọc: mốc của cụm từ trong câu thoại đầu của cảnh, cộng "at" nếu có
                c["at"] = round(_cue(s["vo"][0], c["cue"], warn) + c.get("at", 0), 3)
            c["t"] = round(at + c["at"], 3)
        at += s["dur"]
    fps = t["fps"]
    t["duration"] = round(round(at * fps) / fps, 3)  # tròn về số frame nguyên
    marks = {s["id"]: s["start"] for s in t["scenes"]} | {"end": t["duration"]}
    for m in t.get("music", []):
        for k in ("from", "to"):
            if isinstance(
                m[k], str
            ):  # nhạc bám theo cảnh, vì độ dài cảnh đổi theo giọng đọc
                sid, off = re.fullmatch(r"(\w+)([+-][\d.]+)?", m[k]).groups()
                m[k] = round(marks[sid] + float(off or 0), 3)
    if prev_end > t["duration"]:
        warn.append(
            f"câu thoại cuối dứt ở {prev_end:.2f}s, sau khi video hết ({t['duration']}s)"
        )
    if t["duration"] > t.get("max_duration", 120):
        warn.append(f"video dài {t['duration']}s, vượt {t.get('max_duration', 120)}s")
    t["warnings"] = warn
    return t


def bake_backgrounds(t: dict) -> dict:
    """Ảnh nền của cảnh (timeline.json -> "bg") được nướng sẵn thành build/bg-<cảnh>.jpg: cắt 16:9 quanh điểm lấy nét,
    khử bão hòa nhẹ, phủ mực #0E1A2B, thêm hạt — để lúc render chỉ còn phóng chậm một ảnh tĩnh (nhanh và tất định).

    bg: {"c01": {"file": đường dẫn tính từ video/, "focus": [x, y] 0–1 (tâm vùng cắt), "tight": 1.0 (>1 = cắt chặt hơn),
                 "ink": 0.8, "sat": 0.6, "scale": [1.0, 1.07] (phóng chậm trong cảnh), "credit": "Tác giả / Nguồn"}}
    "shift": 0.2 = đẩy ảnh xuống 20% chiều cao khung, phần trên mờ dần vào mực (chừa chỗ sạch cho chữ ở nửa trên).
    Khóa không trùng id cảnh (vd. "c02b") vẫn được nướng; cảnh tự quyết định dùng nó thế nào.
    """
    import numpy as np
    from PIL import Image, ImageEnhance

    out = {}
    for sid, b in t.get("bg", {}).items():
        src = (HERE / b["file"]).resolve()
        if not src.is_file():
            t["warnings"].append(f"bg {sid}: không thấy ảnh {b['file']} — giữ nền cũ")
            continue
        im = Image.open(src).convert("RGB")
        w, h = im.size
        fx, fy = b.get("focus", [0.5, 0.5])
        cw, ch = (w, round(w * 9 / 16)) if w * 9 <= h * 16 else (round(h * 16 / 9), h)
        cw, ch = round(cw / b.get("tight", 1.0)), round(ch / b.get("tight", 1.0))
        x0 = min(max(round(fx * w - cw / 2), 0), w - cw)
        y0 = min(max(round(fy * h - ch / 2), 0), h - ch)
        im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize(
            (2112, 1188), Image.LANCZOS
        )  # dư 10% để phóng chậm không vỡ
        im = ImageEnhance.Color(im).enhance(b.get("sat", 0.6))
        im = Image.blend(im, Image.new("RGB", im.size, "#0E1A2B"), b.get("ink", 0.8))
        # hạt rất nhẹ, hạt giống cố định (hạt mạnh làm file video phình gấp 3)
        grain = np.random.default_rng(7).normal(
            0, b.get("grain", 1.2), (im.height, im.width, 1)
        )
        im = Image.fromarray(
            np.clip(np.asarray(im).astype(float) + grain, 0, 255).astype("uint8")
        )
        if b.get("shift"):
            dy, fade = round(b["shift"] * im.height), round(0.3 * im.height)
            ramp = (
                np.clip(np.arange(im.height) / fade, 0, 1) ** 1.5 * 255
            )  # trong suốt ở mép trên, đặc dần xuống dưới
            mask = Image.fromarray(
                np.repeat(ramp.astype("uint8")[:, None], im.width, axis=1), "L"
            )
            canvas = Image.new("RGB", im.size, "#0E1A2B")
            canvas.paste(im, (0, dy), mask)
            im = canvas
        im.save(BUILD / f"bg-{sid}.jpg", quality=92)
        out[sid] = {
            "src": f"build/bg-{sid}.jpg",
            "credit": b.get("credit", ""),
            "scale": b.get("scale", [1.0, 1.07]),
        }
    return out


def news_index() -> dict:
    """Bài báo thật đã chụp (../assets/news/news.json): số thứ tự -> tên báo, ngày, ảnh chỉ có tiêu đề và cỡ ảnh."""
    from PIL import Image

    folder = ROOT / "assets" / "news"
    if not (folder / "news.json").is_file():
        return {}
    return {
        str(it["n"]): {
            "paper": it["bao"].split(" (")[
                0
            ],  # "Người Lao Động (trên nền tảng tuoitre.vn/nld)" -> dẫn nguồn là Người Lao Động
            "date": it["ngay_dang"],
            "title": it["tieu_de"],
            "src": f"../assets/news/{it['file_title']}",
            "size": list(Image.open(folder / it["file_title"]).size),
        }
        for it in json.loads((folder / "news.json").read_text("utf-8"))
    }


def write_data(t: dict) -> None:
    """build/data.js cho scenes.html: mốc thời gian + brand.json + SVG logo (để vẽ dần từng nét)."""
    logos = ROOT / "assets" / "logos"
    data = {
        "timeline": t,
        "brand": json.loads((ROOT / "brand.json").read_text("utf-8")),
        "svg": {p.stem: p.read_text("utf-8") for p in logos.glob("*.svg")},
        # ảnh chân dung theo thứ tự members trong brand.json; thiếu file thì cảnh dùng ô chữ cái đầu
        "photos": [
            f"team/{n}.jpg" if (HERE / "team" / f"{n}.jpg").exists() else None
            for n in ("minh", "tien", "khanh")
        ],
        "shots": json.loads((HERE / "shots" / "meta.json").read_text("utf-8"))
        if (HERE / "shots" / "meta.json").exists()
        else {},
    }
    BUILD.mkdir(exist_ok=True)
    data["bg"] = bake_backgrounds(t)
    data["news"] = news_index()
    # Logo trường nền trắng -> nhân với màu giấy để đặt lên nền giấy không lộ khung trắng (khỏi cần mix-blend-mode)
    from PIL import Image, ImageChops

    logo = Image.open(logos / "tdtu-logo-600.png").convert("RGB")
    ImageChops.multiply(logo, Image.new("RGB", logo.size, "#FBF8F3")).save(
        BUILD / "tdtu-on-paper.png"
    )
    (BUILD / "data.js").write_text(
        "window.DATA = " + json.dumps(data, ensure_ascii=False) + ";\n", "utf-8"
    )


if __name__ == "__main__":
    t = load()
    write_data(t)
    for s in t["scenes"]:
        print(f"{s['start']:7.2f}  cảnh {s['id']} ({s['dur']} s)")
        for c in s["vo"]:
            print(f"{c['t']:7.2f}    giọng {c['id']} -> {c['t'] + c['dur']:.2f}")
        for c in s["sfx"]:
            print(f"{c['t']:7.2f}    sfx {c['id']}")
    print(f"{t['duration']:7.2f}  HẾT ({round(t['duration'] * t['fps'])} frame)")
    for w in t["warnings"]:
        print("CẢNH BÁO:", w, file=sys.stderr)
