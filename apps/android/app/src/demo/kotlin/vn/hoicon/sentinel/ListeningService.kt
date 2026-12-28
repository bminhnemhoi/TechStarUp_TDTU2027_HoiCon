package vn.hoicon.sentinel

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.accessibility.AccessibilityEvent
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.intervention.AlertMode
import vn.hoicon.sentinel.intervention.callEpisode
import vn.hoicon.sentinel.intervention.AlertReason
import vn.hoicon.sentinel.intervention.AutoAlerts
import vn.hoicon.sentinel.pause.Dialer
import vn.hoicon.sentinel.pause.Speaker
import vn.safepause.guard.CallGate
import vn.safepause.guard.CallerView
import vn.safepause.guard.Card
import vn.safepause.guard.DetectedCues
import vn.safepause.guard.Ears
import vn.safepause.guard.Hit
import vn.safepause.guard.Level
import vn.safepause.guard.Overlay
import vn.safepause.guard.Tone
import vn.safepause.guard.diagnoseAudio
import vn.safepause.guard.disclosed
import vn.safepause.guard.warningCard

/** Only Telecom can arm a session. This service does not subscribe to screen events. */
class ListeningService : AccessibilityService() {
    private class Session(screenedAt: Long, val caller: CallerView) {
        val gate = CallGate(SystemClock.elapsedRealtime())
        val id: String = callEpisode(screenedAt)
        val cues = DetectedCues()
        var speaker = false
        var sent: Boolean? = null
        var sending = false
        var queued = false
        var activeAt = 0L
        var status: String? = null
    }

    internal val store: TokenStorage by lazy { TokenStorage.create(this) }
    private val main = Handler(Looper.getMainLooper())
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private val overlay by lazy { Overlay(this) }
    private var session: Session? = null
    private var listener: AudioManager.OnModeChangedListener? = null
    private val ears = Ears(::onHits).apply { onFailure = { unavailable() } }
    internal val listening: Boolean get() = ears.listening
    internal val active: Boolean get() = session?.gate?.state == CallGate.State.ACTIVE
    internal val key: String? get() = session?.id

    override fun onServiceConnected(): Unit {
        CallProtection.service = this
        if (store.voiceAllowed()) prepare()
    }

    internal var modelReady: Boolean? = null
        private set

    internal fun prepare(): Unit {
        modelReady = null
        Ears.load(this) { loaded -> modelReady = loaded }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?): Unit = Unit
    override fun onInterrupt(): Unit = cancel()

    private fun disconnect(): Unit {
        cancel()
        if (CallProtection.service === this) CallProtection.service = null
    }

    override fun onUnbind(intent: Intent?): Boolean {
        disconnect()
        return super.onUnbind(intent)
    }

    override fun onDestroy(): Unit {
        disconnect()
        super.onDestroy()
    }

    internal fun allowed(): Boolean = CallProtection.service === this && store.voiceAllowed() &&
        !store.needsRepair && store.pendingDeleteId == null && CallProtection.microphone(this) && CallProtection.screening(this)

    private fun show(card: Card): Boolean = overlay.show(card).also { CallProtection.cardVisible = it }

    internal fun screen(screenedAt: Long, caller: CallerView): Boolean {
        val call = Session(screenedAt, caller)
        session = call
        val shown = show(Card(
            if (caller.flagged) Tone.HIGH else Tone.WATCH,
            "Số lạ đang gọi …${caller.last3.orEmpty()}",
            caller.signs + "Chỉ nghe khi bác nhấc máy.",
            primary = "Bỏ qua cuộc này" to ::cancel,
        ).disclosed())
        if (!shown) {
            cancel()
            return false
        }
        if (Build.VERSION.SDK_INT >= 31) {
            val events = AudioManager.OnModeChangedListener { mode -> if (session === call) update(mode) }
            audio.addOnModeChangedListener(mainExecutor, events)
            listener = events
        }
        tick.run()
        return session === call
    }

    private val tick = object : Runnable {
        override fun run(): Unit {
            update(audio.mode)
            if (session != null) main.postDelayed(this, if (listening) 700 else 200)
        }
    }

    private fun update(mode: Int): Unit {
        val call = session ?: return
        val previous = call.gate.state
        val current = when (mode) {
            AudioManager.MODE_NORMAL -> CallGate.Mode.IDLE
            AudioManager.MODE_RINGTONE -> CallGate.Mode.RING
            AudioManager.MODE_IN_CALL -> CallGate.Mode.PHONE
            else -> CallGate.Mode.OTHER
        }
        val permitted = allowed()
        when (call.gate.advance(current, SystemClock.elapsedRealtime(), permitted)) {
            CallGate.State.FINISHED -> {
                val reason = call.gate.reason
                cancel()
                when {
                    permitted && previous == CallGate.State.ACTIVE && current == CallGate.Mode.IDLE -> summary(call)
                    permitted && previous != CallGate.State.ACTIVE && reason == CallGate.Reason.OTHER_AUDIO ->
                        showDiagnostic("SafePause chưa nghe cuộc gọi này", "Đường âm thanh đang dùng cho ứng dụng khác hoặc cuộc gọi qua mạng.")
                }
            }
            CallGate.State.ACTIVE -> if (previous != CallGate.State.ACTIVE) {
                if (Ears.model == null && !show(Card(Tone.CALM, "Đang chuẩn bị…", primary = "Dừng nghe" to ::cancel))) {
                    return unavailable()
                }
                Ears.load(this) { ready ->
                    modelReady = ready
                    if (session !== call) return@load
                    if (!allowed() || audio.mode != AudioManager.MODE_IN_CALL) return@load cancel()
                    Speaker.stop()
                    if (!ready || !ears.start()) unavailable() else {
                        call.activeAt = SystemClock.elapsedRealtime()
                        call.status = null
                        render(call)
                    }
                }
            } else if (listening && call.cues.level == Level.NONE && call.activeAt > 0L) {
                val next = diagnoseAudio(SystemClock.elapsedRealtime() - call.activeAt, ears.sentences, ears.peak)
                if (next != null && next != call.status) {
                    call.status = next
                    render(call)
                }
            }
            else -> Unit
        }
    }

