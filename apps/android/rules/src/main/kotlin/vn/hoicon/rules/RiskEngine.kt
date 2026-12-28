package vn.hoicon.rules

/**
 * Rule ids; [wire] mirrors `rule_id` in `docs/schemas/risk_event.v1.json`.
 *
 * [inContract] is false for a rule the schema does not list yet (R5, idea I1 pending the schema owner): such an event
 * is sent without `rule_id` (still `rule_floor` critical) because a value outside the enum would make the server
 * reject the whole batch. Flip it when `docs/schemas` lists the id; the contract test fails until you do.
 */
enum class RuleId(val wire: String, val inContract: Boolean = true) {
    R0("R0"),
    R1("R1"),
    R2("R2"),
    R4("R4"),
    R5("R5", inContract = false),
}

/** Category of the app that came to the foreground; [wire] mirrors `app.category` in the risk_event schema. */
enum class AppCategory(val wire: String) {
    BANK("bank"),
    WALLET("wallet"),
    SECURITIES("securities"),
    SIDELOADED("sideloaded"),
    OTHER("other"),
}

enum class CallDirection(val wire: String) {
    INCOMING("incoming"),
    OUTGOING("outgoing"),
}

/**
 * The call(s) with a number that is not in the address book (CallScreeningService only sees those) behind the open
 * risk window. Never carries the raw number: [phone] is null for hidden/unparseable numbers.
 *
 * @property startedAtMs earliest start among merged calls (see [RiskEngine.mergeCall]).
 * @property endedAtMs null while a call is still ringing or active; otherwise the last moment one was seen active.
 * @property latestStartAtMs start of the most recent merged call; the absolute window cap counts from here.
 * @property talkedMs how long the calls were really connected, added up. 0 = rang, never answered. Null = the phone gave
 *   no reliable answer: every rule then falls back to the stricter reading (the whole call length).
 * @property known the person marked every number behind this window as someone they know.
 */
data class CallSignal(
    val phone: HashedPhone?,
    val direction: CallDirection,
    val trusted: Boolean,
    val flagged: Boolean,
    val startedAtMs: Long,
    val endedAtMs: Long?,
    val latestStartAtMs: Long = startedAtMs,
    val talkedMs: Long? = null,
    val known: Boolean = false,
)

/** An app came to the foreground at [atMs] (wall clock, same base as [CallSignal] times). */
data class AppForeground(val packageName: String, val category: AppCategory, val atMs: Long)

data class Decision(val level: RiskLevel, val ruleId: RuleId?) {
    /** HIGH and above open SafePause. */
    val pausesUser: Boolean get() = level >= RiskLevel.HIGH

    /** A quiet notification instead of a pause: worth a word, not worth stopping someone. */
    val remindsUser: Boolean get() = level == RiskLevel.MEDIUM

    companion object {
        val NONE = Decision(RiskLevel.NONE, null)
    }
}

/**
 * Deterministic on-device rules (ADR-001). No network, no clock reads, no randomness: same input, same output.
 *
 * - R0: trusted contact ⇒ none.
 * - R5 (I1): remote-control app ([RemoteControlCatalog]) in front inside the window of an untrusted, answered call ⇒
 *   critical, also for a number marked as known (caller ID can be faked, and relatives' phones get stolen).
 * - R1: unknown or flagged number, call active or ended ≤ [WINDOW_MS] ago, financial app ([FINANCIAL]) in
 *   foreground ⇒ high; critical when the number is flagged or the call lasted > [LONG_CALL_MS].
 *   Also when the financial app was already in front before the call and stays there once it connects
 *   ([evaluateForegroundDuringCall]): answering from the heads-up never produces a new "app opened" event.
 *   Fewer false alarms (0.3.0): a call never answered ⇒ none; answered for less than [SHORT_TALK_MS] and over, or a
 *   number the person marked as known ⇒ medium (a quiet reminder). Never when the number is flagged.
 *
 * The returned level is never below the caller-supplied `floor` (a risk can be raised, never lowered).
 */
object RiskEngine {
    const val VERSION = "0.3.0"
    const val WINDOW_MS: Long = 10 * 60 * 1000L
    const val LONG_CALL_MS: Long = 5 * 60 * 1000L

    /** A delivery call ("em giao hàng ạ") is over well before this; a scam script is not. */
    const val SHORT_TALK_MS: Long = 30 * 1000L

    /** The call-state signal can flicker between ringing and connected: only after this much silence is a call missed. */
    const val MISSED_SETTLE_MS: Long = 10 * 1000L

    /**
     * Absolute cap from the most recent call's start, whatever the call-state signal says: bounds a stuck
     * "in call" reading (battery, privacy). 2 h, not 1 h: "công an" scripts keep victims on the line for hours.
     */
    const val MAX_WINDOW_MS: Long = 2 * 60 * 60 * 1000L

