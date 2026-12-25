package vn.hoicon.rules

/** What the phone says about the screened call right now. */
enum class CallPhase { IDLE, RINGING, CONNECTED }

/**
 * Adds up how long the person really talked to the screened caller, from one reading of the call state to the next.
 * Survives a killed process: everything it needs is in this value, which the caller stores.
 *
 * It errs on the strict side. [talkedMs] is null once a reading was missed while a call was on (nobody knows how long
 * it lasted), and [trusted] is null until the phone has shown that it reports this call at all (a silenced phone may
 * not report ringing).
 *
 * @property activeAtMs the last moment the call was seen ringing or connected.
 */
data class TalkClock(
    val talkedMs: Long? = 0L,
    val heard: Boolean = false,
    val phase: CallPhase = CallPhase.IDLE,
    val activeAtMs: Long,
) {
    /** The talk time the rules may rely on; null = unknown. */
    val trusted: Long? get() = if (heard) talkedMs else null

    fun tick(nowMs: Long, reading: CallPhase): TalkClock {
        val gap = (nowMs - activeAtMs).coerceAtLeast(0)
        // This call is over and was short or missed: whatever is on now is another call (for example with a relative,
        // which is never screened) and must not be counted as talk with the stranger.
        val over = heard && phase == CallPhase.IDLE && gap >= RiskEngine.MISSED_SETTLE_MS
        if (over && talkedMs != null && talkedMs < RiskEngine.SHORT_TALK_MS) return this
        return when (reading) {
            CallPhase.CONNECTED -> copy(
                // Between two connected readings all of the time was talk, also across a restart. Never 0 once answered.
                talkedMs = talkedMs?.plus(if (phase == CallPhase.IDLE) 1L else gap.coerceAtLeast(1L)),
                heard = true, phase = reading, activeAtMs = nowMs,
            )
            CallPhase.RINGING -> copy(heard = true, phase = reading, activeAtMs = nowMs)
            CallPhase.IDLE -> when {
                phase == CallPhase.IDLE -> this
                gap > MAX_GAP_MS -> copy(talkedMs = null, phase = reading)
                phase == CallPhase.CONNECTED -> copy(talkedMs = talkedMs?.plus(gap), phase = reading)
                else -> copy(phase = reading)
            }
        }
    }

    companion object {
        /** Readings come twice a second; a longer silence means the app was stopped or asleep. */
        const val MAX_GAP_MS = 5_000L
    }
}
