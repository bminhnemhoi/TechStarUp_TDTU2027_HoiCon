package vn.safepause.guard

import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.junit.Test
import vn.hoicon.rules.PhoneHasher

class SpotterTest {
    private fun phrases(text: String) = Spotter.hits(text).map { it.phrase }.toSet()

    @Test
    fun `demo phrase from the booth is a high-risk call`() {
        val hits = Spotter.hits("alo tôi là cảnh sát an ninh mạng gọi cho bác")
        assertEquals(setOf("cảnh sát an ninh", "an ninh mạng"), hits.map { it.phrase }.toSet())
        assertEquals(Level.HIGH, Spotter.level(hits))
    }

    @Test
    fun `what Vosk actually heard in the TTS bench still counts`() {
        // bench grammar output with low-confidence words replaced by "zz" (Ears.confident)
        assertEquals(setOf("cảnh sát an ninh"), phrases("zz ô tê mật cảnh sát an ninh mật khoản zz xác minh zz"))
        assertEquals(setOf("chuyển tiền", "tài khoản an toàn"), phrases("tài khoản của bác liên quan điểm đường suy giữa miền bắc phải chuyển tiền vào tài khoản an toàn"))
    }

    @Test
    fun `tones and case do not matter, word boundaries do`() {
        assertEquals(setOf("công an"), phrases("CONG AN quận"))
        assertEquals(setOf("chuyển khoản"), phrases("bác chuyen khoan giúp"))
        assertTrue(phrases("công anh ấy về rồi").isEmpty()) // "công anh" không phải "công an"
        assertTrue(phrases("cong zz an").isEmpty()) // từ kém tin cậy ở giữa cắt cụm
    }

    @Test
    fun `longer phrase wins over the short one inside it`() {
        assertEquals(setOf("mã otp"), phrases("đọc mã OTP cho tôi"))
        assertEquals(setOf("giữ bí mật", "bí mật điều tra"), phrases("giữ bí mật điều tra")) // chồng nhau, không cụm nào chứa cụm kia
    }

    @Test
    fun `levels`() {
        assertEquals(Level.NONE, Spotter.level(Spotter.hits("mẹ ơi tối nay con về ăn cơm")))
        assertEquals(Level.WATCH, Spotter.level(Spotter.hits("tôi gọi từ công an phường")))
        assertEquals(Level.HIGH, Spotter.level(Spotter.hits("công an phường đây, bác chuyển khoản tiền phạt")))
        assertEquals(Level.HIGH, Spotter.level(Spotter.hits("bác có lệnh bắt")))
        // chỉ bộ grammar nghe được (bench: "con về ăn cơm" ⇒ "công an", "truy nã"): im lặng, trừ cụm đặc trưng
        assertEquals(Level.NONE, Spotter.level(Spotter.hits("công an zz truy nã", sure = false)))
        assertEquals(Level.HIGH, Spotter.level(Spotter.hits("công an zz", sure = false) + Spotter.hits("chuyển tiền đi")))
        assertEquals(Level.HIGH, Spotter.level(Spotter.hits("cảnh sát an ninh zz", sure = false)))
    }

    @Test
    fun `everyday sentences from the bench trigger nothing`() {
        listOf(
            "lệ tươi vui này còn về ăn cơm mẹ nấu canh chua nhé",
            "còn với được tăng lương công việc ở công ty sau này cũng lắm mẹ",
            "bác sĩ hiện tình sau tại hcm bà nhớ minh xù khám bệnh theo",
        ).forEach { assertTrue(Spotter.hits(it).isEmpty(), it) }
    }

    @Test
    fun `confident keeps only sure words`() {
        val json = """{"result":[{"word":"cảnh","conf":1.0},{"word":"sát","conf":0.42},{"word":"công","conf":0.95},{"word":"an","conf":0.81}]}"""
        assertEquals("cảnh zz công an", Ears.confident(json))
        assertEquals("", Ears.confident("không phải json"))
    }

    @Test
    fun `caller view keeps only hash and last three digits`() {
        val fake = "0900000123" // số hư cấu (luật 2)
        val h1 = requireNotNull(PhoneHasher.hash(fake)).h1
        val seen = CallerCheck.assess(fake, flagged = setOf(h1))
        assertEquals("123", seen.last3)
        assertEquals(h1, seen.h1)
        assertTrue(seen.flagged)
        assertEquals("Bác đã đánh dấu số này là lừa đảo", seen.signs.first())
        assertFalse(seen.toString().contains("0900000"))

        val foreign = CallerCheck.assess("+85500000123", emptySet(), spoofed = true)
        assertTrue("Số gọi từ nước ngoài" in foreign.signs && "Nhà mạng báo số này có thể bị giả mạo" in foreign.signs)
        val hidden = CallerCheck.assess(null, emptySet())
        assertNull(hidden.last3)
        assertEquals(listOf("Số ẩn hoặc không hiện số"), hidden.signs)
    }
}
