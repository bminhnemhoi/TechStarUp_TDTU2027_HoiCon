package vn.hoicon.sentinel.pause

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class RecordedSpeechTest {
    private val warning = "Bác ơi, khoan chuyển tiền đã."
    private val clip = "93fe56b7f60bf040658a112094b42497ac45e34c31a8eaeb2842b0ce31c9a0a3.mp3"

    @Test
    fun removesServerIntroAndKeepsDrillWarningAndButtonName(): Unit {
        val intro = "Đây là trợ lý AI SafePause."
        val drill = "[DIỄN TẬP] Bác bấm nút Hỏi con."
        assertEquals(drill, directPrompt("$intro $drill"))
        assertEquals(drill, directPrompt("Đây là trợ lý AI SafePause. $drill"))
        assertEquals("", directPrompt(intro))
        assertEquals(warning, directPrompt(warning))
        assertEquals(drill, directPrompt("Đây là trợ lý AI HỏiCon. $drill"))
    }

    @Test
    fun resolvesVietnameseUtf8AndPreservesRepeats(): Unit {
        assertEquals(listOf(clip, clip), narrationClips(listOf(warning, warning), setOf(clip)))
    }

    @Test
    fun changedSentenceFallsBackForTheWholeMessage(): Unit {
        assertNull(narrationClips(listOf(warning, warning.dropLast(1)), setOf(clip)))
        assertNull(narrationClips(listOf(warning), emptySet()))
        assertNull(narrationClips(emptyList(), setOf(clip)))
    }
}
