package vn.hoicon.sentinel.data.local

import android.content.Context
import android.content.SharedPreferences
import androidx.core.content.edit
import java.security.KeyStore
import java.util.UUID
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import vn.hoicon.rules.PhoneHasher
import vn.hoicon.sentinel.data.consent.ConsentLedger
import vn.hoicon.sentinel.intervention.AlertMode
import vn.hoicon.sentinel.intervention.AlertPurpose

/** What `POST /v1/pair` returns (docs/schemas/pair_response.v1.json), minus the token type and expiry. */
data class DeviceSession(
    val deviceId: String,
    val familyId: String,
    val memberId: String,
    val familyName: String,
    val accessToken: String,
    val refreshToken: String,
    /** This phone's own family-alert session, when the code came from the web account (P2-23). Stored apart from the rest. */
    val alertSession: String? = null,
) {
    // Tokens must never reach a log line (toString is what a stray `$session` would print).
    override fun toString() = "DeviceSession(deviceId=$deviceId)"
}

/**
 * Pairing state on the phone. The file is AES-256 encrypted with a key in the Android Keystore
 * (EncryptedSharedPreferences). Replaced by DataStore + Tink in P2-05.
 *
 * Never throws: a Keystore that was invalidated (new screen lock, restore, OS update) or a corrupted file reads as
 * "not paired" instead of crashing the app that also hosts the safe pause. [prefs] is null when even a fresh
 * file cannot be created; the device then simply stays unpaired.
 *
 * Takes plain [SharedPreferences] so the logic is testable on the JVM; production uses [create].
 */
class TokenStorage(private val prefs: SharedPreferences?) {
    /** @return false when the session could not be written (the caller must not treat the device as paired). */
    fun save(session: DeviceSession): Boolean {
        // Another family's number never carries over; the one chosen before any family was connected is the person's own.
        val replacing = load() != null
        return write {
            if (replacing) remove(CALLBACK)
            if (session.alertSession == null) remove(ALERT_SESSION) else putString(ALERT_SESSION, session.alertSession)
            remove(DELIVERY_BINDING)
            remove(ALERT_MODE)
            remove(ALERT_VERSION)
            remove(ALERT_PENDING)
            remove(VOICE_CONSENT)
            remove(VOICE_MARKED)
            putString(DEVICE_ID, session.deviceId)
            putString(FAMILY_ID, session.familyId)
            putString(MEMBER_ID, session.memberId)
            putString(FAMILY_NAME, session.familyName)
            putString(ACCESS_TOKEN, session.accessToken)
            putString(REFRESH_TOKEN, session.refreshToken)
            putBoolean(NEEDS_REPAIR, false)
        }.also { if (it && replacing) callbackHash = null }
    }

    /** The saved session, or null when the device was never paired (or any field is missing or unreadable). */
    fun load(): DeviceSession? = read {
        fun field(key: String) = getString(key, null)?.takeIf { it.isNotBlank() }
        DeviceSession(
            deviceId = field(DEVICE_ID) ?: return@read null,
            familyId = field(FAMILY_ID) ?: return@read null,
            memberId = field(MEMBER_ID) ?: return@read null,
            familyName = field(FAMILY_NAME) ?: return@read null,
            accessToken = field(ACCESS_TOKEN) ?: return@read null,
            refreshToken = field(REFRESH_TOKEN) ?: return@read null,
        )
    }

    fun hasValidToken(): Boolean = load() != null

    /**
     * A renewed access token, kept only for the pairing that asked for it: a pairing made meanwhile keeps its own.
     * [lost]: the token works but the family can no longer be told, so E6 must still say so.
     */
    internal fun replaceAccess(old: String, renewed: String, lost: Boolean): Boolean =
        read { getString(ACCESS_TOKEN, null) } == old && write {
            putString(ACCESS_TOKEN, renewed)
            putBoolean(NEEDS_REPAIR, lost)
        }

    /**
     * The person agreed to the on-phone protection only (the `core_protection` text), without connecting anyone. Kept apart from
     * [acceptedDisclosureVersion], which also covers sending things to the family: that is asked when someone is connected.
     */
    private fun localOnlyAccepted(): Boolean =
        read { getString(LOCAL_DISCLOSURE, null) } == ConsentLedger.versionOf(ConsentLedger.CORE_PROTECTION)

