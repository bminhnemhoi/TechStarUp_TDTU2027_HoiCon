package vn.hoicon.sentinel.data.remote

import java.util.Base64
import org.json.JSONObject
import vn.hoicon.sentinel.data.local.DeviceSession
import vn.hoicon.sentinel.data.local.TokenStorage

/** The access token lives 30 days. Renewed daily, so the phone also learns within a day that the family disconnected it. */
private const val RENEW_WHEN_LEFT_MS = 29L * 24 * 60 * 60 * 1000

/** `exp` of the access token in epoch milliseconds, or null when it is not a readable JWT. */
internal fun expiresAtMs(accessToken: String): Long? = runCatching {
    JSONObject(String(Base64.getUrlDecoder().decode(accessToken.split('.')[1]), Charsets.UTF_8)).getLong("exp") * 1000
}.getOrNull()

/**
 * The pairing with an access token worth sending (P2-25). Without this the phone is refused after 30 days and stops telling the
 * family, with nothing on screen until someone opens the app. A refused token is renewed too: the phone's clock may be wrong.
 * The server extends the family-alert session in the same call, or says it is dead: then the phone stays marked as disconnected
 * instead of promising an alert nobody gets. When renewing fails the stored pairing is returned unchanged.
 * Blocking: call from a background worker, never on the safe-pause path.
 */
internal fun freshSession(
    tokens: TokenStorage,
    api: PairingApiClient,
    nowMs: Long = System.currentTimeMillis(),
): DeviceSession? {
    val session = tokens.load() ?: return null
    val expires = expiresAtMs(session.accessToken)
    if (!tokens.needsRepair && (expires == null || expires - nowMs > RENEW_WHEN_LEFT_MS)) return session
    val renewed = api.refresh(session.deviceId, session.refreshToken, tokens.alertSession()) ?: return session
    // While a deletion is pending alerts are off anyway, and needsRepair is how the app learns that the data is gone.
    tokens.replaceAccess(session.accessToken, renewed.accessToken, lost = !renewed.canAlert && tokens.pendingDeleteId == null)
    return tokens.load()
}
