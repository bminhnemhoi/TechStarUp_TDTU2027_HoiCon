package vn.safepause.guard

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** Luật 6: thẻ đầu tiên của mỗi cuộc gọi mở đầu bằng lời công khai AI. */
class DisclosureTest {
    @Test
    fun firstCardOfACallSaysItIsAnAi() {
        val card = Card(Tone.WATCH, "Số lạ đang gọi …123")
        assertNull(card.header)
        assertEquals(AI_NOTICE, card.disclosed().header)
        assertTrue(AI_NOTICE.startsWith("Đây là trợ lý AI SafePause"))
    }
}
