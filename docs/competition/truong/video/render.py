"""Render scenes.html -> build/silent.mp4. Frame JPEG đi thẳng vào stdin ffmpeg, không ghi frame ra đĩa.

python -X utf8 render.py                      # cả video -> build/silent.mp4
python -X utf8 render.py --jobs 2             # chia đôi, 2 Chromium song song rồi nối (tối đa 2)
python -X utf8 render.py --from 12 --to 20 --out build/doan.mp4
python -X utf8 render.py --still 1.5,3.2,6    # ảnh xem nhanh 960px -> build/still-<t>.png
python -X utf8 render.py --review             # mỗi cảnh 2 ảnh, ghép 3×2 -> build/review-N.png
  python -X utf8 render.py --selfcheck          # kiểm tra frame là hàm thuần của t
"""

import argparse
import base64
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

import timeline

HERE = Path(__file__).parent
BUILD = HERE / "build"


def open_stage(p, size):
    browser = p.chromium.launch(
        args=["--force-color-profile=srgb", "--disable-lcd-text", "--hide-scrollbars"]
    )
    page = browser.new_page(
        viewport={"width": size[0], "height": size[1]}, device_scale_factor=1
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("requestfailed", lambda r: errors.append(f"không nạp được {r.url}"))
    page.goto((HERE / "scenes.html").as_uri())
    try:
        page.wait_for_function("window.__ready || window.__error", timeout=30000)
    except Exception:  # noqa: BLE001
        sys.exit(f"scenes.html không sẵn sàng: {errors}")
    err = page.evaluate("window.__error || null")
    if err or errors:
        sys.exit(f"Lỗi trong scenes.html: {err or errors}")
    return browser, page, page.context.new_cdp_session(page)


def shot(page, cdp, t, **opts) -> bytes:
    page.evaluate("t => window.__seek(t)", t)
    return base64.b64decode(cdp.send("Page.captureScreenshot", opts)["data"])


def render(t: dict, f0: int, f1: int, out: Path, quality: int, crf: int) -> None:
    fps = t["fps"]
    ff = subprocess.Popen(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "image2pipe",
            "-framerate",
            str(fps),
            "-c:v",
            "mjpeg",
            "-i",
            "-",
            # JPEG là BT.601 dải đầy; đổi sang BT.709 dải TV và gắn nhãn. Thiếu accurate_rnd thì mọi màu tối đi 3-4 mức (đã đo).
            "-vf",
            "scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            str(crf),
            "-pix_fmt",
            "yuv420p",
            "-color_range",
            "tv",
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-movflags",
            "+faststart",
            str(out),
        ],
        stdin=subprocess.PIPE,
    )
    with sync_playwright() as p:
        browser, page, cdp = open_stage(p, t["size"])
        t0 = last = time.perf_counter()
        for i in range(f0, f1):
            ff.stdin.write(
                shot(
                    page,
                    cdp,
                    i / fps,
                    format="jpeg",
                    quality=quality,
                    optimizeForSpeed=True,
                )
            )
            if time.perf_counter() - last > 5:
                last = time.perf_counter()
                print(
                    f"  [{out.name}] {i - f0}/{f1 - f0} frame, {(i - f0) / (last - t0):.1f} frame/giây",
                    flush=True,
                )
        browser.close()
    ff.stdin.close()
    if ff.wait() != 0:
        sys.exit("ffmpeg lỗi khi mã hóa")
    dt = time.perf_counter() - t0
    print(
        f"{out.name}: {f1 - f0} frame trong {dt:.1f} s = {(f1 - f0) / dt:.1f} frame/giây",
        flush=True,
    )


def stills(t: dict, times: list[float]) -> None:
    w, h = t["size"]
    with sync_playwright() as p:
        browser, page, cdp = open_stage(p, t["size"])
        for x in times:
            f = BUILD / f"still-{x:06.2f}.png"
            f.write_bytes(
                shot(
                    page,
                    cdp,
                    x,
                    format="png",
                    clip={"x": 0, "y": 0, "width": w, "height": h, "scale": 0.5},
                )
            )
            print(f)
        browser.close()


