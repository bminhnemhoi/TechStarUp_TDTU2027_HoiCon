package vn.hoicon.sentinel

import vn.hoicon.sentinel.sensing.SensorPermissions
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay
import kotlinx.coroutines.Job
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.compose.runtime.setValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.getValue
import android.Manifest
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import vn.hoicon.sentinel.sensing.HcSpikeLog
import vn.hoicon.sentinel.sensing.SensorPermission

/**
 * Opens the system page (or dialog) for one sensing permission. Shared by the home screen and the onboarding E4 so both
 * behave the same. Create it while the activity is being constructed (it registers result launchers); [onChanged] runs
 * when the user comes back from a role / permission dialog.
 */
class PermissionOpener(private val activity: ComponentActivity, private val onChanged: () -> Unit) {
    private val roleRequest = activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { onChanged() }

    private val runtimeRequest = activity.registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        // Permanently denied: the dialog no longer shows, so send the user to the app's settings page instead.
        if (!ok) openSettings(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, withPackage = true)
        onChanged()
    }

    /** The permission whose page the person came back from last. Still not granted ⇒ the guide says so instead of looking unchanged. */
    var tried by mutableStateOf<SensorPermission?>(null)
        private set
    private var asked: SensorPermission? = null
    private var watching: Job? = null

    init {
        activity.lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onResume(owner: LifecycleOwner) {
                watching?.cancel()
                tried = asked
                asked = null
            }
        })
    }

    fun open(permission: SensorPermission) {
        asked = permission
        returnWhenGranted(permission)
        when (permission) {
            SensorPermission.CALL_SCREENING_ROLE -> roleRequest.launch(
                activity.getSystemService(RoleManager::class.java).createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING),
            )
            SensorPermission.DISPLAY_OVER_APPS -> openSettings(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, withPackage = true)
            SensorPermission.USAGE_ACCESS -> openOwnPage(Settings.ACTION_USAGE_ACCESS_SETTINGS, Settings.ACTION_USAGE_ACCESS_SETTINGS)
            SensorPermission.NOTIFICATIONS -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                runtimeRequest.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                startSafely(
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName),
                )
            }
            // SafePause's own battery page, or the list of all apps: the direct "allow" dialog needs REQUEST_IGNORE_BATTERY_OPTIMIZATIONS (Play-restricted).
            SensorPermission.BATTERY_UNRESTRICTED -> openOwnPage(BATTERY_DETAIL, Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        }
    }

    /**
     * The Settings pages do not close by themselves: once the switch is on, bring this screen back so nobody has to find the way.
     * Stops as soon as the person returns on their own. Without "hiện trên ứng dụng khác" Android may refuse; "Quay lại" still works.
     */
    private fun returnWhenGranted(permission: SensorPermission) {
        watching?.cancel()
        val page = permission != SensorPermission.CALL_SCREENING_ROLE && permission != SensorPermission.NOTIFICATIONS
        if (!page || SensorPermissions.isGranted(activity, permission)) return
        watching = activity.lifecycleScope.launch {
            withTimeoutOrNull(WATCH_MS) {
                while (!SensorPermissions.isGranted(activity, permission)) delay(POLL_MS)
                delay(SEEN_MS) // long enough to see the switch move
                activity.startActivity(
                    Intent(activity, activity.javaClass).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP),
                )
            }
        }
    }

    /** Opens the page where an item that is on is switched off (withdrawing consent, ADR consent ledger). */
    fun openToDisable(permission: SensorPermission) {
        if (permission == SensorPermission.USAGE_ACCESS || permission == SensorPermission.BATTERY_UNRESTRICTED) return open(permission)
        val action = disableAction(permission)
        val withPackage = action == Settings.ACTION_MANAGE_OVERLAY_PERMISSION || action == Settings.ACTION_APPLICATION_DETAILS_SETTINGS
        if (permission == SensorPermission.NOTIFICATIONS) {
            startSafely(Intent(action).putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName))
        } else {
            openSettings(action, withPackage)
        }
    }

    companion object {
        private const val WATCH_MS = 3 * 60_000L
        private const val POLL_MS = 400L
        private const val SEEN_MS = 500L

        /** AOSP page "App battery usage" of one app; the constant is not public in the SDK, and not every phone has the page. */
        private const val BATTERY_DETAIL = "android.settings.VIEW_ADVANCED_POWER_USAGE_DETAIL"

        /** The settings page that turns an item off: the default-apps list for the call-screening role, the item's own page for the rest. */
        fun disableAction(permission: SensorPermission): String = when (permission) {
            SensorPermission.CALL_SCREENING_ROLE -> Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS
            SensorPermission.DISPLAY_OVER_APPS -> Settings.ACTION_MANAGE_OVERLAY_PERMISSION
            SensorPermission.USAGE_ACCESS -> Settings.ACTION_USAGE_ACCESS_SETTINGS
            SensorPermission.NOTIFICATIONS -> Settings.ACTION_APP_NOTIFICATION_SETTINGS
            SensorPermission.BATTERY_UNRESTRICTED -> Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS
        }
    }

    private fun openSettings(action: String, withPackage: Boolean = false) {
        val intent = Intent(action)
        if (withPackage) intent.data = Uri.fromParts("package", activity.packageName, null)
        startSafely(intent)
    }

    /** [action] for SafePause only (one switch to find instead of a list of every app); [list] on phones without that page. */
    private fun openOwnPage(action: String, list: String) {
        try {
            activity.startActivity(Intent(action, Uri.fromParts("package", activity.packageName, null)))
        } catch (e: ActivityNotFoundException) {
            openSettings(list)
        } catch (e: SecurityException) { // some makers do not export the page
            openSettings(list)
        }
    }

    private fun startSafely(intent: Intent) {
        try {
            activity.startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            HcSpikeLog.w("settings page missing: ${intent.action}", e)
            activity.startActivity(Intent(Settings.ACTION_SETTINGS))
        }
    }
}
