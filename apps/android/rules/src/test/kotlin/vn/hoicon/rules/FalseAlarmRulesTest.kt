package vn.hoicon.rules

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertSame
import kotlin.test.assertTrue

/** Rules 0.3.0: fewer false alarms (missed calls, delivery calls, numbers the person knows) without missing a scam. */
class FalseAlarmRulesTest {
    private val second = 1_000L
    private val minute = 60_000L
    private val t0 = 1_760_000_000_000L

    private fun call(talked: Long?, ended: Boolean = true, flagged: Boolean = false, known: Boolean = false, at: Long = t0) = CallSignal(
        phone = HashedPhone("a".repeat(64), "001"), direction = CallDirection.INCOMING, trusted = false, flagged = flagged,
        startedAtMs = at, endedAtMs = if (ended) at + 10 * second + (talked ?: 0L) else null, talkedMs = talked, known = known,
    )

    private fun bankAfter(call: CallSignal) = AppForeground("vn.hoicon.demobank", AppCategory.BANK, (call.endedAtMs ?: call.startedAtMs) + minute)
    private fun level(call: CallSignal) = RiskEngine.evaluate(call, bankAfter(call)).level

    @Test
    fun aMissedCallNeverStopsAnyone() {
        assertEquals(RiskLevel.NONE, level(call(talked = 0)))
        assertEquals(RiskLevel.NONE, level(call(talked = 0, flagged = true)))
        assertEquals(RiskLevel.NONE, level(call(talked = 0, ended = false)), "still ringing")
    }

    @Test
    fun aShortCallThatIsOverOnlyReminds() {
        for (talked in listOf(1L, 10 * second, 30 * second - 1)) {
            val decision = RiskEngine.evaluate(call(talked), bankAfter(call(talked)))
            assertEquals(Decision(RiskLevel.MEDIUM, RuleId.R1), decision)
            assertTrue(decision.remindsUser)
            assertFalse(decision.pausesUser)
        }
    }

    @Test
    fun aShortCallStillGoingOnPauses() = assertEquals(RiskLevel.HIGH, level(call(talked = 5 * second, ended = false)))

    @Test
    fun levelsAtTheEdges() {
        assertEquals(RiskLevel.HIGH, level(call(talked = 30 * second)))
        assertEquals(RiskLevel.HIGH, level(call(talked = 5 * minute)))
        assertEquals(RiskLevel.CRITICAL, level(call(talked = 5 * minute + 1)))
    }

    @Test
    fun aFlaggedNumberIsCriticalHoweverShortOrKnown() {
        assertEquals(RiskLevel.CRITICAL, level(call(talked = second, flagged = true)))
        assertEquals(RiskLevel.CRITICAL, level(call(talked = second, flagged = true, known = true)))
    }

    @Test
    fun anUnknownTalkTimeKeepsTheStricterReading() {
        assertEquals(RiskLevel.HIGH, level(call(talked = null)))
        val long = call(talked = null).copy(endedAtMs = t0 + 6 * minute)
        assertEquals(RiskLevel.CRITICAL, level(long))
    }

    @Test
    fun aKnownNumberOnlyRemindsButRemoteControlStaysCritical() {
        val known = call(talked = 8 * minute, known = true)
        assertEquals(RiskLevel.MEDIUM, level(known))
        val remote = AppForeground("com.anydesk.anydeskandroid", AppCategory.OTHER, known.endedAtMs!! + second)
        assertEquals(RiskLevel.CRITICAL, RiskEngine.evaluate(known, remote).level)
        assertEquals(RiskLevel.NONE, RiskEngine.evaluate(call(talked = 0), remote.copy(atMs = t0 + minute)).level)
    }

    @Test
    fun aMissedCallLeavesNothingBehindButARingingOneStays() {
        val missed = call(talked = 0, flagged = true)
        val next = call(talked = 0, ended = false, known = true, at = t0 + 2 * minute)
        assertSame(next, RiskEngine.mergeCall(missed, next))
        // A second call while the first is still ringing: its flag must survive.
        val ringingUntilNow = missed.copy(endedAtMs = t0 + 2 * minute)
        assertTrue(RiskEngine.mergeCall(ringingUntilNow, next).flagged)
        assertFalse(RiskEngine.missed(missed, missed.endedAtMs!! + RiskEngine.MISSED_SETTLE_MS - 1))
        assertTrue(RiskEngine.missed(missed, missed.endedAtMs + RiskEngine.MISSED_SETTLE_MS))
    }

    @Test
    fun mergingAddsTalkTimeAndNeedsEveryNumberKnown() {
        val open = call(talked = 20 * second, known = true)
        val merged = RiskEngine.mergeCall(open, call(talked = 15 * second, known = false, at = t0 + 2 * minute))
        assertEquals(35 * second, merged.talkedMs)
        assertFalse(merged.known)
        assertEquals(RiskLevel.HIGH, level(merged), "two short calls that add up are not a delivery")
        assertNull(RiskEngine.mergeCall(open, call(talked = null, at = t0 + 2 * minute)).talkedMs)
    }

    @Test
    fun aLaterCallNeverLowersAnAnsweredOne() {
        val talks = listOf(1L, 20 * second, 40 * second, 6 * minute)
        for (a in talks) for (b in listOf(0L, 1L, 40 * second)) for (flagged in listOf(false, true)) for (known in listOf(false, true)) {
            val open = call(a, flagged = flagged)
            val next = call(b, known = known, at = open.endedAtMs!! + minute)
            val merged = RiskEngine.mergeCall(open, next)
            assertTrue(level(merged) >= RiskEngine.evaluate(open, bankAfter(open)).level, "a=$a b=$b flagged=$flagged known=$known")
        }
    }
}
