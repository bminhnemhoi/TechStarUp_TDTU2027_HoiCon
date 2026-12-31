package vn.hoicon.sentinel.intervention

import kotlinx.coroutines.CompletableDeferred
import org.json.JSONObject

/** Same purposes and wording version as the append-only SafePause v2 ledger. Never part of v1 pairing. */
internal enum class AlertPurpose(val wire: String, val trigger: String) {
    RISK("alert_risk", "risk"),
    OPEN("alert_open", "open");

    companion object {
        const val VERSION = "2026-12-21c"
    }
}

internal enum class AlertMode(val level: Int) {
    MANUAL(0), RISK(1), OPEN(2);

    fun permits(purpose: AlertPurpose): Boolean = when (purpose) {
        AlertPurpose.RISK -> this != MANUAL
        AlertPurpose.OPEN -> this == OPEN
    }

    fun patch(): JSONObject = JSONObject().put("consents", JSONObject().apply {
        for (purpose in AlertPurpose.entries) put(purpose.wire, permits(purpose))
    })

    companion object {
        fun local(level: Int, version: String?): AlertMode =
            entries.firstOrNull { it.level == level && version == AlertPurpose.VERSION } ?: MANUAL

        fun needsReconfirm(level: Int, version: String?): Boolean =
            entries.any { it.level == level && it != MANUAL } && version != AlertPurpose.VERSION

        fun fromMe(me: JSONObject): AlertMode {
            val consents = me.optJSONObject("consents") ?: return MANUAL
            if (consents.opt(AlertPurpose.RISK.wire) != true) return MANUAL
            return if (consents.opt(AlertPurpose.OPEN.wire) == true) OPEN else RISK
        }
    }
}

internal enum class AlertReason(val purpose: AlertPurpose, val message: String) {
    PAUSE(AlertPurpose.OPEN, "Mình vừa mở màn hình dừng an toàn. Hãy gọi lại cho mình nhé."),
    FINANCIAL(AlertPurpose.RISK, "Mình đang mở ứng dụng tài chính trong hoặc sau một cuộc gọi lạ. Hãy gọi lại cho mình nhé."),
    VOICE(AlertPurpose.RISK, "Cuộc gọi có dấu hiệu lừa đảo. Hãy gọi lại cho mình ngay nhé."),
    ANSWER(AlertPurpose.RISK, "Người gọi có dấu hiệu đáng ngờ. Hãy gọi lại cho mình nhé.");

    fun body(): JSONObject = JSONObject().put("kind", "pause").put("auto", purpose.trigger).put("message", message)
}

/** The screening timestamp is already part of the local risk window, including after hang-up.
 * The key is never transmitted. A second screened call has a different timestamp. */
internal fun callEpisode(screenedAt: Long): String = "screened:$screenedAt"

/** Opening the bank again during the same call is the same episode. A pause the person opened by hand is its own: the stored call may be old. */
internal fun alertEpisode(key: String, screenedAt: Long?): String =
    if (screenedAt != null && key.startsWith("pause:") && !key.startsWith("pause:manual:")) callEpisode(screenedAt) else key

/** One claim per episode, either an immediate POST or a manual request waiting for connectivity. */
internal class AlertOnce {
    private val attempts = linkedMapOf<String, CompletableDeferred<Boolean>>()

    @Synchronized
    fun outcome(key: String): CompletableDeferred<Boolean>? = attempts[key]

    /** Reserve before enqueue so a concurrent online trigger cannot send a second message. */
    fun queueManual(key: String, drill: Boolean, enqueue: () -> Boolean): Boolean {
        if (!claim(key, AlertMode.MANUAL, AlertReason.VOICE, drill, manual = true)) return false
        var queued = false
        try {
            queued = enqueue()
            return queued
        } finally {
            // Waiting is not proof of delivery. A rejected enqueue has not attempted any POST.
            val outcome = synchronized(this) { if (queued) attempts[key] else attempts.remove(key) }
            outcome?.complete(false)
        }
    }

    @Synchronized
    fun claim(key: String, mode: AlertMode, reason: AlertReason, drill: Boolean, manual: Boolean = false): Boolean {
        if (key.isBlank() || drill || (!manual && !mode.permits(reason.purpose)) || key in attempts) return false
        attempts[key] = CompletableDeferred()
        if (attempts.size > 64) attempts.remove(attempts.keys.first())?.complete(false)
        return true
    }
}
