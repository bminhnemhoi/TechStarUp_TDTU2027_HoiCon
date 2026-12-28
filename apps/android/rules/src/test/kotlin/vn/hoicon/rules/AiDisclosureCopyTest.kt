package vn.hoicon.rules

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * AI disclosure is visible on screens and notifications. Narration opens directly with the message.
 * Reads app sources as text (this module is pure JVM); paths come from Gradle.
 */
class AiDisclosureCopyTest {
    private val selfIntroduction = Regex("SafePause|HỏiCon|trợ lý AI", RegexOption.IGNORE_CASE)

    private fun file(property: String): String {
        val path = assertNotNull(System.getProperty(property), "$property not set by Gradle")
        return File(path).readText(Charsets.UTF_8)
    }

    private val strings by lazy { file("hoicon.appStrings") }

    private fun string(name: String): String {
        val match = Regex("""<string name="$name">([^<]*)</string>""").find(strings)
        return assertNotNull(match, "string $name missing").groupValues[1]
    }

    private fun stringArray(name: String): List<String> {
        val body = Regex("""<string-array name="$name">(.*?)</string-array>""", RegexOption.DOT_MATCHES_ALL)
            .find(strings)
        assertNotNull(body, "string-array $name missing")
        return Regex("""<item>([^<]*)</item>""").findAll(body.groupValues[1]).map {
            val text = it.groupValues[1]
            if (text.startsWith("@string/")) string(text.removePrefix("@string/")) else text
        }.toList()
    }

    @Test
    fun spokenPauseStartsWithWarning(): Unit {
        val speech = stringArray("pause_speech")
        assertTrue(speech.size >= 2, "pause_speech should be one item per sentence")
        val manual = stringArray("pause_speech_manual").single()
        assertEquals(string("lookup_dangerous_action"), manual)
        assertTrue(manual.contains("đừng chuyển tiền") && manual.contains("đừng đọc mã"))
        assertTrue(manual.contains(string("pause_ask_child")))
        assertEquals("Có thể là lừa đảo. Hãy tạm dừng giao dịch.", speech.first())
        assertEquals("Có thể là lừa đảo. Không cho người lạ điều khiển điện thoại.", stringArray("pause_speech_remote").first())
        for (name in listOf("pause_speech_manual", "pause_speech", "pause_speech_remote", "welcome_speech", "disclosure_speech", "lookups_consent_speech", "drills_consent_speech")) {
            assertTrue(stringArray(name).none(selfIntroduction::containsMatchIn), name)
        }
    }

    @Test
    fun shownLabelsDiscloseAiWithoutSelfIntroduction(): Unit {
        for (name in listOf("pause_disclosure", "hello_ai_disclosure", "lookup_ai", "lookup_offline_ai", "e6_ai", "drill_ai")) {
            assertTrue("AI" in string(name) && !selfIntroduction.containsMatchIn(string(name)), "$name = ${string(name)}")
        }
    }

    @Test
    fun everyNotificationHasTheAiSubtext() {
        assertEquals("Trợ lý AI", string("notif_ai_subtext")) // short, or Android cuts the title of the notification
        val source = file("hoicon.appNotifications")
        val builders = Regex("""Notification\.Builder\(""").findAll(source).count()
        val subtexts = Regex("""\.setSubText\(context\.getString\(R\.string\.notif_ai_subtext\)\)""").findAll(source).count()
        assertTrue(builders > 0, "no Notification.Builder found — did the file move?")
        assertEquals(builders, subtexts, "each Notification.Builder needs .setSubText(notif_ai_subtext)")
    }

    @Test
    fun assistantNeverCallsItselfConOrChau() {
        // "con" only ever means the elder's child.
        val forbidden = Regex("""\b(con|cháu) (sẽ|xin|nhắc|đang để ý)\b""", RegexOption.IGNORE_CASE)
        val hits = forbidden.findAll(strings).map { it.value }.toList()
        assertTrue(hits.isEmpty(), "assistant speaking as con/cháu: $hits")
    }
}
