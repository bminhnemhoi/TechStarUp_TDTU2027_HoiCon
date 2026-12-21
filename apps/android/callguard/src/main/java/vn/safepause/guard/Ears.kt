package vn.safepause.guard

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.AssetManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import android.util.Log
import java.io.File
import kotlin.math.abs
import org.json.JSONArray
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer

/**
 * Nghe micro và nhận dạng tiếng Việt NGAY TRÊN MÁY (Vosk, spec 062). Âm thanh chỉ nằm trong bộ đệm RAM của vòng lặp
 * này rồi bị ghi đè: không ghi tệp, không lưu bản chép, không gửi đi đâu. Ra ngoài chỉ có các cụm dấu hiệu ([Hit]).
 *
 * Hai bộ nhận dạng cùng nghe một luồng âm thanh:
 *  - tự do: chép cả câu, ít khi báo nhầm nhưng hay sót cụm khó ("cảnh sát an ninh mạng");
 *  - chỉ-cụm-dấu-hiệu (grammar + [unk]): bắt được nhiều hơn nhưng hay ép lời thường thành từ khóa, nên chỉ nhận từ có
 *    độ tin cậy >= [MIN_CONF]. Ngưỡng chọn bằng scripts/vosk-keyword-bench.py (giọng đọc máy, chưa phải giọng người thật).
 *
 * AudioSource.VOICE_RECOGNITION: nguồn duy nhất AudioPolicyService cho dịch vụ trợ năng thu khi đang có cuộc gọi.
 */
class Ears(private val onHits: (List<Hit>) -> Unit) {
    /** Vòng nghe đang chạy; dừng = đặt null. Mỗi vòng tự kiểm mình còn là [current] nên bật lại nhanh không chạy hai vòng. */
    @Volatile private var current: Thread? = null
    private val main = Handler(Looper.getMainLooper())

    val listening: Boolean get() = current != null

    /** Để biết chỗ hỏng trên máy thật mà không lộ lời nói: biên độ lớn nhất đã nghe, số câu bộ tự do chép được. */
    @Volatile var peak = 0
        private set
    @Volatile var sentences = 0
        private set