    fun acceptLocalOnly(): Boolean = write { putString(LOCAL_DISCLOSURE, ConsentLedger.versionOf(ConsentLedger.CORE_PROTECTION)) }

    /** May the home screen open? With a family: the whole current disclosure. Without one: the on-phone part. */
    fun setupDone(): Boolean =
        if (load() != null) acceptedDisclosureVersion == ConsentLedger.DISCLOSURE_VERSION else localOnlyAccepted()

    /**
     * "Không đồng ý" to the family part right after connecting: forget the family, keep the on-phone protection and the number to call.
     * @return false when there is no on-phone protection to go back to (nothing is changed).
     */
    fun dropFamily(): Boolean = localOnlyAccepted() && write {
        FAMILY_KEYS.forEach(::remove)
    }

    /** "Kết nối lại": as [dropFamily], also for a phone that accepted the whole disclosure at once (it holds the on-phone part). */
    fun forgetPairing(): Boolean {
        if (acceptedDisclosureVersion == ConsentLedger.DISCLOSURE_VERSION && !acceptLocalOnly()) return false
        return dropFamily()
    }

    internal fun voiceAllowed(): Boolean = read { getString(VOICE_CONSENT, null) } == VOICE_VERSION

    internal fun allowVoice(enabled: Boolean): Boolean = write {
        if (enabled) putString(VOICE_CONSENT, VOICE_VERSION) else {
            remove(VOICE_CONSENT)
            remove(DELIVERY_BINDING)
        }
    }

    internal fun markedCallers(): Set<String> = read { getStringSet(VOICE_MARKED, null)?.toSet() }.orEmpty()

    internal fun markCaller(h1: String): Boolean {
        if (h1.isBlank()) return false
        val marked = markedCallers() + h1
        return write { putStringSet(VOICE_MARKED, marked) }
    }

    internal fun knownCallers(): Set<String> = read { getStringSet(KNOWN_CALLERS, null)?.toSet() }.orEmpty()

    internal fun saveMarks(known: Set<String>, scam: Set<String>): Boolean = write {
        putStringSet(KNOWN_CALLERS, known)
        putStringSet(VOICE_MARKED, scam)
    }

    /** Call time to h1, for marking a number from the history. Same 30 days and 200 rows as the history itself. */
    internal fun recentCallers(): Map<Long, String> = read { getStringSet(RECENT_CALLERS, null) }.orEmpty().mapNotNull { row ->
        row.substringBefore('|').toLongOrNull()?.to(row.substringAfter('|'))
    }.toMap()

    internal fun rememberCaller(atMs: Long, h1: String): Boolean {
        val kept = (recentCallers() + (atMs to h1)).filterKeys { atMs - it < RECENT_KEEP_MS }.toSortedMap().entries.toList().takeLast(200)
        return write { putStringSet(RECENT_CALLERS, kept.mapTo(mutableSetOf()) { "${it.key}|${it.value}" }) }
    }

    internal fun alertSession(): String? = read { getString(ALERT_SESSION, null) }

    /** Only a random handle goes to WorkManager. Old jobs cannot run for another login or pairing. */
    internal fun deliveryBinding(session: String, create: Boolean = false): String? = synchronized(deliveryLock) {
        if (session.isBlank() || alertSession() != session) return@synchronized null
        val existing = read { getString(DELIVERY_BINDING, null) }
        if (existing != null || !create) return@synchronized existing
        val handle = UUID.randomUUID().toString()
        handle.takeIf { write { putString(DELIVERY_BINDING, handle) } }
    }

    internal fun alertMode(): AlertMode = read {
        AlertMode.local(getInt(ALERT_MODE, 0), getString(ALERT_VERSION, null))
    } ?: AlertMode.MANUAL

    internal fun alertReconfirmNeeded(): Boolean = read {
        getString(ALERT_SESSION, null) != null &&
            AlertMode.needsReconfirm(getInt(ALERT_MODE, 0), getString(ALERT_VERSION, null))
    } == true

