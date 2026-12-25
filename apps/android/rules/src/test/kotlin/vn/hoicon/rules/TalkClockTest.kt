package vn.hoicon.rules

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class TalkClockTest {
    private val t0 = 1_760_000_000_000L

    /** Feeds [phase] every half second for [ms]. */
    private fun TalkClock.hold(phase: CallPhase, fromMs: Long, ms: Long): TalkClock =
        (fromMs..fromMs + ms step 500L).fold(this) { clock, at -> clock.tick(at, phase) }

    private val fresh = TalkClock(activeAtMs = t0)

    @Test
    fun aMissedCallIsZeroTalk() {
        val rang = fresh.hold(CallPhase.RINGING, t0, 20_000).hold(CallPhase.IDLE, t0 + 20_500, 12_000)
        assertEquals(0L, rang.trusted)
    }

    @Test
    fun talkIsCountedFromTheAnswerNotFromTheRing() {
        val talked = fresh.hold(CallPhase.RINGING, t0, 15_000).hold(CallPhase.CONNECTED, t0 + 15_500, 10_000).tick(t0 + 26_000, CallPhase.IDLE)
        assertTrue(talked.trusted!! in 10_000L..11_500L, "${talked.trusted}")
    }

    @Test
    fun aPhoneThatReportsNothingStaysUnknown() = assertNull(fresh.hold(CallPhase.IDLE, t0, 60_000).trusted)

    @Test
    fun aSilentPhoneThatOnlyShowsTheAnswerStillCounts() {
        val talked = fresh.hold(CallPhase.IDLE, t0, 25_000).hold(CallPhase.CONNECTED, t0 + 25_500, 4_000)
        assertTrue(talked.trusted!! in 4_000L..4_600L, "${talked.trusted}")
    }

    @Test
    fun beingStoppedDuringTheCallMakesTheTimeUnknown() {
        val before = fresh.hold(CallPhase.CONNECTED, t0, 8_000)
        assertNull(before.tick(t0 + 5 * 60_000, CallPhase.IDLE).trusted, "it may have lasted minutes")
        assertTrue(before.tick(t0 + 5 * 60_000, CallPhase.CONNECTED).trusted!! >= 4 * 60_000, "still on: it was all talk")
    }

    @Test
    fun aLaterCallWithARelativeIsNotTalkWithTheStranger() {
        val missed = fresh.hold(CallPhase.RINGING, t0, 10_000).tick(t0 + 10_500, CallPhase.IDLE)
        assertEquals(0L, missed.hold(CallPhase.CONNECTED, t0 + 40_000, 120_000).trusted)
    }

    @Test
    fun aFlickerInTheMiddleDoesNotEndALongCall() {
        val long = fresh.hold(CallPhase.CONNECTED, t0, 60_000).tick(t0 + 60_500, CallPhase.IDLE)
        assertTrue(long.hold(CallPhase.CONNECTED, t0 + 80_000, 10_000).trusted!! >= 70_000)
        val short = fresh.hold(CallPhase.CONNECTED, t0, 5_000).tick(t0 + 5_500, CallPhase.IDLE)
        assertTrue(short.hold(CallPhase.CONNECTED, t0 + 7_000, 30_000).trusted!! >= 30_000, "back within the settle time")
    }
}
