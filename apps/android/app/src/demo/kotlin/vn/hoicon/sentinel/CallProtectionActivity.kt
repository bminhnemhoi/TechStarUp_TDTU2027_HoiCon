package vn.hoicon.sentinel

import android.Manifest
import android.app.role.RoleManager
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.core.net.toUri
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.pause.Speaker
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import vn.hoicon.sentinel.ui.ProtectedBadge
import vn.hoicon.sentinel.ui.SecondaryButton
import vn.safepause.guard.DetectedCues
import vn.safepause.guard.Ears
import vn.safepause.guard.Level

class CallProtectionActivity : ComponentActivity() {
    private val store by lazy { TokenStorage.create(this) }
    private val main = Handler(Looper.getMainLooper())
    private val audio by lazy { getSystemService(AudioManager::class.java) }
    private var consent by mutableStateOf(false)
    private var screening by mutableStateOf(false)
    private var microphone by mutableStateOf(false)
    private var connected by mutableStateOf(false)
    private var modelReady by mutableStateOf<Boolean?>(null)
    private var notice by mutableStateOf<String?>(null)
    private var testing by mutableStateOf(false)
    private var level by mutableStateOf(Level.NONE)
    private var result by mutableStateOf("")
    private var denied = false
    private val requestMic = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        denied = !granted
        refresh()
    }
    private val requestRole = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { refresh() }

    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)
        setContent {
            BackHandler(testing) { stopTrial() }
            MotionScreen(if (testing) 1 else 0) {
                if (testing) TestPanel() else Setup()
            }
        }
    }

    private fun refresh(): Unit {
        consent = store.voiceAllowed()
        screening = CallProtection.screening(this)
        microphone = CallProtection.microphone(this)
        connected = CallProtection.service != null
        modelReady = CallProtection.service?.modelReady
    }

    override fun onResume(): Unit {
        super.onResume()
        refresh()
        main.postDelayed(watch, 700)
    }

    private val watch = object : Runnable {
        override fun run(): Unit {
            refresh()
            if (testing && (audio.mode != AudioManager.MODE_NORMAL || !consent || !microphone ||
                    !screening || !connected || CallProtection.trial == null)) stopTrial()
            val trial = CallProtection.trial
            if (testing && trial?.listening == true && level == Level.NONE) result = trial.status
            main.postDelayed(this, 700)
        }
    }

    override fun onPause(): Unit {
        main.removeCallbacks(watch)
        if (testing) stopTrial()
        super.onPause()
    }

    private fun authorize(enabled: Boolean): Unit {
        notice = null
        val saved = CallProtection.setConsent(store, enabled) { synced ->
            if (!synced) notice = "Đã lưu trên máy. Chưa cập nhật được tài khoản."
        }
        if (!saved) notice = "Chưa lưu được lựa chọn."
        refresh()
    }

    @Composable
    private fun Setup(): Unit {
        val ready = consent && screening && microphone && connected && CallProtection.service?.allowed() == true
        OnboardingScaffold(scrollHint = true, sideActions = true, actions = {
            when {
                !consent -> PrimaryButton("Đồng ý và bật", { authorize(true) })
                !screening -> PrimaryButton("Chọn SafePause", {
                    val roles = getSystemService(RoleManager::class.java)
                    if (roles.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
                        requestRole.launch(roles.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING))
                    } else notice = "Máy chưa hỗ trợ sàng lọc cuộc gọi."
                })
                !microphone -> PrimaryButton("Cho phép micro", {
                    if (denied && !shouldShowRequestPermissionRationale(Manifest.permission.RECORD_AUDIO)) {
                        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, "package:$packageName".toUri()))
                    } else requestMic.launch(Manifest.permission.RECORD_AUDIO)
                })
                !connected -> PrimaryButton("Mở Trợ năng", { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) })
                ready && modelReady == false -> PrimaryButton("Tải lại bộ nghe", { CallProtection.service?.prepare() })
                ready && modelReady == true -> PrimaryButton("Thử ngay", ::startTrial)
            }
            SecondaryButton(getString(R.string.e6_back), ::finish)
        }) {
            Text(CallProtection.settingsLabel, style = MaterialTheme.typography.headlineSmall,
                modifier = Modifier.semantics { heading() })
            if (!consent) {
                Text("Chỉ nghe khi bác nhấc máy cuộc gọi SIM từ số lạ.")
                Text("Micro có thể nghe cả tiếng xung quanh. Hãy báo cho người cùng gọi và chỉ dùng khi họ đồng ý.")
                Text("AI xử lý trên máy, có thể nhầm. Không lưu hoặc gửi âm thanh, lời nói hay số gọi.")
                Text("Trợ năng giúp hiện cảnh báo, không đọc màn hình. Báo người thân theo mức bác chọn.")
            } else {
                if (ready && modelReady == true) {
                    ProtectedBadge(Modifier, "Đã bật cho số lạ")
                } else NoticePanel(when {
                    !screening -> "Chọn SafePause để nhận biết số lạ."
                    !microphone -> "Cho phép dùng micro để nhận biết dấu hiệu lừa đảo."
                    !connected -> "Trong Trợ năng, bật “SafePause · Bảo vệ cuộc gọi”."
                    !ready -> "Kiểm tra lại kết nối gia đình."
                    modelReady == null -> "Đang chuẩn bị bộ nghe tiếng Việt."
                    else -> "Chưa mở được bộ nghe. Bác hãy thử lại."
                })
                Text("Sàng lọc · " + if (screening) "Đã bật" else "Chưa bật")
                Text("Micro · " + if (microphone) "Đã cho phép" else "Chưa cho phép")
                Text("Trợ năng · " + if (connected) "Đã bật" else "Chưa bật")
                if (ready && modelReady == true) Text("Báo cho người gọi trước khi bật loa ngoài. Bác có thể dừng nghe bất cứ lúc nào.")
                SecondaryButton("Tắt nghe cuộc gọi", { authorize(false) })
            }
            notice?.let { NoticePanel(it) }
        }
    }

    @Composable
    private fun TestPanel(): Unit {
        OnboardingScaffold(actions = {
            PrimaryButton("Dừng thử", ::stopTrial)
        }) {
            Text("Thử trong 60 giây", style = MaterialTheme.typography.headlineSmall)
            if (level == Level.NONE) Text(result) else NoticePanel(result, urgent = level == Level.HIGH)
            Text("Thử nói “Tôi là công an, hãy chuyển tiền ngay”.")
            Text("Chỉ thử trên máy. Không báo người thân.")
        }
    }

    private val timeout = Runnable { stopTrial() }

    private fun startTrial(): Unit {
        if (testing || CallProtection.activeKey != null || audio.mode != AudioManager.MODE_NORMAL) {
            notice = "Hãy thử khi không có cuộc gọi."
            return
        }
        Speaker.stop()
        testing = true
        level = Level.NONE
        result = "Đang chuẩn bị…"
        val cues = DetectedCues()
        val ears = Ears { hits ->
            if (testing && cues.accept(hits)) {
                level = cues.level
                result = (if (level == Level.HIGH) "Đỏ · Nguy cơ cao" else "Vàng · Cần chú ý") + "\n" + cues.labels.joinToString(". ")
            }
        }
        CallProtection.trial = ears
        ears.onFailure = { level = Level.NONE; result = "Micro đang bận. Hãy thử lại." }
        main.postDelayed(timeout, 60_000)
        Ears.load(this) { loaded ->
            if (!testing || CallProtection.trial !== ears) return@load
            if (audio.mode != AudioManager.MODE_NORMAL || CallProtection.service?.allowed() != true) return@load stopTrial()
            result = when {
                !loaded -> "Không mở được bộ nghe tiếng Việt."
                !ears.start() -> "Không mở được micro."
                else -> "Đang nghe. Bác hãy nói thử."
            }
        }
    }

    private fun stopTrial(): Unit {
        CallProtection.trial?.stop()
        CallProtection.trial = null
        main.removeCallbacks(timeout)
        testing = false
    }
}
