package vn.hoicon.sentinel.intervention

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import java.io.IOException
import java.util.UUID
import java.util.concurrent.TimeUnit
import org.json.JSONException
import vn.hoicon.sentinel.MainActivity
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.SentinelServices
import vn.hoicon.sentinel.data.consent.ConsentLedger
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.pause.AskChildActivity
import vn.hoicon.sentinel.sensing.HcSpikeLog

private const val BINDING = "binding"
private const val ALERT = "alert"
private const val START = "start"
private const val MANUAL = "manual"
private const val REPLY_CHANNEL = "family_reply"

internal fun canQueueManual(manual: Boolean, posting: Boolean, offline: Boolean): Boolean =
    manual && !posting && offline

internal fun deliveryCurrent(start: Long, now: Long, manual: Boolean, attempt: Int): Boolean =
    start > 0 && now >= start && now - start < (if (manual) 120_000L else 300_000L) && (!manual || attempt == 0)

/** Keep distinct calls separate without storing the screening timestamp in WorkManager. */
internal fun manualWorkName(binding: String, episode: String): String =
    "family-manual-" + ConsentLedger.sha256Hex("$binding:$episode")

internal object FamilyDelivery {
    const val NOTIFICATION_ID = 6
    @Volatile var singleRecipient = false

    /** For [FamilyStatusActivity]. Lost with the process: the notification still brings the reply. */
    @Volatile var latest: FamilySent? = null
        private set

    /** The reply is already in front of the person: no notification about the same thing. */
    @Volatile var onScreen: FamilyReply? = null

    /** Only opaque handles go into work data. Never queue text, numbers, tokens or automatic alerts. */
    fun schedule(context: Context, session: String, alertId: String?, episode: String? = null): Boolean {
        val binding = TokenStorage.create(context).deliveryBinding(session, create = true) ?: return false
        val name = if (alertId == null) manualWorkName(binding, episode ?: return false) else "family-$binding-$alertId"
        val work = OneTimeWorkRequestBuilder<FamilyDeliveryWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInputData(workDataOf(BINDING to binding, MANUAL to (alertId == null), ALERT to alertId, START to System.currentTimeMillis()))
            .setInitialDelay(if (alertId == null) 0L else 5L, TimeUnit.SECONDS)
            .setBackoffCriteria(BackoffPolicy.LINEAR, 10L, TimeUnit.SECONDS)
            .build()
        return try {
            WorkManager.getInstance(context).enqueueUniqueWork(
                name, ExistingWorkPolicy.KEEP, work,
            )
            true
        } catch (error: IllegalStateException) {
            HcSpikeLog.w("family delivery worker unavailable", error)
            false
        }
    }

    fun post(context: Context, session: String, reason: AlertReason, manual: Boolean): Boolean {
        val id = AutoAlerts.api.postAlert(session, reason, manual) ?: return false
        latest = runCatching { UUID.fromString(id) }.getOrNull()?.let { FamilySent(it, System.currentTimeMillis(), singleRecipient) }
        schedule(context, session, id)
        return true
    }

    fun show(context: Context, title: Int, reply: FamilyReply? = null, single: Boolean = false): Unit {
        if (Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (!manager.areNotificationsEnabled()) return
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        val dial = PendingIntent.getActivity(context, 83,
            Intent(context, AskChildActivity::class.java).setAction(AskChildActivity.DIAL_ONLY), flags)
        val screen = if (reply == null) Intent(context, MainActivity::class.java) else FamilyStatusActivity.intent(context, reply, single)
        val open = PendingIntent.getActivity(context, if (reply == null) 84 else 85, screen, flags)
        fun notification(): NotificationCompat.Builder = NotificationCompat.Builder(context, REPLY_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setSubText(context.getString(R.string.notif_ai_subtext))
            .setContentIntent(open).setAutoCancel(true).setTimeoutAfter(300_000L)
        val hidden = notification().setContentTitle(context.getString(R.string.family_reply_hidden)).build()
        val detail = notification().setContentTitle(context.getString(title))
            .setContentText(context.getString(R.string.family_reply_check))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(hidden)
            .addAction(R.drawable.ic_stat_shield, context.getString(R.string.family_reply_dial), dial).build()
        try {
            manager.createNotificationChannel(NotificationChannel(REPLY_CHANNEL,
                context.getString(R.string.family_reply_channel), NotificationManager.IMPORTANCE_DEFAULT))
            manager.notify(NOTIFICATION_ID, detail)
        } catch (error: SecurityException) {
            HcSpikeLog.w("family notification unavailable", error)
        }
    }
}

/** A manual send gets one network attempt. Only read-only polling may repeat. */
class FamilyDeliveryWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val app = applicationContext
        val store = TokenStorage.create(app)
        val session = store.alertSession() ?: return Result.success()
        val binding = inputData.getString(BINDING) ?: return Result.success()
        val id = inputData.getString(ALERT)
        if (inputData.getBoolean(MANUAL, false) != (id == null)) return Result.failure()
        val start = inputData.getLong(START, 0L)
        fun allowed(): Boolean = store.deliveryBinding(session) == binding && !store.needsRepair &&
            store.pendingDeleteId == null && !store.alertUpdatePending() && SentinelServices.of(app).mayShare()
        fun fresh(): Boolean = deliveryCurrent(start, System.currentTimeMillis(), id == null, runAttemptCount)
        if (!allowed() || isStopped) return Result.success()
        if (!fresh()) {
            if (id == null && runAttemptCount == 0 && store.voiceAllowed()) {
                FamilyDelivery.show(app, R.string.family_send_failed)
            }
            return Result.success()
        }
        return try {
            if (id == null) {
                if (!store.voiceAllowed()) return Result.success()
                val me = AutoAlerts.api.me(session)
                FamilyDelivery.singleRecipient = AlertApi.singleRecipient(me)
                if (!allowed() || !fresh() || isStopped || !store.voiceAllowed()) return Result.success()
                val sent = AlertApi.hasRecipient(me) && FamilyDelivery.post(app, session, AlertReason.VOICE, true)
                if (allowed()) FamilyDelivery.show(app, if (sent) R.string.family_send_done else R.string.family_send_failed)
            } else {
                val alertId = try {
                    UUID.fromString(id)
                } catch (_: IllegalArgumentException) {
                    return Result.failure()
                }
                val reply = AutoAlerts.api.reply(session, alertId)
                val title = when (reply) {
                    FamilyReply.SCAM -> R.string.family_reply_scam
                    FamilyReply.CALL_ME -> R.string.family_reply_call
                    FamilyReply.KNOWN -> R.string.family_reply_known
                    null -> return Result.retry()
                }
                if (allowed() && fresh() && !isStopped && FamilyDelivery.onScreen != reply) {
                    FamilyDelivery.show(app, title, reply, FamilyDelivery.latest?.takeIf { it.id == alertId }?.single == true)
                }
            }
            Result.success()
        } catch (failure: IOException) {
            if (id == null && allowed()) FamilyDelivery.show(app, R.string.family_send_failed)
            if (id != null && failure !is AlertFailure) Result.retry() else Result.failure()
        } catch (_: JSONException) {
            Result.failure()
        }
    }
}
