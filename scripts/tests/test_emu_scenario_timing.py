"""Offline checks for the E7 measurement harness. No emulator or phone involved."""

from __future__ import annotations

import importlib.util
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

_SCRIPT = Path(__file__).resolve().parents[1] / "emu-scenario.py"
_SPEC = importlib.util.spec_from_file_location("emu_scenario_timing", _SCRIPT)
assert _SPEC is not None and _SPEC.loader is not None
emu = importlib.util.module_from_spec(_SPEC)
sys.modules[_SPEC.name] = emu
_SPEC.loader.exec_module(emu)


class PauseTimingTest(unittest.TestCase):
    def test_never_selects_phone_or_offline_emulator(self) -> None:
        devices = "List of devices attached\nphone\tdevice\nemulator-5554\toffline\n"
        self.assertIsNone(emu.emulator_serial(devices, None))
        devices += "emulator-5556\tdevice\n"
        self.assertIsNone(emu.emulator_serial(devices, "phone"))
        self.assertEqual(emu.emulator_serial(devices, None), "emulator-5556")
        devices += "emulator-5558\tdevice\n"
        self.assertIsNone(emu.emulator_serial(devices, None))
        self.assertEqual(emu.emulator_serial(devices, "emulator-5558"), "emulator-5558")

    def test_activity_and_fallback_are_distinct_from_frame_commit(self) -> None:
        marks = {
            "app_foreground": 100,
            "pause_resumed": 540,
            "pause_fallback": 2100,
        }
        self.assertEqual(
            emu.pause_milestones(marks),
            "pause_resumed +440 ms · pause_fallback +2000 ms",
        )
        marks["pause_shown"] = 20344
        self.assertIn("pause_shown +20244 ms", emu.pause_milestones(marks))
        self.assertEqual(emu.pause_milestones({}), "")

    def test_recognises_both_alerts_but_not_home(self) -> None:
        self.assertFalse(emu.pause_layout_matches('["Hỏi con", "Cài đặt"]'))
        self.assertFalse(emu.pause_layout_matches("not valid json"))
        for title in (
            "Bác ơi, khoan chuyển tiền đã",
            "Bác ơi, khoan cho người lạ điều khiển điện thoại",
            "Vẫn tiếp tục",
        ):
            self.assertTrue(emu.pause_layout_matches(json.dumps({"text": title})))

    def test_missing_apk_is_not_a_pass(self) -> None:
        with patch.object(emu, "installed", return_value=False):
            self.assertFalse(emu.fake_police(1, "none"))

    def test_modem_probe_does_not_loop(self) -> None:
        with (
            patch.object(emu, "radio_ready", return_value=True),
            patch.object(emu, "modem_rings", return_value=False) as probe,
            patch.object(emu, "installed", return_value=False),
        ):
            emu.ensure_ready()
            probe.assert_called_once()
