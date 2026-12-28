package vn.safepause.guard

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Kiểm thử trên máy ảo (micro ảo không có giọng người). Chỉ có ở bản debug.
 *  - chuỗi phụ `text`: giả như bộ nghe vừa nghe được câu này trong cuộc gọi đang diễn ra;
 *  - chuỗi phụ `wav`: tên tệp WAV 16 kHz mono 16-bit trong filesDir, chép bằng `run-as`; đưa qua đúng bộ nhận dạng của
 *    [Ears] rồi coi như câu nghe được.
 */
class DebugHearReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val wav = intent.getStringExtra("wav") ?: return GuardService.debugHear(intent.getStringExtra("text").orEmpty())
        val asr = Ears.model ?: return Log.w(TAG, "chưa nạp xong bộ nhận dạng").let {}
        val pending = goAsync()
        Thread {
            try {
                val input = File(context.filesDir, wav)
                require(input.canonicalFile.parentFile == context.filesDir.canonicalFile && input.extension == "wav")
                require(input.length() in 46L..2_000_000L)
                val bytes = input.readBytes()
                val pcm = ByteBuffer.wrap(bytes, 44, bytes.size - 44).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
                val samples = FloatArray(pcm.remaining()) { pcm.get() / 32768f }
                val started = System.nanoTime()
                val text = asr.transcribe(samples)
                Log.d(TAG, "ASR ms=${(System.nanoTime() - started) / 1_000_000}")
                GuardService.debugHear(text)
            } finally {
                pending.finish()
            }
        }.start()
    }

    private companion object {
        const val TAG = "SafePauseEars"
    }
}
