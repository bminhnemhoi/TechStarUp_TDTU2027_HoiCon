package vn.hoicon.sentinel.debug

import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.pause.HoldToContinue
import vn.hoicon.sentinel.pause.PauseKind
import vn.hoicon.sentinel.sensing.SensorPermission
import vn.hoicon.sentinel.ui.SafePauseActions
import vn.hoicon.sentinel.ui.sp.Sp
import vn.hoicon.sentinel.ui.sp.SpAlertedScreen
import vn.hoicon.sentinel.ui.sp.SpAssistScreen
import vn.hoicon.sentinel.ui.sp.SpBody
import vn.hoicon.sentinel.ui.sp.SpButton
import vn.hoicon.sentinel.ui.sp.SpCard
import vn.hoicon.sentinel.ui.sp.SpCheckScreen
import vn.hoicon.sentinel.ui.sp.SpDataScreen
import vn.hoicon.sentinel.ui.sp.SpDisclosureScreen
import vn.hoicon.sentinel.ui.sp.SpDivider
import vn.hoicon.sentinel.ui.sp.SpErrInviteScreen
import vn.hoicon.sentinel.ui.sp.SpErrSendScreen
import vn.hoicon.sentinel.ui.sp.SpFamilyScreen
import vn.hoicon.sentinel.ui.sp.SpH2
import vn.hoicon.sentinel.ui.sp.SpHangUpScreen
import vn.hoicon.sentinel.ui.sp.SpHistoryScreen
import vn.hoicon.sentinel.ui.sp.SpHomeScreen
import vn.hoicon.sentinel.ui.sp.SpHomeState
import vn.hoicon.sentinel.ui.sp.SpIcon
import vn.hoicon.sentinel.ui.sp.SpKind
import vn.hoicon.sentinel.ui.sp.SpLevel
import vn.hoicon.sentinel.ui.sp.SpLevelScreen
import vn.hoicon.sentinel.ui.sp.SpListCard
import vn.hoicon.sentinel.ui.sp.SpListRow
import vn.hoicon.sentinel.ui.sp.SpListenConsentScreen
import vn.hoicon.sentinel.ui.sp.SpLocal
import vn.hoicon.sentinel.ui.sp.SpNavBar
import vn.hoicon.sentinel.ui.sp.SpNote
import vn.hoicon.sentinel.ui.sp.SpPairing
import vn.hoicon.sentinel.ui.sp.SpPauseScreen
import vn.hoicon.sentinel.ui.sp.SpPermDoneScreen
import vn.hoicon.sentinel.ui.sp.SpPermStepScreen
import vn.hoicon.sentinel.ui.sp.SpPermissionFlow
import vn.hoicon.sentinel.ui.sp.SpRecipientsScreen
import vn.hoicon.sentinel.ui.sp.SpReply
import vn.hoicon.sentinel.ui.sp.SpReplyScreen
import vn.hoicon.sentinel.ui.sp.SpResultScreen
import vn.hoicon.sentinel.ui.sp.SpRingScreen
import vn.hoicon.sentinel.ui.sp.SpScreen
import vn.hoicon.sentinel.ui.sp.SpSettingsScreen
import vn.hoicon.sentinel.ui.sp.SpSettingsState
import vn.hoicon.sentinel.ui.sp.SpVerdict
import vn.hoicon.sentinel.ui.sp.SpWaitScreen
import vn.hoicon.sentinel.ui.sp.SpWelcomeScreen
import vn.hoicon.sentinel.ui.sp.SpType

/**
 * Debug only ("Xem các màn"): every redesigned screen with sample data, so they can be checked on an emulator that
 * cannot receive calls (MuMu). Plus the stranger-call simulation and a shortcut to the sample bank.
 * Not in the release build (src/debug).
 */
