package vn.hoicon.sentinel.linkguard

import java.net.InetAddress
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.junit.Test

class ReadOnlyPageTest {
    @Test
    fun onlyTextIsRetained(): Unit {
        val markup = """<html><body><h1>Hỏi con</h1><a href="https://abc.invalid">đọc</a>
            <script>alert(1)</script><form>password<input></form><button>OK</button>
            <iframe>iframe</iframe><p hidden>hidden</p><div>trước khi mở</div></body></html>"""
        assertEquals("Hỏi con đọc trước khi mở", ReadOnlyPage.extract(markup))
        assertNull(ReadOnlyPage.extract("<script>alert(1)</script><input>"))
        assertEquals(12000, ReadOnlyPage.extract("a".repeat(15000))?.length)
    }

    @Test
    fun blocksLocalAddressesIncludingIpv6(): Unit {
        for (ip in listOf("127.0.0.1", "10.0.0.1", "192.168.0.1", "172.16.0.1", "169.254.169.254",
            "100.64.0.1", "0.0.0.0", "::1", "fc00::1", "fe80::1", "2001:db8::1", "::ffff:127.0.0.1")) {
            assertFalse(ReadOnlyPage.publicAddress(InetAddress.getByName(ip)))
        }
        assertTrue(ReadOnlyPage.publicAddress(InetAddress.getByName("1.1.1.1")))
        assertTrue(ReadOnlyPage.publicAddress(InetAddress.getByName("2606:4700:4700::1111")))
    }

    @Test
    fun refusesDangerousDestinationsAndDoesNotAttachCredentials(): Unit {
        for (url in listOf("http://abc.invalid", "https://vneid.gov.vn.invalid", "https://abc.invalid/foo.apk",
            "https://abc.invalid:8443", "https://user@abc.invalid", "https://abc.local", "file:///a")) {
            assertNull(ReadOnlyPage.request(url))
        }
        val call = assertNotNull(ReadOnlyPage.request("https://example.org/"))
        assertNull(call.request().header("Cookie"))
        assertNull(call.request().header("Referer"))
        assertEquals("no-store", call.request().header("Cache-Control"))
    }
}
