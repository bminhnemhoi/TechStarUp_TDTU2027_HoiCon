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
        assertEquals("2026-12-21c", AlertPurpose.VERSION)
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
    fun oneCallReportsOnceHoweverOftenTheBankIsOpened(): Unit {
        val once = AlertOnce()
        assertTrue(once.claim(alertEpisode("pause:1000", 7), AlertMode.RISK, AlertReason.FINANCIAL, false))
        assertFalse(once.claim(alertEpisode("pause:2000", 7), AlertMode.RISK, AlertReason.FINANCIAL, false))
        // "Có, người gọi bảo chuyển tiền" is news; so is the next call; a pause opened by hand never waits behind an old call.
        assertTrue(once.claim(alertEpisode("question:q", 7), AlertMode.RISK, AlertReason.ANSWER, false))
        assertTrue(once.claim(alertEpisode("pause:3000", 8), AlertMode.RISK, AlertReason.FINANCIAL, false))
        assertTrue(once.claim(alertEpisode("pause:manual:9", 8), AlertMode.OPEN, AlertReason.PAUSE, false))
        assertEquals("pause:1000", alertEpisode("pause:1000", null))
    }

    @Test
    fun voiceUsesOneEpisodeAndSharesOnlyTheRiskMessage(): Unit {
        val once = AlertOnce()
        val call = callEpisode(123)
        assertFalse(once.claim(call, AlertMode.MANUAL, AlertReason.VOICE, false))
        assertTrue(once.claim(call, AlertMode.RISK, AlertReason.VOICE, false))
        assertFalse(once.claim(callEpisode(123), AlertMode.RISK, AlertReason.FINANCIAL, false))
        val first = checkNotNull(once.outcome(call))
        assertTrue(first.complete(true))
        assertFalse(once.claim(call, AlertMode.OPEN, AlertReason.PAUSE, false))
        assertEquals(first, once.outcome(call))
        assertTrue(once.claim(callEpisode(124), AlertMode.RISK, AlertReason.VOICE, false))
        val body = AlertReason.VOICE.body()
        assertEquals("risk", body.getString("auto"))
        assertEquals("Cuộc gọi có dấu hiệu lừa đảo. Hãy gọi lại cho mình ngay nhé.", body.getString("message"))
    }

    @Test
    fun voiceRequiresOptInAndIsClearedOnPairing(): Unit {
        val prefs = FakePrefs()
        val store = TokenStorage(prefs)
        assertFalse(store.voiceAllowed())
        assertTrue(store.allowVoice(true))
        assertTrue(TokenStorage(prefs).voiceAllowed())
        assertTrue(store.markCaller("fixture-hash"))
        assertEquals(setOf("fixture-hash"), TokenStorage(prefs).markedCallers())
        assertTrue(store.allowVoice(false))
        assertFalse(store.voiceAllowed())
        assertTrue(store.allowVoice(true))
        assertTrue(store.save(DeviceSession("d", "f", "m", "name", "a", "r")))
        assertFalse(store.voiceAllowed())
        assertTrue(store.markedCallers().isEmpty())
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

    @Test
    fun offlineManualAndFinancialTriggerShareOneClaim(): Unit {
        val attempts = AlertOnce()
        val call = callEpisode(101)
        var jobs = 0
        assertTrue(attempts.queueManual(call, false) {
            assertFalse(attempts.claim(call, AlertMode.RISK, AlertReason.FINANCIAL, false))
            jobs++
            true
        })
        assertFalse(attempts.claim(alertEpisode("pause:500", 101), AlertMode.RISK, AlertReason.FINANCIAL, false))
        assertFalse(attempts.queueManual(call, false) {
            jobs++
            true
        })
        assertTrue(attempts.outcome(call)?.isCompleted == true)
        assertEquals(1, jobs)
        val other = callEpisode(102)
        assertTrue(attempts.claim(other, AlertMode.RISK, AlertReason.FINANCIAL, false))
        assertFalse(attempts.queueManual(other, false) { error("already posted") })
    }

    @Test
    fun refusedQueueDoesNotSuppressALaterWarning(): Unit {
        val attempts = AlertOnce()
        val call = callEpisode(103)
        assertFalse(attempts.queueManual(call, true) { error("drill") })
        assertFalse(attempts.queueManual(call, false) { false })
        assertTrue(attempts.claim(call, AlertMode.RISK, AlertReason.FINANCIAL, false))
    }

    @Test
    fun manualVoiceAlertClaimsEpisodeToPreventDuplicateAutoAlerts(): Unit {
        val once = AlertOnce()
        val call = callEpisode(500)
        // Manual tap works even in MANUAL mode and claims the episode.
        assertTrue(once.claim(call, AlertMode.MANUAL, AlertReason.VOICE, drill = false, manual = true))
        // Subsequent automatic or manual triggers for the same call cannot send a second alert.
        assertFalse(once.claim(call, AlertMode.OPEN, AlertReason.VOICE, drill = false, manual = false))
        assertFalse(once.claim(call, AlertMode.OPEN, AlertReason.FINANCIAL, drill = false, manual = false))
        assertFalse(once.claim(call, AlertMode.MANUAL, AlertReason.VOICE, drill = false, manual = true))
        // Conversely, an automatic claim prevents a duplicate manual claim on the same call.
        val call2 = callEpisode(501)
        assertTrue(once.claim(call2, AlertMode.RISK, AlertReason.FINANCIAL, drill = false, manual = false))
        assertFalse(once.claim(call2, AlertMode.RISK, AlertReason.VOICE, drill = false, manual = true))
    }

    @Test
    fun upgradeFromOlderConsentVersionFlagsReconfirmUntilSaved(): Unit {
        assertFalse(AlertMode.needsReconfirm(AlertMode.MANUAL.level, "2026-12-21b"))
        assertTrue(AlertMode.needsReconfirm(AlertMode.RISK.level, "2026-12-21b"))
        assertTrue(AlertMode.needsReconfirm(AlertMode.OPEN.level, "2026-12-21b"))
        assertFalse(AlertMode.needsReconfirm(AlertMode.RISK.level, AlertPurpose.VERSION))

        val prefs = FakePrefs()
        prefs.edit()
            .putString("sp_alert_session", "fixture")
            .putInt("sp_alert_mode", AlertMode.RISK.level)
            .putString("sp_alert_version", "2026-12-21b")
            .apply()
        val store = TokenStorage(prefs)
        assertEquals(AlertMode.MANUAL, store.alertMode())
        assertTrue(store.alertReconfirmNeeded())
        assertTrue(store.saveAlerts("fixture", AlertMode.RISK))
        assertEquals(AlertMode.RISK, store.alertMode())
        assertFalse(store.alertReconfirmNeeded())
    }
}
