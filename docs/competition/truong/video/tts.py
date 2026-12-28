"""Sinh giọng đọc bằng edge-tts.

  python -X utf8 tts.py              # script.json -> build/vo/<id>.mp3 + build/vo/durations.json
  python -X utf8 tts.py --audition   # 4 mẫu thử giọng -> audition/

script.json: [{"id", "text", "sub"?, "voice", "rate", "pitch"}]; trong text dùng được {name_spoken}, {tagline}... lấy từ brand.json.
             "|" trong text là chỗ ngắt phụ đề (không đọc). "sub" (tùy chọn) là chữ phụ đề khi khác lời đọc, cùng số cụm "|".
durations.json: {id: {"dur": giây tới lúc dứt lời (+0,2), "words": [[giây, "từ"], ...], "key": băm nội dung}} — "words" để khớp hình với lời.
"""

import asyncio
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import edge_tts

HERE = Path(__file__).parent
VO = HERE / "build" / "vo"
AUDITION_TEXT = (
    "Mỗi ngày, hàng chục tỷ đồng của người Việt rơi vào tay kẻ lừa đảo. "
    "Nạn nhân không chỉ là ông bà ta."
)


def probe(path: Path) -> float:
    out = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return round(float(out), 3)


async def say(
    text: str, voice: str, rate: str, pitch: str, out: Path
) -> tuple[list, float]:
    """Ghi mp3, trả về (mốc từng từ [[giây, từ], ...], giây dứt lời)."""
    for attempt in range(3):  # edge-tts hay rớt mạng lẻ tẻ
        try:
            audio, words, end = bytearray(), [], 0.0
            tts = edge_tts.Communicate(
                text, voice, rate=rate, pitch=pitch, boundary="WordBoundary"
            )
            async for chunk in tts.stream():
                if chunk["type"] == "audio":
                    audio += chunk["data"]
                elif chunk["type"] == "WordBoundary":
                    words.append([round(chunk["offset"] / 1e7, 3), chunk["text"]])
                    end = (chunk["offset"] + chunk["duration"]) / 1e7
            if len(audio) < 1000:
                raise RuntimeError("edge-tts không trả về âm thanh")
            out.write_bytes(audio)
            return words, end
        except Exception as e:
            print(
                f"  ! edge-tts lỗi lần {attempt + 1}/3 ({voice}): {type(e).__name__}: {e}",
                file=sys.stderr,
            )
            if attempt == 2:
                raise
            await asyncio.sleep(2 * (attempt + 1))
    return [], 0.0


async def audition() -> None:
    out = HERE / "audition"
    out.mkdir(exist_ok=True)
    for voice in ("vi-VN-HoaiMyNeural", "vi-VN-NamMinhNeural"):
        for rate in ("+0%", "+8%"):
            f = (
                out
                / f"{voice.split('-')[2].removesuffix('Neural')}_{rate.strip('%').replace('+', 'p')}.mp3"
            )
            await say(AUDITION_TEXT, voice, rate, "+0Hz", f)
            print(f"{f.name}: {probe(f)} s")


async def main() -> None:
    VO.mkdir(parents=True, exist_ok=True)
    brand = json.loads((HERE.parent / "brand.json").read_text("utf-8"))
    # Lời đọc không đọc tên tiếng Anh: dùng {name_spoken} (đầu câu: {Name_spoken}); tên thật chỉ hiện ở phụ đề ("sub")
    spoken_name = brand.get("name_spoken", brand["name"])
    brand |= {
        "name_spoken": spoken_name,
        "Name_spoken": spoken_name[:1].upper() + spoken_name[1:],
    }
    dfile = VO / "durations.json"
    old = json.loads(dfile.read_text("utf-8")) if dfile.exists() else {}
    new = {}
    for line in json.loads((HERE / "script.json").read_text("utf-8")):
        text = line["text"].format_map(brand)
        voice, rate, pitch = (
            line.get("voice", "vi-VN-HoaiMyNeural"),
            line.get("rate", "+0%"),
            line.get("pitch", "+0Hz"),
        )
        spoken = " ".join(
            text.replace("|", " ").split()
        )  # "|" chỉ là chỗ ngắt phụ đề, không đọc
        key = hashlib.sha1(f"{spoken}|{voice}|{rate}|{pitch}".encode()).hexdigest()[:12]
        f = VO / f"{line['id']}.mp3"
        prev = old.get(line["id"], {})
        if f.exists() and prev.get("key") == key:  # chỉ sinh lại câu đã đổi
            new[line["id"]] = prev
        else:
            words, end = await say(spoken, voice, rate, pitch, f)
            # mp3 của edge-tts có ~0,8 s im lặng ở đuôi: "dur" lấy theo lúc dứt lời để cảnh không bị hở
            dur = round(min(probe(f), end + 0.2), 3) if end else probe(f)
            new[line["id"]] = {"dur": dur, "words": words, "key": key}
        new[line["id"]]["text"] = text
        new[line["id"]]["sub"] = line.get("sub", line["text"]).format_map(
            brand
        )  # chữ phụ đề (cùng số cụm "|" với text)
        print(f"{line['id']}: {new[line['id']]['dur']} s  {spoken[:70]}")
        dfile.write_text(json.dumps(new, ensure_ascii=False, indent=1), "utf-8")
    print(f"Tổng thời lượng giọng: {sum(v['dur'] for v in new.values()):.1f} s")


if __name__ == "__main__":
    asyncio.run(audition() if "--audition" in sys.argv else main())
