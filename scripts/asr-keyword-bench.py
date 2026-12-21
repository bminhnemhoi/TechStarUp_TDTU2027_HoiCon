"""Phép thử cho bộ nghe cuộc gọi của app Android (spec 062): bộ nhận dạng sherpa-onnx + luật Spotter có bắt được cuộc gọi
lừa đảo khi âm thanh đi qua điện thoại bật loa ngoài không.

    uv run --no-project --python 3.12 --with sherpa-onnx --with numpy --with gtts python -X utf8 -I \
        scripts/asr-keyword-bench.py <thư mục mô hình, mặc định apps/android/callguard/model/sherpa/asr> <thư mục âm thanh>

Đọc 6 câu lừa đảo + 6 câu đời thường bằng giọng máy (gTTS, chỉ gửi đi chính các câu mẫu dưới đây), làm méo bằng ffmpeg
(băng hẹp điện thoại 300–3400 Hz / 8 kHz, vang phòng, ồn hồng), rồi đếm mức cảnh báo app đưa ra. Giọng máy rõ, đọc chậm:
KHÔNG phải số liệu độ chính xác với giọng người thật qua loa ngoài.
"""

import re
import subprocess
import sys
import unicodedata
import wave
from pathlib import Path

import numpy as np
import sherpa_onnx
from gtts import gTTS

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
ROOT = Path(__file__).resolve().parent.parent
_SRC = (
    ROOT / "apps/android/callguard-core/src/main/java/vn/safepause/guard/Spotter.kt"
).read_text(encoding="utf-8")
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
HEARD_AS = dict(
    re.findall(
        r'"([^"]+)" to "([^"]+)"',
        re.search(r"HEARD_AS = mapOf\((.*?)\)", _SRC, re.DOTALL).group(1),
    )
)

# Kênh âm thanh: None = bản sạch. Biên độ ồn hồng: loa_vua ~SNR 25 dB, loa_ngoai ~10 dB.
BAND = "highpass=f=300,lowpass=f=3400,aresample=8000,aresample=16000"
CHANNELS = {
    "sach": None,
    "dien_thoai": (BAND, 0),
    "loa_vua": (BAND + ",aecho=0.8:0.5:20:0.2,volume=0.7", 0.008),
    "loa_ngoai": (BAND + ",aecho=0.8:0.6:40|70:0.3|0.2,volume=0.5", 0.03),
}


def plain(text: str) -> str:
    t = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " " + " ".join("".join(c if c.isalnum() else " " for c in t).split()) + " "


def hits(text: str) -> set[str]:
    """Như Spotter.hits."""
    p = plain(text)
    found = {k for k in PHRASES if plain(k) in p}
    return {
        HEARD_AS.get(k, k)
        for k in found
        if not any(o != k and plain(k) in plain(o) for o in found)
    }


def level(found: set[str]) -> str:
    """Như Spotter.level."""
    if not found:
        return "NONE"
    if found & HALLMARKS:
        return "HIGH"
    return "HIGH" if len({PHRASES[h] for h in found}) >= 2 else "WATCH"


def audio(sentence: str, stem: Path, channel: str) -> Path:
    clean = stem.with_suffix(".wav")
    if not clean.exists():
        mp3 = stem.with_suffix(".mp3")
        gTTS(sentence, lang="vi").save(str(mp3))
        subprocess.run(
            [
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
                str(clean),
            ],
            check=True,
        )
    if CHANNELS[channel] is None:
        return clean
    chain, noise = CHANNELS[channel]
    out = stem.with_name(f"{stem.name}-{channel}.wav")
    if not out.exists():
        cmd = ["ffmpeg", "-loglevel", "error", "-y", "-i", str(clean)]
        if noise:
            cmd += [
                "-f",
                "lavfi",
                "-i",
                f"anoisesrc=color=pink:amplitude={noise}:sample_rate=16000",
                "-filter_complex",
                f"[0:a]{chain}[v];[v][1:a]amix=inputs=2:duration=first:normalize=0",
            ]
        else:
            cmd += ["-af", chain]
        subprocess.run([*cmd, "-ar", "16000", "-ac", "1", str(out)], check=True)
    return out


def main() -> None:
    model = (
        Path(sys.argv[1])
        if len(sys.argv) > 2
        else ROOT / "apps/android/callguard/model/sherpa/asr"
    )
    work = Path(sys.argv[-1])
    work.mkdir(parents=True, exist_ok=True)

    def pick(pattern: str) -> str:
        return str(min(model.glob(pattern)))  # tên tệp gốc hoặc tên đã đổi trong app

    rec = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=pick("encoder*.onnx"),
        decoder=pick("decoder*.onnx"),
        joiner=pick("joiner*.onnx"),
        tokens=str(model / "tokens.txt"),
        num_threads=2,
        sample_rate=16000,
        feature_dim=80,
        decoding_method="greedy_search",
    )
    for channel in CHANNELS:
        caught = {"HIGH": 0, "WATCH": 0, "NONE": 0}
        false_alarm = 0
        for label, group in (("LUA_DAO", SCAM), ("BINH_THUONG", NORMAL)):
            for i, sentence in enumerate(group):
                with wave.open(
                    str(audio(sentence, work / f"{label}-{i}", channel)), "rb"
                ) as w:
                    pcm = (
                        np.frombuffer(
                            w.readframes(w.getnframes()), dtype=np.int16
                        ).astype(np.float32)
                        / 32768
                    )
                stream = rec.create_stream()
                stream.accept_waveform(16000, pcm)
                rec.decode_stream(stream)
                text = stream.result.text.lower()
                lv = level(hits(text))
                if label == "LUA_DAO":
                    caught[lv] += 1
                    print(f"  [{channel}] {label}-{i}: {lv}  '{text}'")
                elif lv != "NONE":
                    false_alarm += 1
                    print(f"  [{channel}] {label}-{i}: BÁO NHẦM {lv}  '{text}'")
        print(
            f"== {channel}: lừa đảo HIGH={caught['HIGH']} WATCH={caught['WATCH']} NONE={caught['NONE']} / 6 · báo nhầm {false_alarm}/6"
        )


if __name__ == "__main__":
    main()