class SpGalleryActivity : ComponentActivity() {
    private val screens: List<Pair<String, String>> = listOf(
        "1 · Lần đầu mở" to "Chào", "1 · Lần đầu mở" to "Kết nối người thân", "1 · Lần đầu mở" to "Mã mời hết hạn",
        "1 · Lần đầu mở" to "Trước khi bật bảo vệ", "1 · Lần đầu mở" to "Mức báo",
        "2 · Bật quyền" to "Danh sách quyền", "2 · Bật quyền" to "Quyền: hộp thoại", "2 · Bật quyền" to "Quyền: trang Cài đặt",
        "2 · Bật quyền" to "Bật xong", "2 · Bật quyền" to "Nghe cùng",
        "3 · Hằng ngày" to "Trang chính", "3 · Hằng ngày" to "Thiếu quyền", "3 · Hằng ngày" to "Vừa có cuộc gọi lạ",
        "4 · Khi số lạ gọi" to "Cảnh báo lúc đổ chuông", "4 · Khi số lạ gọi" to "Trợ lý cuộc gọi",
        "4 · Khi số lạ gọi" to "Hãy cúp máy", "4 · Khi số lạ gọi" to "Chưa thấy dấu hiệu",
        "5 · Lúc nguy hiểm" to "Màn nhắc", "5 · Lúc nguy hiểm" to "Màn nhắc · điều khiển từ xa",
        "5 · Lúc nguy hiểm" to "Đã báo người thân", "5 · Lúc nguy hiểm" to "Người thân trả lời",
        "5 · Lúc nguy hiểm" to "Mất mạng khi báo",
        "6 · Khi ngờ ngợ" to "Kiểm tra số, link", "6 · Khi ngờ ngợ" to "Kết quả: nguy hiểm", "6 · Khi ngờ ngợ" to "Kết quả: cần cẩn thận",
        "7 · Quản lý" to "Cài đặt", "7 · Quản lý" to "Người nhận", "7 · Quản lý" to "Dữ liệu",
        "7 · Quản lý" to "Đã hẹn xóa", "7 · Quản lý" to "7 ngày qua",
        "5 · Lúc nguy hiểm" to "Câu hỏi nhanh",
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            var open by rememberSaveable { mutableIntStateOf(intent.getIntExtra("screen", -1).takeIf { it in screens.indices } ?: -1) }
            if (open >= 0) {
                BackHandler { open = -1 }
                Show(screens[open].second) { open = -1 }
            } else {
                Index { open = it }
            }
        }
    }

    @Composable
    private fun Index(onOpen: (Int) -> Unit) {
        SpScreen(top = { SpNavBar(stringResource(R.string.sp_gallery_title), null, "") }, gap = 14.dp) {
            SpNote(stringResource(R.string.sp_gallery_note), SpIcon.Info)
            SpCard {
                Text(stringResource(R.string.sp_gallery_sim), style = SpType.Title)
                SpBody(stringResource(R.string.sp_gallery_sim_body))
                SpButton(stringResource(R.string.sp_gallery_sim), {
                    simulateStrangerCall(this@SpGalleryActivity)
                    Toast.makeText(this@SpGalleryActivity, R.string.sp_gallery_sim_done, Toast.LENGTH_LONG).show()
                }, icon = SpIcon.Incoming)
                SpButton(stringResource(R.string.sp_gallery_bank), ::openBank, kind = SpKind.Alt, icon = SpIcon.Bank)
            }
            SpCard {
                Text(stringResource(R.string.sp_gallery_pair), style = SpType.Title)
                SpBody(stringResource(R.string.sp_gallery_pair_body))
                SpButton(stringResource(R.string.sp_gallery_pair_go), {
                    demoPair(this@SpGalleryActivity)
                    startActivity(android.content.Intent(this@SpGalleryActivity, vn.hoicon.sentinel.MainActivity::class.java))
                }, kind = SpKind.Alt, icon = SpIcon.Users)
            }
            screens.groupBy { it.first }.forEach { (group, items) ->
                SpH2(group)
                SpListCard {
                    items.forEachIndexed { i, item ->
                        if (i > 0) SpDivider()
                        SpListRow(SpIcon.Layers, item.second, null, { onOpen(screens.indexOf(item)) })
                    }
                }
            }
        }
    }

    private fun openBank() {
        val launch = packageManager.getLaunchIntentForPackage("vn.hoicon.demobank")
        if (launch == null) Toast.makeText(this, "Chưa cài Ngân hàng Mẫu (:demobank)", Toast.LENGTH_LONG).show()
        else startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    @Composable
    private fun Show(name: String, close: () -> Unit) {
        val all = SensorPermission.entries.toSet()
        val some = setOf(SensorPermission.CALL_SCREENING_ROLE, SensorPermission.NOTIFICATIONS)
        val recipients = listOf(SpLocal.Recipient("Con"))
        val now = System.currentTimeMillis()
        val pauseActions = SafePauseActions({}, close, close, {}, {}, {}, {}, close)
        var level by rememberSaveable { mutableStateOf(SpLevel.RISK) }
        var answer by rememberSaveable { mutableStateOf<Boolean?>(null) }
        val home = SpHomeState("Lan", all, false, SpLevel.RISK, recipients, callsWeek = 3, pausesWeek = 1)
        when (name) {
            "Chào" -> SpWelcomeScreen(close)
            "Kết nối người thân" -> SpFamilyScreen(SpPairing("", false, null, false), 6, true, {}, {}, {}, close)
            "Mã mời hết hạn" -> SpErrInviteScreen(close, close)
            "Trước khi bật bảo vệ" -> SpDisclosureScreen(close, close)
            "Mức báo" -> SpLevelScreen(level, { level = it }, close, false, null, null)
            "Danh sách quyền" -> SpPermissionFlow(some, false, {}, close)
            "Quyền: hộp thoại" -> SpPermStepScreen(SensorPermission.CALL_SCREENING_ROLE, emptySet(), onOpen = close)
            "Quyền: trang Cài đặt" -> SpPermStepScreen(SensorPermission.USAGE_ACCESS, some, onOpen = close)
            "Bật xong" -> SpPermDoneScreen(all, false, close)
            "Nghe cùng" -> SpListenConsentScreen(close, close)
            "Trang chính" -> SpHomeScreen(home, close, close, close, {}, close, {}, {})
            "Thiếu quyền" -> SpHomeScreen(home.copy(granted = all - SensorPermission.CALL_SCREENING_ROLE), close, close, close, {}, close, {}, {})
            "Vừa có cuộc gọi lạ" -> SpHomeScreen(home.copy(windowOpen = true), close, close, close, {}, close, {}, {})
            "Cảnh báo lúc đổ chuông" -> SpRingScreen(close)
            "Trợ lý cuộc gọi" -> SpAssistScreen(answer, null, { answer = true }, { answer = false }, close, close)
            "Hãy cúp máy" -> SpHangUpScreen(stringResource(R.string.sp_hang_up_heard), stringResource(R.string.sp_alert_sent), true, close, close, stringResource(R.string.sp_heard_stop))
            "Chưa thấy dấu hiệu" -> SpAssistScreen(false, null, {}, {}, close, close)
            "Thẻ nhắc" -> SpPauseScreen(PauseKind.FINANCIAL, true, false, true, true, "Lan · Con", 42, HoldToContinue.Status.Idle, "", 0f, pauseActions)
            "Màn nhắc" -> SpPauseScreen(PauseKind.FINANCIAL, false, false, true, true, "Lan · Con", 42, HoldToContinue.Status.Idle, "", 0f, pauseActions)
            "Màn nhắc · điều khiển từ xa" -> SpPauseScreen(PauseKind.REMOTE_CONTROL, false, false, true, true, "Lan · Con", 0, HoldToContinue.Status.Idle, "", 0f, pauseActions)
            "Câu hỏi nhanh" -> vn.hoicon.sentinel.ui.ElderQuestionScreen(
                vn.hoicon.sentinel.data.remote.ElderQuestion("mau", "q_asked_transfer", "Người gọi có bảo bác chuyển tiền, hoặc đọc mã số gửi về điện thoại không ạ?", false, listOf("yes", "no", "unsure"), ""),
                { close() }, close, {},
            )
            "Đã báo người thân" -> SpAlertedScreen("Lan · Con", true, close, close)
            "Người thân trả lời" -> SpReplyScreen("Lan · Con", SpReply.SCAM, close, close)
            "Mất mạng khi báo" -> SpErrSendScreen("Lan · Con", close, close)
            "Kiểm tra số, link" -> SpCheckScreen("", null, false, true, {}, {}, {}, close, close)
            "Kết quả: nguy hiểm" -> SpResultScreen(
                SpVerdict.DANGER, stringResource(R.string.sp_result_danger), stringResource(R.string.sp_result_danger_link), "vneid-capnhat.top",
                listOf("Tên miền giả trang dịch vụ công", "Yêu cầu nhập mã OTP", "Mới tạo 3 ngày trước"), listOf("Danh sách nội bộ"), null, stringResource(R.string.sp_result_reference), close, close, {},
            )
            "Kết quả: cần cẩn thận" -> SpResultScreen(
                SpVerdict.WARN, stringResource(R.string.sp_result_warn), stringResource(R.string.sp_result_warn_sub), "··· 317",
                listOf("Nhiều người báo cuộc gọi làm phiền"), emptyList(), null, stringResource(R.string.sp_result_reference), close, close, {},
            )
            "Cài đặt" -> SpSettingsScreen(SpSettingsState(1, SpLevel.RISK, 5, "317", null, "0.5.0"), close, {}, {}, null, {}, {}, {}, {}, {}, {})
            "Người nhận" -> SpRecipientsScreen("Lan", recipients, close)
            "Dữ liệu" -> SpDataScreen(mapOf("guardian_alerts" to true, "lookups" to true), { androidx.compose.ui.res.stringResource(vn.hoicon.sentinel.ui.switchNoun(it)) }, null, { _, _ -> }, close, close)
            "Đã hẹn xóa" -> SpWaitScreen(now + 23 * 3_600_000L, null, close, close)
            "7 ngày qua" -> SpHistoryScreen(
                listOf(
                    SpLocal.Event(SpLocal.Kind.PAUSE, now - 3_600_000, note = "ngân hàng"),
                    SpLocal.Event(SpLocal.Kind.CALL, now - 3_700_000, tail = "317"),
                    SpLocal.Event(SpLocal.Kind.CALL, now - 30 * 3_600_000L, tail = "582"),
                    SpLocal.Event(SpLocal.Kind.ASK, now - 30 * 3_600_000L),
                    SpLocal.Event(SpLocal.Kind.CALL, now - 80 * 3_600_000L, tail = "904"),
                ),
                close,
            )
            else -> close()
        }
    }
}