    /** false khi chưa có mô hình, chưa được dùng micro hoặc micro đang bị chiếm. */
    @SuppressLint("MissingPermission") // người gọi kiểm RECORD_AUDIO trước; thiếu quyền thì AudioRecord không khởi tạo
    fun start(): Boolean {
        if (current != null) return true
        val model = model ?: return false
        val size = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (size <= 0) return false
        val record = runCatching {
            AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size * 4)
        }.getOrNull()
        if (record == null || record.state != AudioRecord.STATE_INITIALIZED) {
            record?.release()
            return false
        }
        peak = 0
        sentences = 0
        current = Thread({ loop(model, record) }, "safepause-ears").also { it.start() }
        return true
    }

    fun stop() {
        current = null
    }

    private fun loop(model: Model, record: AudioRecord) {
        val free = Recognizer(model, RATE.toFloat())
        val keys = Recognizer(model, RATE.toFloat(), GRAMMAR).apply { setWords(true) }
        val buffer = ShortArray(RATE / 10) // 100 ms
        try {
            record.startRecording()
            while (current === Thread.currentThread()) {
                val n = record.read(buffer, 0, buffer.size)
                if (n <= 0) continue
                var loudest = 0
                for (i in 0 until n) loudest = maxOf(loudest, abs(buffer[i].toInt()))
                if (loudest > peak) peak = loudest
                if (free.acceptWaveForm(buffer, n)) {
                    val said = text(free.result, "text")
                    if (said.isNotBlank()) sentences++
                    heard(said, true)
                } else {
                    heard(text(free.partialResult, "partial"), true)
                }
                if (keys.acceptWaveForm(buffer, n)) heard(confident(keys.result), false)
            }
            heard(text(free.finalResult, "text"), true)
            heard(confident(keys.finalResult), false)
        } catch (_: Exception) {
            // Micro bị thu hồi giữa chừng (bác tắt quyền, máy chuyển nguồn âm thanh): dừng nghe, cuộc gọi không bị ảnh hưởng.
        } finally {
            buffer.fill(0)
            runCatching { record.stop() }
            record.release()
            free.close()
            keys.close()
            if (current === Thread.currentThread()) current = null
        }
    }

    private fun heard(text: String, sure: Boolean) {
        if (text.isBlank()) return
        if (BuildConfig.DEBUG) Log.d("SafePauseEars", "${if (sure) "free" else "keys"}: $text") // chỉ bản debug, máy ảo
        val hits = Spotter.hits(text, sure)
        if (hits.isNotEmpty()) main.post { onHits(hits) }
    }

    companion object {
        const val RATE = 16000
        const val MIN_CONF = 0.8

        /** Dưới mức này (trên 32767) coi như micro im bặt: Android hoặc hãng máy chặn thu âm trong cuộc gọi. */
        const val SILENT_PEAK = 100

        /** Danh sách từ cho bộ chỉ-cụm-dấu-hiệu; từ không có trong từ điển của mô hình bị Vosk bỏ qua. */
        val GRAMMAR: String = JSONArray(Spotter.phrases() + "[unk]").toString()

        @Volatile var model: Model? = null
            private set
        @Volatile private var loading = false

        /** Chép mô hình (~51 MB) từ APK ra bộ nhớ trong của app lần đầu, rồi nạp. [done] chạy trên luồng chính. */
        fun load(context: Context, done: (Boolean) -> Unit = {}) {
            if (model != null) return done(true)
            if (loading) return
            loading = true
            val app = context.applicationContext
            Thread {
                val ok = runCatching { model = Model(unpack(app).absolutePath) }.isSuccess
                loading = false
                Handler(Looper.getMainLooper()).post { done(ok) }
            }.start()
        }

        /**
         * filesDir chứ không phải bộ nhớ ngoài (StorageService của Vosk dùng getExternalFilesDir: app khác hay máy tính cắm
         * USB sửa được mô hình). Chép vào thư mục tạm rồi đổi tên, nên chép dở không bao giờ bị coi là xong; chỉ chép lại
         * khi tệp uuid trong APK đổi.
         */
        private fun unpack(context: Context): File {
            val target = File(context.filesDir, "model-vn")
            val uuid = context.assets.open("model-vn/uuid").bufferedReader().use { it.readText() }
            if (File(target, "uuid").let { it.exists() && it.readText() == uuid }) return target
            context.getExternalFilesDir(null)?.let { File(it, "model").deleteRecursively() } // bản 0.1.0 để ở đây
            val temp = File(context.filesDir, "model-vn.tmp").apply { deleteRecursively() }
            copy(context.assets, "model-vn", temp)
            target.deleteRecursively()
            check(temp.renameTo(target)) { "không đổi tên được thư mục mô hình" }
            return target
        }

        private fun copy(assets: AssetManager, path: String, to: File) {
            val children = assets.list(path).orEmpty()
            if (children.isEmpty()) {
                to.parentFile?.mkdirs()
                assets.open(path).use { input -> to.outputStream().use { input.copyTo(it) } }
                return
            }
            to.mkdirs()
            children.forEach { copy(assets, "$path/$it", File(to, it)) }
        }

        private fun text(json: String, key: String): String = runCatching { JSONObject(json).optString(key) }.getOrDefault("")

        /** Câu của bộ chỉ-cụm-dấu-hiệu, từ kém tin cậy thay bằng "zz" để hai từ hai bên không ghép được thành cụm. */
        internal fun confident(json: String): String = runCatching {
            val words = JSONObject(json).optJSONArray("result") ?: return ""
            (0 until words.length()).joinToString(" ") { i ->
                val w = words.getJSONObject(i)
                if (w.optDouble("conf", 0.0) >= MIN_CONF) w.optString("word") else "zz"
            }
        }.getOrDefault("")
    }
}
