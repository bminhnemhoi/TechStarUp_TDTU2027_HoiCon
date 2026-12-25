package vn.hoicon.sentinel.pause

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import vn.hoicon.rules.AppCategory
import vn.hoicon.rules.RiskLevel
import vn.hoicon.rules.RuleId

class PauseCardTest {
    private fun pause(level: RiskLevel, rule: RuleId) = PauseRequest(level, AppCategory.BANK, rule, "com.example.bank", 1L, callActive = true)

    @Test
    fun onlyTheOrdinaryBankPauseIsACard() {
        assertTrue(pause(RiskLevel.HIGH, RuleId.R1).asCard)
        assertFalse("flagged number or a long call", pause(RiskLevel.CRITICAL, RuleId.R1).asCard)
        assertFalse("remote control", pause(RiskLevel.CRITICAL, RuleId.R5).asCard)
        assertFalse("asked for help", PauseRequest.manual().asCard)
        assertTrue(PauseRequest.trial().asCard)
    }
}
