package vn.hoicon.sentinel.ui

import java.io.File
import org.junit.Test
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.lookup.LookupOutcome
import vn.hoicon.sentinel.data.remote.LookupAnswer
import vn.hoicon.sentinel.data.remote.LookupKind
import vn.hoicon.sentinel.data.remote.LookupReason
import vn.hoicon.sentinel.data.remote.LookupVerdict
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** E10 (Spec 026 T025): the consent words the ledger hashes must be on the screen, and the AI sentence stays first. */
class LookupDisclosureTest {
    @Test
    fun onlyNonUrgentLinkResultsAnimate(): Unit {
        for (kind in LookupKind.entries) {
            for (verdict in LookupVerdict.entries) {
                val answer = LookupAnswer("id", kind, verdict, 0.9, emptyList(), emptyList(), "", null, false)
                val expected = kind == LookupKind.URL && (verdict == LookupVerdict.SAFE || verdict == LookupVerdict.UNKNOWN)
                assertEquals(expected, animateLinkResult(LookupOutcome.Answer(kind, "subject", answer)), "$kind $verdict")
            }
        }
        assertEquals(false, animateLinkResult(LookupOutcome.Offline(LookupKind.URL, "example.org", possiblyListed = true)))
    }

    @Test
    fun readsVerdictThenAction(): Unit {
        assertEquals(listOf("Link đáng ngờ", "Bác đừng mở link."), lookupSpeech("Link đáng ngờ", "Bác đừng mở link."))
    }

    @Test
    fun shortAdvicePreservesTheNextActionAndDifferencesBetweenRisks(): Unit {
        fun advice(verdict: LookupVerdict, reason: String, kind: LookupKind = LookupKind.URL): Int {
            val answer = LookupAnswer(
                "id", kind, verdict, 0.9, listOf(LookupReason(reason, "text")), emptyList(), "", null, false,
            )
            val outcome = LookupOutcome.Answer(kind, "subject", answer)
            return assertNotNull(LookupLook.of(outcome)).shortAdvice(outcome)
        }
        assertEquals(R.string.lookup_tip_download, advice(LookupVerdict.DANGEROUS, "app_download"))
        assertEquals(R.string.lookup_tip_phishing, advice(LookupVerdict.DANGEROUS, "phishing_url"))
        assertEquals(R.string.lookup_tip_link, advice(LookupVerdict.WARNING, "brand_lookalike"))
        assertEquals(R.string.lookup_tip_stop, advice(LookupVerdict.WARNING, "listed_low", LookupKind.PHONE))
        assertEquals(R.string.lookup_tip_unknown, advice(LookupVerdict.UNKNOWN, "no_signal"))
        assertEquals(R.string.lookup_tip_safe, advice(LookupVerdict.SAFE, "official_home"))
        assertEquals(R.string.lookup_tip_unknown, advice(LookupVerdict.SAFE, "official_home", LookupKind.PHONE))
    }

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
        assertEquals(R.string.lookup_tip_offline, assertNotNull(LookupLook.of(url)).shortAdvice(url))
    }

    @Test
    fun theAiSentenceComesFirstAndTheRestMovesAfterTheAdvice() {
        val (ai, rest) = splitDisclosure("Đây là trợ lý AI SafePause. Kết quả chỉ để tham khảo, không thay cho ý kiến của con cháu.")
        assertEquals("Đây là trợ lý AI SafePause.", ai)
        assertEquals("Kết quả chỉ để tham khảo, không thay cho ý kiến của con cháu.", rest)
    }

    @Test
    fun aSingleSentenceStaysWhole() {
        assertEquals("Đây là trợ lý AI SafePause." to "", splitDisclosure("Đây là trợ lý AI SafePause."))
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