    internal fun alertUpdatePending(): Boolean = read { getBoolean(ALERT_PENDING, false) } == true

    internal fun saveAlerts(session: String?, mode: AlertMode, pending: Boolean = false): Boolean = write {
        if (session == null || session != alertSession() || pending) remove(DELIVERY_BINDING)
        putBoolean(ALERT_PENDING, pending && session != null)
        putString(ALERT_SESSION, session)
        putInt(ALERT_MODE, if (session == null) 0 else mode.level)
        putString(ALERT_VERSION, AlertPurpose.VERSION)
    }

    // Only the encrypted, device-private session file holds the confirmed callback destination.
    // No contact name, contact URI or phone number is put in the event queue or sent to the API.
    internal fun callbackNumber(): String? = read {
        getString(CALLBACK, null)?.let(PhoneHasher::toE164)
    }

    internal fun warmCallback(): Unit = synchronized(callbackLock) {
        callbackHash = callbackNumber()?.let(PhoneHasher::h1)
    }

    internal fun setCallback(raw: String?): Boolean {
        if (load() == null && !localOnlyAccepted()) return false
        val normalized = if (raw == null) null else PhoneHasher.toE164(raw) ?: return false
        return synchronized(callbackLock) {
            write {
                if (normalized == null) remove(CALLBACK) else putString(CALLBACK, normalized)
            }.also { if (it) callbackHash = normalized?.let(PhoneHasher::h1) }
        }
    }

    /**
     * The server refused the device token (the family revoked the device, or its data was deleted) or the family-alert session
     * is dead: the family cannot be told. E6 says so instead of "Đang bảo vệ".
     * Cleared by [save] (a new pairing), [clear], and [replaceAccess] once the server says the family can be told again.
     */
    var needsRepair: Boolean
        get() = read { getBoolean(NEEDS_REPAIR, false) } ?: false
        set(value) {
            write { putBoolean(NEEDS_REPAIR, value) }
        }

    /** Version of the prominent-disclosure text (E3) the user accepted, or null. */
    var acceptedDisclosureVersion: String?
        get() = read { getString(DISCLOSURE_VERSION, null) }
        set(value) {
            write { putString(DISCLOSURE_VERSION, value) }
        }

    /** Version of the E10 "lookups" consent text the user accepted just in time (Spec 026), or null. */
    var acceptedLookupsVersion: String?
        get() = read { getString(LOOKUPS_VERSION, null) }
        set(value) {
            write { putString(LOOKUPS_VERSION, value) }
        }

    /** Version of the "drills" consent text the person agreed to, 18+ confirmed, just in time from E6 (Spec 028), or null. */
    var acceptedDrillsVersion: String?
        get() = read { getString(DRILLS_VERSION, null) }
        set(value) {
            write { putString(DRILLS_VERSION, value) }
        }

    /** The person switched `guardian_alerts` off in E12 (Spec 038). Local and immediate: nothing is sent to the family from now on. */
    var guardianAlertsOff: Boolean
        get() = read { getBoolean(GUARDIAN_ALERTS_OFF, false) } ?: false
        set(value) {
            write {
                putBoolean(GUARDIAN_ALERTS_OFF, value)
                if (value) {
                    remove(ALERT_MODE)
                    remove(DELIVERY_BINDING)
                }
            }
        }

    /** The E12 delete request that was sent and can still be cancelled (spec 038 FR-006): its id and when the server starts purging. */
    var pendingDeleteId: String?
        get() = read { getString(PENDING_DELETE_ID, null) }
        set(value) {
            write {
                putString(PENDING_DELETE_ID, value)
                if (value != null) remove(DELIVERY_BINDING)
            }
        }
    var pendingDeleteAfterMs: Long
        get() = read { getLong(PENDING_DELETE_AFTER, 0L) } ?: 0L
        set(value) {
            write { putLong(PENDING_DELETE_AFTER, value) }
        }

