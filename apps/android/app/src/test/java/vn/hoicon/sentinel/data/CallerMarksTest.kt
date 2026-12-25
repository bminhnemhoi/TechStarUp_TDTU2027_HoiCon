package vn.hoicon.sentinel.data

import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.hoicon.sentinel.data.local.CallerMarks
import vn.hoicon.sentinel.data.local.CallerMarks.Mark
import vn.hoicon.sentinel.data.local.TokenStorage

class CallerMarksTest {
    private val day = 24L * 60 * 60 * 1000
    private val t0 = 1_760_000_000_000L
    private val tokens = TokenStorage(FakePrefs())

    @After fun reset() = CallerMarks.forget()

    @Test
    fun aMarkFollowsTheNumberNotTheCall() {
        tokens.rememberCaller(t0, "aaa"); tokens.rememberCaller(t0 + 1, "aaa"); tokens.rememberCaller(t0 + 2, "bbb")
        assertTrue(CallerMarks.set(tokens, t0, Mark.KNOWN))
        assertTrue(CallerMarks.isKnown("aaa")); assertFalse(CallerMarks.isKnown("bbb"))
        assertEquals(mapOf(t0 to Mark.KNOWN, t0 + 1 to Mark.KNOWN, t0 + 2 to null), CallerMarks.ofHistory(tokens))
    }

    @Test
    fun scamReplacesKnownAndClearRemovesBoth() {
        tokens.rememberCaller(t0, "aaa")
        CallerMarks.set(tokens, t0, Mark.KNOWN)
        CallerMarks.set(tokens, t0, Mark.SCAM)
        assertTrue(CallerMarks.isScam("aaa")); assertFalse(CallerMarks.isKnown("aaa"))
        CallerMarks.set(tokens, t0, null)
        assertFalse(CallerMarks.isScam("aaa")); assertNull(CallerMarks.ofHistory(tokens)[t0])
    }

    @Test
    fun aCallThatIsNotRememberedCannotBeMarked() = assertFalse(CallerMarks.set(tokens, t0, Mark.KNOWN))

    @Test
    fun oldCallsAreForgottenButTheMarkStays() {
        tokens.rememberCaller(t0, "aaa")
        CallerMarks.set(tokens, t0, Mark.SCAM)
        tokens.rememberCaller(t0 + 31 * day, "bbb")
        assertEquals(setOf(t0 + 31 * day), tokens.recentCallers().keys)
        assertTrue(CallerMarks.isScam("aaa"))
    }

    @Test
    fun wipingThePhoneForgetsEveryMark() {
        tokens.rememberCaller(t0, "aaa")
        CallerMarks.set(tokens, t0, Mark.KNOWN)
        tokens.clear()
        assertFalse(CallerMarks.isKnown("aaa")); assertTrue(tokens.recentCallers().isEmpty()); assertTrue(tokens.knownCallers().isEmpty())
    }
}
