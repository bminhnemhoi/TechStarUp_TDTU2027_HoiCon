package vn.hoicon.sentinel.data

import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue
import vn.hoicon.sentinel.data.local.DeviceSession
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.rules.PhoneHasher
import vn.hoicon.rules.CallDirection
import vn.hoicon.rules.CallPhase
import vn.hoicon.sentinel.sensing.trustedCallback
import vn.hoicon.sentinel.sensing.Notifications
import vn.hoicon.sentinel.R

class TokenStorageTest {
    private val session = DeviceSession(
        deviceId = "01928374-abcd-7123-89ef-0123456789ab",
        familyId = "01928374-abcd-7123-89ef-0123456789cd",
        memberId = "01928374-abcd-7123-89ef-0123456789ef",
        familyName = "Gia đình Bác Ba",
        accessToken = "sample-device-access-token",
        refreshToken = "sample-device-refresh-token",
    )

    @Test
    fun callbackIsScopedToThePairingAndRejectsInvalidReplacement(): Unit {
        val prefs = FakePrefs()
        val storage = TokenStorage(prefs)
        val sample = "+12025550123"
        val hash = PhoneHasher.h1(sample)
        assertFalse(storage.setCallback(sample))
        assertTrue(storage.save(session))
        assertTrue(storage.setCallback("+1 (202) 555-0123"))
        assertTrue(TokenStorage.isCallback(hash))
        assertFalse(storage.setCallback("*123#"))
        assertFalse(storage.setCallback("tel:+12025550123,9"))
        assertEquals(sample, TokenStorage(prefs).callbackNumber())
        assertTrue(storage.setCallback(null))
        assertFalse(TokenStorage.isCallback(hash))
        assertNull(storage.callbackNumber())
        assertTrue(storage.setCallback(sample))
        storage.save(session.copy(familyId = "other"))
        assertNull(storage.callbackNumber())
        assertFalse(TokenStorage.isCallback(hash))
        storage.setCallback(sample)
        storage.clear()
        assertNull(storage.callbackNumber())
        assertFalse(TokenStorage.isCallback(hash))
    }

    @Test
    fun callbackCannotBypassAnIncomingOrFlaggedCall(): Unit {
        assertTrue(trustedCallback(CallDirection.OUTGOING, flagged = false, selected = true))
        assertFalse(trustedCallback(CallDirection.INCOMING, flagged = false, selected = true))
        assertFalse(trustedCallback(CallDirection.OUTGOING, flagged = true, selected = true))
        assertFalse(trustedCallback(CallDirection.OUTGOING, flagged = false, selected = false))
        assertEquals(R.string.caller_unknown, Notifications.guardTitle(CallPhase.RINGING, flagged = false, known = false))
        assertEquals(R.string.guard_after_title, Notifications.guardTitle(CallPhase.IDLE, flagged = false, known = false))
        assertEquals(R.string.caller_known, Notifications.guardTitle(CallPhase.RINGING, flagged = false, known = true))
        assertEquals(R.string.caller_flagged, Notifications.guardTitle(CallPhase.IDLE, flagged = true, known = true))
        assertEquals(R.string.caller_advice, Notifications.guardText(CallPhase.CONNECTED, flagged = false, seesApps = false))
        assertEquals(R.string.caller_flagged_advice, Notifications.guardText(CallPhase.RINGING, flagged = true, seesApps = true))
        // Without usage access nobody watches after the call: it must not promise that.
        assertEquals(R.string.guard_after_text, Notifications.guardText(CallPhase.IDLE, flagged = false, seesApps = true))
        assertEquals(R.string.guard_after_blind, Notifications.guardText(CallPhase.IDLE, flagged = false, seesApps = false))
    }

    @Test
    fun freshDeviceIsNotPaired() {
        val storage = TokenStorage(FakePrefs())
        assertFalse(storage.hasValidToken())
        assertNull(storage.load())
        assertNull(storage.acceptedDisclosureVersion)
        assertTrue(storage.recordedConsents.isEmpty())
    }

    @Test
    fun savedSessionRoundTrips() {
        val prefs = FakePrefs()
        TokenStorage(prefs).save(session)
        val reopened = TokenStorage(prefs)
        assertTrue(reopened.hasValidToken())
        assertEquals(session, reopened.load())
    }

    @Test
    fun aMissingFieldMeansNotPaired() {
        val prefs = FakePrefs()
        TokenStorage(prefs).save(session)
        prefs.map.remove("refresh_token")
        assertFalse(TokenStorage(prefs).hasValidToken())
        prefs.map["refresh_token"] = "  "
        assertFalse(TokenStorage(prefs).hasValidToken())
    }

    @Test
    fun disclosureVersionAndRecordedPurposesPersistAndClear() {
        val prefs = FakePrefs()
        val storage = TokenStorage(prefs)
        storage.save(session)
        storage.acceptedDisclosureVersion = "v1"
        storage.recordedConsents = setOf("core_protection", "call_screening")
        val reopened = TokenStorage(prefs)
        assertEquals("v1", reopened.acceptedDisclosureVersion)
        assertEquals(setOf("core_protection", "call_screening"), reopened.recordedConsents)
        reopened.clear()
        assertFalse(reopened.hasValidToken())
        assertNull(reopened.acceptedDisclosureVersion)
    }

    @Test
    fun sessionToStringNeverShowsTokens() {
        val text = session.toString()
        assertFalse(text.contains(session.accessToken))
        assertFalse(text.contains(session.refreshToken))
        assertFalse(text.contains(session.familyName))
    }

    @Test
    fun aBrokenKeystoreReadsAsNotPairedInsteadOfCrashing() {
        val storage = TokenStorage(throwingPrefs())
        assertFalse(storage.hasValidToken())
        assertNull(storage.load())
        assertNull(storage.acceptedDisclosureVersion)
        assertTrue(storage.recordedConsents.isEmpty())
        assertFalse(storage.save(session), "a failed write must be reported")
        storage.acceptedDisclosureVersion = "v1"
        storage.recordedConsents = setOf("x")
        storage.clear()
    }

    @Test
    fun storageThatCouldNotBeOpenedStaysUnpaired() {
        val storage = TokenStorage(null)
        assertFalse(storage.save(session))
        assertFalse(storage.hasValidToken())
    }

    @Test
    fun refusedTokenFlagSurvivesUntilANewPairing() {
        val prefs = FakePrefs()
        val storage = TokenStorage(prefs)
        storage.save(session)
        assertFalse(storage.needsRepair)
        storage.needsRepair = true
        assertTrue(TokenStorage(prefs).needsRepair)
        storage.save(session) // paired again
        assertFalse(TokenStorage(prefs).needsRepair)
        storage.needsRepair = true
        storage.clear()
        assertFalse(TokenStorage(prefs).needsRepair)
    }

    @Test
    fun theFlagIsFalseWhenStorageIsBroken() {
        assertFalse(TokenStorage(null).needsRepair)
    }
}
