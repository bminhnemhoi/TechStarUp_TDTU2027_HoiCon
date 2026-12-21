package vn.hoicon.sentinel.intervention

import java.util.UUID
import org.json.JSONObject

internal enum class FamilyReply { SCAM, CALL_ME, KNOWN }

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
