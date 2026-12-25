package vn.hoicon.sentinel

import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import vn.hoicon.sentinel.sensing.SensorPermission

/**
 * The words this phone's own Settings and permission dialog show, in the phone's language, so "bấm …" names exactly what
 * the person sees (an English phone says "Unrestricted", not "Không hạn chế"). A word that this Android version or maker
 * does not have is null: the screen then falls back to its own general wording.
 */
class SystemWords(context: Context) {
    private val pm = context.packageManager

    /** Android 14+: a row to open before the choices; older versions show the choices at once. */
    val batteryRow: String? = word(SETTINGS, "manager_battery_usage_allow_background_usage_title")
    val batteryFree: String? = word(SETTINGS, "manager_battery_usage_unrestricted_title")
    val usageSwitch: String? = word(SETTINGS, "permit_usage_access")
    val overlaySwitch: String? = word(SETTINGS, "permit_draw_overlay")
    val dialogAllow: String? = DIALOG.firstNotNullOfOrNull { word(it, "grant_dialog_button_allow") }
    val roleQuestion: String? = DIALOG.firstNotNullOfOrNull { word(it, "role_call_screening_request_title", "SafePause") }

    /** What Settings calls each permission: the app uses the same name, so it is found at a glance. */
    private val names: Map<SensorPermission, String?> = mapOf(
        SensorPermission.CALL_SCREENING_ROLE to DIALOG.firstNotNullOfOrNull { word(it, "role_call_screening_short_label") },
        SensorPermission.NOTIFICATIONS to word(SETTINGS, "configure_notification_settings"),
        SensorPermission.USAGE_ACCESS to word(SETTINGS, "usage_access"),
        SensorPermission.DISPLAY_OVER_APPS to word(SETTINGS, "system_alert_window_settings"),
        SensorPermission.BATTERY_UNRESTRICTED to word(SETTINGS, "battery_details_title"),
    )

    fun name(permission: SensorPermission): String? = names[permission]
    val roleSet: String? = DIALOG.firstNotNullOfOrNull { word(it, "request_role_set_as_default") }

    @SuppressLint("DiscouragedApi") // another app's resources have no compile-time ids
    private fun word(pkg: String, name: String, vararg args: Any): String? = try {
        val res = pm.getResourcesForApplication(pkg)
        // Google's permission dialog is installed under its own name but keeps Android's name on its resources.
        listOf(pkg, AOSP_DIALOG).map { res.getIdentifier(name, "string", it) }.firstOrNull { it != 0 }?.let { if (args.isEmpty()) res.getString(it) else res.getString(it, *args) }?.trim()?.takeIf { it.isNotEmpty() && '%' !in it }
    } catch (_: PackageManager.NameNotFoundException) {
        null
    } catch (_: android.content.res.Resources.NotFoundException) {
        null
    }

    private companion object {
        const val SETTINGS = "com.android.settings"
        const val AOSP_DIALOG = "com.android.permissioncontroller"
        val DIALOG = listOf("com.google.android.permissioncontroller", AOSP_DIALOG)
    }
}
