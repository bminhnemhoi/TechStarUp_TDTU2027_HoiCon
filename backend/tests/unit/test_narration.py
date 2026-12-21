"""Check that changes to reviewed app copy do not silently leave recordings stale."""

from hoicon.ops.narration import ASSETS, clip_name, prompts, spoken


def test_demo_recordings_cover_static_copy() -> None:
    lines = prompts()
    assert {"Bác ơi, khoan chuyển tiền đã.", "3", "2", "1"} <= set(lines)
    assert all("HỏiCon" not in line and "trợ lý AI" not in line for line in lines)
    assert any(line.startswith("[DIỄN TẬP]") for line in lines)
    clips = {path.name for path in ASSETS.glob("*.mp3")}
    assert clips == {clip_name(line) for line in lines}
    for name in clips:
        audio = (ASSETS / name).read_bytes()
        assert audio.startswith(b"ID3") and len(audio) > 1800, name


def test_pronunciation_does_not_change_display_text() -> None:
    assert spoken("Bác bấm nút Hỏi con.") == "Bác bấm nút Hỏi con."
    assert spoken("Mã OTP") == "Mã ô tê pê."
    assert spoken("3") == "ba."
