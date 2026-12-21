package vn.hoicon.sentinel.ui

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import vn.hoicon.sentinel.ui.theme.HoiConTokens

class LaunchMotionTest {
    @Test
    fun staggerFollowsReadingOrderAndEndsTogetherWithTheClock(): Unit {
        val parts = listOf(LaunchPart.HEADER, LaunchPart.BADGE, LaunchPart.LOOKUP, LaunchPart.ASK)
        assertEquals(LaunchPart.entries.toList(), parts)
        for ((first, next) in parts.zipWithNext()) {
            val nextStart = next.endMs - HoiConTokens.Motion.MediumMs
            assertTrue(first.progress(nextStart.toFloat()) > 0f)
            assertEquals(0f, next.progress(nextStart.toFloat()))
        }
        assertTrue(parts.last().endMs <= HoiConTokens.Motion.MediumMs + HoiConTokens.Motion.ShortMs)
    }

    @Test
    fun progressStaysBoundedAndNeverReverses(): Unit {
        for (part in LaunchPart.entries) {
            val samples = (-1..LaunchPart.ASK.endMs + 1).map { part.progress(it.toFloat()) }
            assertEquals(0f, samples.first())
            assertEquals(1f, samples.last())
            assertTrue(samples.zipWithNext().all { (a, b) -> a <= b })
        }
    }
}