    /** Apps that can move money: R1 applies. Securities included — "đầu tư chứng khoán" is a common scam script. */
    val FINANCIAL: Set<AppCategory> = setOf(AppCategory.BANK, AppCategory.WALLET, AppCategory.SECURITIES)

    fun evaluate(call: CallSignal?, app: AppForeground, floor: RiskLevel = RiskLevel.NONE): Decision {
        val decision = decide(call, app)
        return if (decision.level >= floor) decision else decision.copy(level = floor)
    }

    /**
     * True while [atMs] is inside the risk window of [call]: from call start until [WINDOW_MS] after it ended, and
     * never more than [MAX_WINDOW_MS] after the latest call started.
     */
    fun inWindow(call: CallSignal, atMs: Long): Boolean {
        if (atMs < call.startedAtMs || atMs - call.latestStartAtMs > MAX_WINDOW_MS) return false
        val ended = call.endedAtMs ?: return true
        return atMs - ended <= WINDOW_MS
    }

    /**
     * Folds a newly screened call [next] into the window currently [open] (SEC-6). A later call never lowers the
     * risk: flagged is OR-ed, the earliest start is kept (call length only grows), a call still ringing keeps the
     * window open, and a trusted call never closes or overrides an open untrusted window.
     */
    fun mergeCall(open: CallSignal?, next: CallSignal): CallSignal {
        if (open == null || open.trusted || !inWindow(open, next.startedAtMs)) return next
        if (next.trusted) return open
        // Nobody spoke to a caller who only rang: that window carries nothing over to the next call.
        if (missed(open, next.startedAtMs)) return next
        val keepOpenPhone = open.flagged && !next.flagged
        return CallSignal(
            phone = if (keepOpenPhone) open.phone else next.phone ?: open.phone,
            direction = next.direction,
            trusted = false,
            flagged = open.flagged || next.flagged,
            startedAtMs = minOf(open.startedAtMs, next.startedAtMs),
            endedAtMs = if (open.endedAtMs == null || next.endedAtMs == null) {
                null
            } else {
                maxOf(open.endedAtMs, next.endedAtMs)
            },
            latestStartAtMs = maxOf(open.latestStartAtMs, next.latestStartAtMs),
            talkedMs = if (open.talkedMs == null || next.talkedMs == null) null else open.talkedMs + next.talkedMs,
            known = open.known && next.known,
        )
    }

    /** True when the call rang and went away without ever being answered. */
    fun missed(call: CallSignal, nowMs: Long): Boolean {
        val ended = call.endedAtMs ?: return false
        return call.talkedMs == 0L && nowMs - ended >= MISSED_SETTLE_MS
    }

    /**
     * GAP: [foreground] is the app in front right now (resumed, not paused since — possibly long before the call).
     * Once the call is [callConnected], a financial app in front counts as opened at [nowMs] ⇒ same rules as R1.
     * While it only rings, nothing happens (the user hasn't engaged with the caller yet).
     */
    fun evaluateForegroundDuringCall(
        call: CallSignal?,
        foreground: AppForeground?,
        callConnected: Boolean,
        nowMs: Long,
        floor: RiskLevel = RiskLevel.NONE,
    ): Decision {
        if (call == null || foreground == null || !callConnected || call.endedAtMs != null) {
            return if (floor == RiskLevel.NONE) Decision.NONE else Decision(floor, null)
        }
        return evaluate(call, foreground.copy(atMs = maxOf(foreground.atMs, nowMs)), floor)
    }

    /** Call length as known at [atMs]: up to the end if it ended, else up to [atMs]. */
    fun callDurationMs(call: CallSignal, atMs: Long): Long =
        call.talkedMs ?: ((call.endedAtMs ?: atMs) - call.startedAtMs).coerceAtLeast(0)

    private fun decide(call: CallSignal?, app: AppForeground): Decision {
        if (call == null) return Decision.NONE
        if (call.trusted) return Decision(RiskLevel.NONE, RuleId.R0)
        // Still ringing, or never answered: nobody has been talked into anything yet.
        if (call.talkedMs == 0L) return Decision.NONE
        if (RemoteControlCatalog.isRemoteControl(app.packageName)) {
            return if (inWindow(call, app.atMs)) Decision(RiskLevel.CRITICAL, RuleId.R5) else Decision.NONE
        }
        if (app.category !in FINANCIAL) return Decision.NONE
        if (!inWindow(call, app.atMs)) return Decision.NONE
        val talked = callDurationMs(call, app.atMs)
        val level = when {
            call.flagged -> RiskLevel.CRITICAL
            call.known -> RiskLevel.MEDIUM
            talked > LONG_CALL_MS -> RiskLevel.CRITICAL
            call.talkedMs != null && call.endedAtMs != null && talked < SHORT_TALK_MS -> RiskLevel.MEDIUM
            else -> RiskLevel.HIGH
        }
        return Decision(level, RuleId.R1)
    }
}
