package vn.hoicon.sentinel

import android.content.Context

/** No microphone or accessibility service in the store build. */
internal interface CallSupport {
    val settingsLabel: String? get() = null
    val listening: Boolean get() = false
    val cardVisible: Boolean get() = false
    val activeKey: String? get() = null
    fun pauseEpisode(context: Context): String? = null
    fun open(context: Context): Unit = Unit
    fun marked(context: Context, h1: String): Boolean = false
    fun screen(screenedAt: Long, incoming: Boolean, h1: String?, last3: String?, foreign: Boolean, spoofed: Boolean, flagged: Boolean): Boolean = false
}
