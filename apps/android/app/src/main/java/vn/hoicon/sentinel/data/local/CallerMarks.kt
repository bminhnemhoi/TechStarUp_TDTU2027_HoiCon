package vn.hoicon.sentinel.data.local

import android.content.Context
import android.os.Handler
import android.os.Looper
import vn.hoicon.sentinel.SentinelServices

/**
 * "Số quen" and "Lừa đảo", set by the person in the 7-day history. Hashes only (h1, rule 2), in the encrypted
 * device-private file; never sent. Held in memory so the screening callback only reads a field.
 *
 * A mark can be set only from the history after the call, never from the pause or the call notification: a caller
 * must not be able to talk someone into "mark me as known".
 */
object CallerMarks {
    enum class Mark { KNOWN, SCAM }

    @Volatile var loaded = false
        private set

    @Volatile private var known: Set<String> = emptySet()
    @Volatile private var scam: Set<String> = emptySet()

    fun isKnown(h1: String): Boolean = h1 in known && h1 !in scam
    fun isScam(h1: String): Boolean = h1 in scam

    /** Reads the file off the main thread; [then] runs on the main thread. */
    fun load(context: Context, then: () -> Unit = {}) {
        val app = context.applicationContext
        SentinelServices.of(app).launch {
            warm(TokenStorage.create(app))
            Handler(Looper.getMainLooper()).post(then)
        }
    }

    fun warm(tokens: TokenStorage) {
        known = tokens.knownCallers()
        scam = tokens.markedCallers()
        loaded = true
    }

    /** Which number a history row was about. The row itself shows only the last 3 digits. */
    fun remember(context: Context, atMs: Long, h1: String) = TokenStorage.create(context).rememberCaller(atMs, h1)

    /** Marks of the calls in the history, by call time; calls from hidden numbers are absent. */
    fun ofHistory(tokens: TokenStorage): Map<Long, Mark?> = tokens.recentCallers().mapValues { (_, h1) ->
        if (h1 in tokens.markedCallers()) Mark.SCAM else if (h1 in tokens.knownCallers()) Mark.KNOWN else null
    }

    /** Sets or (null) clears the mark of the number behind the call at [atMs]. False = not stored. */
    fun set(tokens: TokenStorage, atMs: Long, mark: Mark?): Boolean {
        val h1 = tokens.recentCallers()[atMs] ?: return false
        return tokens.saveMarks(
            known = tokens.knownCallers().let { if (mark == Mark.KNOWN) it + h1 else it - h1 },
            scam = tokens.markedCallers().let { if (mark == Mark.SCAM) it + h1 else it - h1 },
        ).also { if (it) warm(tokens) }
    }

    fun forget() {
        known = emptySet()
        scam = emptySet()
    }
}
