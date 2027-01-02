package vn.hoicon.sentinel.sensing

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.compose.ui.graphics.toArgb
import vn.hoicon.rules.CallPhase
import vn.hoicon.sentinel.DrillActivity
import vn.hoicon.sentinel.MainActivity
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.pause.AskChildActivity
import vn.hoicon.sentinel.pause.PauseRequest
import vn.hoicon.sentinel.pause.SafePauseActivity
import vn.hoicon.sentinel.ui.theme.HoiConTokens

/**
 * Channels: one for a call from a stranger (heads-up without sound, then it stays in the shade as the risk-window FGS
 * notification), one for the quiet reminder (one vibration), and high importance for the fallback when SafePause can't
 * open. Every notification carries the AI disclosure as subText (CLAUDE.md rule 6; checked by rules/AiDisclosureCopyTest).
 */
object Notifications {
    const val ID_PROTECTING = 1
    private const val ID_PAUSE_FALLBACK = 2
    private const val ID_ELDER_QUESTION = 4
    private const val ID_DRILL = 3

    // Channel importance can't be raised after creation, so replaced channels are deleted and get a new id.
    private val OLD_CHANNELS = listOf("protecting", "protecting_v2", "caller_warning", "stranger_call")
    private const val CHANNEL_CALL = "stranger_call_v2"
    private const val CHANNEL_REMINDER = "reminder"
    private const val ID_REMINDER = 5
    private const val ID_GUARD_OFF = 6
    private const val CHANNEL_PAUSE = "safe_pause"
    private const val CHANNEL_DRILLS = "drills"

    private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