    private fun showDiagnostic(title: String, why: String): Unit {
        val card = Card(Tone.CALM, title, listOf(why), primary = "Đã hiểu" to ::cancel)
        if (show(card)) main.postDelayed(close, 10_000)
    }

    private fun unavailable(): Unit {
        val call = session
        if (call != null && call.cues.level != Level.NONE) {
            ears.stop()
            render(call)
            return
        }
        cancel()
        val card = Card(Tone.WATCH, "Chưa nghe được", listOf("Bác có thể mở trợ lý cuộc gọi bằng tay."),
            primary = "Đóng" to ::cancel)
        show(card) // refused: the call's own notification is still there, with the button that opens the pause
        main.postDelayed(close, 12_000)
    }

    private fun onHits(batch: List<Hit>): Unit {
        val call = session ?: return
        if (!allowed() || audio.mode != AudioManager.MODE_IN_CALL) return cancel()
        if (!call.cues.accept(batch)) return
        val high = call.cues.level == Level.HIGH
        val pattern = if (high) longArrayOf(0, 350, 150, 350, 150, 350) else longArrayOf(0, 300)
        getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createWaveform(pattern, -1))
        if (high && store.alertMode() != AlertMode.MANUAL) send(call, manual = false)
        render(call)
    }

    private fun send(call: Session, manual: Boolean): Unit {
        if (session !== call || call.sending || call.queued || call.sent == true) return
        call.sending = true
        AutoAlerts.trigger(this, call.id, AlertReason.VOICE, manual = manual,
            onQueued = { main.post { if (session === call) call.queued = true } },
        ) { sent ->
            main.post {
                if (session === call) {
                    call.sending = false
                    call.sent = sent
                    render(call)
                }
            }
        }
    }

    private fun render(call: Session): Unit {
        if (session !== call) return
        val stop = "Dừng nghe" to ::cancel
        val card = if (call.cues.level == Level.NONE) {
            Card(Tone.CALM, "Đang nghe trên máy",
                listOfNotNull(call.status, if (call.speaker) null else "Bật loa ngoài để nghe rõ hai bên."),
                primary = stop, secondary = if (call.speaker) null else "Bật loa" to { speakerOn(call) })
        } else {
            warningCard(
                level = call.cues.level,
                labels = call.cues.labels,
                sent = call.sent,
                sending = call.sending,
                canSend = store.alertSession() != null,
                waiting = if (call.queued) getString(R.string.family_send_wait) else null,
                onSend = { send(call, manual = true); render(call) },
                onDial = { cancel(); Dialer.open(this) },
                onStop = ::cancel,
            )
        }
        // Refused with a warning on it: keep the session, the call's own notification still opens the pause.
        if (!show(card) && call.cues.level == Level.NONE) unavailable()
    }

    private fun summary(call: Session): Unit {
        if (call.cues.level == Level.NONE) return
        val h1 = call.caller.h1
        val mark: Pair<String, () -> Unit>? = if (h1 == null || h1 in store.markedCallers()) null else
            "Đánh dấu số này" to {
                if (store.markCaller(h1)) cancel()
                else show(Card(Tone.WATCH, "Chưa lưu được", primary = "Đóng" to ::cancel))
            }
        show(Card(if (call.cues.level == Level.HIGH) Tone.HIGH else Tone.WATCH,
            "Cuộc gọi vừa rồi …${call.caller.last3.orEmpty()}", call.cues.labels,
            primary = mark ?: ("Đóng" to ::cancel), secondary = if (mark == null) null else "Đóng" to ::cancel))
        main.postDelayed(close, 30_000)
    }

    private val close = Runnable { cancel() }

    @Suppress("DEPRECATION")
    private fun speakerOn(call: Session): Unit {
        if (session !== call || audio.mode != AudioManager.MODE_IN_CALL) return
        if (Build.VERSION.SDK_INT >= 31) {
            audio.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
                ?.let { call.speaker = audio.setCommunicationDevice(it) }
        } else if (!audio.isSpeakerphoneOn) {
            audio.isSpeakerphoneOn = true
            call.speaker = true
        }
        render(call)
    }

    @Suppress("DEPRECATION")
    internal fun cancel(): Unit {
        val previous = session
        session = null
        ears.stop()
        main.removeCallbacks(tick)
        main.removeCallbacks(close)
        if (Build.VERSION.SDK_INT >= 31) listener?.let { audio.removeOnModeChangedListener(it) }
        listener = null
        if (previous?.speaker == true) {
            if (Build.VERSION.SDK_INT >= 31) audio.clearCommunicationDevice() else audio.isSpeakerphoneOn = false
        }
        overlay.hide()
        CallProtection.cardVisible = false
    }
}
