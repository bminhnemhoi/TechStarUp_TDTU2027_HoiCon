package vn.hoicon.sentinel.linkguard

import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.withResumed
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.BuildConfig
import vn.hoicon.sentinel.pause.Speaker
import vn.hoicon.sentinel.ui.ListenButton
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import vn.hoicon.sentinel.ui.SecondaryButton
import vn.hoicon.sentinel.ui.theme.RiskCriticalFg
import vn.hoicon.sentinel.ui.theme.RiskLowFg
import vn.hoicon.sentinel.ui.theme.RiskMediumFg

/** Exported boundary. No intent extras are forwarded. No network requests use the incoming URL. */
class LinkGateActivity : ComponentActivity() {
    private var error by mutableStateOf(false)
    private var forwarding = false

    internal companion object {
        /** Shows the verdict; never opens the browser by itself. */
        fun checkOnly(context: Context, link: String): Intent =
            Intent(Intent.ACTION_SEND, null, context, LinkGateActivity::class.java).setType("text/plain").putExtra(Intent.EXTRA_TEXT, link)
    }

    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (!BuildConfig.DEBUG) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)
        val direct = intent.action == Intent.ACTION_VIEW
        val raw = when {
            direct -> intent.dataString
            intent.action == Intent.ACTION_SEND && intent.type == "text/plain" ->
                intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()
            else -> null
        }.orEmpty()
        setContent {
            var result by remember { mutableStateOf<LinkCheck?>(null) }
            // Never fade a warning or delay an automatic hand-off to the browser.
            val risk = result?.risk
            MotionScreen(depth = if (risk == Risk.UNKNOWN || (risk == Risk.OFFICIAL && !direct)) 1 else 0) {
                val browsers = remember { BrowserRoute.available(this) }
                val browser = remember { BrowserRoute.selected(this, browsers) }
                LaunchedEffect(Unit) {
                    val check = withContext(Dispatchers.IO) {
                        DomainFeed.load(applicationContext)
                        LinkPolicy.check(raw, DomainFeed::listed)
                    }
                    lifecycle.withResumed {
                        result = check
                        if (direct && browser != null && check.risk == Risk.OFFICIAL &&
                            BrowserRoute.holdsRole(this@LinkGateActivity) &&
                            GuardConsent.accepted(this@LinkGateActivity, GuardPurpose.OPEN_LINKS)
                        ) forward(browser, raw)
                    }
                }
                result?.let { check -> Warning(check, browser?.let { listOf(it) } ?: browsers, raw) }
            }
        }
    }

    private fun forward(browser: Browser, raw: String): Unit {
        if (forwarding) return
        forwarding = true
        if (BrowserRoute.open(this, browser, raw)) finish()
        else {
            error = true
            forwarding = false
        }
    }

    override fun onStop(): Unit {
        Speaker.stop()
        super.onStop()
    }

    @Composable
    private fun Warning(check: LinkCheck, targets: List<Browser>, raw: String): Unit {
        val risk = check.risk
        val stop = risk == Risk.BLOCK || risk == Risk.INVALID
        val title = getString(when (risk) {
            Risk.OFFICIAL -> R.string.guard_status_ok
            Risk.UNKNOWN -> R.string.guard_unknown
            Risk.CAUTION -> R.string.guard_caution
            Risk.BLOCK -> R.string.guard_blocked
            Risk.INVALID -> R.string.guard_invalid
        })
        val advice = getString(when (risk) {
            Risk.OFFICIAL -> R.string.lookup_tip_safe
            Risk.UNKNOWN -> R.string.guard_preview_tip
            else -> R.string.guard_stop
        })
        val critical = stop || risk == Risk.CAUTION
        val official = risk == Risk.OFFICIAL
        val color = when {
            official -> RiskLowFg
            critical -> RiskCriticalFg
            else -> RiskMediumFg
        }
        val icon = when {
            official -> R.drawable.ic_shield_check
            critical -> R.drawable.ic_risk_danger
            else -> R.drawable.ic_risk_unknown
        }
        val single = targets.singleOrNull()
        val longName = single != null && single.label.length > 12
        var wait by remember { mutableIntStateOf(if (official) 0 else -1) }
        LaunchedEffect(wait) {
            if (wait > 0) {
                delay(1000)
                wait--
            }
        }
        OnboardingScaffold(
            sideActions = true,
            actions = {
                PrimaryButton(getString(R.string.guard_return), ::finish)
                if (risk == Risk.UNKNOWN) {
                    SecondaryButton(getString(R.string.guard_preview), {
                        Speaker.stop()
                        startActivity(Intent(this@LinkGateActivity, ReadOnlyActivity::class.java).putExtra(ReadOnlyActivity.IntentKey, raw))
                    })
                }
                if (!stop && !error && single != null) {
                    when {
                        wait < 0 -> SecondaryButton(
                            if (risk == Risk.UNKNOWN && !longName) getString(R.string.guard_browser_option, single.label)
                            else getString(R.string.guard_more),
                            { wait = 3 },
                        )
                        wait > 0 -> Text(getString(R.string.guard_wait, wait), style = MaterialTheme.typography.bodyMedium)
                        else -> SecondaryButton(
                            if (longName) getString(R.string.guard_open_short) else getString(R.string.guard_open, single.label),
                            { forward(single, raw) },
                        )
                    }
                }
            },
        ) {
            Icon(painterResource(icon),
                contentDescription = null, tint = color, modifier = Modifier.size(56.dp))
            Text(title, color = color, style = MaterialTheme.typography.headlineSmall)
            if (check.host.isNotEmpty()) Text(check.host, style = MaterialTheme.typography.bodyMedium)
            Text(advice, style = MaterialTheme.typography.bodyLarge)
            if (!stop && longName) Text(getString(R.string.guard_open, single.label), style = MaterialTheme.typography.bodyMedium)
            if (!official) ListenButton(getString(R.string.pause_replay), { Speaker.speak(this@LinkGateActivity, listOf(advice)) })
            if (!stop && (error || targets.isEmpty())) NoticePanel(getString(R.string.guard_browser_error))
            if (!stop && targets.size > 1) {
                if (wait < 0) SecondaryButton(getString(R.string.guard_more), { wait = 3 })
                else if (wait > 0) Text(getString(R.string.guard_wait, wait))
                else for (target in targets) SecondaryButton(getString(R.string.guard_open, target.label), { forward(target, raw) })
            }
        }
    }
}
