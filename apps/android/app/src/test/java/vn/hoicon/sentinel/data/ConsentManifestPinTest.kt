package vn.hoicon.sentinel.data

import java.io.File
import org.json.JSONObject
import org.junit.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue
import vn.hoicon.sentinel.data.consent.ConsentLedger

/**
 * Spec 011: the words the app shows (res/values/consent_texts.xml) are, line for line, the BEGIN-TEXT block of
 * docs/legal/consent/<purpose>.vi.md, and their SHA-256 is the one in manifest.json. Changing a word anywhere
 * (the .md, the XML, the manifest) without the other two and without bumping its version in ConsentLedger.versionOf turns this red
 * (CLAUDE.md rule 7). The literal pins below make a paired edit of XML + manifest visible too: re-pin them in the same commit.
 */
class ConsentManifestPinTest {
    private val xml = File(assertNotNull(System.getProperty("hoicon.consentXml"))).readText(Charsets.UTF_8)
    private val docs = File(assertNotNull(System.getProperty("hoicon.consentDocs")))
    private val manifest = JSONObject(File(docs, "manifest.json").readText(Charsets.UTF_8)).getJSONArray("purposes")

    private fun unescape(raw: String) = raw.replace("\\\"", "\"").replace("\\'", "'").replace("&amp;", "&")

    private fun appLines(purpose: String): List<String> {
        val block = assertNotNull(
            Regex("""<string-array name="consent_$purpose">(.*?)</string-array>""", RegexOption.DOT_MATCHES_ALL).find(xml),
            "consent_$purpose missing in consent_texts.xml",
        ).groupValues[1]
        return Regex("""<item>(.*?)</item>""").findAll(block).map { unescape(it.groupValues[1]) }.toList()
    }

    private fun docLines(file: String): List<String> {
        val text = File(docs, file).readText(Charsets.UTF_8)
        return text.substringAfter("<!-- BEGIN-TEXT -->").substringBefore("<!-- END-TEXT -->")
            .lines().map { it.trimEnd() }.filter { it.isNotBlank() }
    }

    private val pinned = mapOf(
        "core_protection" to "2eab7670712a987f15df9a4534e47a25e2a17af542f03e3f96517a28feceffb8",
        "call_screening" to "0c184a38559f3ffeb7d82d0b680b3d9ea98b02a66e9800ebf02a82f12203458e",
        "usage_monitoring" to "e13cfb1868a48bc37872ebf39ac60db4e67ad1ec083b0c92301f903fe76f4815",
        "overlay_pause" to "8de1bb05853d6848a369aac10fcdf2cac6592a04b2be2ecbe7606268ad0d4ac8",
        "guardian_alerts" to "a765f91f2b4ab1c3d2b926b9c2818ecb4929e42e8e90d07e42fd902f1985852a",
        "llm_processing" to "c288c951ebe4e8df9cd8942ebe103c3f726200d4d9e2db94a7a85d65e1dbbafb",
        "voice_input" to "f1b3e4725c686b8bf835acf738d8b58c9303a9f1055bd9504da869f7c5ed1052",
        "drills" to "054849a16641b12948b8cf2203f79fc5da601756302bf12f1fd594e91095fbc5",
        "pilot_research" to "c827f0dbf0c5c99456482ad7480e0c1d4be59128301379bdd7379edaab8ed458",
        "lookups" to "6f37e95376c62e937bbb77c5e7b23cc73ecf056a6250a4072ce9527fcc733aef",
    )

    @Test
    fun everyManifestPurposeHasExactlyOneAppTextWithTheManifestWordsVersionAndHash() {
        assertEquals(pinned.keys, (0 until manifest.length()).map { manifest.getJSONObject(it).getString("purpose") }.toSet())
        for (i in 0 until manifest.length()) {
            val entry = manifest.getJSONObject(i)
            val purpose = entry.getString("purpose")
            val app = appLines(purpose)
            assertEquals(docLines(entry.getString("file")), app, "$purpose: app words differ from docs/legal/consent")
            assertEquals(entry.getString("sha256"), ConsentLedger.sha256Hex(app.joinToString("\n")), "$purpose: hash differs from manifest")
            assertEquals(entry.getString("version"), ConsentLedger.versionOf(purpose), "$purpose: manifest version differs from ConsentLedger.versionOf")
            assertEquals(pinned.getValue(purpose), ConsentLedger.sha256Hex(app.joinToString("\n")), "$purpose: re-pin with the version bump")
        }
    }

    @Test
    fun noConsentTextPromisesWhatTheCodeDoesNotDo() {
        // Spec 011 evidence: nothing tells the family that a permission was switched off (heartbeat only counts coverage).
        val everything = pinned.keys.flatMap { appLines(it) }.joinToString("\n")
        for (promise in listOf("quyền nào đang tắt", "quyền bị tắt", "biết quyền")) {
            assertTrue(promise !in everything, "consent text promises '$promise' but no code does that")
        }
    }
}
