package vn.safepause.guard

import vn.hoicon.rules.PhoneHasher

/** Nhận xét về số đang gọi tới, trước khi bác nghe máy. Chỉ giữ h1 + 3 số cuối, số thô không ra khỏi [assess]. */
data class CallerView(val h1: String?, val last3: String?, val signs: List<String>, val flagged: Boolean)

object CallerCheck {
    /**
     * [raw]: số từ Telecom (chỉ có khi số KHÔNG nằm trong danh bạ, vì app không giữ vai trò trình quay số).
     * [flagged]: h1 các số bác đã đánh dấu lừa đảo. [spoofed]: nhà mạng báo số không xác thực được (Android 11+).
     */
    fun assess(raw: String?, flagged: Set<String>, spoofed: Boolean = false): CallerView {
        val e164 = raw?.let(PhoneHasher::toE164)
            ?: return CallerView(null, null, listOf("Số ẩn hoặc không hiện số"), flagged = false)
        val h1 = PhoneHasher.h1(e164)
        val isFlagged = h1 in flagged
        val signs = buildList {
            if (isFlagged) add("Bác đã đánh dấu số này là lừa đảo")
            add("Số lạ, không có trong danh bạ")
            if (!e164.startsWith("+84")) add("Số gọi từ nước ngoài")
            if (spoofed) add("Nhà mạng báo số này có thể bị giả mạo")
        }
        return CallerView(h1, e164.takeLast(3), signs, isFlagged)
    }
}
