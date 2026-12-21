package vn.safepause.guard

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.AssetManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Handler
import android.os.Looper
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig
import java.io.File
import kotlin.math.abs

/**
 * Nghe micro và nhận dạng tiếng Việt NGAY TRÊN MÁY (sherpa-onnx, spec 062). Âm thanh chỉ nằm trong bộ đệm RAM rồi bị
 * ghi đè: không ghi tệp, không lưu bản chép, không gửi đi đâu. Ra ngoài chỉ có các cụm dấu hiệu ([Hit]).
 *
 * Cửa sổ trượt: cứ [STEP_S] giây lại đưa [WINDOW_S] giây gần nhất cho Zipformer tiếng Việt chép, rồi [Spotter] tìm cụm dấu
 * hiệu; hai cửa sổ chồng nửa nhau nên cụm nằm vắt ngang ranh giới vẫn bắt được. Không dùng bộ cắt câu (VAD): ở chỗ ồn nó
 * không thấy khoảng lặng, gộp câu tới 13 giây làm cảnh báo chậm. Đo bằng scripts/asr-keyword-bench.py (giọng đọc máy giả
 * lập loa ngoài): 5/6 câu lừa đảo ra mức đỏ, 0/6 câu đời thường báo nhầm; Vosk trước đây 0–2/6. Chưa phải giọng người thật.
 *
 * AudioSource.VOICE_RECOGNITION: nguồn duy nhất AudioPolicyService cho dịch vụ trợ năng thu khi đang có cuộc gọi.
 */
class Ears(private val onHits: (List<Hit>) -> Unit) {
    /** Vòng nghe đang chạy; dừng = đặt null. Mỗi vòng tự kiểm mình còn là [current] nên bật lại nhanh không chạy hai vòng. */
    @Volatile private var current: Thread? = null
    private val main = Handler(Looper.getMainLooper())

    var onFailure: () -> Unit = {}
    val listening: Boolean get() = current != null

    /** Để biết chỗ hỏng trên máy thật mà không lộ lời nói: biên độ lớn nhất đã nghe, số lần chép ra chữ. */
    @Volatile var peak = 0
        private set
    @Volatile var sentences = 0
        private set

    /** Diagnostic only. Never expose the decoded words to a view. */
    val status: String get() = when {
        sentences > 0 -> "Đã nghe rõ lời nói."
        peak >= SILENT_PEAK -> "Có tiếng, chưa nghe rõ lời."
        else -> "Micro chưa nhận được tiếng."
    }

