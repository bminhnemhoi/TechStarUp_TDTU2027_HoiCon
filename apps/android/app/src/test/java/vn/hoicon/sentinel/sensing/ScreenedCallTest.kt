package vn.hoicon.sentinel.sensing

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.hoicon.rules.CallDirection
import vn.hoicon.rules.CallSignal
import vn.hoicon.rules.HashedPhone
import vn.hoicon.rules.RiskEngine

class ScreenedCallTest {
    private fun call(h: Char, flagged: Boolean, at: Long, endedAt: Long? = null, talkedMs: Long = 0L) = CallSignal(
        phone = HashedPhone(h.toString().repeat(64), "317"), direction = CallDirection.INCOMING, trusted = false,
        flagged = flagged, startedAtMs = at, endedAtMs = endedAt, talkedMs = talkedMs,
    )

    private fun after(open: CallSignal?, next: CallSignal) =
        ScreenedCall.from(RiskEngine.mergeCall(open, next), -1, next.startedAtMs, latestFlagged = next.flagged)

    @Test
    fun aStrangerAfterAFlaggedCallerIsNotNamedAScamButTheWindowStaysFlagged() {
        val stored = after(call('a', flagged = true, at = 1_000, endedAt = 61_000, talkedMs = 60_000), call('b', flagged = false, at = 70_000))
        assertTrue("SEC-6: the risk never goes down", stored.flagged)
        assertFalse("the notification names the number calling now", stored.latestFlagged)
    }

    @Test
    fun aFlaggedCallerIsNamedAlsoAfterAnOrdinaryStranger() {
        val stored = after(call('b', flagged = false, at = 1_000, endedAt = 61_000, talkedMs = 60_000), call('a', flagged = true, at = 70_000))
        assertTrue(stored.flagged)
        assertTrue(stored.latestFlagged)
    }
}
