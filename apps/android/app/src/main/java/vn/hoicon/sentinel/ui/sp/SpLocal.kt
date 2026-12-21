package vn.hoicon.sentinel.ui.sp

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * On-device only data of the redesigned screens (never sent, never logged): the 7-day history behind the two home
 * numbers, and the ordered list of alert recipients.
 *
 * Privacy (CLAUDE.md rule 1): no phone number, no name. A stranger's call keeps only its last 3 digits (the same
 * thing the server is allowed to keep, rule 2); a recipient keeps only the relationship ("Con", "Cháu"…), and the
 * first one shows the family label that pairing already stores. Entries older than 30 days are dropped on write.
 *
 * TODO(Khánh): the recipients list is local until the API can store the order (PR #32 notes).
 */
object SpLocal {
    private const val PREFS = "sp_local"
    private const val KEY_EVENTS = "events"
    private const val KEY_RECIPIENTS = "recipients"
    private const val KEEP_MS = 30L * 24 * 60 * 60 * 1000
    const val WEEK_MS = 7L * 24 * 60 * 60 * 1000
    const val MAX_RECIPIENTS = 3

    enum class Kind { CALL, PAUSE, ASK }

    data class Event(val kind: Kind, val at: Long, val tail: String? = null, val note: String? = null)

    /** [connected] = scanned the invite and can receive alerts; [relation] is one of R.array.sp_relations. */
    data class Recipient(val relation: String, val connected: Boolean)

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

    fun recipients(context: Context, paired: Boolean): List<Recipient> {
        val raw = prefs(context).getString(KEY_RECIPIENTS, null)
        val stored = raw?.let {
            runCatching {
                val array = JSONArray(it)
                (0 until array.length()).map { i -> array.getJSONObject(i).let { o -> Recipient(o.getString("r"), o.optBoolean("c")) } }
            }.getOrNull()
        }
        if (stored != null) return stored
        // First run after pairing: the paired family member is recipient 1.
        return if (paired) listOf(Recipient("Con", connected = true)) else emptyList()
    }

    fun saveRecipients(context: Context, list: List<Recipient>) {
        val array = JSONArray()
        list.take(MAX_RECIPIENTS).forEach { array.put(JSONObject().put("r", it.relation).put("c", it.connected)) }
        prefs(context).edit().putString(KEY_RECIPIENTS, array.toString()).apply()
    }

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
