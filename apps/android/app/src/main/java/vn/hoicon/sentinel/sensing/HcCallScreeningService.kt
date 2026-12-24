package vn.hoicon.sentinel.sensing

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import android.telecom.Connection
import vn.hoicon.sentinel.CallProtection
import vn.hoicon.rules.CallDirection
import vn.hoicon.rules.CallSignal
import vn.hoicon.rules.PhoneHasher
import vn.hoicon.rules.RiskEngine
import vn.hoicon.sentinel.SentinelServices
import vn.hoicon.sentinel.ui.sp.SpLocal

/**
 * Bound by Telecom for calls whose number is NOT in the address book (role CALL_SCREENING) — this is the
 * "unknown number" signal, without READ_CONTACTS / READ_CALL_LOG (ADR-001).
 * Observe only: always allows the call, never silences, rejects or hides it.
 */
class HcCallScreeningService : CallScreeningService() {
    override fun onCreate() {
        super.onCreate()
        // Starts loading the threat list in the background before the first call is screened (cold process).
        SentinelServices.of(this)
    }

    override fun onScreenCall(callDetails: Call.Details) {
        val now = System.currentTimeMillis()
        HcTiming.mark("call_screened", now)
        respondToCall(callDetails, CallResponse.Builder().build())

        // The raw number lives only inside this expression; only h1 + last3 are kept.
        val hashed = callDetails.handle?.schemeSpecificPart?.let(PhoneHasher::hash)
        val direction = if (callDetails.callDirection == Call.Details.DIRECTION_OUTGOING) {
            CallDirection.OUTGOING
        } else {
            CallDirection.INCOMING
        }
        val verification = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            callDetails.callerNumberVerificationStatus
        } else {
            -1
        }
        if (vn.hoicon.sentinel.BuildConfig.DEBUG && direction == CallDirection.INCOMING) {
            val plus = callDetails.handle?.schemeSpecificPart?.startsWith("+")
            HcSpikeLog.i("lab incoming verification=$verification plus=$plus")
        }
        val flagged = hashed != null && (LocalLists.isFlagged(hashed.h1) || CallProtection.marked(this, hashed.h1))
        val shown = CallProtection.screen(
            screenedAt = now,
            incoming = callDetails.callDirection == Call.Details.DIRECTION_INCOMING && callDetails.handle?.scheme == "tel",
            h1 = hashed?.h1,
            last3 = hashed?.last3,
            foreign = callDetails.handle?.schemeSpecificPart?.let(PhoneHasher::toE164)?.startsWith("+84") == false,
            spoofed = Build.VERSION.SDK_INT >= 30 && verification == Connection.VERIFICATION_STATUS_FAILED,
            flagged = flagged,
        )
        // Incoming caller ID can be spoofed. A callback never lowers an existing risk window.
        val next = CallSignal(
            phone = hashed,
            direction = direction,
            trusted = trustedCallback(direction, flagged, hashed != null && LocalLists.isTrusted(hashed.h1)),
            flagged = flagged,
            startedAtMs = now,
            endedAtMs = null,
        )
        if (!shown && direction == CallDirection.INCOMING) Notifications.showCaller(this, flagged)
        // The home counter and the 7-day history: last 3 digits only, on this phone only, off the call path.
        if (direction == CallDirection.INCOMING) {
            SentinelServices.of(this).launch { SpLocal.log(applicationContext, SpLocal.Kind.CALL, tail = hashed?.last3, now = now) }
        }
        // SEC-6: fold into the window that may already be open — a later call never lowers the risk.
        val stored = CallSignalStore.load(this)
        val open = stored?.toSignal(inCallNow = false)
        val merged = RiskEngine.mergeCall(open, next)
        val call = if (stored != null && merged === open) stored else ScreenedCall.from(merged, verification, now)
        if (call !== stored) CallSignalStore.save(this, call)
        HcSpikeLog.i(
            "screened dir=${direction.wire} verification=$verification flagged=${next.flagged} " +
                "trusted=${next.trusted} merged=${open != null && merged !== next} window_flagged=${call.flagged} " +
                "api=${Build.VERSION.SDK_INT}",
        )
        if (!call.trusted) {
            RiskWindowService.open(this, if (direction == CallDirection.INCOMING && !next.trusted) now else 0L)
            // Observable window state + `risk_window_opened` event: background thread, after the window is open.
            val sentinel = SentinelServices.of(this)
            val signal = call.toSignal(inCallNow = true)
            sentinel.launch { sentinel.riskWindow.onCallScreened(signal, now) }
        }
    }
}

internal fun trustedCallback(direction: CallDirection, flagged: Boolean, selected: Boolean): Boolean =
    direction == CallDirection.OUTGOING && !flagged && selected
