package vn.hoicon.sentinel

import org.junit.Assert.assertEquals
import org.junit.Test
import vn.hoicon.sentinel.linkguard.LinkPolicy
import vn.hoicon.sentinel.linkguard.Risk

/** A link typed or scanned without a family member is judged on the phone, with its whole path. */
class LocalLinkTest {
    private fun risk(typed: String) = LinkPolicy.check(LookupModel.fullLink(typed)) { false }.risk

    @Test
    fun `an address typed without a scheme is still judged`() {
        assertEquals(Risk.OFFICIAL, risk(" vietcombank.com.vn "))
        assertEquals(Risk.BLOCK, risk("vietcombank.com.vn.xac-minh.example"))
    }

    @Test
    fun `the path is kept, so an app download is blocked`() {
        assertEquals(Risk.BLOCK, risk("https://example.org/tai/VNeID.apk?ma=1"))
    }

    @Test
    fun `an unknown page is never called safe`() {
        assertEquals(Risk.UNKNOWN, risk("example.org/bai-viet"))
    }
}
