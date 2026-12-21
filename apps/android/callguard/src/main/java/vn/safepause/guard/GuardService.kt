package vn.safepause.guard

import android.Manifest
import android.accessibilityservice.AccessibilityService
import android.app.role.RoleManager
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.accessibility.AccessibilityEvent
import java.util.concurrent.Executors

/**
 * Lõi của bản tải từ web (spec 062). Dịch vụ trợ năng vì chỉ dịch vụ trợ năng được Android cho nghe micro
 * (VOICE_RECOGNITION) khi đang có cuộc gọi; không đọc nội dung màn hình, không thao tác app khác.
 *
 * Luồng một cuộc gọi: Telecom báo số lạ đang gọi ([onScreened], trước khi nghe máy) ⇒ thẻ nhận xét về số ⇒ bác nghe máy
 * ⇒ nghe cùng (chỉ khi bác đã đồng ý; mặc định chỉ số lạ) ⇒ nghe thấy cụm dấu hiệu ⇒ thẻ cảnh báo + rung ⇒ mức HIGH và
 * mức báo >= 1 thì tự báo người thân ⇒ cúp máy thì thôi nghe, hỏi bác có muốn đánh dấu số lừa đảo.
 * Thẻ cảnh báo không cần mạng: gửi lời nhắn tới người thân là việc phụ, chạy ở luồng riêng, lỗi thì vẫn còn nút tự bấm.
 */
class GuardService : AccessibilityService() {
    private val main = Handler(Looper.getMainLooper())
    private val io = Executors.newSingleThreadExecutor()
    private lateinit var store: Store
    private lateinit var overlay: Overlay
    private lateinit var audio: AudioManager
    private val ears = Ears(::onHits)
    private var lastMode = AudioManager.MODE_NORMAL
    private var call: CallRun? = null
    private var disclosed = false // thẻ đầu tiên của cuộc gọi này đã có lời công khai AI chưa

    /** Trạng thái một cuộc gọi; mất khi cúp máy. Chỉ giữ cụm dấu hiệu, không giữ lời nói. */
    private class CallRun(val caller: CallerView?, val voip: Boolean) {
        val startedAt = System.currentTimeMillis()
        val hits = linkedMapOf<String, Hit>()
        var shown = Level.NONE
        var dismissed = false // bác đã đóng thẻ cảnh báo: chỉ hiện lại khi mức tăng hoặc khi báo người thân lỗi
        var sending = false
        var alerted = false
        var failure: String? = null // vì sao chưa báo được người thân (câu cho bác đọc)
        var listening = false
        var minimized = false // bác bấm "Thu nhỏ" thẻ đang nghe: không bật lại chỉ để cập nhật tình trạng micro
        var status: String? = null // tình trạng nghe đang hiện trên thẻ (micro có tiếng không, đã nghe rõ mấy câu)
    }

    private fun show(card: Card) {
        overlay.show(if (disclosed) card else card.disclosed())
        disclosed = true
    }

    override fun onServiceConnected() {
        store = Store.of(this)
        overlay = Overlay(this)
        audio = getSystemService(AudioManager::class.java)
        instance = this
        Ears.load(this)
        main.post(tick)
    }

