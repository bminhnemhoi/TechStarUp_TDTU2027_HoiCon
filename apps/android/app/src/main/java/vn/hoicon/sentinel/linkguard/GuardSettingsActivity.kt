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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import vn.hoicon.sentinel.ui.SecondaryButton
import vn.hoicon.sentinel.ui.theme.HoiConTheme

class GuardSettingsActivity : ComponentActivity() {
    private var role by mutableStateOf(false)
    private var browsers by mutableStateOf(emptyList<Browser>())
    private var browser by mutableStateOf<Browser?>(null)
    private var pending by mutableStateOf<GuardPurpose?>(null)
    private var privateDns by mutableStateOf(false)
    private var message by mutableIntStateOf(0)
    private var count by mutableIntStateOf(0)
    private var quad9Requested = false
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
        lifecycleScope.launch(Dispatchers.IO) { DomainFeed.load(applicationContext) }
        setContent {
            HoiConTheme {
                BackHandler(pending != null) { pending = null }
                LaunchedEffect(Unit) {
                    lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
                        while (true) {
                            count = DomainFeed.count()
                            delay(3000)
                        }
                    }
                }
                val choice = pending
                if (choice == null) Options() else Consent(choice)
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
        GuardConsent.record(this, GuardPurpose.LOCAL_DNS, true)
        GuardConsent.record(this, GuardPurpose.QUAD9, quad9Requested)
        try {
            startForegroundService(service)
        } catch (_: IllegalStateException) {
            GuardVpnService.status.value = GuardVpnService.Status.OFF
            GuardConsent.record(this, GuardPurpose.QUAD9, false)
            GuardConsent.record(this, GuardPurpose.LOCAL_DNS, false)
            message = R.string.guard_dns_error
        }
    }

    private fun enable(choice: GuardPurpose): Unit {
        pending = null
        message = 0
        try {
            when (choice) {
                GuardPurpose.OPEN_LINKS -> {
                    BrowserRoute.save(this, browser ?: return)
                    val manager = getSystemService(RoleManager::class.java)
                    if (role) GuardConsent.record(this, choice, true)
                    else if (manager.isRoleAvailable(RoleManager.ROLE_BROWSER)) {
                        browserRequest.launch(manager.createRequestRoleIntent(RoleManager.ROLE_BROWSER))
                    } else message = R.string.guard_browser_error
                }
                GuardPurpose.LOCAL_DNS, GuardPurpose.QUAD9 -> {
                    quad9Requested = choice == GuardPurpose.QUAD9
                    if (anotherVpn()) message = R.string.guard_dns_conflict
                    else {
                        val request = VpnService.prepare(this)
                        if (request == null) startFilter() else dnsRequest.launch(request)
                    }
                }
            }
        } catch (_: ActivityNotFoundException) {
            message = if (choice == GuardPurpose.OPEN_LINKS) R.string.guard_browser_error else R.string.guard_dns_error
        }
    }

    @Composable
    private fun Consent(choice: GuardPurpose): Unit {
        val dns = choice == GuardPurpose.LOCAL_DNS
        OnboardingScaffold(
            scrollHint = true,
            actions = {
                PrimaryButton(getString(if (dns) R.string.guard_system_choice else R.string.guard_consent), { enable(choice) })
                if (dns) SecondaryButton(getString(R.string.guard_quad9_choice), { enable(GuardPurpose.QUAD9) })
                SecondaryButton(getString(R.string.e6_back), { pending = null })
            },
        ) {
            Text(getString(if (dns) R.string.guard_dns else R.string.guard_before), style = MaterialTheme.typography.headlineSmall)
            Text(getString(if (dns) R.string.guard_dns_consent else R.string.guard_browser_ask), style = MaterialTheme.typography.bodyLarge)
            if (dns) Text(getString(R.string.guard_quad9_consent), style = MaterialTheme.typography.bodyMedium)
            if (dns && privateDns) NoticePanel(getString(R.string.guard_dns_private))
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
                if (!active) PrimaryButton(getString(R.string.guard_browser_setup), { pending = GuardPurpose.OPEN_LINKS })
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
            if (status == GuardVpnService.Status.ERROR) NoticePanel(getString(R.string.guard_dns_error))
            if (enabled) {
                val queries by GuardVpnService.queries.collectAsState()
                val blocked by GuardVpnService.blocked.collectAsState()
                Text(getString(R.string.guard_dns_status, queries, blocked), style = MaterialTheme.typography.bodyMedium)
                if (GuardConsent.accepted(this@GuardSettingsActivity, GuardPurpose.QUAD9)) {
                    val replies by GuardVpnService.providerReplies.collectAsState()
                    val filtered by GuardVpnService.providerBlocks.collectAsState()
                    val failures by GuardVpnService.providerFailures.collectAsState()
                    Text(getString(R.string.guard_quad9_status, replies, filtered), style = MaterialTheme.typography.bodyMedium)
                    if (failures > 0) Text(getString(R.string.guard_quad9_fallback, failures), style = MaterialTheme.typography.bodyMedium)
                }
                SecondaryButton(getString(R.string.guard_dns_stop), { startService(service.setAction(GuardVpnService.STOP)) })
            } else if (status == GuardVpnService.Status.STARTING) {
                Text(getString(R.string.guard_dns_wait))
            } else {
                Text(getString(R.string.guard_dns_body), style = MaterialTheme.typography.bodyMedium)
                if (!privateDns) PrimaryButton(getString(R.string.guard_dns_setup), {
                    if (GuardVpnService.strictDns(connectivity)) privateDns = true
                    else pending = GuardPurpose.LOCAL_DNS
                })
            }
            if (privateDns) NoticePanel(getString(R.string.guard_dns_private))
            if (role || enabled) {
                Text(if (count > 0) getString(R.string.guard_feed, count) else getString(R.string.guard_basic),
                    style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
