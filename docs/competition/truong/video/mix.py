"""Trộn tiếng theo timeline.json rồi ghép với build/silent.mp4.

  python -X utf8 mix.py                          # -> build/final.mp4
  python -X utf8 mix.py --out build/test-10s.mp4

Giọng (build/vo/<id>.mp3) đặt đúng mốc; nhạc tự hạ khi có giọng (sidechaincompress); SFX (sfx/<id>.wav) theo mốc;
chuẩn hóa 2 lượt về -14 LUFS (loudnorm), AAC 192k, hình copy nguyên.
music[].level = LUFS mong muốn của đoạn nhạc trước khi hạ dưới giọng (giọng edge-tts khoảng -18 LUFS).
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import timeline

HERE = Path(__file__).parent
BUILD = HERE / "build"
FMT = "aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo"
# vo[].fx trong timeline.json: xử lý thêm cho một câu thoại (vd. giọng kẻ gian nghe qua điện thoại)
FX = {
    "phone": "highpass=f=400:p=2,highpass=f=400:p=2,volume=8dB,asoftclip=type=tanh,lowpass=f=3000:p=2,lowpass=f=3000:p=2,volume=-4dB"
}
LOUD = "I=-14:TP=-1.5:LRA=11"


def run(cmd: list) -> str:
    r = subprocess.run(
        [str(c) for c in cmd],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=False,
    )
    if r.returncode:
        sys.exit(f"ffmpeg lỗi:\n{r.stderr[-3000:]}")
    return r.stderr


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--video", type=Path, default=BUILD / "silent.mp4")
    ap.add_argument("--out", type=Path, default=BUILD / "final.mp4")
    ap.add_argument(
        "--music-only",
        action="store_true",
        help="xuất riêng nhạc đã hạ dưới giọng ra --out (wav) để đo",
    )
    a = ap.parse_args()

    t = timeline.load()
    for w in t["warnings"]:
        print("CẢNH BÁO:", w, file=sys.stderr)
    dur = t["duration"]
    inputs: list = []
    graph: list[str] = []

    def stem(path: Path, chain: str, at: float, tag: str) -> str:
        if not path.exists():
            sys.exit(f"Thiếu file âm thanh: {path}")
        i = len(inputs) // 2
        inputs.extend(["-i", path])
        graph.append(f"[{i}:a]{chain},{FMT},adelay={round(at * 1000)}:all=1[{tag}{i}]")
        return f"[{tag}{i}]"

    def bus(labels: list[str], name: str) -> None:
        graph.append(
            f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0[{name}]"
            if len(labels) > 1
            else f"{labels[0]}anull[{name}]"
        )

    vo = [
        stem(
            BUILD / "vo" / f"{c['id']}.mp3",
            f"{FX[c['fx']] if c.get('fx') else 'highpass=f=70'},volume={c.get('gain', 0)}dB",
            c["t"],
            "v",
        )
        for s in t["scenes"]
        for c in s["vo"]
    ]
    sfx = [
        stem(
            HERE / "sfx" / f"{c['id']}.wav", f"volume={c.get('gain', 0)}dB", c["t"], "s"
        )
        for s in t["scenes"]
        for c in s["sfx"]
    ]
    music = []
    for m in t.get("music", []):
        n, fi, fo = m["to"] - m["from"], m.get("fade_in", 0.5), m.get("fade_out", 1.0)
        cut = f"atrim=start={m.get('offset', 0)}:duration={n},asetpts=PTS-STARTPTS"
        # Các bản nhạc to nhỏ rất khác nhau (-13 đến -24 LUFS): đo đoạn dùng rồi đưa về "level" để cân với giọng (~-18)
        probe = run(
            [
                "ffmpeg",
                "-hide_banner",
                "-nostats",
                "-i",
                HERE / m["file"],
                "-af",
                f"{cut},ebur128",
                "-f",
                "null",
                "-",
            ]
        )
        have = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", probe)[-1])
        gain = m.get("level", -25) - have
        print(f"nhạc {m['file']}: đoạn dùng {have} LUFS, chỉnh {gain:+.1f} dB")
        fades = f"afade=t=in:d={fi},afade=t=out:st={n - fo}:d={fo}"
        music.append(
            stem(HERE / m["file"], f"{cut},volume={gain:.1f}dB,{fades}", m["from"], "m")
        )

    buses = []
    if (
        vo and music
    ):  # nhạc lùi nhẹ (~6-9 dB) khi có giọng, trở lại chậm (0,7 s) để không nghe "bơm"
        bus(vo, "vo0")
        bus(music, "mus")
        graph.append("[vo0]asplit[vo][key]")
        graph.append(
            "[mus][key]sidechaincompress=threshold=0.05:ratio=3:attack=20:release=700[duck]"
        )
        buses += ["[vo]", "[duck]"]
    elif vo or music:
        bus(vo or music, "bed")
        buses.append("[bed]")
    if sfx:
        bus(sfx, "sfx")
        buses.append("[sfx]")
    if not buses:
        sys.exit("timeline.json không có âm thanh nào")
    if a.music_only:  # chỉ xuất nhạc sau khi hạ, để đo mức nhạc dưới giọng
        graph.append(f"[duck]apad,atrim=duration={dur}[mix]")
        graph.extend(f"{b}anullsink" for b in buses if b != "[duck]")
    else:
        graph.append(
            f"{''.join(buses)}amix=inputs={len(buses)}:normalize=0,apad,atrim=duration={dur}[mix]"
        )

    raw = BUILD / "mix-raw.wav"
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            *inputs,
            "-filter_complex",
            ";".join(graph),
            "-map",
            "[mix]",
            "-c:a",
            "pcm_s24le",
            raw,
        ]
    )
    if a.music_only:
        raw.replace(a.out)
        return print(a.out)

    # Lượt 1 đo, lượt 2 chuẩn hóa theo số đo (ít "bơm" hơn loudnorm một lượt)
    m = json.loads(
        re.search(
            r"\{[^{}]*\"input_i\"[^{}]*\}",
            run(
                [
                    "ffmpeg",
                    "-hide_banner",
                    "-i",
                    raw,
                    "-af",
                    f"loudnorm={LOUD}:print_format=json",
                    "-f",
                    "null",
                    "-",
                ]
            ),
        ).group(0)
    )
    norm = (
        f"loudnorm={LOUD}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
        f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
    )
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            a.video,
            "-i",
            raw,
            "-map",
            "0:v",
            "-map",
            "1:a",
            "-c:v",
            "copy",
            "-af",
            norm,
            "-ar",
            "48000",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-t",
            dur,
            "-movflags",
            "+faststart",
            a.out,
        ]
    )
    raw.unlink()

    final = re.findall(
        r"I:\s+(-?[\d.]+) LUFS",
        run(
            [
                "ffmpeg",
                "-hide_banner",
                "-nostats",
                "-i",
                a.out,
                "-map",
                "0:a",
                "-af",
                "ebur128",
                "-f",
                "null",
                "-",
            ]
        ),
    )[-1]
    print(
        f"{a.out}: {dur} s, trước chuẩn hóa {m['input_i']} LUFS -> sau {final} LUFS (đích -14)"
    )


if __name__ == "__main__":
    main()