    override fun onDestroy() {
        instance = null
        main.removeCallbacksAndMessages(null)
        ears.stop()
        overlay.hide()
        io.shutdown()
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit // không đọc gì từ app khác
    override fun onInterrupt() = Unit

    // ponytail: hỏi AudioManager.mode mỗi giây (không cần quyền, chạy cả API 29–30); đổi sang OnModeChangedListener (API 31+)
    // nếu đo thấy tốn pin.
    private val tick = object : Runnable {
        override fun run() {
            onMode(audio.mode)
            call?.takeIf { it.listening }?.let { if (System.currentTimeMillis() - it.startedAt > MAX_LISTEN_MS) stopListening(it) else diagnose(it) }
            main.postDelayed(this, 1000)
        }
    }

    private fun onMode(mode: Int) {
        if (mode == lastMode) return
        lastMode = mode
        val cellular = mode == AudioManager.MODE_IN_CALL
        val voip = mode == AudioManager.MODE_IN_COMMUNICATION
        when {
            cellular || voip -> if (call == null) answered(voip)
            mode == AudioManager.MODE_RINGTONE -> Unit // thẻ nhận xét số đã hiện từ onScreened
            else -> ended()
        }
    }

    /** Telecom vừa báo một số lạ đang gọi tới (ScreeningService), trước khi bác nghe máy. */
    private fun onScreened(view: CallerView) {
        screened = Screened(System.currentTimeMillis(), view)
        disclosed = false
        val tone = if (view.flagged) Tone.HIGH else Tone.WATCH
        val title = "Số lạ đang gọi" + (view.last3?.let { " …$it" } ?: "")
        val lines = view.signs.map { "• $it" } + listOf(
            "Nếu người gọi xưng công an, ngân hàng, hay bảo chuyển tiền: bác cúp máy rồi gọi con cháu.",
            if (store.listening) "SafePause sẽ nghe cùng bác trong cuộc gọi này, không ghi âm." else "",
        ).filter { it.isNotEmpty() }
        show(Card(tone, title, lines, primary = "Đã hiểu" to { overlay.hide() }))
    }

    private fun answered(voip: Boolean) {
        // Telecom chỉ sàng lọc cuộc gọi di động đến, nên cuộc gọi qua mạng (Zalo…) không bao giờ là số vừa đổ chuông.
        val recent = screened?.takeIf { !voip && System.currentTimeMillis() - it.at < SCREEN_WINDOW_MS }
        screened = null
        val unknown = recent != null
        val run = CallRun(recent?.view, voip)
        call = run
        if (!unknown && !store.listenAll) { // người trong danh bạ (Telecom không hỏi) hoặc gọi qua Zalo: mặc định không nghe
            if (store.listening) notListening(run) else overlay.hide()
            return
        }
        if (unknown && store.level >= 2 && store.token != null) {
            val number = recent?.view?.last3?.let { " …$it" } ?: ""
            io.execute { runCatching { Api.alert(store, "help", "Mình đang nghe máy một số lạ$number.", "call") } } // chỉ để biết
        }
        if (!store.listening) {
            overlay.hide()
            return
        }
        val micOk = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        run.listening = micOk && ears.start()
        if (run.listening) {
            show(listeningCard(run, voip))
        } else {
            val why = if (Ears.model == null) "SafePause đang chuẩn bị bộ nghe tiếng Việt." else "SafePause chưa dùng được micro."
            show(Card(Tone.WATCH, "SafePause chưa nghe được", listOf("$why Bác vẫn nhớ: công an thật không gọi điện bắt chuyển tiền."), primary = "Đã hiểu" to { overlay.hide() }))
        }
    }

    private fun listeningCard(run: CallRun, voip: Boolean) = Card(
        Tone.CALM,
        "SafePause đang nghe cùng bác",
        listOf(
            "Không ghi âm, không lưu lời nói. Có dấu hiệu lừa đảo là báo ngay.",
            if (voip) "Gọi qua mạng: bật loa ngoài để SafePause nghe rõ người gọi." else "Bật loa ngoài để SafePause nghe rõ người gọi.",
            run.status ?: "Chưa thấy dấu hiệu lừa đảo.",
        ),
        primary = "Bật loa ngoài" to { speakerOn() },
        secondary = "Thu nhỏ" to { run.minimized = true; overlay.hide() },
    ).takeIf { run.shown == Level.NONE } ?: warningCard(run)

    /**
     * Không nghe cuộc gọi này thì nói rõ vì sao, đừng im lặng (người thử app với người quen tưởng app hỏng). Thẻ tự ẩn.
     * Telecom chỉ báo số KHÔNG có trong danh bạ, và chỉ khi app giữ vai trò sàng lọc, nên hai trường hợp khác lời khuyên.
     */
    private fun notListening(run: CallRun) {
        val screening = getSystemService(RoleManager::class.java).isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
        val why = when {
            run.voip -> "Đây là cuộc gọi qua mạng (Zalo, Messenger). Mặc định SafePause chỉ nghe khi số lạ gọi."
            !screening -> "SafePause chưa được xem số gọi đến nên không biết đây có phải số lạ. Mở app SafePause, bấm \"Cho SafePause xem số gọi đến\"."
            else -> "Số này có trong danh bạ. Mặc định SafePause chỉ nghe khi số lạ gọi."
        }
        show(Card(Tone.CALM, "SafePause không nghe cuộc gọi này", listOf(why, "Muốn nghe cả người quen: mở app SafePause, bật \"Nghe mọi cuộc gọi\"."), primary = "Đã hiểu" to { overlay.hide() }))
        main.postDelayed({ if (call === run) overlay.hide() }, 10_000)
    }

    /** Cập nhật thẻ đang nghe: micro có nhận tiếng không, đã nghe rõ mấy câu. Chỉ đếm, không hiện lời nói. */
    private fun diagnose(run: CallRun) {
        if (run.shown != Level.NONE || run.minimized) return
        val status = when {
            ears.sentences > 0 -> "Đã nghe rõ ${ears.sentences} câu. Chưa thấy dấu hiệu lừa đảo."
            System.currentTimeMillis() - run.startedAt < 8_000 -> return
            ears.peak < Ears.SILENT_PEAK -> "Micro chưa nhận được tiếng nào: máy này có thể đang chặn thu âm trong cuộc gọi."
            else -> "Có tiếng nhưng chưa nghe rõ lời. Bác bật loa ngoài, để điện thoại gần."
        }
        if (status == run.status) return
        run.status = status
        show(listeningCard(run, run.voip))
    }

    private fun onHits(hits: List<Hit>) {
        val run = call ?: return
        // Cụm mới, hoặc cụm cũ nay bộ tự do cũng nghe được (chắc hơn) thì cập nhật.
        val fresh = hits.filter { hit -> run.hits[hit.phrase].let { it == null || (hit.sure && !it.sure) }.also { if (it) run.hits[hit.phrase] = hit } }
        if (fresh.isEmpty()) return
        val level = Spotter.level(run.hits.values)
        if (level == Level.NONE) return // chỉ bộ grammar nghe loáng thoáng: giữ lại, chưa làm phiền bác
        val rose = level > run.shown
        if (rose) {
            run.shown = level
            run.dismissed = false
            vibrate(level)
        }
        if (level == Level.HIGH && !run.alerted && !run.sending && store.level >= 1 && store.token != null) {
            send(run, auto = "risk")
        }
        if (!run.dismissed) show(warningCard(run))
    }

    /** Thẻ gọn: tối đa 4 cụm, cụm đặc trưng lừa đảo đứng trước (luật 15, cỡ chữ 200%). */
    private fun phrasesOf(run: CallRun) = run.hits.values.sortedByDescending { it.phrase in Spotter.HALLMARKS }.take(4).map { it.phrase }

    private fun warningCard(run: CallRun): Card {
        val high = run.shown == Level.HIGH
        val canSend = store.token != null && !run.alerted && !run.sending
        val family = when {
            run.sending -> "Đang báo người thân…"
            run.alerted -> "SafePause đã gửi lời nhắn cho người thân của bác."
            run.failure != null -> run.failure
            store.token == null -> "Bác gọi thẳng cho con cháu nhé. (Đăng nhập SafePause để app tự báo người thân.)"
            else -> null
        }
        val close = "Đã hiểu" to { run.dismissed = true; overlay.hide() }
        val cues = run.hits.values.map { it.cue }.distinct().joinToString("; ") { it.label }
        return Card(
            if (high) Tone.HIGH else Tone.WATCH,
            if (high) "Cẩn thận: dấu hiệu lừa đảo" else "SafePause nghe thấy điều cần để ý",
            listOfNotNull( // thứ tự theo độ cần: việc phải làm, người thân đã biết chưa, rồi mới tới loại dấu hiệu
                if (high) "Bác cúp máy ngay. Công an, ngân hàng thật không gọi điện bắt chuyển tiền, đọc mã OTP hay giữ bí mật." else "Nếu người gọi nhắc tới tiền, mã số hay bảo giữ bí mật: bác cúp máy.",
                family,
                cues,
            ),
            phrases = phrasesOf(run),
            primary = if (canSend) (if (run.failure != null) "Thử báo lại" else "Báo người thân") to { send(run, auto = null) } else close,
            secondary = if (canSend) close else null,
        )
    }

    /**
     * Báo vòng tin cậy (một lần mỗi cuộc gọi). [auto] = "risk" khi tự gửi theo mức bác chọn, null khi bác tự bấm. Chỉ nói
     * "đã gửi" khi máy chủ nhận; lỗi thì nói rõ vì sao và khuyên gọi thẳng, thẻ hiện lại kể cả khi bác đã đóng.
     */
    private fun send(run: CallRun, auto: String?) {
        val number = run.caller?.last3?.let { " từ số lạ …$it" } ?: ""
        val heard = run.hits.keys.joinToString(", ") { "«$it»" }
        val message = if (auto != null) "SafePause nghe thấy trong cuộc gọi$number: $heard. Gọi hỏi thăm ngay nhé."
        else "Mình đang nghe một cuộc gọi$number có dấu hiệu lừa đảo: $heard. Gọi cho mình ngay nhé."
        run.sending = true
        run.failure = null
        io.execute {
            val result = runCatching { Api.alert(store, "pause", message, auto) }
            main.post {
                run.sending = false
                val error = result.exceptionOrNull() as? ApiError
                run.alerted = result.isSuccess && store.circleSize > 0
                run.failure = when {
                    result.isSuccess && store.circleSize == 0 -> "Vòng tin cậy chưa có ai nên chưa báo được. Bác gọi thẳng cho con cháu nhé."
                    error?.code == "unauthorized" -> {
                        store.signOut()
                        "Phiên đăng nhập đã hết nên chưa báo được. Bác gọi thẳng cho con cháu, rồi mở SafePause đăng nhập lại."
                    }
                    result.isFailure -> "Chưa báo được người thân (${error?.message ?: "lỗi mạng"}). Bác gọi thẳng cho con cháu nhé."
                    else -> null
                }
                if (run.failure != null) run.dismissed = false
                if (call === run && run.hits.isNotEmpty() && !run.dismissed) show(warningCard(run))
            }
        }
    }

    /** Cuộc gọi quá dài (hoặc chế độ âm thanh bị app khác giữ): thôi nghe để micro không chạy mãi. */
    private fun stopListening(run: CallRun) {
        ears.stop()
        run.listening = false
        show(Card(Tone.CALM, "SafePause đã thôi nghe", listOf("Cuộc gọi đã quá ${MAX_LISTEN_MS / 3_600_000} giờ. Nếu ai giữ bác nghe máy lâu và bảo đừng cúp, đó là dấu hiệu lừa đảo."), primary = "Đã hiểu" to { overlay.hide() }))
    }

    private fun ended() {
        disclosed = false
        val run = call ?: run {
            screened = null // chuông ngừng mà bác không nghe máy (lỡ, từ chối): cuộc gọi kế tiếp không còn là "số lạ" này
            return overlay.hide()
        }
        call = null
        ears.stop()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) audio.clearCommunicationDevice() // trả loa về như cũ
        if (run.shown == Level.NONE) {
            overlay.hide()
            return
        }
        val h1 = run.caller?.h1
        val number = run.caller?.last3?.let { " …$it" } ?: ""
        show(
            Card(
                Tone.WATCH,
                "Cuộc gọi vừa rồi$number có dấu hiệu lừa đảo",
                listOf("Bác đừng gọi lại số này. Có ai bảo chuyển tiền thì hỏi con cháu trước."),
                phrases = phrasesOf(run),
                primary = if (h1 != null && h1 !in store.flagged) "Đánh dấu lừa đảo" to {
                    store.flagged = store.flagged + h1
                    overlay.hide()
                } else "Đóng" to { overlay.hide() },
                secondary = if (h1 != null && h1 !in store.flagged) "Đóng" to { overlay.hide() } else null,
            ),
        )
    }

