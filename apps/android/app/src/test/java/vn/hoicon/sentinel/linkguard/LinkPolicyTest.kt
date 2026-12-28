package vn.hoicon.sentinel.linkguard

import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.util.concurrent.TimeUnit
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.junit.Test

class LinkPolicyTest {
    private fun risk(url: String): Risk = LinkPolicy.check(url) { it == "bad.invalid" }.risk

    @Test
    fun onlyExactHomeCanSkipConfirmation(): Unit {
        assertEquals(Risk.OFFICIAL, risk("https://VNEID.gov.vn/"))
        for (url in listOf("https://vneid.gov.vn/?next=abc", "https://vneid.gov.vn/#login",
            "https://vneid.gov.vn/other", "https://portal.vneid.gov.vn/", "https://abc.invalid")) {
            assertEquals(Risk.UNKNOWN, risk(url))
        }
        assertEquals(Risk.CAUTION, risk("http://vneid.gov.vn/"))
        assertEquals(Risk.CAUTION, risk("https://vneid.gov.vn:443/"))
        assertEquals(Risk.BLOCK, LinkPolicy.check("https://vneid.gov.vn/") { true }.risk)
    }

    @Test
    fun reviewedHomepagesDoNotGrantTrustToLinksOrDownloads(): Unit {
        assertEquals(Risk.OFFICIAL, risk("https://cellphones.com.vn/"))
        assertEquals(Risk.OFFICIAL, risk("https://www.thegioididong.com"))
        for (url in listOf("https://cellphones.com.vn/?next=abc", "https://cellphones.com.vn/#login",
            "https://cellphones.com.vn/item", "https://cdn.cellphones.com.vn/", "https://cellphones.com.vn.invalid/")) {
            assertEquals(Risk.UNKNOWN, risk(url))
        }
        assertEquals(Risk.CAUTION, risk("http://cellphones.com.vn/"))
        assertEquals(Risk.BLOCK, risk("https://cellphones.com.vn/app.apk"))
        assertEquals(Risk.BLOCK, LinkPolicy.check("https://cellphones.com.vn/") { true }.risk)
    }

    @Test
    fun noAmbiguousOrNonWebDestinations(): Unit {
        for (url in listOf("", "javascript:alert(1)", "intent://abc", "file:///x", "tel:123",
            "https://vneid.gov.vn@bad.invalid", "https://good.invalid\\@bad.invalid", "https://bad.invalid%2f",
            "https://bad.invalid:65536", "https://bad.invalid:0", "https://127.0.0.1", "https://localhost",
            "https://bad.invalid/\u202Eabc", "https://bad.invalid/\n", "https://bad.invalid/%invalid",
            "https://bad.invalid/" + "x".repeat(2049))) {
            assertEquals(Risk.INVALID, risk(url))
        }
    }

    @Test
    fun downloadsAndListedHostsCannotContinue(): Unit {
        for (url in listOf("https://abc.invalid/file.%61PK", "https://abc.invalid/download?file=x.exe",
            "https://abc.invalid/a.xapk#fragment", "https://abc.invalid/foo%2Eapk?a", "https://BAD.invalid./")) {
            assertEquals(Risk.BLOCK, risk(url))
        }
    }

    @Test
    fun dnsIsMoreConservativeThanLinkInterception(): Unit {
        assertEquals(Risk.BLOCK, risk("https://vneid.gov.vn.invalid/"))
        assertEquals(Risk.CAUTION, risk("https://vn-eid-fake.invalid/"))
        assertTrue(LinkPolicy.blockDomain("vneid.gov.vn.invalid") { false })
        assertFalse(LinkPolicy.blockDomain("vn-eid-fake.invalid") { false })
        assertFalse(LinkPolicy.blockDomain("sub.vneid.gov.vn") { false })
        assertTrue(LinkPolicy.blockDomain("bad.invalid") { it == "bad.invalid" })
    }

    @Test
    fun onlyHostCanReachTheOnDeviceIndex(): Unit {
        val input = "https://abc.invalid/transfer?session=hidden#private"
        val seen = mutableListOf<String>()
        LinkPolicy.check(input) { seen.add(it); false }
        assertEquals(listOf("abc.invalid"), seen)
    }

    @Test
    fun feedExpiresAndRoundTripsWithoutRetainingRawDomains(): Unit {
        val source = (1..1200).joinToString("\n") { "host$it.invalid" }
        val list = assertNotNull(DomainList.parse(source.byteInputStream()))
        val bytes = ByteArrayOutputStream()
        list.write(DataOutputStream(bytes))
        assertFalse("host1.invalid" in bytes.toString("UTF-8"))
        val copy = assertNotNull(DomainList.read(DataInputStream(bytes.toByteArray().inputStream())))
        assertEquals(1200, copy.size)
        assertTrue(copy.contains("host1.invalid"))
        assertFalse(copy.contains("new.invalid"))
        assertFalse(copy.fresh(System.currentTimeMillis() + TimeUnit.HOURS.toMillis(49)))
        assertFalse(copy.fresh(0))
    }

    @Test
    fun refusesTruncatedOrMalformedLists(): Unit {
        assertNull(DomainList.parse("a.invalid".byteInputStream()))
        assertNull(DomainList.parse("a.invalid\n".repeat(2000).byteInputStream()))
        assertNull(DomainList.parse("x".repeat(512).byteInputStream()))
        val source = (1..1200).joinToString("\n") { "host$it.invalid\ninvalid" }
        assertNull(DomainList.parse(source.byteInputStream()))
    }
}
