package vn.hoicon.sentinel.sensing

import android.Manifest
import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/**
 * P1-S2 experiment (ADR-008): only the debug manifest declares USE_FULL_SCREEN_INTENT (Play grants it to calling
 * and alarm apps only on Android 14+). Even when allowed, an unlocked device gets a heads-up, not the activity.
 */
internal fun Notification.Builder.withPauseFullScreenIntent(
    context: Context,
    tap: PendingIntent,
): Notification.Builder {
    if (context.checkSelfPermission(Manifest.permission.USE_FULL_SCREEN_INTENT) != PackageManager.PERMISSION_GRANTED) {
        return this
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE &&
        !context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
    ) {
        return this
    }
    return setFullScreenIntent(tap, true)
}
