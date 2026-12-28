package vn.hoicon.sentinel.ui.sp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * On-device only data of the redesigned screens (never sent, never logged): the 7-day history behind the two home
 * numbers, and the label of the family member to call.
 *
 * Privacy (CLAUDE.md rule 1): no phone number, no name. A stranger's call keeps only its last 3 digits (the same
 * thing the server is allowed to keep, rule 2); a recipient keeps only the relationship ("Con", "Cháu"…), and the
 * first one shows the family label that pairing already stores. Entries older than 30 days are dropped on write.
 *
 * More than one recipient needs the server first (P2-22 in ROADMAP), so the app does not offer it.
 */
object SpLocal {
    private const val PREFS = "sp_local"
    private const val KEY_EVENTS = "events"
    private const val KEEP_MS = 30L * 24 * 60 * 60 * 1000
    const val WEEK_MS = 7L * 24 * 60 * 60 * 1000

    enum class Kind { CALL, PAUSE, ASK }

    data class Event(val kind: Kind, val at: Long, val tail: String? = null, val note: String? = null)

    /** [relation] is one of R.array.sp_relations. */
    data class Recipient(val relation: String)

    private fun prefs(context: Context) = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    // ---------------------------------------------------------------- history

    @Synchronized
    fun log(context: Context, kind: Kind, tail: String? = null, note: String? = null, now: Long = System.currentTimeMillis()) {
        val kept = events(context).filter { now - it.at < KEEP_MS } + Event(kind, now, tail?.takeLast(3), note)
        val array = JSONArray()
        kept.takeLast(200).forEach { e ->
            array.put(JSONObject().put("k", e.kind.name).put("t", e.at).apply {
                e.tail?.let { put("d", it) }
                e.note?.let { put("n", it) }
            })
        }
        prefs(context).edit().putString(KEY_EVENTS, array.toString()).apply()
    }

    fun events(context: Context): List<Event> {
        val raw = prefs(context).getString(KEY_EVENTS, null) ?: return emptyList()
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).mapNotNull { i ->
                val o = array.getJSONObject(i)
                val kind = Kind.entries.firstOrNull { it.name == o.optString("k") } ?: return@mapNotNull null
                Event(kind, o.optLong("t"), o.optString("d").ifBlank { null }, o.optString("n").ifBlank { null })
            }
        }.getOrDefault(emptyList())
    }

    /** The last 7 days, newest first. */
    fun week(context: Context, now: Long = System.currentTimeMillis()): List<Event> =
        events(context).filter { now - it.at in 0 until WEEK_MS }.sortedByDescending { it.at }

    // ---------------------------------------------------------------- recipients

    /** The paired family member, the only one the server can message today. */
    fun recipients(paired: Boolean): List<Recipient> = if (paired) listOf(Recipient("Con")) else emptyList()

    /**
     * "Lan · Con" for the pause button, cached by MainActivity so the safe pause (<= 3 s, offline) never opens the
     * encrypted token store. Only the label pairing already stores plus the relationship.
     */
    fun saveCallName(context: Context, name: String?) =
        prefs(context).edit().apply { if (name.isNullOrBlank()) remove("call_name") else putString("call_name", name) }.apply()

    fun callName(context: Context): String? = prefs(context).getString("call_name", null)

    /** Debug gallery and wipe after purge. */
    fun clear(context: Context) = prefs(context).edit().clear().apply()
}
