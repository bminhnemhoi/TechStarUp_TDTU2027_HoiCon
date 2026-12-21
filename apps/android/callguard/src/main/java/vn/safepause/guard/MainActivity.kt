package vn.safepause.guard

import android.Manifest
import android.app.role.RoleManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private val Ink = Color(0xFF14273F)
private val Paper = Color(0xFFFBF8F3)
private val Ember = Color(0xFFC4561D)
private val Good = Color(0xFF1D5B2E)
private val Bad = Color(0xFF8E1B10)

/** Màn cài đặt duy nhất của app: đồng ý nghe, cấp quyền, đăng nhập, mức báo người thân, thử nghe. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Ears.load(this)
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(primary = Ink, onPrimary = Paper, background = Paper, surface = Paper, onSurface = Ink, secondary = Ember)) {
                Setup()
            }
        }
    }
}

private data class Checks(val mic: Boolean, val guard: Boolean, val screening: Boolean, val model: Boolean)

@Composable
private fun Setup() {
    val activity = LocalActivity.current as ComponentActivity
    val store = remember { Store.of(activity) }
    var checks by remember { mutableStateOf(readChecks(activity)) }
    var consent by remember { mutableStateOf(store.listening) }
    var refresh by remember { mutableIntStateOf(0) }

    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle) {
        val observer = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_RESUME) { checks = readChecks(activity); refresh++ } }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }
    LaunchedEffect(Unit) { while (!checks.model) { delay(1000); checks = readChecks(activity) } }

    val micLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { checks = readChecks(activity) }
    val roleLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { checks = readChecks(activity) }

    Column(
        Modifier.fillMaxSize().background(Paper).safeDrawingPadding().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
        Text("SafePause", fontSize = 32.sp, fontWeight = FontWeight.Bold, color = Ink)
        Body(AI_NOTICE, size = 18)
        Body("Trợ lý tự động chống lừa đảo qua điện thoại. Khi số lạ gọi, SafePause báo trước; khi bác nghe máy, SafePause nghe cùng và cảnh báo ngay nếu người gọi nói những câu hay gặp trong lừa đảo.")

        if (!consent) {
            Section("Trước khi bật") {
                Body("• SafePause nghe ngay trên điện thoại này, chỉ trong lúc bác đang nghe cuộc gọi từ số lạ. Micro nghe cả giọng bác và tiếng xung quanh.")
                Body("• Không ghi âm. Không lưu lời nói. Không gửi giọng nói ra khỏi máy.")
                Body("• Chỉ nhận ra các câu hay gặp trong lừa đảo, như xưng công an, đòi chuyển tiền, đòi mã OTP, dặn giữ bí mật. Có thể nhầm hoặc sót.")
                Body("• Khi có dấu hiệu, SafePause báo người thân theo mức bác chọn. Lời nhắn chỉ gồm các cụm vừa nghe thấy và 3 số cuối của số gọi tới.")
                Body("• Bác tắt được bất cứ lúc nào, ngay trong app này.")
                BigButton("Tôi đồng ý, bật nghe cùng") { store.listening = true; consent = true; sync(store) }
            }
            return@Column
        }

        Section("Cần bật 3 việc") {
            Step("Cho dùng micro", checks.mic, "Cho phép") { micLauncher.launch(Manifest.permission.RECORD_AUDIO) }
            Step("Bật dịch vụ SafePause trong Trợ năng", checks.guard, "Mở Trợ năng") {
                activity.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            }
            if (!checks.guard) {
                Body("Nút bật bị mờ? Vào Thông tin ứng dụng, bấm ⋮ ở góc trên, chọn \"Cho phép chế độ cài đặt bị hạn chế\", rồi quay lại bật.", size = 18)
                OutlinedButton(
                    onClick = { activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.packageName, null))) },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp),
                ) { Text("Mở Thông tin ứng dụng", fontSize = 20.sp, color = Ink) }
            }
            Step("Cho SafePause xem số gọi đến", checks.screening, "Cho phép") {
                val roles = activity.getSystemService(RoleManager::class.java)
                roleLauncher.launch(roles.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING))
            }
            Body(if (checks.model) "✓ Bộ nghe tiếng Việt đã sẵn sàng (chạy trên máy)." else "… Đang chuẩn bị bộ nghe tiếng Việt, mất vài giây.", size = 18)
            Body("Bộ nghe dùng sherpa-onnx và mô hình Zipformer tiếng Việt (giấy phép Apache-2.0).", size = 18)
        }

        Account(store, refresh)
        Options(store)
        Rehearsal(checks)
        OutlinedButton(
            onClick = {
                if (store.listenAll) store.listenAll = false
                store.listening = false
                consent = false
                sync(store)
            },
            modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp),
        ) { Text("Thôi, không cho SafePause nghe nữa", fontSize = 20.sp, color = Bad) }
    }
}

@Composable
private fun Account(store: Store, refresh: Int) {
    val scope = rememberCoroutineScope()
    var signedIn by remember { mutableStateOf(store.token != null) }
    var server by remember { mutableStateOf(store.server) }
    var email by remember { mutableStateOf(store.email) }
    var password by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var level by remember { mutableIntStateOf(store.level) }
    var circle by remember { mutableIntStateOf(store.circleSize) }

    LaunchedEffect(signedIn, refresh) {
        if (!signedIn) return@LaunchedEffect
        // Mỗi lần mở app: đọc lại hồ sơ và ghi đồng ý nghe vào sổ máy chủ (máy chủ chỉ thêm dòng khi có thay đổi).
        runCatching { withContext(Dispatchers.IO) { Api.remember(store, Api.syncConsents(store)) } }
            .onSuccess { level = store.level; circle = store.circleSize; error = null }
            .onFailure { e -> if ((e as? ApiError)?.code == "unauthorized") { store.signOut(); signedIn = false } }
    }

    Section("Báo người thân") {
        if (!signedIn) {
            Body("Đăng nhập tài khoản SafePause (cùng tài khoản trên trang web) để SafePause báo được người thân trong vòng tin cậy của bác.")
            if (BuildConfig.DEBUG) Field("Địa chỉ máy chủ (bản thử)", server, KeyboardType.Uri) { server = it }
            Field("Email", email, KeyboardType.Email) { email = it }
            Field("Mật khẩu", password, KeyboardType.Password, secret = true) { password = it }
            error?.let { Body(it, color = Bad) }
            BigButton(if (busy) "Đang đăng nhập…" else "Đăng nhập", enabled = !busy && email.isNotBlank() && password.isNotBlank()) {
                busy = true
                error = null
                scope.launch {
                    store.server = server
                    runCatching { withContext(Dispatchers.IO) { Api.signIn(store.server, email, password) } }
                        .onSuccess { (token, me) ->
                            store.token = token
                            Api.remember(store, me)
                            password = ""
                            signedIn = true
                            level = store.level
                            circle = store.circleSize
                            sync(store)
                        }
                        .onFailure { e -> error = e.message ?: "Chưa đăng nhập được." }
                    busy = false
                }
            }
            return@Section
        }
        Body("Đã đăng nhập: ${store.name.ifBlank { store.email }}")
        Body(if (circle > 0) "Vòng tin cậy có $circle người thân." else "Vòng tin cậy chưa có ai. Mời người thân trên trang web SafePause, mục Gia đình.", color = if (circle > 0) Ink else Bad)
        Text("Khi có dấu hiệu lừa đảo:", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Ink)
        listOf(
            0 to "Tôi tự quyết: chỉ cảnh báo trên máy, tôi bấm nút mới báo người thân",
            1 to "Tự báo người thân khi nghe thấy dấu hiệu lừa đảo",
            2 to "Báo người thân cả khi tôi đang nghe máy số lạ",
        ).forEach { (value, label) ->
            Row(
                Modifier.fillMaxWidth().heightIn(min = 64.dp).selectable(selected = level == value, role = Role.RadioButton, enabled = !busy) {
                    busy = true
                    scope.launch {
                        runCatching { withContext(Dispatchers.IO) { Api.remember(store, Api.setLevel(store, value)) } }
                            .onSuccess { level = store.level; error = null }
                            .onFailure { e -> error = e.message }
                        busy = false
                    }
                },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RadioButton(selected = level == value, onClick = null)
                Spacer(Modifier.size(12.dp))
                Body(label)
            }
        }
        error?.let { Body(it, color = Bad) }
        OutlinedButton(
            onClick = { scope.launch { withContext(Dispatchers.IO) { Api.signOut(store) }; store.signOut(); signedIn = false } },
            modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp),
        ) { Text("Đăng xuất", fontSize = 20.sp, color = Ink) }
    }
}

@Composable
private fun Options(store: Store) {
    var all by remember { mutableStateOf(store.listenAll) }
    var asking by remember { mutableStateOf(false) }
    Section("Nghe những cuộc gọi nào") {
        Row(Modifier.fillMaxWidth().heightIn(min = 64.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Body("Nghe cả cuộc gọi của người trong danh bạ và cuộc gọi qua Zalo, Messenger")
                Body(if (all) "Đang bật: nghe mọi cuộc gọi." else "Đang tắt: chỉ nghe khi số lạ gọi. Thử với người quen có trong danh bạ thì phải bật mục này.", size = 18)
            }
            Switch(checked = all, onCheckedChange = { on ->
                if (on) asking = true else { store.listenAll = false; all = false; sync(store) }
            })
        }
        if (asking) { // đồng ý riêng, câu chữ riêng (luật 7): mở rộng sang cả người quen
            Body("SafePause sẽ nghe cả khi người quen gọi, kể cả cuộc gọi Zalo, Messenger. Kẻ gian có thể giả giọng hoặc dùng tài khoản của người quen, nên nghe cả những cuộc này giúp bác được nhắc. Vẫn không ghi âm, không lưu, không gửi lời nói đi.")
            BigButton("Tôi đồng ý nghe mọi cuộc gọi") { store.listenAll = true; all = true; asking = false; sync(store) }
            OutlinedButton(onClick = { asking = false }, modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp)) {
                Text("Thôi, chỉ số lạ", fontSize = 20.sp, color = Ink)
            }
        }
    }
}

/** Ghi lựa chọn nghe vào sổ đồng ý trên máy chủ nếu đã đăng nhập; lỗi mạng thì lần mở app sau ghi lại. */
private fun sync(store: Store) {
    if (store.token != null) Thread { runCatching { Api.syncConsents(store) } }.start()
}

