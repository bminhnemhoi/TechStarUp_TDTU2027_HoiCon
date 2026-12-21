package vn.safepause.guard

import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import org.junit.Test
import vn.safepause.guard.CallGate.Mode
import vn.safepause.guard.CallGate.State

class CallSessionTest {
    @Test
    fun requiresFreshRingAndActiveConsent(): Unit {
        val gate = CallGate(100)
        assertEquals(State.WAITING, gate.advance(Mode.IDLE, 100, true))
        assertEquals(State.RINGING, gate.advance(Mode.RING, 105, true))
        assertEquals(State.ACTIVE, gate.advance(Mode.PHONE, 120, true))
        assertEquals(State.FINISHED, gate.advance(Mode.PHONE, 121, false))
        assertEquals(State.FINISHED, gate.advance(Mode.PHONE, 122, true))
        assertEquals(State.FINISHED, CallGate(0).advance(Mode.PHONE, 2, true))
    }

    @Test
    fun noVoipStaleMissedOrSubsequentCall(): Unit {
        for (mode in listOf(Mode.IDLE, Mode.OTHER)) {
            val gate = CallGate(0)
            gate.advance(Mode.RING, 1, true)
            assertEquals(State.FINISHED, gate.advance(mode, 2, true))
            assertEquals(State.FINISHED, gate.advance(Mode.PHONE, 3, true))
        }
        val old = CallGate(0)
        old.advance(Mode.RING, 1, true)
        assertEquals(State.FINISHED, old.advance(Mode.PHONE, 90_000, true))
        for (mode in Mode.entries) {
            val gate = CallGate(0)
            gate.advance(Mode.RING, 1, true)
            gate.advance(Mode.PHONE, 2, true)
            assertEquals(State.FINISHED, gate.advance(mode, if (mode == Mode.PHONE) 10_800_000 else 3, true))
        }
    }

    @Test
    fun twoIndependentCuesEscalateOnlyOnce(): Unit {
        val cues = DetectedCues()
        assertTrue(cues.accept(Spotter.hits("công an")))
        assertFalse(cues.accept(Spotter.hits("công an"))) // Cửa sổ kế tiếp trùng lời đã nghe.
        assertEquals(Level.WATCH, cues.level)
        assertTrue(cues.accept(Spotter.hits("chuyển tiền")))
        assertEquals(Level.HIGH, cues.level)
        assertFalse(cues.accept(Spotter.hits("mã OTP")))
        assertTrue(cues.labels.all { label -> Cue.entries.any { it.label == label } })
    }
}