    /** false khi chưa có mô hình, chưa được dùng micro hoặc micro đang bị chiếm. */
    @SuppressLint("MissingPermission") // người gọi kiểm RECORD_AUDIO trước; thiếu quyền thì AudioRecord không khởi tạo
    fun start(): Boolean {
        if (current != null) return true
        val asr = model ?: return false
        val size = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        if (size <= 0) return false
        val record = runCatching { // đệm 4 giây: đang chép một câu thì micro vẫn ghi tiếp vào đây, không rơi tiếng
            AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(size, RATE * 2 * 4))
        }.getOrNull()
        if (record == null || record.state != AudioRecord.STATE_INITIALIZED) {
            record?.release()
            return false
        }
        peak = 0
        sentences = 0
        val thread = Thread({ loop(asr, record) }, "safepause-ears")
        current = thread
        thread.start()
        return true
    }

    fun stop(): Unit {
        current = null
    }

    private fun loop(asr: Asr, record: AudioRecord): Unit {
        val window = ShortArray(RATE * WINDOW_S) // [WINDOW_S] giây gần nhất, mẫu mới nhất ở cuối
        val chunk = ShortArray(RATE / 10)
        var filled = 0
        var sinceDecode = 0
        try {
            if (current !== Thread.currentThread()) return
            record.startRecording()
            check(record.recordingState == AudioRecord.RECORDSTATE_RECORDING)
            while (current === Thread.currentThread()) {
                val n = record.read(chunk, 0, chunk.size)
                if (current !== Thread.currentThread()) break
                check(n > 0)
                // Android tạm cho micro im (đổi đường âm thanh, app khác giành): đọc ra số 0, nghe tiếp chứ không dừng hẳn;
                // im suốt thì [status] báo "Micro chưa nhận được tiếng".
                System.arraycopy(window, n, window, 0, window.size - n)
                System.arraycopy(chunk, 0, window, window.size - n, n)
                filled = minOf(window.size, filled + n)
                var loudest = 0
                for (i in 0 until n) loudest = maxOf(loudest, abs(chunk[i].toInt()))
                if (loudest > peak) peak = loudest
                sinceDecode += n
                if (sinceDecode < RATE * STEP_S) continue
                sinceDecode = 0
                val from = window.size - filled
                if ((from until window.size).none { abs(window[it].toInt()) >= SILENT_PEAK }) continue // im: khỏi tốn pin
                val samples = FloatArray(filled) { window[from + it] / 32768f }
                val said = try {
                    asr.transcribe(samples)
                } finally {
                    samples.fill(0f)
                }
                if (current !== Thread.currentThread()) return
                if (said.isNotBlank()) {
                    sentences++
                    heard(said)
                }
            }
        } catch (_: Exception) {
            val failed = Thread.currentThread()
            main.post {
                if (current === failed) {
                    current = null
                    onFailure()
                }
            }
            // Micro bị thu hồi giữa chừng (bác tắt quyền, máy chuyển nguồn âm thanh): dừng nghe, cuộc gọi không bị ảnh hưởng.
        } finally {
            window.fill(0)
            chunk.fill(0)
            runCatching { record.stop() }
            record.release()
        }
    }

    private fun heard(text: String): Unit {
        val source = Thread.currentThread()
        val hits = Spotter.hits(text)
        if (hits.isNotEmpty()) main.post { if (current === source) onHits(hits) }
    }

    /** Bộ nhận dạng dùng chung (nặng, nạp một lần). */
    class Asr(assets: AssetManager) {
        private val recognizer = OfflineRecognizer(
            assets,
            OfflineRecognizerConfig(
                featConfig = FeatureConfig(sampleRate = RATE, featureDim = 80),
                modelConfig = OfflineModelConfig(
                    transducer = OfflineTransducerModelConfig(encoder = "asr/encoder.onnx", decoder = "asr/decoder.onnx", joiner = "asr/joiner.onnx"),
                    tokens = "asr/tokens.txt",
                    numThreads = 2,
                ),
                decodingMethod = "greedy_search",
            ),
        )

        /** Màn "Thử ngay" và dịch vụ có thể cùng nghe: khóa để hai luồng không dùng chung bộ nhận dạng một lúc. */
        @Synchronized
        fun transcribe(samples: FloatArray): String {
            val stream = recognizer.createStream()
            try {
                stream.acceptWaveform(samples, RATE)
                recognizer.decode(stream)
                return recognizer.getResult(stream).text
            } finally {
                stream.release()
            }
        }
    }

    companion object {
        const val RATE = 16000
        private const val WINDOW_S = 6
        private const val STEP_S = 3 // máy ảo chép 6 giây hết ~0,1–0,3 s: một nhân CPU bận chưa tới 10%

        /** Dưới mức này (trên 32767) coi như micro im bặt: Android hoặc hãng máy chặn thu âm trong cuộc gọi. */
        const val SILENT_PEAK = 100

        @Volatile var model: Asr? = null
            private set
        private val waiting = mutableListOf<(Boolean) -> Unit>()

        /** Share one load and always notify both the call service and the trial screen. */
        fun load(context: Context, done: (Boolean) -> Unit = {}): Unit {
            check(Looper.myLooper() == Looper.getMainLooper())
            if (model != null) return done(true)
            waiting.add(done)
            if (waiting.size > 1) return
            val app = context.applicationContext
            Thread {
                File(app.filesDir, "model-vn").deleteRecursively() // mô hình Vosk của bản trước (~51 MB), không còn dùng
                val ok = runCatching {
                    // Reject incomplete installs before entering the native decoder.
                    val files = app.assets.list("asr").orEmpty().toSet()
                    check(files.containsAll(listOf("encoder.onnx", "decoder.onnx", "joiner.onnx", "tokens.txt")))
                    model = Asr(app.assets)
                }.isSuccess
                Handler(Looper.getMainLooper()).post {
                    val callbacks = waiting.toList()
                    waiting.clear()
                    callbacks.forEach { it(ok) }
                }
            }.start()
        }
    }
}
