package vn.hoicon.sentinel.intervention

import java.util.UUID
import org.json.JSONObject

internal enum class FamilyReply { SCAM, CALL_ME, KNOWN }

/** How long a reply is waited for, in the worker and on the screen. */
internal const val REPLY_WAIT_MS = 300_000L

/** The last alert the server accepted. Memory only: an opaque id, never a number, a name or a text. */
internal data class FamilySent(val id: UUID, val atMs: Long, val single: Boolean) {
    fun waiting(now: Long): Boolean = now - atMs in 0 until REPLY_WAIT_MS

    /** Another member can still say it is a scam after someone else said "I know about this". */
    fun asksAgain(reply: FamilyReply?, now: Long): Boolean = reply != FamilyReply.SCAM && waiting(now)
}

/** Declared from the most to the least serious: an answer on screen never becomes milder. */
internal fun strongest(shown: FamilyReply?, next: FamilyReply?): FamilyReply? = listOfNotNull(shown, next).minOrNull()

/** A shared link, a note or a display name cannot stand in for a verified member's decision. */
internal fun familyReply(alert: JSONObject, expected: UUID): FamilyReply? {
    if (alert.optString("id") != expected.toString() || alert.optString("direction") != "sent" ||
        alert.opt("is_drill") != false || alert.optString("status") != "answered") return null
    val replies = alert.optJSONArray("replies") ?: return null
    var best: FamilyReply? = null
    for (i in 0 until replies.length()) {
        val reply = replies.optJSONObject(i) ?: continue
        if (reply.opt("from_member") != true) continue
        when (reply.optString("decision")) {
            "scam" -> return FamilyReply.SCAM
            "call_me" -> best = FamilyReply.CALL_ME
            "ok" -> if (best == null) best = FamilyReply.KNOWN
        }
    }
    return best
}
