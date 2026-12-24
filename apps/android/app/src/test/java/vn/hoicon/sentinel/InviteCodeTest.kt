package vn.hoicon.sentinel

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/** "Quét mã" on the pairing step: a QR pairs the phone only when it holds the 6-digit code and nothing else. */
class InviteCodeTest {
    @Test
    fun aSixDigitCodeIsUsed() {
        assertEquals("482915", inviteCode("482915"))
        assertEquals("482915", inviteCode(" 482915\n"))
    }

    @Test
    fun digitsInsideAnythingElseAreNotACode() {
        for (raw in listOf("", "48291", "4829153", "https://example.com/moi/482915", "00020101021238570010A000000727", "482 915", "٤٨٢٩١٥")) {
            assertNull(inviteCode(raw), raw)
        }
    }
}
