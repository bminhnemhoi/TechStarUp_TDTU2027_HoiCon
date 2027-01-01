package vn.hoicon.sentinel.data.remote

import java.util.Base64
import org.json.JSONObject
import vn.hoicon.sentinel.data.local.DeviceSession
import vn.hoicon.sentinel.data.local.TokenStorage

/** The access token lives 30 days. Renewed once it is a week old, so a phone switched off for three weeks is still connected. */
private const val RENEW_WHEN_LEFT_MS = 23L * 24 * 60 * 60 * 1000

/** `exp` of the access token in epoch milliseconds, or null when it is not a readable JWT. */
internal fun expiresAtMs(accessToken: String): Long? = runCatching {
    JSONObject(String(Base64.getUrlDecoder().decode(accessToken.split('.')[1]), Charsets.UTF_8)).getLong("exp") * 1000
}.getOrNull()

/**
 * The pairing with an access token worth sending (P2-25). Without this the phone is refused after 30 days and stops telling the
 * family, with nothing on screen until someone opens the app. A refused token is renewed too: the phone's clock may be wrong.
 * The server extends the family-alert session in the same call. When renewing fails the stored pairing is returned unchanged.
 * Blocking: call from a background worker, never on the safe-pause path.
 */
internal fun freshSession(
    tokens: TokenStorage,
    api: PairingApiClient,
    nowMs: Long = System.currentTimeMillis(),
): DeviceSession? {
    val session = tokens.load() ?: return null
    val expires = expiresAtMs(session.accessToken) ?: return session
    if (!tokens.needsRepair && expires - nowMs > RENEW_WHEN_LEFT_MS) return session
    val renewed = api.refresh(session.deviceId, session.refreshToken) ?: return session
    tokens.replaceAccess(session.accessToken, renewed)
    return tokens.load()
}
