package vn.hoicon.sentinel.intervention

import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Test
import vn.hoicon.sentinel.data.FakePrefs
import vn.hoicon.sentinel.data.local.DeviceSession
import vn.hoicon.sentinel.data.local.TokenStorage

class AlertPolicyTest {
    @Test
    fun offlineRestrictionSurvivesRestartAndPairingClearsTheAccount(): Unit {
        val prefs = FakePrefs()
        val store = TokenStorage(prefs)
        assertEquals(AlertMode.MANUAL, store.alertMode())
        assertTrue(store.saveAlerts("fixture", AlertMode.OPEN))
        store.guardianAlertsOff = true
        store.guardianAlertsOff = false
        assertEquals(AlertMode.MANUAL, store.alertMode())
        assertTrue(store.saveAlerts("fixture", AlertMode.MANUAL, pending = true))
        assertTrue(TokenStorage(prefs).alertUpdatePending())
        assertTrue(store.save(DeviceSession("d", "f", "m", "name", "a", "r")))
        assertFalse(store.alertUpdatePending())
        assertEquals(null, store.alertSession())
        assertEquals(AlertMode.MANUAL, store.alertMode())
    }

    @Test
    fun manualByDefaultAndAfterConsentVersionChange(): Unit {
        for (level in 0..2) assertEquals(AlertMode.MANUAL, AlertMode.local(level, "old"))
        assertEquals(AlertMode.MANUAL, AlertMode.local(2, null))
        assertEquals(AlertMode.MANUAL, AlertMode.local(9, AlertPurpose.VERSION))
        assertEquals(AlertMode.MANUAL, AlertMode.fromMe(JSONObject()))
        assertEquals(AlertMode.MANUAL, AlertMode.fromMe(JSONObject("""{"consents":{"alert_open":true}}""")))
        for (reason in AlertReason.entries) assertFalse(AlertOnce().claim("call", AlertMode.MANUAL, reason, false))
    }

    @Test
    fun v2ConsentUsesBothBooleansAndOnlyTwoPurposes(): Unit {
        assertEquals("2026-12-21b", AlertPurpose.VERSION)
        for (mode in AlertMode.entries) {
            assertEquals(mode, AlertMode.local(mode.level, AlertPurpose.VERSION))
            val patch = mode.patch()
            val choices = patch.getJSONObject("consents")
            assertEquals(2, choices.length())
            assertEquals(mode.level >= 1, choices.getBoolean("alert_risk"))
            assertEquals(mode.level == 2, choices.getBoolean("alert_open"))
            assertEquals(mode, AlertMode.fromMe(patch))
        }
    }

    @Test
    fun riskWaitsForYesOrFinancialTriggerAndOpenDoesNotDuplicate(): Unit {
        val policy = AlertOnce()
        assertFalse(policy.claim("a", AlertMode.RISK, AlertReason.PAUSE, false))
        assertTrue(policy.claim("a", AlertMode.RISK, AlertReason.ANSWER, false))
        assertFalse(policy.claim("a", AlertMode.RISK, AlertReason.ANSWER, false))
        assertTrue(policy.claim("b", AlertMode.RISK, AlertReason.FINANCIAL, false))
        assertTrue(policy.claim("c", AlertMode.OPEN, AlertReason.PAUSE, false))
        assertFalse(policy.claim("c", AlertMode.OPEN, AlertReason.ANSWER, false))
        assertTrue(policy.claim("d", AlertMode.OPEN, AlertReason.FINANCIAL, false))
        assertFalse(policy.claim("d", AlertMode.OPEN, AlertReason.PAUSE, false))
        for (reason in AlertReason.entries) assertFalse(policy.claim("practice", AlertMode.OPEN, reason, true))
    }

    @Test
    fun automaticRequestsNeverFallBackToManual(): Unit {
        for (reason in AlertReason.entries) {
            val payload = reason.body()
            assertEquals(setOf("auto", "kind", "message"), payload.keys().asSequence().toSet())
            assertEquals(if (reason == AlertReason.PAUSE) "open" else "risk", payload.getString("auto"))
            assertEquals("pause", payload.getString("kind"))
        }
    }

    @Test
    fun requiresMemberWhoCanReceive(): Unit {
        val members = JSONArray()
        val me = JSONObject().put("circle", JSONObject().put("members", members))
        assertFalse(AlertApi.hasRecipient(JSONObject()))
        assertFalse(AlertApi.hasRecipient(me))
        members.put(JSONObject().put("can_receive", false))
        assertFalse(AlertApi.hasRecipient(me))
        members.put(JSONObject().put("can_receive", true))
        assertTrue(AlertApi.hasRecipient(me))
    }
}
