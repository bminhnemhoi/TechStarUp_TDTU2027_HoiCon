package vn.safepause.guard

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONArray
import org.json.JSONObject

/**
 * Mọi thứ app giữ trên máy, mã hóa bằng khóa trong Android Keystore. Không có số điện thoại thô, không âm thanh, không
 * bản chép: chỉ token phiên, lựa chọn của bác, và h1 (băm) của những số bác đã đánh dấu lừa đảo (ADR-006).
 */
class Store private constructor(private val prefs: SharedPreferences) {

    /** Bản phát hành khóa cứng máy chủ (kẻ gian không dụ được bác đổi sang máy chủ giả); chỉ bản debug sửa được. */
    var server: String
        get() = if (BuildConfig.DEBUG) prefs.getString("server", null) ?: BuildConfig.API_BASE_URL else BuildConfig.API_BASE_URL
        set(value) {
            if (BuildConfig.DEBUG) prefs.edit().putString("server", value.trim().trimEnd('/')).apply()
        }
    var token: String?
        get() = prefs.getString("token", null)
        set(value) = prefs.edit().putString("token", value).apply()
    var name: String
        get() = prefs.getString("name", null) ?: ""
        set(value) = prefs.edit().putString("name", value).apply()
    var email: String
        get() = prefs.getString("email", null) ?: ""
        set(value) = prefs.edit().putString("email", value).apply()

    /** Mức báo người thân (spec 062), bản sao của sổ đồng ý trên máy chủ: 0 tự quyết, 1 khi có dấu hiệu, 2 cả khi số lạ gọi. */
    var level: Int
        get() = prefs.getInt("level", 0)
        set(value) = prefs.edit().putInt("level", value).apply()
    var circleSize: Int
        get() = prefs.getInt("circle", 0)
        set(value) = prefs.edit().putInt("circle", value).apply()

    /** Bác đồng ý để SafePause nghe cùng, đúng phiên bản lời giải thích hiện hành (đổi lời ⇒ hỏi lại, luật 7). */
    var listening: Boolean
        get() = prefs.getString("listen_consent", null) == LISTEN_TEXT_VERSION
        set(value) = consent("listen_calls", value) { putString("listen_consent", if (value) LISTEN_TEXT_VERSION else null) }

    /** Nghe cả cuộc gọi của người trong danh bạ và cuộc gọi qua Zalo, Messenger (mặc định chỉ số lạ); đồng ý riêng. */
    var listenAll: Boolean
        get() = listening && prefs.getString("listen_all_consent", null) == LISTEN_TEXT_VERSION
        set(value) = consent("listen_all", value) { putString("listen_all_consent", if (value) LISTEN_TEXT_VERSION else null) }

    /**
     * Sổ đồng ý trên máy, chỉ ghi thêm: mỗi lần bác đồng ý hay rút là một dòng {mục đích, đồng ý, phiên bản, lúc}. Có tài
     * khoản thì app ghi thêm vào sổ `consents` trên máy chủ ([Api.syncConsents]); gỡ app thì sổ trên máy mất theo.
     */
    val consentLog: JSONArray get() = JSONArray(prefs.getString("consent_log", null) ?: "[]")

    private fun consent(purpose: String, granted: Boolean, change: SharedPreferences.Editor.() -> Unit) {
        val row = JSONObject().put("purpose", purpose).put("granted", granted).put("version", LISTEN_TEXT_VERSION)
            .put("at", System.currentTimeMillis())
        prefs.edit().apply(change).putString("consent_log", consentLog.put(row).toString()).apply()
    }

    var flagged: Set<String>
        get() = prefs.getStringSet("flagged", emptySet()).orEmpty()
        set(value) = prefs.edit().putStringSet("flagged", value).apply()

    fun signOut() = prefs.edit().remove("token").remove("name").remove("level").remove("circle").apply()

    companion object {
        /** Đổi lời giải thích nghe cuộc gọi ⇒ tăng phiên bản để hỏi lại (luật 7). */
        const val LISTEN_TEXT_VERSION = "2026-12-21c" // văn bản hiện trong app; đổi thì sửa cả APP_TEXT ở consents.py

        @Volatile private var instance: Store? = null
        fun of(context: Context): Store = instance ?: synchronized(this) {
            instance ?: Store(open(context.applicationContext)).also { instance = it }
        }

        /** Khóa trong Keystore không theo khi chuyển máy/khôi phục: tệp cũ không giải mã được thì xóa, bác cài đặt lại. */
        private fun open(context: Context): SharedPreferences {
            fun create() = EncryptedSharedPreferences.create(
                context,
                "safepause",
                MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
            )
            return runCatching { create() }.getOrElse {
                context.deleteSharedPreferences("safepause")
                create()
            }
        }
    }
}