    /**
     * What the server's ledger already holds as granted, one `purpose|version|textHash` key per purpose, so a new
     * consent version or new wording is recorded again (see ConsentLedger.key).
     */
    var recordedConsents: Set<String>
        get() = read { getStringSet(RECORDED_CONSENTS, emptySet()).orEmpty().toSet() } ?: emptySet()
        set(value) {
            write { putStringSet(RECORDED_CONSENTS, value.toSet()) }
        }

    fun clear() {
        synchronized(callbackLock) {
            callbackHash = null
            CallerMarks.forget()
            write { clear() }
        }
    }

    private fun <T> read(block: SharedPreferences.() -> T?): T? = try {
        prefs?.block()
    } catch (_: Exception) {
        null
    }

    private fun write(block: SharedPreferences.Editor.() -> Unit): Boolean = try {
        prefs?.edit(action = block) != null
    } catch (_: Exception) {
        false
    }

    companion object {
        private val callbackLock = Any()
        @Volatile private var callbackHash: String? = null
        internal fun isCallback(h1: String): Boolean = callbackHash == h1
        private const val FILE = "hoicon_device"
        private const val CALLBACK = "guardian_callback"
        private const val DEVICE_ID = "device_id"
        private const val FAMILY_ID = "family_id"
        private const val MEMBER_ID = "member_id"
        private const val FAMILY_NAME = "family_name"
        private const val ACCESS_TOKEN = "access_token"
        private const val REFRESH_TOKEN = "refresh_token"
        private const val NEEDS_REPAIR = "needs_repair"
        private const val DISCLOSURE_VERSION = "disclosure_version"
        private const val LOCAL_DISCLOSURE = "local_disclosure_version"
        private const val LOOKUPS_VERSION = "lookups_version"
        private const val DRILLS_VERSION = "drills_version"
        private const val GUARDIAN_ALERTS_OFF = "guardian_alerts_off"
        private val deliveryLock = Any()
        private const val DELIVERY_BINDING = "delivery_binding"
        private const val ALERT_SESSION = "sp_alert_session"
        private const val ALERT_MODE = "sp_alert_mode"
        private const val ALERT_PENDING = "sp_alert_pending"
        private const val VOICE_CONSENT = "listen_calls"
        private const val VOICE_VERSION = "2026-12-21c"
        private const val VOICE_MARKED = "local_marked_callers"
        private const val KNOWN_CALLERS = "local_known_callers"
        private const val RECENT_CALLERS = "local_recent_callers"
        private const val RECENT_KEEP_MS = 30L * 24 * 60 * 60 * 1000
        private const val ALERT_VERSION = "sp_alert_version"
        private const val PENDING_DELETE_ID = "pending_delete_id"
        private const val PENDING_DELETE_AFTER = "pending_delete_after"
        private const val RECORDED_CONSENTS = "recorded_consents"
        private val FAMILY_KEYS = listOf(
            DEVICE_ID, FAMILY_ID, MEMBER_ID, FAMILY_NAME, ACCESS_TOKEN, REFRESH_TOKEN, NEEDS_REPAIR, DISCLOSURE_VERSION, LOOKUPS_VERSION,
            DRILLS_VERSION, GUARDIAN_ALERTS_OFF, RECORDED_CONSENTS, PENDING_DELETE_ID, PENDING_DELETE_AFTER, DELIVERY_BINDING,
            ALERT_SESSION, ALERT_MODE, ALERT_VERSION, ALERT_PENDING,
        )
        private const val MASTER_KEY_ALIAS = "_androidx_security_master_key_"

        /** Opens the encrypted file; if the Keystore or the file is broken, wipes both once and starts empty. */
        fun create(context: Context): TokenStorage {
            val app = context.applicationContext
            return TokenStorage(open(app) ?: run { reset(app); open(app) })
        }

        private fun open(context: Context): SharedPreferences? = try {
            val key = MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
            EncryptedSharedPreferences.create(
                context,
                FILE,
                key,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            ).also { it.all } // reading every entry forces decryption: a bad file fails here, not later
        } catch (_: Exception) {
            null
        }

        private fun reset(context: Context) {
            runCatching { context.deleteSharedPreferences(FILE) }
            runCatching { KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(MASTER_KEY_ALIAS) }
        }
    }
}
