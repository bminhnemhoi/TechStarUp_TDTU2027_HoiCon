package vn.hoicon.sentinel.data

import org.junit.Test
import vn.hoicon.sentinel.data.consent.ConsentLedger
import vn.hoicon.sentinel.data.local.DeviceSession
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.intervention.AlertMode
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The app can be used without a family member (on-phone protection only); connecting one later asks for that consent then. */
class LocalOnlySetupTest {
    private val prefs = FakePrefs()
    private val storage = TokenStorage(prefs)
    private val session = DeviceSession("d", "f", "m", "Lan", "access", "refresh")
    private val number = "+12025550123" // fictional (555-01xx)

    @Test
    fun aNewPhoneMustReadTheDisclosureFirst() {
        assertFalse(storage.setupDone())
        assertFalse(storage.setCallback(number))
    }

    @Test
    fun acceptingTheOnPhonePartIsEnoughToUseTheApp() {
        assertTrue(storage.acceptLocalOnly())
        assertTrue(storage.setupDone())
        assertTrue(TokenStorage(prefs).setupDone(), "survives a restart")
        assertTrue(storage.setCallback(number))
        // Nothing about the family was agreed to.
        assertNull(storage.acceptedDisclosureVersion)
        assertTrue(storage.recordedConsents.isEmpty())
    }

    @Test
    fun connectingLaterStillAsksForTheFamilyPart() {
        storage.acceptLocalOnly()
        storage.setCallback(number)
        assertTrue(storage.save(session))
        assertFalse(storage.setupDone(), "the family text has not been accepted yet")
        assertEquals(number, storage.callbackNumber(), "the number chosen before connecting is kept")
        storage.acceptedDisclosureVersion = ConsentLedger.DISCLOSURE_VERSION
        assertTrue(storage.setupDone())
    }

    @Test
    fun decliningTheFamilyPartGoesBackToTheOnPhoneProtection() {
        storage.acceptLocalOnly()
        storage.setCallback(number)
        storage.save(session)
        assertTrue(storage.dropFamily())
        assertNull(storage.load())
        assertTrue(storage.setupDone())
        assertEquals(number, storage.callbackNumber())
    }

    /** One code also brings this phone's own family-alert session (P2-23); reporting still starts switched off. */
    @Test
    fun theAlertSessionComesWithTheCodeAndGoesWithTheFamily() {
        storage.acceptLocalOnly()
        storage.save(session.copy(alertSession = "s".repeat(43)))
        assertEquals("s".repeat(43), storage.alertSession())
        assertEquals(AlertMode.MANUAL, storage.alertMode())
        assertTrue(storage.dropFamily())
        assertNull(storage.alertSession())
        storage.save(session.copy(alertSession = "s".repeat(43)))
        storage.save(session) // paired again with a code that has no web account behind it
        assertNull(storage.alertSession())
    }

    /** "Kết nối lại" must never switch the on-phone protection off, even for a phone that was paired before anything else. */
    @Test
    fun reconnectingKeepsTheOnPhoneProtection() {
        storage.save(session)
        storage.acceptedDisclosureVersion = ConsentLedger.DISCLOSURE_VERSION
        storage.setCallback(number)
        storage.needsRepair = true
        assertTrue(storage.forgetPairing())
        assertNull(storage.load())
        assertFalse(storage.needsRepair)
        assertTrue(storage.setupDone())
        assertEquals(number, storage.callbackNumber())
    }

    @Test
    fun reconnectingInventsNoAcceptance() {
        storage.save(session) // the disclosure was never accepted
        assertFalse(storage.forgetPairing())
        assertFalse(storage.setupDone())
    }

    @Test
    fun aPhoneThatNeverAcceptedAnythingHasNoLocalProtectionToGoBackTo() {
        storage.save(session)
        assertFalse(storage.dropFamily())
        assertEquals(session, storage.load())
    }

    @Test
    fun wipingForgetsTheOnPhoneAcceptanceToo() {
        storage.acceptLocalOnly()
        storage.clear()
        assertFalse(storage.setupDone())
    }
}
