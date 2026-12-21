package vn.safepause.guard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Kiểm thử trên máy ảo: giả như bộ nghe vừa nghe được câu `text` trong cuộc gọi đang diễn ra. Chỉ có ở bản debug. */
class DebugHearReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        GuardService.debugHear(intent.getStringExtra("text").orEmpty())
    }
}
