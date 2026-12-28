package vn.hoicon.sentinel.ui

import org.junit.Test
import kotlin.test.assertEquals

class InteractionMotionTest {
    @Test
    fun enteringAndLeavingUseOppositeDirectionsRegardlessOfDepth(): Unit {
        assertEquals(1, slideDirection(0, 1, enabled = true))
        assertEquals(1, slideDirection(1, 3, enabled = true))
        assertEquals(-1, slideDirection(3, 1, enabled = true))
        assertEquals(-1, slideDirection(1, 0, enabled = true))
    }

    @Test
    fun firstFrameAndUpdatesOnTheSameScreenStayStill(): Unit {
        for (depth in 0..3) assertEquals(0, slideDirection(depth, depth, enabled = true))
    }

    @Test
    fun reducedMotionAndUrgentScreensOverrideBothDirections(): Unit {
        assertEquals(0, slideDirection(0, 2, enabled = false))
        assertEquals(0, slideDirection(2, 0, enabled = false))
    }
}
