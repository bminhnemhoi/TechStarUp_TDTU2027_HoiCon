package vn.hoicon.rules

/** A hold continues just this visit. Fetching an OTP briefly must not grant access to a second app. */
fun sameVisit(allowedPackage: String?, acceptedAt: Long?, leftAt: Long?, opened: String, resumedAt: Long): Boolean {
    if (acceptedAt == null || acceptedAt <= 0 || opened.isBlank() || opened != allowedPackage) return false
    val since = maxOf(acceptedAt, leftAt ?: 0L)
    return resumedAt >= since && resumedAt - since < 60_000L
}

/** Only an incoming screening can arm the two pulses. Ignore a later outgoing call after a missed ring. */
class AnswerPulse {
    private var armedAt: Long? = null
    private var ringing = false

    fun arm(screenedAt: Long, incoming: Boolean, trusted: Boolean, drill: Boolean): Unit {
        armedAt = screenedAt.takeIf { incoming && !trusted && !drill && it > 0 }
        ringing = false
    }

    fun observe(now: Long, isRinging: Boolean, connected: Boolean): Boolean {
        val start = armedAt ?: return false
        if (now - start !in 0L until 90_000L || (!isRinging && !connected && ringing)) {
            armedAt = null
            return false
        }
        if (isRinging) ringing = true
        if (!connected) return false
        armedAt = null
        // Silent calls may jump directly to OFFHOOK. This grace period is for haptics only.
        return ringing || now - start <= 5_000L
    }
}
