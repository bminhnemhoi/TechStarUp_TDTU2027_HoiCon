package vn.hoicon.sentinel.sensing

/** Reserve the last second of the 3 s budget for notification delivery. Never wait for a known blocked launch. */
internal fun pauseFallbackDelay(appAtMs: Long, requestedAtMs: Long, canOpen: Boolean): Long {
    if (!canOpen) return 0L
    val detectionMs = (requestedAtMs - appAtMs).coerceAtLeast(0L)
    return (2_000L - detectionMs).coerceIn(0L, 1_500L)
}
