package vn.hoicon.sentinel.work

import android.content.Context
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit
import vn.hoicon.sentinel.linkguard.GuardVpnService
import vn.hoicon.sentinel.sensing.Notifications
import vn.hoicon.sentinel.sensing.SensorPermission
import vn.hoicon.sentinel.sensing.SensorPermissions

/**
 * Notices a permission that was on when the person last looked at the app and is off now. Says so once per loss; one the
 * person switched off (and saw in the app) is never nagged about. Works without a family member, network or server.
 */
object GuardCheck {
    /** Without one of these the pause cannot open, or opens only as a notification. */
    private val CORE = setOf(SensorPermission.CALL_SCREENING_ROLE, SensorPermission.USAGE_ACCESS, SensorPermission.DISPLAY_OVER_APPS)

    private fun prefs(context: Context) = context.getSharedPreferences("guard_check", Context.MODE_PRIVATE)

    /** The app is open and shows what is missing: that is now the known state. */
    fun seen(context: Context, granted: Set<SensorPermission>) {
        prefs(context).edit().putStringSet("on", granted.mapTo(mutableSetOf()) { it.name }).apply()
        Notifications.cancelGuardOff(context)
        GuardVpnService.resume(context)
    }

    internal fun lost(before: Set<String>, granted: Set<SensorPermission>): Set<SensorPermission> =
        CORE.filterTo(mutableSetOf()) { it.name in before && it !in granted }

    fun run(context: Context) {
        GuardVpnService.resume(context)
        val before = prefs(context).getStringSet("on", null).orEmpty().toSet()
        val lost = lost(before, SensorPermissions.granted(context))
        if (lost.isEmpty()) return
        prefs(context).edit().putStringSet("on", before - lost.map { it.name }.toSet()).apply()
        Notifications.showGuardOff(context)
    }
}

class GuardCheckWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        GuardCheck.run(applicationContext)
        return Result.success()
    }
}

object GuardCheckScheduler {
    fun schedule(context: Context) {
        val request = PeriodicWorkRequestBuilder<GuardCheckWorker>(6, TimeUnit.HOURS).build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork("hoicon-guard-check", ExistingPeriodicWorkPolicy.KEEP, request)
    }
}
