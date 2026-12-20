package vn.hoicon.sentinel.ui

import java.io.File
import org.junit.Test
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.lookup.LookupOutcome
import vn.hoicon.sentinel.data.remote.LookupAnswer
import vn.hoicon.sentinel.data.remote.LookupKind
import vn.hoicon.sentinel.data.remote.LookupVerdict
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** E10 (Spec 026 T025): the consent words the ledger hashes must be on the screen, and the AI sentence stays first. */
class LookupDisclosureTest {
    @Test
    fun anUnknownLinkGetsLinkAdviceAndAnUnknownPhoneGetsPhoneAdvice(): Unit {
        val url = LookupOutcome.Answer(
            LookupKind.URL,
            "example.org",
            LookupAnswer("demo", LookupKind.URL, LookupVerdict.UNKNOWN, 0.0, emptyList(), emptyList(), "", null, true),
        )
        val phone = url.copy(kind = LookupKind.PHONE, subject = "001", answer = url.answer.copy(kind = LookupKind.PHONE))

        assertEquals(R.string.lookup_unknown_link_action, assertNotNull(LookupLook.of(url)).actionFor(url))
        assertEquals(R.string.lookup_unknown_action, assertNotNull(LookupLook.of(phone)).actionFor(phone))
    }

    @Test
    fun aFailedUrlLookupUsesTheServiceUnavailableAdvice(): Unit {
        val url = LookupOutcome.Offline(LookupKind.URL, "example.org", possiblyListed = false)
        assertEquals(R.string.lookup_offline_unknown_action, assertNotNull(LookupLook.of(url)).actionFor(url))
    }

    @Test
    fun theAiSentenceComesFirstAndTheRestMovesAfterTheAdvice() {
        val (ai, rest) = splitDisclosure("Đây là trợ lý AI HỏiCon. Kết quả chỉ để tham khảo, không thay cho ý kiến của con cháu.")
        assertEquals("Đây là trợ lý AI HỏiCon.", ai)
        assertEquals("Kết quả chỉ để tham khảo, không thay cho ý kiến của con cháu.", rest)
    }

    @Test
    fun aSingleSentenceStaysWhole() {
        assertEquals("Đây là trợ lý AI HỏiCon." to "", splitDisclosure("Đây là trợ lý AI HỏiCon."))
        assertEquals("Chưa có dấu chấm" to "", splitDisclosure("Chưa có dấu chấm"))
    }

    /** Found on the AVD: a sentence was hashed into the ledger but never drawn. Now the screen draws the whole text, line for line. */
    @Test
    fun theLookupsConsentScreenDrawsTheWholeHashedText() {
        val main = File(checkNotNull(System.getProperty("hoicon.appStrings"))).parentFile.parentFile.parentFile // src/main
        val screen = File(main, "java/vn/hoicon/sentinel/ui/LookupScreen.kt").readText()
        val consentBody = screen.substringAfter("fun LookupConsentScreen(").substringBefore("fun LookupScreen(")
        assertTrue("rememberConsentParts(ConsentLedger.LOOKUPS)" in consentBody, "the consent screen no longer draws the lookups text")
        assertTrue("ConsentTextBlock(" in consentBody, "paragraphs must be drawn by ConsentTextBlock")
    }
}