/** Thử nghe ngay không cần cuộc gọi: chỉ hiện cụm dấu hiệu nhận ra, không hiện lời nói. */
@Composable
private fun Rehearsal(checks: Checks) {
    val heard = remember { mutableStateListOf<Hit>() }
    var on by remember { mutableStateOf(false) }
    var peak by remember { mutableIntStateOf(0) }
    var sentences by remember { mutableIntStateOf(0) }
    val ears = remember { Ears { hits -> hits.forEach { h -> if (heard.none { it.phrase == h.phrase }) heard.add(h) } } }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle) { // rời app (Home, khóa màn hình) là thôi thử nghe ngay
        val observer = LifecycleEventObserver { _, event -> if (event == Lifecycle.Event.ON_PAUSE) { ears.stop(); on = false } }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer); ears.stop() }
    }
    LaunchedEffect(on) {
        if (!on) return@LaunchedEffect
        repeat(120) { // 1 phút; đọc số đo của bộ nghe mỗi nửa giây
            delay(500)
            peak = ears.peak
            sentences = ears.sentences
        }
        ears.stop()
        on = false
    }
    Section("Thử ngay, không cần gọi") {
        Body("Bấm nút rồi đọc to một câu, ví dụ: \"Tôi là cảnh sát an ninh mạng, bác phải chuyển tiền vào tài khoản an toàn\".")
        BigButton(if (on) "Dừng thử" else "Bắt đầu thử (1 phút)", enabled = checks.mic && checks.model) {
            if (on) { ears.stop(); on = false } else { heard.clear(); peak = 0; sentences = 0; on = ears.start() }
        }
        if (on && heard.isEmpty()) {
            Body(
                when {
                    sentences > 0 -> "Đang nghe rõ lời nói… chưa thấy câu nào giống lừa đảo."
                    peak < Ears.SILENT_PEAK -> "Đang nghe… micro chưa nhận được tiếng."
                    else -> "Đang nghe… có tiếng, chưa rõ lời."
                },
            )
        }
        if (heard.isNotEmpty()) {
            val level = Spotter.level(heard)
            Body(
                when (level) {
                    Level.HIGH -> "⛔ Dấu hiệu lừa đảo rõ: SafePause sẽ cảnh báo đỏ và báo người thân (nếu bác đã chọn)."
                    Level.WATCH -> "⚠ Cần để ý: SafePause sẽ hiện cảnh báo trên máy."
                    Level.NONE -> "Mới nghe loáng thoáng, chưa đủ chắc để cảnh báo. Bác đọc lại rõ hơn nhé."
                },
                color = if (level == Level.HIGH) Bad else Ink,
            )
            Body(heard.joinToString("   ") { "«${it.phrase}»" })
        }
    }
}

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxWidth().border(2.dp, Ink, RoundedCornerShape(18.dp)).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(title, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Ink)
        content()
    }
}

