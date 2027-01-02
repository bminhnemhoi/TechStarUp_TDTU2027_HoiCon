package vn.hoicon.sentinel.sensing

import android.content.Context
import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import android.telecom.Connection
import vn.hoicon.sentinel.CallProtection
import vn.hoicon.rules.CallDirection
import vn.hoicon.rules.CallPhase
import vn.hoicon.rules.CallSignal
import vn.hoicon.rules.HashedPhone
import vn.hoicon.rules.PhoneHasher
import vn.hoicon.rules.RiskEngine
import vn.hoicon.sentinel.SentinelServices
import vn.hoicon.sentinel.data.local.CallerMarks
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
        val flagged = hashed != null && (LocalLists.isFlagged(hashed.h1) || CallerMarks.isScam(hashed.h1) || CallProtection.marked(this, hashed.h1))
        val shown = CallProtection.screen(
            screenedAt = now,
            incoming = callDetails.callDirection == Call.Details.DIRECTION_INCOMING && callDetails.handle?.scheme == "tel",
            h1 = hashed?.h1,
            last3 = hashed?.last3,
            foreign = callDetails.handle?.schemeSpecificPart?.let(PhoneHasher::toE164)?.startsWith("+84") == false,
            spoofed = Build.VERSION.SDK_INT >= 30 && verification == Connection.VERIFICATION_STATUS_FAILED,
            flagged = flagged,
        )
        CallWindow.open(this, now, hashed, direction, flagged, verification, quiet = shown)
    }
}

/** Everything that follows a screened call. Also the entry of the debug call player, so a played call runs the same code. */
internal object CallWindow {
    fun open(context: Context, now: Long, hashed: HashedPhone?, direction: CallDirection, flagged: Boolean, verification: Int, quiet: Boolean) {
        val app = context.applicationContext
        // Incoming caller ID can be spoofed. A callback never lowers an existing risk window.
        val next = CallSignal(
            phone = hashed,
            direction = direction,
            trusted = trustedCallback(direction, flagged, hashed != null && LocalLists.isTrusted(hashed.h1)),
            flagged = flagged,
            startedAtMs = now,
            endedAtMs = null,
            talkedMs = 0L,
            known = hashed != null && CallerMarks.isKnown(hashed.h1),
        )
        // The home counter and the 7-day history: last 3 digits only, on this phone only, off the call path.
        if (direction == CallDirection.INCOMING) {
            SentinelServices.of(context).launch {
                SpLocal.log(app, SpLocal.Kind.CALL, tail = hashed?.last3, now = now)
                if (hashed != null) CallerMarks.remember(app, now, hashed.h1)
            }
        }
        // SEC-6: fold into the window that may already be open — a later call never lowers the risk.
        val stored = CallSignalStore.load(context)
        val open = stored?.toSignal(inCallNow = false)
        val merged = RiskEngine.mergeCall(open, next)
        val phase = if (merged === next) CallPhase.IDLE else stored?.talk?.phase ?: CallPhase.IDLE
        val call = if (stored != null && merged === open) stored else ScreenedCall.from(merged, verification, now, phase, latestFlagged = flagged)
        if (call !== stored) CallSignalStore.save(context, call)
        // A cold process may not have the marks in memory yet. Read them off the main thread, then correct this call.
        if (hashed != null && !CallerMarks.loaded) {
            val othersKnown = merged === next || open?.known == true
            CallerMarks.load(context) {
                CallSignalStore.update(context) {
                    if (it.latestScreenedAtMs != now) it
                    else it.copy(
                        known = othersKnown && CallerMarks.isKnown(hashed.h1),
                        flagged = it.flagged || CallerMarks.isScam(hashed.h1),
                        latestFlagged = it.latestFlagged || CallerMarks.isScam(hashed.h1),
                    )
                }
            }
        }
        HcSpikeLog.i(
            "screened dir=${direction.wire} verification=$verification flagged=${next.flagged} " +
                "trusted=${next.trusted} merged=${open != null && merged !== next} window_flagged=${call.flagged} " +
                "api=${Build.VERSION.SDK_INT}",
        )
        if (!call.trusted) {
            RiskWindowService.open(context, if (direction == CallDirection.INCOMING && !next.trusted) now else 0L, quiet = quiet || direction != CallDirection.INCOMING)
            // Observable window state + `risk_window_opened` event: background thread, after the window is open.
            val sentinel = SentinelServices.of(context)
            val signal = call.toSignal(inCallNow = true)
            sentinel.launch { sentinel.riskWindow.onCallScreened(signal, now) }
        }
    }
}

internal fun trustedCallback(direction: CallDirection, flagged: Boolean, selected: Boolean): Boolean =
    direction == CallDirection.OUTGOING && !flagged && selected
