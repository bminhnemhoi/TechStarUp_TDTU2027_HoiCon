package vn.hoicon.sentinel.sensing

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.compose.ui.graphics.toArgb
import vn.hoicon.sentinel.DrillActivity
import vn.hoicon.sentinel.MainActivity
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.pause.AskChildActivity
import vn.hoicon.sentinel.pause.PauseRequest
import vn.hoicon.sentinel.pause.SafePauseActivity
import vn.hoicon.sentinel.ui.theme.HoiConTokens

/**
 * Channels: "đang để ý giúp bác" for the risk-window FGS (default importance but silent ⇒ status-bar icon, UX-8),
 * high importance for the fallback when SafePause can't open. Every notification carries the AI disclosure as
 * subText (CLAUDE.md rule 6; checked by rules/AiDisclosureCopyTest).
 */
object Notifications {
    const val ID_PROTECTING = 1
    private const val ID_PAUSE_FALLBACK = 2
    private const val ID_ELDER_QUESTION = 4
    private const val ID_DRILL = 3

    // Channel importance can't be raised after creation: the LOW channel of the first spike build is replaced.
    private const val OLD_CHANNEL_PROTECTING = "protecting"
    private const val CHANNEL_PROTECTING = "protecting_v2"
    private const val CHANNEL_CALLER = "caller_warning"
    private const val ID_CALLER = 5
    private const val CHANNEL_PAUSE = "safe_pause"
    private const val CHANNEL_DRILLS = "drills"

    private fun manager(context: Context) = context.getSystemService(NotificationManager::class.java)

    fun ensureChannels(context: Context) {
        val manager = manager(context)
        manager.deleteNotificationChannel(OLD_CHANNEL_PROTECTING)
        val protecting = NotificationChannel(
            CHANNEL_PROTECTING,
            context.getString(R.string.channel_protecting),
            NotificationManager.IMPORTANCE_DEFAULT,
        ).apply {
            // UX-8 "silent": visible (status-bar icon) but no sound/vibration — the channel equivalent of
            // NotificationCompat.setSilent(true) (the platform builder has no setSilent). DEFAULT never peeks.
            setSound(null, null)
            enableVibration(false)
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
        val caller = NotificationChannel(
            CHANNEL_CALLER, context.getString(R.string.channel_caller), NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            setSound(null, null)
            enableVibration(false)
        }
        manager.createNotificationChannels(listOf(protecting, pause, drills, caller))
    }

    /** A brief label for this incoming call only. A local bucket hit still needs exact verification. */
    fun showCaller(context: Context, flagged: Boolean): Unit {
        try {
            ensureChannels(context)
            val open = PendingIntent.getActivity(
                context, ID_CALLER, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
            )
            val label = Notification.Builder(context, CHANNEL_CALLER)
                .setSmallIcon(if (flagged) R.drawable.ic_risk_warning else R.drawable.ic_stat_shield)
                .apply { if (flagged) setColor(HoiConTokens.Colors.RiskHighAccent.toArgb()) }
                .setContentTitle(context.getString(callerTitle(flagged)))
                .setContentText(context.getString(callerText(flagged)))
                .addAction(manualAction(context))
                .setSubText(context.getString(R.string.notif_ai_subtext))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(open)
                .setTimeoutAfter(30_000L)
                .setAutoCancel(true)
                .build()
            manager(context).notify(ID_CALLER, label)
        } catch (_: SecurityException) {
            HcSpikeLog.w("caller label unavailable")
        }
    }

    internal fun callerTitle(flagged: Boolean): Int =
        if (flagged) R.string.caller_flagged else R.string.caller_unknown

    internal fun callerText(flagged: Boolean): Int =
        if (flagged) R.string.caller_flagged_advice else R.string.caller_advice

    private fun manualAction(context: Context): Notification.Action {
        val pause = PendingIntent.getActivity(context, 61, SafePauseActivity.intent(context, PauseRequest.manual()),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Action.Builder(null, context.getString(R.string.pause_manual_action), pause).build()
    }

    /** Ongoing notification of the risk-window FGS: shown at once, not after the 10 s FGS delay. */
    fun protecting(context: Context): Notification {
        ensureChannels(context)
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val text = context.getString(R.string.protecting_text)
        return Notification.Builder(context, CHANNEL_PROTECTING)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setContentTitle(context.getString(R.string.protecting_title))
            .setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text))
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .addAction(manualAction(context))
            .setCategory(Notification.CATEGORY_SERVICE)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .apply {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
                }
            }
            .build()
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
