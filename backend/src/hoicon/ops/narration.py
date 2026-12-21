"""P2-05. Build offline demo narration from reviewed, static app copy. No device or family data."""

import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from xml.etree import ElementTree

import httpx
import yaml

from hoicon.agents.texts import AI_DISCLOSURE, QUESTIONS, question_for_elder

ROOT = Path(__file__).resolve().parents[4]
ANDROID = ROOT / "apps/android/app/src"
ASSETS = ANDROID / "demo/assets/narration"


def prompts() -> list[str]:
    resources = ElementTree.parse(ANDROID / "main/res/values/strings.xml").getroot()  # noqa: S314 - repo resources
    strings = {s.attrib["name"]: s.text or "" for s in resources.findall("string")}
    lines: list[str] = []
    for array in resources.findall("string-array"):
        if "_speech" in array.attrib["name"]:
            for item in array.findall("item"):
                # Match Android's getStringArray when two screens share a reviewed clip.
                text = item.text or ""
                lines.append(strings[text.removeprefix("@string/")] if text.startswith("@string/") else text)
    lines.append(strings["pause_fallback_speech_extra"])
    for key, value in strings.items():
        if key.startswith("lookup_") and (key.endswith("_action") or key.startswith("lookup_notice_")):
            lines.append(value)
            if key != "lookup_unknown_link_action" and key.endswith("_action"):
                lines.append(strings[key.removesuffix("_action") + "_title"])
    for question in QUESTIONS:
        lines.extend(question_for_elder(question, drill).removeprefix(AI_DISCLOSURE).strip() for drill in (False, True))
    lines.extend(
        strings["drill_" + name]
        for name in (
            "invite_title",
            "invite_body",
            "caller_says",
            "pick",
            "right",
            "wrong",
            "debrief_flags",
            "debrief_family",
            "debrief_speech_end",
            "stopped_title",
            "expired_body",
            "call_body",
            "stopped_body",
        )
    )
    for path in sorted((ROOT / "data/drills").glob("*.yaml")):
        script = yaml.safe_load(path.read_text(encoding="utf-8"))
        for step in script["steps"]:
            lines.append(step["line_vi"])
            for i, choice in enumerate(step["choices"], 1):
                lines.append(strings["drill_option"].replace("%1$d", str(i)).replace("%2$s", choice["label_vi"]))
                lines.append(choice["feedback_vi"])
        lines.extend(script["debrief"]["red_flags_vi"])
        lines.append(script["debrief"]["praise_vi"])
        total = len(script["steps"])
        for n in range(total + 1):
            lines.append(strings["drill_debrief_score"].replace("%1$d", str(n)).replace("%2$d", str(total)))
    lines.extend(["3", "2", "1"])
    if any(not line.strip() or re.search(r"\d{4}|https?://|@|%\d\$|HỏiCon|trợ lý AI", line, re.I) for line in lines):
        raise ValueError("Review the static speech content before synthesis")
    return list(dict.fromkeys(lines))


def clip_name(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest() + ".mp3"


def spoken(text: str) -> str:
    text = text.replace("AI", "ây ai").replace("OTP", "ô tê pê")
    text = text.replace("[DIỄN TẬP]", "Diễn tập.").replace("ĐÂY LÀ DIỄN TẬP", "Đây là diễn tập")
    text = text.replace("90 ngày", "chín mươi ngày").replace("10 phút", "mười phút")
    digits = {"0": "không", "1": "một", "2": "hai", "3": "ba"}
    text = re.sub(r"\b[0-3]\b", lambda m: digits[m.group()], text)
    return text.rstrip(":") + ("" if text.endswith((".", "?", "!")) else ".")


def render(client: httpx.Client, lines: list[str], work: Path) -> None:
    """Request short passages to maintain cadence. Split at the aligned gaps and normalize locally."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("Install FFmpeg before generating speech")
    text = "\n\n".join(spoken(line) for line in lines)
    raw = work / (hashlib.sha256(text.encode()).hexdigest() + ".json")
    if not raw.exists():
        response = client.post(
            "https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL/with-timestamps",
            json={"text": text, "model_id": "eleven_v4", "language_code": "vi"},
        )
        response.raise_for_status()
        raw.write_bytes(response.content)
        print(f"Received {len(lines)} prompts, credits: {response.headers.get('character-cost', '?')}", flush=True)
    source = json.loads(raw.read_bytes())
    alignment = source["alignment"]
    transcript = "".join(alignment["characters"])
    if transcript != text:
        raise ValueError("Unexpected speech alignment")
    audio = base64.b64decode(source["audio_base64"], validate=True)
    ends = alignment["character_end_times_seconds"]
    starts = alignment["character_start_times_seconds"]
    offsets = [0.0]
    for gap in re.finditer(r"\n\n", text):
        offsets.append((ends[gap.start() - 1] + starts[gap.end()]) / 2)
    offsets.append(ends[-1] + 0.18)
    for i, line in enumerate(lines):
        start, end = offsets[i : i + 2]
        if not 0.18 < end - start < 35:
            raise ValueError("Unexpected duration")
        # 16 LUFS below full scale, reserve 2 dB for peaks. Leave system media volume to the listener.
        # Trim only the outer gaps. Keep soft consonants and pauses inside each sentence.
        trim = "silenceremove=start_periods=1:start_duration=0.012:start_threshold=-50dB:start_silence=0.070"
        effects = (
            f"atrim=start={start}:end={end},asetpts=PTS-STARTPTS,{trim},areverse,{trim},areverse,"
            "atempo=0.94,loudnorm=I=-16:TP=-2:LRA=7,aresample=44100"
        )
        result = subprocess.run(  # noqa: S603 - fixed command, no shell
            [
                ffmpeg,
                "-loglevel",
                "error",
                "-i",
                "pipe:0",
                "-af",
                effects,
                "-ac",
                "1",
                "-b:a",
                "80k",
                "-f",
                "mp3",
                "pipe:1",
            ],
            input=audio,
            stdout=subprocess.PIPE,
            check=True,
        )
        if len(result.stdout) < 1800:
            raise ValueError("Empty audio")
        (ASSETS / clip_name(line)).write_bytes(result.stdout)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate", action="store_true", help="Use ElevenLabs credits to generate missing clips")
    parser.add_argument("--single", action="store_true", help="Generate each missing line separately for precise cuts")
    parser.add_argument("--cache", type=Path, help="Private folder for intermediate audio outside the repository")
    args = parser.parse_args()
    lines = prompts()
    missing = [line for line in lines if not (ASSETS / clip_name(line)).is_file()]
    print(f"{len(lines)} prompts, {len(missing)} missing", flush=True)
    if not args.generate or not missing:
        return
    if not args.cache or args.cache.resolve().is_relative_to(ROOT):
        parser.error("Set --cache to a directory outside the repository")
    args.cache.mkdir(parents=True, exist_ok=True, mode=0o700)
    ASSETS.mkdir(parents=True, exist_ok=True)
    with httpx.Client(headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"]}, timeout=110) as client:
        sentences = [line for line in missing if not line.isdigit()]
        batch_size = 1 if args.single else 7
        for offset in range(0, len(sentences), batch_size):
            render(client, sentences[offset : offset + batch_size], args.cache)
        for line in missing:
            if line.isdigit():
                render(client, [line], args.cache)


if __name__ == "__main__":
    main()
