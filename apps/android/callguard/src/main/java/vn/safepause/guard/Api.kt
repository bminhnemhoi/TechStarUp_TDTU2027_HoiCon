package vn.safepause.guard

import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject
import vn.hoicon.rules.PiiMasker

/** Lỗi đã có câu tiếng Việt để hiện cho bác ([message]) và mã cho máy ([code]). */
class ApiError(val code: String, message: String) : Exception(message)

/**
 * Gọi API `/v2` của SafePause (cùng tài khoản với trang web). Chỉ gửi: email + mật khẩu lúc đăng nhập, lựa chọn mức báo,
 * và lời nhắn tới người thân (đã che số). Không bao giờ gửi âm thanh, bản chép hay số điện thoại. Gọi ngoài luồng chính.
 */
object Api {
    private const val TIMEOUT_MS = 8000

    /** ⇒ token phiên + hồ sơ `me`. */
    fun signIn(server: String, email: String, password: String): Pair<String, JSONObject> {
        val body = JSONObject().put("email", email.trim()).put("password", password)
        val out = call(server, "POST", "/v2/auth/app-token", null, body)
        return out.getString("token") to out.getJSONObject("me")
    }

    fun me(store: Store): JSONObject = call(store.server, "GET", "/v2/me", store.token, null)

    /**
     * Mức 0/1/2 ⇒ hai mục đồng ý `alert_risk` (có dấu hiệu lừa) và `alert_call` (nghe máy số lạ). Không đụng `alert_open`
     * (nút dừng trên web). Sổ đồng ý trên máy chủ chỉ ghi thêm.
     */
    fun setLevel(store: Store, level: Int): JSONObject = patchConsents(store, JSONObject().put("alert_risk", level >= 1).put("alert_call", level >= 2))

    /** Ghi đồng ý nghe cuộc gọi của máy này vào sổ trên máy chủ (máy chủ chỉ thêm dòng khi giá trị đổi). */
    fun syncConsents(store: Store): JSONObject = patchConsents(store, JSONObject().put("listen_calls", store.listening).put("listen_all", store.listenAll))

    private fun patchConsents(store: Store, consents: JSONObject): JSONObject =
        call(store.server, "PATCH", "/v2/me", store.token, JSONObject().put("consents", consents))

    /** [auto] = "risk"/"call" khi máy tự gửi theo mức đã chọn (máy chủ kiểm lại sổ đồng ý); null khi bác tự bấm. */
    fun alert(store: Store, kind: String, message: String, auto: String?): JSONObject {
        val body = JSONObject().put("kind", kind).put("message", PiiMasker.mask(message).take(600))
        if (auto != null) body.put("auto", auto)
        return call(store.server, "POST", "/v2/alerts", store.token, body)
    }

    fun signOut(store: Store) {
        runCatching { call(store.server, "POST", "/v2/auth/logout", store.token, null) }
    }

    /** Đọc nhanh những gì app cần từ `me`. */
    fun remember(store: Store, me: JSONObject) {
        store.name = me.optString("display_name")
        store.email = me.optString("email")
        val consents = me.optJSONObject("consents")
        store.level = when {
            consents?.optBoolean("alert_call") == true -> 2
            consents?.optBoolean("alert_risk") == true -> 1
            else -> 0
        }
        store.circleSize = me.optJSONObject("circle")?.optJSONArray("members")?.length() ?: 0
    }

    private fun call(server: String, method: String, path: String, token: String?, body: JSONObject?): JSONObject {
        val connection = (URL(server.trimEnd('/') + path).openConnection() as HttpURLConnection).apply {
            requestMethod = method // HttpURLConnection của Android (nền OkHttp) nhận cả PATCH, khác bản JDK
            connectTimeout = TIMEOUT_MS
            readTimeout = TIMEOUT_MS
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "SafePause-Android/${BuildConfig.VERSION_NAME}")
            token?.let { setRequestProperty("Authorization", "Bearer $it") }
        }
        try {
            if (body != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
            val status = connection.responseCode
            val text = (if (status < 400) connection.inputStream else connection.errorStream)
                ?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            val json = runCatching { JSONObject(text) }.getOrElse { JSONObject() }
            if (status >= 400) {
                throw ApiError(json.optString("code", "http_$status"), json.optString("detail").ifBlank { "Máy chủ SafePause đang bận ($status). Bác thử lại sau nhé." })
            }
            return json
        } catch (e: ApiError) {
            throw e
        } catch (e: Exception) {
            throw ApiError("offline", "Chưa kết nối được máy chủ SafePause. Bác kiểm tra mạng hoặc địa chỉ máy chủ.")
        } finally {
            connection.disconnect()
        }
    }
}
