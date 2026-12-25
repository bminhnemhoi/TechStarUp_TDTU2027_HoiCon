package vn.hoicon.sentinel.pause

import android.content.Intent
import vn.hoicon.rules.AppCategory
import vn.hoicon.rules.AppForeground
import vn.hoicon.rules.RiskLevel
import vn.hoicon.rules.RuleId

/** What the safe pause is about; picks the words and the "leave" button. */
enum class PauseKind {
    /** R1: a bank, wallet or securities app opened after a call from a stranger. */
    FINANCIAL,

    /** R5: a remote-control app opened after a call from a stranger. */
    REMOTE_CONTROL,

    /** A person asked to pause without opening a financial app. */
    MANUAL,
}

/**
 * Everything E7 needs, carried in the intent from the risk window (or from the fallback notification). No number,
 * no name: the caller is read from the window state only when an event is built.
 *
 * @property appAtMs when the app came to the front (UsageStats clock), to time `app_foreground → pause_shown`.
 */
data class PauseRequest(
    val level: RiskLevel,
    val category: AppCategory,
    val ruleId: RuleId?,
    val packageName: String,
    val appAtMs: Long,
    val callActive: Boolean,
    val manual: Boolean = false,
    val screenedAtMs: Long = 0L,
    /** "Chạy thử" from Settings: shows the real pause, but nothing is recorded, sent or dialled. */
    val trial: Boolean = false,
) {
    /**
     * A card over the bank app instead of a whole page (Tiến, 24/12/2026). The most dangerous cases keep the page: a
     * flagged number, a remote-control app, more than 5 minutes with a stranger, and a person who asked for help.
     */
    val asCard: Boolean get() = kind == PauseKind.FINANCIAL && level < RiskLevel.CRITICAL

    val kind: PauseKind get() = when {
        manual -> PauseKind.MANUAL
        ruleId == RuleId.R5 -> PauseKind.REMOTE_CONTROL
        else -> PauseKind.FINANCIAL
    }

    val eventApp: AppForeground? get() = if (manual) null else AppForeground(packageName, category, appAtMs)

    fun putInto(intent: Intent): Intent = intent
        .putExtra(EXTRA_MANUAL, manual)
        .putExtra(EXTRA_TRIAL, trial)
        .putExtra(EXTRA_SCREENED_AT, screenedAtMs)
        .putExtra(EXTRA_LEVEL, level.wire)
        .putExtra(EXTRA_CATEGORY, category.wire)
        .putExtra(EXTRA_RULE, ruleId?.name)
        .putExtra(EXTRA_PACKAGE, packageName)
        .putExtra(EXTRA_APP_AT, appAtMs)
        .putExtra(EXTRA_CALL_ACTIVE, callActive)

    companion object {
        fun manual(): PauseRequest = PauseRequest(
            RiskLevel.HIGH, AppCategory.OTHER, null, "", 0L, callActive = false, manual = true,
        )

        fun trial(): PauseRequest = PauseRequest(
            RiskLevel.HIGH, AppCategory.BANK, RuleId.R1, "", 0L, callActive = true, trial = true,
        )

        private const val EXTRA_MANUAL = "manual"
        private const val EXTRA_TRIAL = "trial"
        private const val EXTRA_SCREENED_AT = "screened_at"
        private const val EXTRA_LEVEL = "level"
        private const val EXTRA_CATEGORY = "category"
        private const val EXTRA_RULE = "rule"
        private const val EXTRA_PACKAGE = "package"
        private const val EXTRA_APP_AT = "app_at"
        private const val EXTRA_CALL_ACTIVE = "call_active"

        /** Tolerant: a missing or unknown extra falls back to the safe default (a HIGH pause about a bank app). */
        fun from(intent: Intent?): PauseRequest = if (intent?.getBooleanExtra(EXTRA_MANUAL, false) == true) manual() else PauseRequest(
            screenedAtMs = intent?.getLongExtra(EXTRA_SCREENED_AT, 0L) ?: 0L,
            trial = intent?.getBooleanExtra(EXTRA_TRIAL, false) ?: false,
            level = RiskLevel.entries.firstOrNull { it.wire == intent?.getStringExtra(EXTRA_LEVEL) } ?: RiskLevel.HIGH,
            category = AppCategory.entries.firstOrNull { it.wire == intent?.getStringExtra(EXTRA_CATEGORY) } ?: AppCategory.BANK,
            ruleId = RuleId.entries.firstOrNull { it.name == intent?.getStringExtra(EXTRA_RULE) },
            packageName = intent?.getStringExtra(EXTRA_PACKAGE).orEmpty(),
            appAtMs = intent?.getLongExtra(EXTRA_APP_AT, 0L) ?: 0L,
            callActive = intent?.getBooleanExtra(EXTRA_CALL_ACTIVE, true) ?: true,
        )
    }
}
