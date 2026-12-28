package vn.safepause.guard

import java.text.Normalizer

/** Nhóm dấu hiệu lừa đảo nghe được trong cuộc gọi (spec 062). Luật tất định trên máy; không LLM, không mạng. */
enum class Cue(val label: String) {
    AUTHORITY("Xưng là công an, cơ quan nhà nước"),
    THREAT("Dọa bắt, dọa điều tra"),
    MONEY("Đòi chuyển tiền, hỏi tài khoản"),
    CODE("Đòi mã OTP, mật khẩu"),
    SECRET("Dặn giữ bí mật, cấm cúp máy"),
    APP("Bảo cài ứng dụng, bấm đường link"),
}

data class Hit(val phrase: String, val cue: Cue)

enum class Level { NONE, WATCH, HIGH }

object Spotter {
    private val PHRASES: Map<Cue, List<String>> = mapOf(
        Cue.AUTHORITY to listOf(
            "công an", "cảnh sát", "cảnh sát an ninh", "an ninh mạng", "bộ công an", "viện kiểm sát", "tòa án", "điều tra viên",
            "cục thuế", "chi cục thuế", "bảo hiểm xã hội", "ngân hàng nhà nước",
        ),
        Cue.THREAT to listOf(
            "lệnh bắt", "bắt giam", "bắt giữ", "truy nã", "rửa tiền", "đường dây", "tội phạm", "vi phạm pháp luật",
            "khởi tố", "phong tỏa", "triệu tập", "điều tra",
        ),
        Cue.MONEY to listOf(
            "chuyển tiền", "chuyển khoản", "tài khoản an toàn", "số tài khoản", "nộp tiền", "tạm giữ tiền",
            "xác minh tài khoản", "kiểm tra tài khoản", "giải ngân", "đặt cọc", "phí mở khóa",
        ),
        Cue.CODE to listOf("mã otp", "otp", "ô tê pê", "ô ti pi", "mã ot", "mã xác nhận", "mã xác thực", "mật khẩu", "mã pin"),
        Cue.SECRET to listOf(
            "giữ bí mật", "bí mật điều tra", "không được nói", "không được cúp máy", "không cúp máy", "đừng cúp máy",
            "đừng nói với", "không cho ai biết",
        ),
        Cue.APP to listOf(
            "cài ứng dụng", "tải ứng dụng", "cài app", "tải app", "đường link", "bấm vào link", "chia sẻ màn hình",
            "định danh điện tử",
        ),
    )

    /** Một cụm này đã đủ để báo người thân: gần như chỉ gặp trong cuộc gọi lừa đảo. */
    val HALLMARKS = setOf(
        "cảnh sát an ninh", "an ninh mạng", "tài khoản an toàn", "lệnh bắt", "rửa tiền", "bí mật điều tra", "không được cúp máy", "mã otp",
        "chia sẻ màn hình", "phí mở khóa",
    )

    /** Bộ nhận dạng chép "OTP" thành "ot": khớp cụm chép sai nhưng hiện cho bác và tính như cụm đúng. */
    private val HEARD_AS = mapOf("mã ot" to "mã otp")

    private val INDEX = PHRASES.flatMap { (cue, list) -> list.map { Triple(plain(it), it, cue) } }

    /** Chữ thường, bỏ dấu (nhận dạng hay sai thanh), chỉ giữ chữ và số, có khoảng trắng hai đầu để khớp trọn từ. */
    fun plain(text: String): String {
        val noMarks = Normalizer.normalize(text.lowercase().replace('đ', 'd'), Normalizer.Form.NFD)
            .filter { Character.getType(it) != Character.NON_SPACING_MARK.toInt() }
        val words = noMarks.map { if (it.isLetterOrDigit()) it else ' ' }.joinToString("").split(' ').filter { it.isNotEmpty() }
        return words.joinToString(" ", prefix = " ", postfix = " ")
    }

    /** Mọi cụm dấu hiệu có trong [text]; cụm dài đã chứa cụm ngắn thì chỉ giữ cụm dài ("mã otp" thay cho "otp"). */
    fun hits(text: String): List<Hit> {
        val p = plain(text)
        val found = INDEX.filter { p.contains(it.first) }
        return found.filter { short -> found.none { long -> long !== short && long.first.contains(short.first) } }
            .map { Hit(HEARD_AS[it.second] ?: it.second, it.third) }.distinct()
    }

    /** HIGH (cảnh báo đỏ, tự báo người thân nếu bác chọn): có cụm đặc trưng, hoặc >= 2 nhóm dấu hiệu. */
    fun level(hits: Collection<Hit>): Level = when {
        hits.isEmpty() -> Level.NONE
        hits.any { it.phrase in HALLMARKS } -> Level.HIGH
        hits.map { it.cue }.toSet().size >= 2 -> Level.HIGH
        else -> Level.WATCH
    }
}
