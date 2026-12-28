package vn.hoicon.sentinel.debug

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import vn.hoicon.rules.CallDirection
import vn.hoicon.rules.CallPhase
import vn.hoicon.rules.HashedPhone
import vn.hoicon.sentinel.SentinelServices
import vn.hoicon.sentinel.data.local.CallerMarks
import vn.hoicon.sentinel.sensing.CallSignalStore
import vn.hoicon.sentinel.sensing.CallStateMonitor
import vn.hoicon.sentinel.sensing.CallWindow
import vn.hoicon.sentinel.sensing.HcSpikeLog
import vn.hoicon.sentinel.sensing.HcTiming
import vn.hoicon.sentinel.sensing.RiskWindowService
import vn.hoicon.sentinel.sensing.ScreenedCall

/**
 * Debug-only test hook (P1-S2): stands in for `onScreenCall` on devices that can't receive a call (no SIM, e.g.
 * Firebase Test Lab). Opens a risk window for a call that "just ended" from a hidden number (no h1 at all), so R1
 * fires when a financial app opens within 10 minutes. Everything after this point is the production path.
 *
 *   adb shell am broadcast -f 0x20 -n vn.hoicon.sentinel/.debug.ScenarioReceiver -a vn.hoicon.debug.CALL
 *   adb shell am broadcast -f 0x20 -n vn.hoicon.sentinel/.debug.ScenarioReceiver -a vn.hoicon.debug.CLEAR
 *
 * (`-f 0x20` = FLAG_INCLUDE_STOPPED_PACKAGES, so it also reaches a force-stopped app.)
 */
class ScenarioReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_CALL -> simulateStrangerCall(context)
            ACTION_PHONE -> playPhone(context, intent)
            // The window notices the missing call on its next tick and closes itself.
            ACTION_CLEAR -> CallSignalStore.clear(context)
            ACTION_DEMO_PAIR -> demoPair(context)
            else -> HcSpikeLog.w("scenario: unknown action ${intent.action}")
        }
    }

    private companion object {
        const val ACTION_CALL = "vn.hoicon.debug.CALL"
        const val ACTION_PHONE = "vn.hoicon.debug.PHONE"
        const val ACTION_CLEAR = "vn.hoicon.debug.CLEAR"
        const val ACTION_DEMO_PAIR = "vn.hoicon.debug.DEMO_PAIR"
    }
}

/**
 * Plays one step of a call; everything after the screening callback is the production path:
 *
 *   … -a vn.hoicon.debug.PHONE --es phase RINGING [--es h1 <hash> --es tail 317] [--ez flagged true]
 *   … -a vn.hoicon.debug.PHONE --es phase CONNECTED        (answered)
 *   … -a vn.hoicon.debug.PHONE --es phase IDLE             (hung up)
 *   … -a vn.hoicon.debug.PHONE --es phase REAL             (read the phone's own state again)
 */
private fun playPhone(context: Context, intent: Intent) {
    val phase = CallPhase.entries.firstOrNull { it.name == intent.getStringExtra("phase") }
    CallStateMonitor.simulated = phase
    if (phase != CallPhase.RINGING) return
    val h1 = intent.getStringExtra("h1")
    val tail = intent.getStringExtra("tail")
    val phone = if (h1 != null && tail != null) HashedPhone(h1, tail) else null
    val flagged = intent.getBooleanExtra("flagged", false) || (phone != null && CallerMarks.isScam(phone.h1))
    CallWindow.open(context, System.currentTimeMillis(), phone, CallDirection.INCOMING, flagged, -1, quiet = false)
}

/** Same as `vn.hoicon.debug.CALL`: a hidden-number call that just ended opens the 10-minute risk window. Debug only. */
internal fun simulateStrangerCall(context: Context) {
    val now = System.currentTimeMillis()
    HcTiming.mark("call_simulated", now)
    CallSignalStore.save(
        context,
        ScreenedCall(
            phone = null,
            direction = CallDirection.INCOMING,
            verificationStatus = -1,
            flagged = false,
            trusted = false,
            screenedAtMs = now,
            lastInCallAtMs = now,
        ),
    )
    RiskWindowService.open(context)
    val sentinel = SentinelServices.of(context)
    val signal = CallSignalStore.load(context)?.toSignal(inCallNow = false)
    if (signal != null) sentinel.launch { sentinel.riskWindow.onCallScreened(signal, now) }
    vn.hoicon.sentinel.ui.sp.SpLocal.log(context, vn.hoicon.sentinel.ui.sp.SpLocal.Kind.CALL)
}

/**
 * Debug only: stands in for pairing when no backend is reachable (MuMu or an emulator without the local API), so the
 * new screens can be tried end to end. Stores a fictional session; anything that needs the server falls back to its
 * offline path. Release builds have no such action.
 *
 *   adb shell am broadcast -f 0x20 -n vn.hoicon.sentinel/.debug.ScenarioReceiver -a vn.hoicon.debug.DEMO_PAIR
 */
internal fun demoPair(context: Context) {
    vn.hoicon.sentinel.data.local.TokenStorage.create(context).save(
        vn.hoicon.sentinel.data.local.DeviceSession(
            deviceId = "demo-device", familyId = "demo-family", memberId = "demo-member",
            familyName = "Lan", accessToken = "demo", refreshToken = "demo",
        ),
    )
}
