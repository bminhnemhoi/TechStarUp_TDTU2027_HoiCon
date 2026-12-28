package vn.hoicon.sentinel.linkguard

import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.net.toUri
import androidx.core.content.edit

internal data class Browser(val packageId: String, val label: String)

internal object BrowserRoute {
    fun holdsRole(context: Context): Boolean =
        context.getSystemService(RoleManager::class.java).isRoleHeld(RoleManager.ROLE_BROWSER)

    private fun view(url: String): Intent =
        Intent(Intent.ACTION_VIEW, url.toUri()).addCategory(Intent.CATEGORY_BROWSABLE)

    /** Resolve a neutral URL, never the incoming link. Never select a deep-link handler or ourselves. */
    fun available(context: Context): List<Browser> {
        val pm = context.packageManager
        val flags = PackageManager.MATCH_ALL or PackageManager.GET_RESOLVED_FILTER or PackageManager.MATCH_DEFAULT_ONLY
        return pm.queryIntentActivities(view("https://example.invalid/"), flags)
            .filter { it.filter?.countDataAuthorities() == 0 && it.activityInfo.exported && it.activityInfo.enabled }
            .filterNot { it.activityInfo.packageName == context.packageName || it.activityInfo.name == LinkGateActivity::class.java.name }
            .distinctBy { it.activityInfo.packageName }
            .map { Browser(it.activityInfo.packageName, it.loadLabel(pm).toString().take(40)) }
    }

    fun selected(context: Context, browsers: List<Browser>): Browser? {
        val current = context.packageManager.resolveActivity(view("https://example.invalid/"), PackageManager.MATCH_DEFAULT_ONLY)
            ?.activityInfo?.packageName
        val saved = context.getSharedPreferences("link_browser", Context.MODE_PRIVATE).getString("package", null)
        return browsers.firstOrNull { it.packageId == current } ?: browsers.firstOrNull { it.packageId == saved }
    }

    fun save(context: Context, browser: Browser): Unit {
        context.getSharedPreferences("link_browser", Context.MODE_PRIVATE).edit { putString("package", browser.packageId) }
    }

    /** Do not propagate caller flags, ClipData, selectors, referrers or package choices. */
    fun open(context: Context, browser: Browser, raw: String): Boolean {
        if (browser !in available(context)) return false
        return try {
            context.startActivity(view(raw).setPackage(browser.packageId))
            true
        } catch (_: android.content.ActivityNotFoundException) {
            false
        } catch (_: SecurityException) {
            false
        }
    }
}
