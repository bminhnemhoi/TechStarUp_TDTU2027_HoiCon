package vn.safepause.guard

/** One incoming, screened, identified number. A missed or interrupted ring is terminal. */
class CallGate(private val screenedMs: Long) {
    enum class State { WAITING, RINGING, ACTIVE, FINISHED }
    enum class Mode { IDLE, RING, PHONE, OTHER }

    var state: State = State.WAITING
        private set

    fun advance(mode: Mode, nowMs: Long, allowed: Boolean): State {
        val expired = nowMs - screenedMs !in 0 until if (state == State.ACTIVE) 10_800_000L else 90_000L
        state = when {
            !allowed || expired || state == State.FINISHED || mode == Mode.OTHER -> State.FINISHED
            state == State.ACTIVE -> if (mode == Mode.PHONE) State.ACTIVE else State.FINISHED
            mode == Mode.RING -> State.RINGING
            state == State.RINGING && mode == Mode.PHONE -> State.ACTIVE
            state == State.WAITING && mode == Mode.IDLE -> State.WAITING
            else -> State.FINISHED
        }
        return state
    }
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
            if (hit.sure || hit.phrase !in hits) hits[hit.phrase] = hit
        }
        val next = Spotter.level(hits.values)
        if (next <= level) return false
        level = next
        return true
    }
}
