package vn.safepause.guard

import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import android.telecom.Connection

/**
 * Telecom gọi vào đây cho cuộc gọi đến từ số KHÔNG có trong danh bạ (vai trò sàng lọc cuộc gọi; không cần quyền danh bạ
 * hay nhật ký cuộc gọi). Luôn cho cuộc gọi đi qua: không chặn, không tắt chuông. Số thô chỉ sống trong hàm này.
 */
class ScreeningService : CallScreeningService() {
    override fun onScreenCall(details: Call.Details) {
        respondToCall(details, CallResponse.Builder().build())
        if (details.callDirection != Call.Details.DIRECTION_INCOMING) return
        val spoofed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
            details.callerNumberVerificationStatus == Connection.VERIFICATION_STATUS_FAILED
        val view = CallerCheck.assess(details.handle?.schemeSpecificPart, Store.of(this).flagged, spoofed)
        GuardService.screened(view)
    }
}
