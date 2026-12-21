"""Tổng hợp hiệu ứng âm thanh bằng ffmpeg (lavfi) — không dùng mẫu thu sẵn nào.

python -X utf8 make_sfx.py     # -> sfx/*.wav (48 kHz, mono)
"""

import subprocess
from pathlib import Path

OUT = Path(__file__).parent / "sfx"
P = "2*PI*t"

# tên -> (nguồn lavfi, chuỗi lọc)
SFX = {
    # Điện thoại rung trên mặt bàn: 2 nhịp 0.45 s, ù 155 Hz điều biên 27 Hz + lạch cạch nhẹ
    "vibrate": (
        (
            "aevalsrc='(lt(mod(t,0.75),0.45))*(0.55*sin(155*{P})+0.25*sin(310*{P})+0.12*sin(465*{P}))"
            "*(0.62+0.38*sin(27*{P}))*min(1,mod(t,0.75)*60)*min(1,(0.45-mod(t,0.75))*40):d=1.5:s=48000'"
        ),
        "lowpass=f=900,volume=0.9",
    ),
    # Ping thông báo: hai nốt chuông (E6 -> A6), tắt dần
    "ping": (
        (
            "aevalsrc='0.5*sin(1318.5*{P})*exp(-9*t)+0.2*sin(2637*{P})*exp(-14*t)"
            "+gte(t,0.11)*(0.55*sin(1760*{P})*exp(-6*(t-0.11))+0.18*sin(3520*{P})*exp(-11*(t-0.11))):d=1.2:s=48000'"
        ),
        "afade=t=in:d=0.004,afade=t=out:st=0.9:d=0.3",
    ),
    # Whoosh: hai dải nhiễu (trầm tắt dần, cao nổi lên rồi tắt) tạo cảm giác quét tần số
    "whoosh": (
        (
            "anoisesrc=d=0.7:c=pink:r=48000:a=0.9:seed=7,asplit[a][b];"
            "[a]bandpass=f=500:w=600,volume='1.6*sin(PI*t/0.7)*(1-t/0.7)':eval=frame[lo];"
            "[b]bandpass=f=2600:w=2600,volume='2.2*pow(sin(PI*t/0.7),3)':eval=frame[hi];"
            "[lo][hi]amix=inputs=2:normalize=0"
        ),
        "afade=t=in:d=0.05,afade=t=out:st=0.5:d=0.2",
    ),
    # Nhịp tim trầm: lub-dub, 2 chu kỳ (~66 nhịp/phút)
    "heartbeat": (
        (
            "aevalsrc='0.9*sin(2*PI*(46*mod(t,0.9)+2.2*(1-exp(-28*mod(t,0.9)))))*exp(-16*mod(t,0.9))"
            "+gte(mod(t,0.9),0.26)*0.6*sin(2*PI*(58*(mod(t,0.9)-0.26)+1.6*(1-exp(-30*(mod(t,0.9)-0.26)))))"
            "*exp(-20*(mod(t,0.9)-0.26)):d=1.8:s=48000'"
        ),
        "lowpass=f=160,afade=t=out:st=1.6:d=0.2",
    ),
    # Thump nhấn: sine trượt 150 -> 42 Hz tắt nhanh + tiếng "tặc" ngắn ở đầu
    "thump": (
        (
            "aevalsrc='0.95*sin(2*PI*(42*t+3.6*(1-exp(-30*t))))*exp(-5.5*t)"
            "+0.25*(random(0)*2-1)*exp(-90*t):d=0.9:s=48000'"
        ),
        "lowpass=f=1800,afade=t=in:d=0.002,afade=t=out:st=0.6:d=0.3",
    ),
}

if __name__ == "__main__":
    import re

    OUT.mkdir(exist_ok=True)
    for name, (src, chain) in SFX.items():
        graph = src.replace("{P}", P)
        graph = f"{graph}[x];[x]{chain}" if ";" in graph else f"{graph},{chain}"
        # 2 lượt: đo đỉnh rồi đưa mọi hiệu ứng về đỉnh -3 dBFS, để "gain" trong timeline.json so sánh được với nhau
        probe = subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-nostats",
                "-f",
                "lavfi",
                "-i",
                graph,
                "-af",
                "volumedetect",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
            check=True,
        ).stderr
        peak = float(re.search(r"max_volume: (-?[\d.]+) dB", probe).group(1))
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                graph,
                "-af",
                f"volume={-3 - peak:.1f}dB",
                "-ac",
                "1",
                "-ar",
                "48000",
                "-c:a",
                "pcm_s16le",
                str(OUT / f"{name}.wav"),
            ],
            check=True,
        )
        print(f"ok {name} (đỉnh gốc {peak} dB -> -3 dB)")
