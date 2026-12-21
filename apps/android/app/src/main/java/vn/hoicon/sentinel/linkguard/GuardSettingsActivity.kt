package vn.hoicon.sentinel.linkguard

import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import vn.hoicon.sentinel.ui.SecondaryButton

class GuardSettingsActivity : ComponentActivity() {
    private var role by mutableStateOf(false)
    private var browsers by mutableStateOf(emptyList<Browser>())
    private var browser by mutableStateOf<Browser?>(null)
    private var confirmBrowser by mutableStateOf(false)
    private var privateDns by mutableStateOf(false)
    private var message by mutableIntStateOf(0)
    private val connectivity: ConnectivityManager get() = getSystemService(ConnectivityManager::class.java)
    private val service: Intent get() = Intent(this, GuardVpnService::class.java)

    private val browserRequest = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        role = BrowserRoute.holdsRole(this)
        if (role && it.resultCode == RESULT_OK) GuardConsent.record(this, GuardPurpose.OPEN_LINKS, true)
    }
    private val dnsRequest = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        if (it.resultCode == RESULT_OK && VpnService.prepare(this) == null) startFilter()
    }

    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)
        setContent {
            MotionScreen(depth = if (confirmBrowser) 1 else 0) {
                BackHandler(confirmBrowser) { confirmBrowser = false }
                if (confirmBrowser) BrowserConsent() else Options()
            }
        }
    }

    override fun onResume(): Unit {
        super.onResume()
        browsers = BrowserRoute.available(this)
        browser = BrowserRoute.selected(this, browsers)
        role = BrowserRoute.holdsRole(this)
        privateDns = GuardVpnService.strictDns(connectivity)
        if (!role && GuardConsent.accepted(this, GuardPurpose.OPEN_LINKS)) {
            GuardConsent.record(this, GuardPurpose.OPEN_LINKS, false)
        }
    }

    private fun anotherVpn(): Boolean =
        connectivity.getNetworkCapabilities(connectivity.activeNetwork)?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) == true

    private fun startFilter(): Unit {
        if (GuardVpnService.strictDns(connectivity)) {
            privateDns = true
            return
        }
        if (anotherVpn()) {
            message = R.string.guard_dns_conflict
            return
        }
        GuardVpnService.status.value = GuardVpnService.Status.STARTING
        GuardConsent.recordFilter(this, true)
        try {
            startForegroundService(service)
        } catch (_: IllegalStateException) {
            GuardVpnService.status.value = GuardVpnService.Status.OFF
            GuardConsent.recordFilter(this, false)
            message = R.string.guard_dns_error
        }
    }

    private fun enableFilter(): Unit {
        message = 0
        privateDns = GuardVpnService.strictDns(connectivity)
        if (privateDns) return
        if (anotherVpn()) {
            message = R.string.guard_dns_conflict
            return
        }
        try {
            val request = VpnService.prepare(this)
            if (request == null) startFilter() else dnsRequest.launch(request)
        } catch (_: ActivityNotFoundException) {
            message = R.string.guard_dns_error
        }
    }

    private fun enableBrowser(): Unit {
        confirmBrowser = false
        message = 0
        BrowserRoute.save(this, browser ?: return)
        val manager = getSystemService(RoleManager::class.java)
        try {
            if (role) GuardConsent.record(this, GuardPurpose.OPEN_LINKS, true)
            else if (manager.isRoleAvailable(RoleManager.ROLE_BROWSER)) {
                browserRequest.launch(manager.createRequestRoleIntent(RoleManager.ROLE_BROWSER))
            } else message = R.string.guard_browser_error
        } catch (_: ActivityNotFoundException) {
            message = R.string.guard_browser_error
        }
    }

    @Composable
    private fun BrowserConsent(): Unit {
        OnboardingScaffold(
            scrollHint = true,
            actions = {
                PrimaryButton(getString(R.string.guard_consent), ::enableBrowser)
                SecondaryButton(getString(R.string.e6_back), { confirmBrowser = false })
            },
        ) {
            Text(getString(R.string.guard_before), style = MaterialTheme.typography.headlineSmall)
            Text(getString(R.string.guard_browser_ask), style = MaterialTheme.typography.bodyLarge)
            Text(getString(R.string.guard_update), style = MaterialTheme.typography.bodyMedium)
        }
    }

    @Composable
    private fun Options(): Unit {
        val status by GuardVpnService.status.collectAsState()
        val enabled = status == GuardVpnService.Status.ACTIVE
        val app = browser
        OnboardingScaffold(
            scrollHint = true,
            actions = { SecondaryButton(getString(R.string.e6_back), ::finish) },
        ) {
            Text(getString(R.string.guard_title), style = MaterialTheme.typography.headlineSmall)
            if (message != 0) NoticePanel(getString(message))
            Text(getString(R.string.guard_before), style = MaterialTheme.typography.titleLarge)
            if (app == null) {
                Text(getString(if (browsers.isEmpty()) R.string.guard_browser_missing else R.string.guard_browser_choose))
                for (candidate in browsers) SecondaryButton(candidate.label, {
                    browser = candidate
                    if (role) BrowserRoute.save(this@GuardSettingsActivity, candidate)
                })
            } else {
                val active = role && GuardConsent.accepted(this@GuardSettingsActivity, GuardPurpose.OPEN_LINKS)
                Text(getString(if (active) R.string.guard_browser_ready else R.string.guard_browser_body, app.label),
                    style = MaterialTheme.typography.bodyMedium)
                if (!active) PrimaryButton(getString(R.string.guard_browser_setup), { confirmBrowser = true })
            }
            if (role) {
                SecondaryButton(getString(R.string.guard_browser_change), {
                    try {
                        startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS))
                    } catch (_: ActivityNotFoundException) {
                        message = R.string.guard_browser_error
                    }
                })
            }
            HorizontalDivider()
            Text(getString(R.string.guard_dns), style = MaterialTheme.typography.titleLarge)
            if (enabled) {
                val blocked by GuardVpnService.blocked.collectAsState()
                val limited by GuardVpnService.usingFallback.collectAsState()
                Text(getString(if (limited) R.string.guard_dns_limited else R.string.guard_dns_running),
                    style = MaterialTheme.typography.bodyMedium)
                if (blocked > 0) Text(getString(R.string.guard_dns_status, blocked), style = MaterialTheme.typography.bodyMedium)
                SecondaryButton(getString(R.string.guard_dns_stop), { startService(service.setAction(GuardVpnService.STOP)) })
            } else if (status == GuardVpnService.Status.STARTING) {
                Text(getString(R.string.guard_dns_wait))
            } else if (privateDns) {
                NoticePanel(getString(R.string.guard_dns_private))
            } else {
                if (status == GuardVpnService.Status.ERROR) NoticePanel(getString(R.string.guard_dns_error))
                Text(getString(R.string.guard_dns_consent), style = MaterialTheme.typography.bodyMedium)
                PrimaryButton(getString(R.string.guard_dns_setup), ::enableFilter)
            }
        }
    }
}