    fun ensureChannels(context: Context) {
        val manager = manager(context)
        OLD_CHANNELS.forEach(manager::deleteNotificationChannel)
        val call = NotificationChannel(
            CHANNEL_CALL, context.getString(R.string.channel_caller), NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            // Shown at the top while the phone is already ringing: never a second sound or vibration (UX-8). The empty
            // pattern matters: Android 15 does not pop up a channel that has neither sound nor vibration.
            setSound(null, null)
            enableVibration(true)
            vibrationPattern = longArrayOf(0L)
        }
        val reminder = NotificationChannel(
            CHANNEL_REMINDER, context.getString(R.string.channel_reminder), NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            setSound(null, null)
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 200)
        }
        val pause = NotificationChannel(
            CHANNEL_PAUSE,
            context.getString(R.string.channel_pause),
            NotificationManager.IMPORTANCE_HIGH,
        )
        // Spec 028: a plain invitation. Default importance (never a heads-up, never urgent), no full-screen intent anywhere.
        val drills = NotificationChannel(
            CHANNEL_DRILLS,
            context.getString(R.string.channel_drills),
            NotificationManager.IMPORTANCE_DEFAULT,
        )
        manager.createNotificationChannels(listOf(call, reminder, pause, drills))
    }

    /**
     * The one notification of a stranger's call: pops up when the phone rings, then stays in the shade until the risk
     * window closes (it is the foreground-service notification). Neutral words: most strangers are not scammers. It never
     * opens the app by itself; touching it opens the pause.
     *
     * [quiet] updates the words without popping up again. A number the person marked as [known] is named as such, and
     * never pops up.
     */
    fun guard(context: Context, phase: CallPhase, flagged: Boolean, known: Boolean, quiet: Boolean): Notification {
        ensureChannels(context)
        val over = phase == CallPhase.IDLE
        val open = PendingIntent.getActivity(
            context, 0,
            if (over) Intent(context, MainActivity::class.java) else SafePauseActivity.intent(context, PauseRequest.manual()),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val text = context.getString(guardText(phase, flagged, SensorPermissions.isGranted(context, SensorPermission.USAGE_ACCESS)))
        return Notification.Builder(context, CHANNEL_CALL)
            .setSmallIcon(if (flagged) R.drawable.ic_risk_warning else R.drawable.ic_stat_shield)
            .apply { if (flagged) setColor(HoiConTokens.Colors.RiskHighAccent.toArgb()) }
            .setContentTitle(context.getString(guardTitle(phase, flagged, known)))
            .setShowWhen(false) // at 200% text the clock pushes the title off its line
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            // Not CATEGORY_SERVICE: for two minutes after the phone starts (or leaves flight mode) Android 15 keeps
            // those from popping up, and a stranger can call right then. A reminder still may.
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setContentIntent(open)
            .apply {
                // What NotificationCompat.setSilent(true) does: the platform builder has no such method.
                if (quiet || (known && !flagged)) setGroup("quiet").setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
                }
            }
            .build()
    }

    internal fun guardTitle(phase: CallPhase, flagged: Boolean, known: Boolean): Int = when {
        flagged -> R.string.caller_flagged
        known -> R.string.caller_known
        phase == CallPhase.IDLE -> R.string.guard_after_title
        else -> R.string.caller_unknown
    }

    /** Without usage access ([seesApps] false) the app cannot notice a bank opening, so it must not say it keeps watch. */
    internal fun guardText(phase: CallPhase, flagged: Boolean, seesApps: Boolean): Int = when {
        phase == CallPhase.IDLE && !seesApps -> R.string.guard_after_blind
        flagged -> R.string.caller_flagged_advice
        phase == CallPhase.IDLE -> R.string.guard_after_text
        else -> R.string.caller_advice
    }

    fun showGuard(context: Context, phase: CallPhase, flagged: Boolean, known: Boolean, quiet: Boolean): Unit =
        notify(context, ID_PROTECTING, guard(context, phase, flagged, known, quiet))

    fun cancelGuard(context: Context): Unit = manager(context).cancel(ID_PROTECTING)

    /** After a short call, or a number marked as known: one vibration and a line, never a screen. */
    fun showReminder(context: Context, known: Boolean) {
        ensureChannels(context)
        val tap = PendingIntent.getActivity(
            context, 6, SafePauseActivity.intent(context, PauseRequest.manual()),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val reminder = Notification.Builder(context, CHANNEL_REMINDER)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setContentTitle(context.getString(if (known) R.string.caller_known else R.string.reminder_title))
            .setContentText(context.getString(if (known) R.string.reminder_known_text else R.string.reminder_text))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(tap)
            .setTimeoutAfter(60_000L)
            .setAutoCancel(true)
            .build()
        notify(context, ID_REMINDER, reminder)
    }

    /** Android (or a cleaner app) took a permission away: without a word the person would believe they are protected. */
    fun showGuardOff(context: Context) {
        ensureChannels(context)
        val tap = PendingIntent.getActivity(
            context, 7, Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val off = Notification.Builder(context, CHANNEL_REMINDER)
            .setSmallIcon(R.drawable.ic_risk_warning)
            .setContentTitle(context.getString(R.string.guard_off_title))
            .setContentText(context.getString(R.string.guard_off_text))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build()
        notify(context, ID_GUARD_OFF, off)
    }

    fun cancelGuardOff(context: Context): Unit = manager(context).cancel(ID_GUARD_OFF)

    private fun notify(context: Context, id: Int, notification: Notification) = try {
        manager(context).notify(id, notification)
    } catch (_: SecurityException) {
        HcSpikeLog.w("notification $id refused")
    }

    /** Fallback when the background activity start was blocked (no "display over other apps"): heads-up + tap. */
    fun showPauseFallback(context: Context, request: PauseRequest) {
        try {
            postPauseFallback(context, request)
        } catch (e: SecurityException) {
            HcSpikeLog.w("fallback notification refused (POST_NOTIFICATIONS?)", e)
        }
    }

    private fun postPauseFallback(context: Context, request: PauseRequest): Unit {
        ensureChannels(context)
        val tap = PendingIntent.getActivity(
            context,
            1,
            SafePauseActivity.intent(context, request),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        // Resolve the current destination at tap time, never include a number in a pending intent.
        val callChild = PendingIntent.getActivity(
            context,
            2,
            Intent(context, AskChildActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = Notification.Builder(context, CHANNEL_PAUSE)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setContentTitle(context.getString(R.string.fallback_title))
            .setContentText(context.getString(R.string.fallback_text))
            .setStyle(Notification.BigTextStyle().bigText(context.getString(R.string.fallback_big_text)))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(tap)
            .withPauseFullScreenIntent(context, tap)
            .setTimeoutAfter(60_000L)
            .addAction(
                Notification.Action.Builder(null, context.getString(R.string.pause_call_child), callChild).build(),
            )
            .setAutoCancel(true)
            .build()
        HcSpikeLog.i("fallback notification fsi=${notification.fullScreenIntent != null}")
        manager(context).notify(ID_PAUSE_FALLBACK, notification)
    }

    fun cancelPauseFallback(context: Context): Unit {
        try {
            manager(context).cancel(ID_PAUSE_FALLBACK)
        } catch (e: SecurityException) {
            HcSpikeLog.w("cannot clear fallback notification", e)
        }
    }

    /** The AI's question for the person when E8 could not open by itself (no "display over other apps"): heads-up on the safe-pause channel; touching it opens E8. */
    fun showElderQuestion(context: Context, open: Intent) {
        ensureChannels(context)
        val tap = PendingIntent.getActivity(context, 3, open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notification = Notification.Builder(context, CHANNEL_PAUSE)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setContentTitle(context.getString(R.string.elder_question_title))
            .setContentText(context.getString(R.string.elder_question_text))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build()
        try {
            manager(context).notify(ID_ELDER_QUESTION, notification)
        } catch (e: SecurityException) {
            HcSpikeLog.w("question notification refused (POST_NOTIFICATIONS?)", e)
        }
    }

    /**
     * The invitation to a practice drill (Spec 028 FR-008): an ordinary notification, labelled `[DIỄN TẬP]` in its title,
     * with no sound of its own beyond the channel default and no full-screen intent. Tapping it opens E11. True when it
     * could really be shown (notifications allowed), so the caller only then counts it as "notified".
     */
    fun showDrillInvitation(context: Context, timeoutMs: Long? = null): Boolean {
        ensureChannels(context)
        val open = PendingIntent.getActivity(
            context,
            3,
            DrillActivity.intent(context),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val text = context.getString(R.string.drill_notif_text)
        val notification = Notification.Builder(context, CHANNEL_DRILLS)
            // Its own icon and colour (never the shield of a real warning): a practice drill must not look like a real alert.
            .setSmallIcon(R.drawable.ic_drill_school)
            .setColor(HoiConTokens.Colors.DrillFg.toArgb())
            .setContentTitle(context.getString(R.string.drill_notif_title))
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(open)
            .setAutoCancel(true)
            // The invitation is only good until the drill's window ends.
            .apply { if (timeoutMs != null && timeoutMs > 0) setTimeoutAfter(timeoutMs) }
            .build()
        return try {
            manager(context).notify(ID_DRILL, notification)
            manager(context).areNotificationsEnabled()
        } catch (e: SecurityException) {
            HcSpikeLog.w("drill invitation refused (POST_NOTIFICATIONS?)", e)
            false
        }
    }

    fun cancelDrillInvitation(context: Context) = manager(context).cancel(ID_DRILL)
}