def review(t: dict) -> None:
    """Mỗi cảnh 2 ảnh (giữa cảnh, cuối cảnh) ghép thành các tấm 3×2 -> build/review-N.png để soát bằng mắt."""
    import io

    from PIL import Image

    w, h = t["size"]
    times = [
        x
        for s in t["scenes"]
        for x in (s["start"] + s["dur"] * 0.5, s["start"] + s["dur"] - 0.4)
    ]
    times[-1] = t["duration"] - 0.1  # cảnh cuối: lấy đúng khung kết (bảng ghi nguồn)
    with sync_playwright() as p:
        browser, page, cdp = open_stage(p, t["size"])
        clip = {"x": 0, "y": 0, "width": w, "height": h, "scale": 1 / 3}
        tiles = [
            Image.open(io.BytesIO(shot(page, cdp, x, format="png", clip=clip)))
            for x in times
        ]
        browser.close()
    tw, th = tiles[0].size
    for n in range(
        0, len(tiles), 6
    ):  # 3 cảnh mỗi tấm: hàng trên = giữa cảnh, hàng dưới = cuối cảnh
        sheet = Image.new("RGB", (tw * 3, th * 2), "white")
        for k, im in enumerate(tiles[n : n + 6]):
            sheet.paste(im, ((k // 2) * tw, (k % 2) * th))
        f = BUILD / f"review-{n // 6 + 1}.png"
        sheet.save(f)
        print(f, "  ".join(f"{x:.1f}s" for x in times[n : n + 6]))


def selfcheck(t: dict) -> None:
    """Cùng t phải cho cùng ảnh, dù tới t từ phía trước, phía sau hay nhảy thẳng."""
    d = t["duration"]
    probes = [d * k / 7 for k in range(1, 7)]
    with sync_playwright() as p:
        browser, page, cdp = open_stage(p, t["size"])
        fwd = [shot(page, cdp, x, format="png") for x in probes]
        back = [shot(page, cdp, x, format="png") for x in reversed(probes)][::-1]
        browser.close()
    with (
        sync_playwright() as p
    ):  # trang mới, nhảy thẳng tới từng mốc (giống render --from)
        jump = []
        for x in probes:
            browser, page, cdp = open_stage(p, t["size"])
            jump.append(shot(page, cdp, x, format="png"))
            browser.close()
    bad = [
        f"{x:.2f}s" for x, a, b, c in zip(probes, fwd, back, jump) if not (a == b == c)
    ]
    assert len(set(fwd)) > 1, "mọi frame giống hệt nhau — __seek không có tác dụng?"
    assert not bad, f"frame không tất định tại {bad}"
    print(
        f"selfcheck đạt: {len(probes)} mốc, tiến/lùi/nhảy thẳng cho ảnh giống hệt nhau"
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="a", type=float, default=0.0, help="giây bắt đầu")
    ap.add_argument(
        "--to", dest="b", type=float, help="giây kết thúc (mặc định: hết video)"
    )
    ap.add_argument("--out", type=Path, default=BUILD / "silent.mp4")
    ap.add_argument("--jobs", type=int, default=1, choices=[1, 2])
    ap.add_argument("--quality", type=int, default=92)
    ap.add_argument("--crf", type=int, default=21)
    ap.add_argument("--still", help="danh sách giây, cách nhau dấu phẩy")
    ap.add_argument("--selfcheck", action="store_true")
    ap.add_argument(
        "--review",
        action="store_true",
        help="tấm soát: mỗi cảnh 2 ảnh -> build/review-N.png",
    )
    ap.add_argument(
        "--part", action="store_true", help=argparse.SUPPRESS
    )  # tiến trình con của --jobs
    a = ap.parse_args()

    t = timeline.load()
    if not a.part:
        timeline.write_data(t)
        for w in t["warnings"]:
            print("CẢNH BÁO:", w, file=sys.stderr)
    if a.selfcheck:
        return selfcheck(t)
    if a.review:
        return review(t)
    if a.still:
        return stills(t, [float(x) for x in a.still.split(",")])

    fps = t["fps"]
    f0, f1 = round(a.a * fps), round((a.b if a.b is not None else t["duration"]) * fps)
    if a.jobs == 1:
        return render(t, f0, f1, a.out, a.quality, a.crf)

    t0 = time.perf_counter()
    mid = (f0 + f1) // 2
    parts = [(f0, mid, BUILD / "part0.mp4"), (mid, f1, BUILD / "part1.mp4")]
    procs = [
        subprocess.Popen(
            [
                sys.executable,
                "-X",
                "utf8",
                __file__,
                "--part",
                "--from",
                str(x / fps),
                "--to",
                str(y / fps),
                "--out",
                str(f),
                "--quality",
                str(a.quality),
                "--crf",
                str(a.crf),
            ]
        )
        for x, y, f in parts
    ]
    if any(pr.wait() for pr in procs):
        sys.exit("một tiến trình render lỗi")
    lst = BUILD / "parts.txt"
    lst.write_text("".join(f"file '{f.as_posix()}'\n" for _, _, f in parts), "utf-8")
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(lst),
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            str(a.out),
        ],
        check=True,
    )
    for _, _, f in parts:
        f.unlink()
    dt = time.perf_counter() - t0
    print(
        f"{a.out.name}: {f1 - f0} frame trong {dt:.1f} s = {(f1 - f0) / dt:.1f} frame/giây (2 tiến trình)"
    )


if __name__ == "__main__":
    main()
