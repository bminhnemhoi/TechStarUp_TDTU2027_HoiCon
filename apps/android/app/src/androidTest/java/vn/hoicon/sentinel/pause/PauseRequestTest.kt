package vn.hoicon.sentinel.pause

import android.content.Intent
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import vn.hoicon.rules.AppCategory
import vn.hoicon.rules.RiskLevel
import vn.hoicon.rules.RuleId

@RunWith(AndroidJUnit4::class)
class PauseRequestTest {
    @Test fun manualPauseDoesNotInheritAnOldFinancialEvent(): Unit {
        val bank = PauseRequest(RiskLevel.HIGH, AppCategory.BANK, RuleId.R1, "vn.hoicon.demobank", 20, true, screenedAtMs = 10)
        val intent = bank.putInto(Intent())
        assertEquals(bank, PauseRequest.from(intent))
        val manual = PauseRequest.from(intent.putExtra("manual", true))
        assertEquals(PauseKind.MANUAL, manual.kind)
        assertEquals(RiskLevel.HIGH, manual.level)
        assertNull(manual.eventApp)
        assertNull(manual.ruleId)
        assertEquals(manual, PauseRequest.from(PauseRequest.manual().putInto(Intent())))
    }
}
