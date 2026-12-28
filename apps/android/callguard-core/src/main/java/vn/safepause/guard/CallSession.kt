package vn.safepause.guard

/** One incoming, screened, identified number. A missed or interrupted ring is terminal. */
class CallGate(private val screenedMs: Long) {
    enum class State { WAITING, RINGING, ACTIVE, FINISHED }
    enum class Mode { IDLE, RING, PHONE, OTHER }
    enum class Reason { NONE, NOT_ALLOWED, EXPIRED, OTHER_AUDIO, ENDED }

    var state: State = State.WAITING
        private set
    var reason: Reason = Reason.NONE
        private set

    fun advance(mode: Mode, nowMs: Long, allowed: Boolean): State {
        if (state == State.FINISHED) return state
        val expired = nowMs - screenedMs !in 0 until if (state == State.ACTIVE) 10_800_000L else 90_000L
        state = when {
            !allowed -> {
                reason = Reason.NOT_ALLOWED
                State.FINISHED
            }
            expired -> {
                reason = Reason.EXPIRED
                State.FINISHED
            }
            mode == Mode.OTHER -> {
                reason = Reason.OTHER_AUDIO
                State.FINISHED
            }
            state == State.ACTIVE -> if (mode == Mode.PHONE) State.ACTIVE else {
                reason = Reason.ENDED
                State.FINISHED
            }
            mode == Mode.RING -> State.RINGING
            (state == State.RINGING || state == State.WAITING) && mode == Mode.PHONE -> State.ACTIVE
            state == State.WAITING && mode == Mode.IDLE -> State.WAITING
            else -> {
                reason = Reason.ENDED
                State.FINISHED
            }
        }
        return state
    }
}

/** Cập nhật tình trạng nghe để không im lặng khi micro bị chặn hoặc chưa rõ lời. Chỉ đếm, không lưu lời nói. */
fun diagnoseAudio(elapsedMs: Long, sentences: Int, peak: Int): String? = when {
    sentences > 0 -> "Đang nghe rõ lời nói. Chưa thấy dấu hiệu lừa đảo."
    elapsedMs < 8_000L -> null
    peak < Ears.SILENT_PEAK -> "Micro chưa nhận được tiếng nào: máy này có thể đang chặn thu âm trong cuộc gọi."
    else -> "Có tiếng nhưng chưa nghe rõ lời. Bác bật loa ngoài, để điện thoại gần."
}

/** Thẻ cảnh báo trong cuộc gọi: nút chính luôn là báo/gọi người thân, "Dừng nghe" là nút phụ. */
fun warningCard(
    level: Level,
    labels: List<String>,
    sent: Boolean?,
    sending: Boolean,
    canSend: Boolean,
    onSend: () -> Unit,
    onDial: () -> Unit,
    onStop: () -> Unit,
    waiting: String? = null,
): Card {
    val high = level == Level.HIGH
    val status = when {
        sent == true -> "Đã báo người thân."
        waiting != null -> waiting // no network: the message leaves by itself later
        sent == false -> "Chưa báo được. Hãy gọi người thân."
        sending -> "Đang báo người thân…"
        else -> null
    }
    val primary = if (!sending && waiting == null && sent == null && canSend) {
        "Báo người thân" to onSend
    } else {
        "Gọi người thân" to onDial
    }
    return Card(
        if (high) Tone.HIGH else Tone.WATCH,
        if (high) "Hãy cúp máy" else "Hãy cẩn thận",
        labels + listOfNotNull("Đừng chuyển tiền hoặc đọc mã.", status),
        primary = primary,
        secondary = "Dừng nghe" to onStop,
    )
}

/** Only fixed dictionary entries survive recognition. Surface each escalation once. */
class DetectedCues {
    private val hits = linkedMapOf<String, Hit>()
    var level: Level = Level.NONE
        private set
    val labels: List<String> get() = hits.values.sortedByDescending { it.phrase in Spotter.HALLMARKS }
        .map { it.cue.label }.distinct().take(2)

    fun accept(batch: List<Hit>): Boolean {
        for (hit in batch) {
            hits.putIfAbsent(hit.phrase, hit)
        }
        val next = Spotter.level(hits.values)
        if (next <= level) return false
        level = next
        return true
    }
}
