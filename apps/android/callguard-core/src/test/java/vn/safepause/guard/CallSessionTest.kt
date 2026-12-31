package vn.safepause.guard

import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.junit.Test
import vn.safepause.guard.CallGate.Mode
import vn.safepause.guard.CallGate.Reason
import vn.safepause.guard.CallGate.State

class CallSessionTest {
    @Test
    fun requiresActiveConsentAndSupportsSilentRing(): Unit {
        val gate = CallGate(100)
        assertEquals(State.WAITING, gate.advance(Mode.IDLE, 100, true))
        assertEquals(State.RINGING, gate.advance(Mode.RING, 105, true))
        assertEquals(State.ACTIVE, gate.advance(Mode.PHONE, 120, true))
        assertEquals(State.FINISHED, gate.advance(Mode.PHONE, 121, false))
        assertEquals(Reason.NOT_ALLOWED, gate.reason)
        assertEquals(State.FINISHED, gate.advance(Mode.PHONE, 122, true))

        // Silent phone: AudioManager can jump straight from IDLE/WAITING to PHONE without MODE_RINGTONE.
        val silent = CallGate(0)
        assertEquals(State.ACTIVE, silent.advance(Mode.PHONE, 2, true))
        assertEquals(Reason.NONE, silent.reason)
    }

    @Test
    fun noVoipStaleMissedOrSubsequentCall(): Unit {
        for (mode in listOf(Mode.IDLE, Mode.OTHER)) {
            val gate = CallGate(0)
            gate.advance(Mode.RING, 1, true)
            assertEquals(State.FINISHED, gate.advance(mode, 2, true))
            assertEquals(if (mode == Mode.OTHER) Reason.OTHER_AUDIO else Reason.ENDED, gate.reason)
            assertEquals(State.FINISHED, gate.advance(Mode.PHONE, 3, true))
        }
        val old = CallGate(0)
        old.advance(Mode.RING, 1, true)
        assertEquals(State.FINISHED, old.advance(Mode.PHONE, 90_000, true))
        assertEquals(Reason.EXPIRED, old.reason)
        for (mode in Mode.entries) {
            val gate = CallGate(0)
            gate.advance(Mode.RING, 1, true)
            gate.advance(Mode.PHONE, 2, true)
            assertEquals(State.FINISHED, gate.advance(mode, if (mode == Mode.PHONE) 10_800_000 else 3, true))
        }
    }

    @Test
    fun diagnoseAudioReportsSilentUnclearAndClearSpeech(): Unit {
        assertNull(diagnoseAudio(elapsedMs = 5_000, sentences = 0, peak = 0))
        val silent = diagnoseAudio(elapsedMs = 8_000, sentences = 0, peak = Ears.SILENT_PEAK - 1)
        assertNotNull(silent)
        assertTrue("chặn thu âm" in silent)
        val unclear = diagnoseAudio(elapsedMs = 8_000, sentences = 0, peak = Ears.SILENT_PEAK)
        assertNotNull(unclear)
        assertTrue("loa ngoài" in unclear)
        val clear = diagnoseAudio(elapsedMs = 3_000, sentences = 1, peak = Ears.SILENT_PEAK)
        assertNotNull(clear)
        assertTrue("nghe rõ" in clear)
    }

    @Test
    fun warningCardUsesGuardianActionAsPrimaryAndStopAsSecondary(): Unit {
        val canAlert = warningCard(
            level = Level.HIGH, labels = listOf("Giả danh"), sent = null, sending = false, canSend = true,
            onSend = {}, onDial = {}, onStop = {},
        )
        assertEquals(Tone.HIGH, canAlert.tone)
        assertEquals("Báo người thân", canAlert.primary?.first)
        assertEquals("Dừng nghe", canAlert.secondary?.first)

        val noSession = warningCard(
            level = Level.HIGH, labels = listOf("Giả danh"), sent = null, sending = false, canSend = false,
            onSend = {}, onDial = {}, onStop = {},
        )
        assertEquals("Gọi người thân", noSession.primary?.first)
        assertEquals("Dừng nghe", noSession.secondary?.first)

        val alreadySent = warningCard(
            level = Level.HIGH, labels = listOf("Giả danh"), sent = true, sending = false, canSend = true,
            onSend = {}, onDial = {}, onStop = {},
        )
        assertEquals("Gọi người thân", alreadySent.primary?.first)
        assertEquals("Dừng nghe", alreadySent.secondary?.first)
    }

    @Test
    fun queuedHighWarningKeepsTheDialActionAndDoesNotOfferAnotherSend(): Unit {
        var dialed = false
        val queued = warningCard(
            level = Level.HIGH, labels = listOf("Giả danh"), sent = false, sending = false, canSend = true,
            onSend = { error("already queued") }, onDial = { dialed = true }, onStop = {}, waiting = "Chờ mạng",
        )
        assertEquals(Tone.HIGH, queued.tone)
        assertTrue("Chờ mạng" in queued.lines)
        assertFalse(queued.lines.any { it.contains("Đã báo") || it.contains("Chưa báo được") })
        val action = assertNotNull(queued.primary)
        assertEquals("Gọi người thân", action.first)
        action.second()
        assertTrue(dialed)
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
