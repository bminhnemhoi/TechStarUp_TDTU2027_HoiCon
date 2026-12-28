package vn.hoicon.sentinel.sensing

import android.app.Notification
import android.app.PendingIntent
import android.content.Context

/** Demo and release open SafePause when the user taps the heads-up notification (ADR-008). */
internal fun Notification.Builder.withPauseFullScreenIntent(
    context: Context,
    tap: PendingIntent,
): Notification.Builder = this
