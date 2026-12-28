package vn.hoicon.sentinel.sensing

import org.junit.Test
import kotlin.test.assertEquals

class PauseDeadlineTest {
    @Test
    fun preservesDeliveryBudgetEvenOnLateDetection(): Unit {
        assertEquals(1_500L, pauseFallbackDelay(100L, 300L, canOpen = true))
        assertEquals(1_105L, pauseFallbackDelay(100L, 995L, canOpen = true))
        assertEquals(0L, pauseFallbackDelay(100L, 2_700L, canOpen = true))
    }

    @Test
    fun missingOverlayPermissionDoesNotWaitForWatchdog(): Unit {
        assertEquals(0L, pauseFallbackDelay(100L, 200L, canOpen = false))
    }

    @Test
    fun clockSkewDoesNotExtendWatchdog(): Unit {
        assertEquals(1_500L, pauseFallbackDelay(200L, 100L, canOpen = true))
    }
}
