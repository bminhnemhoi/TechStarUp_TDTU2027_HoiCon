package vn.hoicon.sentinel.pause

import android.content.res.AssetManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import java.io.IOException
import java.security.MessageDigest
import vn.hoicon.sentinel.sensing.HcSpikeLog
import vn.hoicon.sentinel.sensing.HcTiming

/** Exact-copy lookup: an edited warning must never play the old recording. */
internal fun narrationClips(lines: List<String>, files: Set<String>): List<String>? {
    if (files.isEmpty() || lines.isEmpty()) return null
    val digest = MessageDigest.getInstance("SHA-256")
    return lines.map { line ->
        val name = digest.digest(line.toByteArray(Charsets.UTF_8)).toHexString() + ".mp3"
        if (name !in files) return null
        name
    }
}

/** Main thread only. Owns one utterance at a time, including the silence between clips. */
internal class RecordedSpeech(private val assets: AssetManager) {
    private val handler = Handler(Looper.getMainLooper())
    private val files: Set<String> by lazy {
        try {
            assets.list("narration").orEmpty().toSet()
        } catch (e: IOException) {
            HcSpikeLog.w("Cannot list narration assets", e)
            emptySet()
        }
    }
    private var player: MediaPlayer? = null

    fun stop(): Unit {
        handler.removeCallbacksAndMessages(null)
        player?.release()
        player = null
    }

    fun speak(lines: List<String>, fallback: () -> Unit): Unit {
        val clips = narrationClips(lines, files) ?: return fallback()
        play(clips, 0, fallback)
    }

    private fun play(clips: List<String>, index: Int, fallback: () -> Unit): Unit {
        try {
            val next = MediaPlayer()
            player = next
            next.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build(),
            )
            assets.openFd("narration/${clips[index]}").use { next.setDataSource(it) }
            next.setOnErrorListener { failed, _, _ ->
                if (player === failed) {
                    HcSpikeLog.w("Narration playback failed")
                    stop()
                    fallback()
                }
                true
            }
            next.setOnCompletionListener { finished ->
                if (player !== finished) return@setOnCompletionListener
                stop()
                if (index < clips.lastIndex) {
                    handler.postDelayed({ play(clips, index + 1, fallback) }, 160L)
                }
            }
            next.setOnPreparedListener { prepared ->
                if (player === prepared) {
                    try {
                        prepared.start()
                        if (index == 0) HcTiming.mark("tts_started")
                    } catch (e: IllegalStateException) {
                        HcSpikeLog.w("Cannot start narration", e)
                        stop()
                        fallback()
                    }
                }
            }
            next.prepareAsync()
        } catch (e: IOException) {
            HcSpikeLog.w("Cannot open narration asset", e)
            stop()
            fallback()
        } catch (e: IllegalStateException) {
            HcSpikeLog.w("Narration player unavailable", e)
            stop()
            fallback()
        }
    }
}
