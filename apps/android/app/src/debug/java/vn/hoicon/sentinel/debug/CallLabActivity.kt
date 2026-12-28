package vn.hoicon.sentinel.debug

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.WindowManager
import android.widget.TextView
import java.util.function.Consumer
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.sensing.HcSpikeLog

/** Lab only. No microphone permission, no startListening, no capture or storage of screen contents. */
class CallLabActivity : Activity() {
    private lateinit var panel: TextView
    private var language = ""
    private var recognizer: SpeechRecognizer? = null
    private var observing = false
    private var recording = false
    private val observer = Consumer<Int> { state ->
        recording = Build.VERSION.SDK_INT >= 35 && state == WindowManager.SCREEN_RECORDING_STATE_VISIBLE
        HcSpikeLog.i("lab screen_visible=$recording")
        render()
    }

    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT < 35) {
            finish()
            return
        }
        panel = TextView(this).apply {
            textSize = 24f
            gravity = android.view.Gravity.CENTER
            setPadding(48, 80, 48, 80)
        }
        setContentView(panel)
        language = getString(R.string.lab_checking)
        if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            language = getString(R.string.lab_unavailable)
            return
        }
        val request = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "vi-VN")
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        try {
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(this)
            recognizer?.checkRecognitionSupport(request, mainExecutor, object : RecognitionSupportCallback {
                override fun onSupportResult(support: RecognitionSupport): Unit {
                    val installed = support.installedOnDeviceLanguages.any { it.equals("vi-VN", ignoreCase = true) }
                    language = getString(if (installed) R.string.lab_installed else R.string.lab_missing)
                    render()
                }

                override fun onError(error: Int): Unit {
                    language = getString(R.string.lab_inconclusive, error)
                    render()
                }
            })
        } catch (_: UnsupportedOperationException) {
            language = getString(R.string.lab_unavailable)
        } catch (_: SecurityException) {
            language = getString(R.string.lab_denied)
        }
    }

    override fun onStart(): Unit {
        super.onStart()
        if (Build.VERSION.SDK_INT < 35) return
        val initial = windowManager.addScreenRecordingCallback(mainExecutor, observer)
        observing = true
        observer.accept(initial)
    }

    private fun render(): Unit {
        panel.text = getString(R.string.lab_status, language,
            getString(if (recording) R.string.lab_visible else R.string.lab_hidden))
    }

    override fun onStop(): Unit {
        if (observing && Build.VERSION.SDK_INT >= 35) {
            windowManager.removeScreenRecordingCallback(observer)
            observing = false
        }
        super.onStop()
    }

    override fun onDestroy(): Unit {
        recognizer?.destroy()
        super.onDestroy()
    }
}
