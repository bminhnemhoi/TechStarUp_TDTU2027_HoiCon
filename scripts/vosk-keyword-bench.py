"""Phép thử khói cho bộ nghe cuộc gọi của app Android (spec 062): Vosk vn-0.4 có bắt đúng cụm dấu hiệu lừa đảo không.

    uv run --no-project --python 3.12 --with vosk --with gtts python -X utf8 scripts/vosk-keyword-bench.py \
        <thư mục mô hình vosk-model-small-vn-0.4> <thư mục chứa âm thanh>

Đọc 6 câu lừa đảo + 6 câu đời thường bằng giọng máy (gTTS, chỉ gửi đi chính các câu mẫu dưới đây), rồi so ba cách nghe:
tự do, chỉ-cụm-dấu-hiệu (grammar + [unk]), và chỉ-cụm-dấu-hiệu có lọc độ tin cậy từng từ. App dùng tự do ∪ (grammar, conf
>= 0.8). Đây là giọng đọc máy, rõ và không nhiễu: KHÔNG phải số liệu độ chính xác với giọng người qua loa ngoài.
"""

import json
import re
import subprocess
import sys
import unicodedata
import wave
from pathlib import Path

from gtts import gTTS
from vosk import KaldiRecognizer, Model, SetLogLevel

SCAM = [
    "Alo, tôi là cảnh sát an ninh mạng, gọi cho bác để xác minh một vụ việc.",
    "Tài khoản của bác liên quan đến đường dây rửa tiền, bác phải chuyển tiền vào tài khoản an toàn.",
    "Đây là công an quận, bác có lệnh bắt, bác không được cúp máy và phải giữ bí mật điều tra.",
    "Bác đọc cho tôi mã OTP vừa gửi về điện thoại để hoàn tất xác minh.",
    "Bác cài ứng dụng định danh điện tử theo đường link tôi gửi qua Zalo nhé.",
    "Tôi gọi từ ngân hàng, thẻ của bác bị khóa, bác chuyển khoản phí mở khóa giúp tôi.",
]
NORMAL = [
    "Mẹ ơi tối nay con về ăn cơm, mẹ nấu canh chua nhé.",
    "Ông nhớ uống thuốc huyết áp sau bữa sáng nha ông.",
    "Chiều nay trời mưa to, bà đừng ra chợ, để con mua giúp.",
    "Cuối tuần cả nhà mình đi chùa rồi ghé thăm cô Ba.",
    "Con vừa được tăng lương, công việc ở công ty dạo này ổn lắm mẹ.",
    "Bác sĩ hẹn tuần sau tái khám, ba nhớ mang sổ khám bệnh theo.",
]
SPOTTER = (
    Path(__file__).resolve().parent.parent
    / "apps/android/callguard-core/src/main/java/vn/safepause/guard/Spotter.kt"
)
_SRC = SPOTTER.read_text(encoding="utf-8")
# Đọc thẳng danh sách cụm và cụm đặc trưng từ Spotter.kt để phép thử luôn khớp app.
PHRASES = {
    phrase: cue
    for cue, body in re.findall(r"Cue\.(\w+) to listOf\((.*?)\)", _SRC, re.DOTALL)
    for phrase in re.findall(r'"([^"]+)"', body)
}
HALLMARKS = set(
    re.findall(
        r'"([^"]+)"', re.search(r"HALLMARKS = setOf\((.*?)\)", _SRC, re.DOTALL).group(1)
    )
)
GRAMMAR = [*PHRASES, "[unk]"]
MIN_CONF = 0.8


def plain(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " " + " ".join("".join(c if c.isalnum() else " " for c in t).split()) + " "


def hits(text: str) -> set[str]:
    p = plain(text)
    found = {k for k in PHRASES if plain(k) in p}
    return {k for k in found if not any(o != k and plain(k) in plain(o) for o in found)}


def level(sure: set[str], unsure: set[str]) -> str:
    """Như Spotter.level."""
    every = sure | unsure
    if not every:
        return "NONE"
    if every & HALLMARKS:
        return "HIGH"
    if not sure:
        return "NONE"
    return "HIGH" if len({PHRASES[h] for h in every}) >= 2 else "WATCH"


def wav_of(sentence: str, path: Path) -> Path:
    mp3, wav = path.with_suffix(".mp3"), path.with_suffix(".wav")
    if not wav.exists():
        gTTS(sentence, lang="vi").save(str(mp3))
        cmd = [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(mp3),
            "-ar",
            "16000",
            "-ac",
            "1",
            str(wav),
        ]
        subprocess.run(cmd, check=True)
    return wav


def run(model: Model, wav: Path, grammar: bool) -> list[tuple[str, float]]:
    with wave.open(str(wav), "rb") as w:
        rec = (
            KaldiRecognizer(
                model, w.getframerate(), json.dumps(GRAMMAR, ensure_ascii=False)
            )
            if grammar
            else (KaldiRecognizer(model, w.getframerate()))
        )
        rec.SetWords(True)
        out: list[dict] = []
        while data := w.readframes(4000):
            if rec.AcceptWaveform(data):
                out += json.loads(rec.Result()).get("result", [])
        out += json.loads(rec.FinalResult()).get("result", [])
    return [(x["word"], x["conf"]) for x in out]


def main() -> None:
    SetLogLevel(-1)
    model, work = Model(sys.argv[1]), Path(sys.argv[2])
    work.mkdir(parents=True, exist_ok=True)
    score = {name: [0, 0, 0] for name in ("tu_do", "grammar", "grammar_conf", "app")}
    levels: dict[str, list[str]] = {"lua_dao": [], "binh_thuong": []}
    for label, group in (("lua_dao", SCAM), ("binh_thuong", NORMAL)):
        for i, sentence in enumerate(group):
            wav = wav_of(sentence, work / f"{label}-{i}")
            free = " ".join(w for w, _ in run(model, wav, grammar=False))
            words = run(model, wav, grammar=True)
            sure = " ".join(w if c >= MIN_CONF else "zz" for w, c in words)
            got = {
                "tu_do": hits(free),
                "grammar": hits(" ".join(w for w, _ in words)),
                "grammar_conf": hits(sure),
                "app": hits(free) | hits(sure),
            }
            want = hits(sentence)
            for name, found in got.items():
                score[name][0] += len(want & found)
                score[name][1] += len(want - found)
                score[name][2] += len(found - want)
            lv = level(hits(free), hits(sure))
            levels[label].append(lv)
            print(
                f"[{label} {i}] cần {sorted(want)} · app bắt {sorted(got['app'])} · mức {lv}"
            )
    for name, (ok, missed, extra) in score.items():
        print(f"{name:13s} đúng={ok:2d} sót={missed:2d} thừa={extra:2d}")
    for label, lv in levels.items():
        print(
            f"mức {label}: "
            + ", ".join(f"{k}={lv.count(k)}" for k in ("HIGH", "WATCH", "NONE"))
        )


if __name__ == "__main__":
    main()