    @Suppress("DEPRECATION") // setSpeakerphoneOn: cách duy nhất cho cuộc gọi di động trên API 29–30
    private fun speakerOn() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            audio.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
                ?.let { audio.setCommunicationDevice(it) }
        }
        audio.isSpeakerphoneOn = true
    }

    private fun vibrate(level: Level) {
        val vibrator = getSystemService(Vibrator::class.java) ?: return
        val pattern = if (level == Level.HIGH) longArrayOf(0, 400, 150, 400, 150, 400) else longArrayOf(0, 300)
        vibrator.vibrate(VibrationEffect.createWaveform(pattern, -1))
    }

    private data class Screened(val at: Long, val view: CallerView)

    companion object {
        /** Số lạ đã đổ chuông trong khoảng này thì cuộc gọi vừa nghe máy được coi là cuộc gọi từ số đó. */
        // ponytail: không có quyền đọc trạng thái cuộc gọi nên không phân biệt được gọi đi trong 90 giây sau một cuộc lỡ
        // mà máy không đổi sang RINGTONE (một số máy để im lặng); thêm TelephonyCallback nếu đo thấy xảy ra.
        private const val SCREEN_WINDOW_MS = 90_000L
        private const val MAX_LISTEN_MS = 3 * 3_600_000L

        @Volatile private var instance: GuardService? = null
        @Volatile private var screened: Screened? = null

        val running: Boolean get() = instance != null

        /** Chỉ bản debug (DebugHearReceiver; máy ảo không có giọng người): giả như vừa nghe được [text]. */
        fun debugHear(text: String) {
            if (!BuildConfig.DEBUG) return
            val service = instance ?: return
            service.main.post { service.onHits(Spotter.hits(text)) }
        }

        /** Từ ScreeningService (cùng tiến trình). Dịch vụ chưa bật thì thôi: cuộc gọi không bị ảnh hưởng. */
        fun screened(view: CallerView) {
            val service = instance ?: return
            service.main.post { service.onScreened(view) }
        }
    }
}
