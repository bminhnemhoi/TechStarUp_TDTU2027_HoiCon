"""Check that changes to reviewed app copy do not silently leave recordings stale."""

from pathlib import Path

import pytest

from hoicon.ops.narration import ASSETS, clip_name, prompts, spoken

CLIP_LIST = Path(__file__).with_name("narration-clips.txt")


def test_demo_recordings_cover_static_copy() -> None:
    lines = prompts()
    assert {"Có thể là lừa đảo. Hãy tạm dừng giao dịch.", "3", "2", "1"} <= set(lines)
    assert all("HỏiCon" not in line and "trợ lý AI" not in line for line in lines)
    assert any(line.startswith("[DIỄN TẬP]") for line in lines)
    assert CLIP_LIST.read_text(encoding="utf-8").splitlines() == sorted(clip_name(line) for line in lines)


@pytest.mark.skipif(not ASSETS.exists(), reason="The optional demo MP3 bundle is not distributed with the source")
def test_local_demo_recordings_match_reviewed_clips() -> None:
    clips = {path.name for path in ASSETS.glob("*.mp3")}
    assert clips == set(CLIP_LIST.read_text(encoding="utf-8").splitlines())
    for name in clips:
        audio = (ASSETS / name).read_bytes()
        assert audio.startswith(b"ID3") and len(audio) > 1800, name


def test_pronunciation_does_not_change_display_text() -> None:
    assert spoken("Bác bấm nút Hỏi con.") == "Bác bấm nút Hỏi con."
    assert spoken("Mã OTP") == "Mã ô tê pê."
    assert spoken("3") == "ba."