@Composable
private fun Body(text: String, size: Int = 20, color: Color = Ink) = Text(text, fontSize = size.sp, color = color, lineHeight = (size * 1.35).sp)

@Composable
private fun Step(label: String, done: Boolean, action: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 64.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(if (done) "✓" else "○", fontSize = 26.sp, fontWeight = FontWeight.Bold, color = if (done) Good else Bad)
        Spacer(Modifier.size(12.dp))
        Column(Modifier.weight(1f)) {
            Body(label)
            Body(if (done) "Đã bật" else "Chưa bật", size = 18, color = if (done) Good else Bad)
        }
        if (!done) {
            Button(onClick = onClick, modifier = Modifier.heightIn(min = 64.dp)) { Text(action, fontSize = 20.sp, fontWeight = FontWeight.Bold) }
        }
    }
}

@Composable
private fun BigButton(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth().heightIn(min = 64.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Ink, contentColor = Paper),
    ) { Text(label, fontSize = 22.sp, fontWeight = FontWeight.Bold) }
}

@Composable
private fun Field(label: String, value: String, type: KeyboardType, secret: Boolean = false, onChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(label, fontSize = 18.sp) },
        singleLine = true,
        textStyle = MaterialTheme.typography.bodyLarge.copy(fontSize = 20.sp),
        visualTransformation = if (secret) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = type),
        modifier = Modifier.fillMaxWidth(),
    )
}

private fun readChecks(activity: ComponentActivity): Checks {
    val mic = activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    val component = ComponentName(activity, GuardService::class.java).flattenToString()
    val enabled = Settings.Secure.getString(activity.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty()
    val guard = GuardService.running || enabled.split(':').any { it.equals(component, ignoreCase = true) }
    val screening = activity.getSystemService(RoleManager::class.java).isRoleHeld(RoleManager.ROLE_CALL_SCREENING)
    return Checks(mic, guard, screening, Ears.model != null)
}
