package vn.hoicon.rules

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class CallSafetyTest {
    @Test fun quickReturnToSameApp(): Unit {
        assertTrue(sameVisit("bank", 1_000, null, "bank", 1_001))
        assertTrue(sameVisit("bank", 1_000, 90_000, "bank", 149_999))
    }

    @Test fun expiredOrInvalidVisit(): Unit {
        assertFalse(sameVisit("bank", 1_000, 90_000, "bank", 150_000))
        assertFalse(sameVisit("bank", 1_000, null, "bank", 71_000))
        assertFalse(sameVisit("bank", 1_000, null, "bank", 900))
        assertFalse(sameVisit(null, 1_000, null, "bank", 2_000))
        assertFalse(sameVisit("", 1_000, null, "", 2_000))
    }

    @Test fun secondFinancialAppNeverInheritsPermission(): Unit {
        assertFalse(sameVisit("bank", 1_000, 1_100, "wallet", 1_200))
    }

    @Test fun oncePerAnsweredIncomingCall(): Unit {
        val pulse = AnswerPulse()
        for (time in listOf(1000L, 9000L)) {
            pulse.arm(time, incoming = true, trusted = false, drill = false)
            assertFalse(pulse.observe(time, true, false))
            assertTrue(pulse.observe(time + 1, false, true))
            assertFalse(pulse.observe(time + 2, false, true))
        }
    }

    @Test fun fastSilentAnswerCanSkipRingtoneMode(): Unit {
        val pulse = AnswerPulse()
        pulse.arm(10, true, false, false)
        assertTrue(pulse.observe(1_510, false, true))
        assertFalse(pulse.observe(1_520, false, true))
        pulse.arm(10_000, true, false, false)
        assertFalse(pulse.observe(16_000, false, true))
    }

    @Test fun noPulseForTrustedDrillOutgoingMissedOrExpiredCalls(): Unit {
        val pulse = AnswerPulse()
        for (i in 0..2) {
            pulse.arm(1, incoming = i != 0, trusted = i == 1, drill = i == 2)
            pulse.observe(2, true, false)
            assertFalse(pulse.observe(3, false, true))
        }
        pulse.arm(1, true, false, false)
        pulse.observe(2, true, false)
        pulse.observe(3, false, false)
        assertFalse(pulse.observe(4, false, true))
        pulse.arm(1, true, false, false)
        pulse.observe(2, true, false)
        assertFalse(pulse.observe(90_001, false, true))
    }
}
