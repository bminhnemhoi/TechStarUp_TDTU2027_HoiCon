package vn.hoicon.sentinel.intervention

import java.io.IOException
import java.util.concurrent.TimeUnit
import okhttp3.ConnectionPool
import okhttp3.Cookie
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

internal class AlertFailure(val status: Int) : IOException()

/** A dedicated, host-bound v2 session. Never forward the paired device bearer, phone number or call content. */
internal class AlertApi(base: String) {
    private val origin = base.toHttpUrl().newBuilder().encodedPath("/").query(null).fragment(null).build()
    private val client = OkHttpClient.Builder().followRedirects(false).followSslRedirects(false)
        // Consent and emergency requests can be minutes apart. Do not reuse a stale tunnel
        // socket or retry an ambiguous POST. Active TLS connections are closed after use.
        .connectionPool(ConnectionPool(0, 1, TimeUnit.SECONDS))
        .retryOnConnectionFailure(false).callTimeout(6, TimeUnit.SECONDS).build()

    private fun request(
        path: String,
        session: String? = null,
        body: JSONObject? = null,
        method: String = if (body == null) "GET" else "POST",
    ): Pair<JSONObject, String?> {
        val url = origin.newBuilder().addPathSegments("v2/$path").build()
        val request = Request.Builder().url(url).header("Origin", origin.toString().removeSuffix("/"))
            .method(method, body?.toString()?.toRequestBody("application/json".toMediaType()))
        if (session != null) request.header("Cookie", "sp_session=$session")
        return client.newCall(request.build()).execute().use { response ->
            if (!response.isSuccessful) throw AlertFailure(response.code)
            val token = Cookie.parseAll(url, response.headers).firstOrNull { it.name == "sp_session" && it.matches(url) }
            val json = if (response.code == 204) JSONObject() else JSONObject(response.body.string())
            json to token?.value
        }
    }

    fun login(email: String, password: String): String =
        request("auth/login", body = JSONObject().put("email", email.trim()).put("password", password))
            .second?.takeIf { it.isNotBlank() } ?: throw AlertFailure(401)

    fun logout(session: String): Unit {
        request("auth/logout", session, JSONObject())
    }

    /** Leave the circle: the server removes both directions, so the child no longer sees this phone as connected. */
    fun leave(session: String): Unit {
        val members = me(session).optJSONObject("circle")?.optJSONArray("members") ?: return
        for (i in 0 until members.length()) {
            val id = UUID.fromString(members.getJSONObject(i).getString("id"))
            request("circle/members/$id", session, method = "DELETE")
        }
    }

    fun me(session: String): JSONObject = request("me", session).first

    fun setMode(session: String, mode: AlertMode): Boolean {
        val updated = request("me", session, mode.patch(), "PATCH").first
        return AlertMode.fromMe(updated) == mode && AlertPurpose.entries.all {
            updated.optJSONObject("consents")?.opt(it.wire) == mode.permits(it)
        }
    }

    fun setListening(session: String, enabled: Boolean): Boolean {
        val body = JSONObject().put("consents", JSONObject().put("listen_calls", enabled))
        return request("me", session, body, "PATCH").first.optJSONObject("consents")?.opt("listen_calls") == enabled
    }

    fun setRecipientOrder(session: String, members: List<UUID>): Boolean {
        require(members.size <= 3 && members.distinct().size == members.size)
        val ids = JSONArray(members.map(UUID::toString))
        val response = request("circle/recipient-order", session, JSONObject().put("member_ids", ids), "PUT").first
        val saved = response.getJSONArray("member_ids")
        return saved.length() == members.size && members.indices.all { saved.getString(it) == members[it].toString() }
    }

    fun reply(session: String, alertId: UUID): FamilyReply? =
        familyReply(request("alerts/$alertId", session).first, alertId)

    fun send(session: String, reason: AlertReason, manual: Boolean = false): Boolean =
        postAlert(session, reason, manual) != null

    fun postAlert(session: String, reason: AlertReason, manual: Boolean): String? {
        val body = reason.body()
        if (manual) {
            require(reason == AlertReason.VOICE)
            body.remove("auto")
            body.put("message", "Mình cần giúp. Gọi lại cho mình ngay nhé.")
        }
        return request("alerts", session, body).first.optString("id").takeIf { it.isNotBlank() }
    }

    companion object {
        fun hasRecipient(me: JSONObject): Boolean {
            val members = me.optJSONObject("circle")?.optJSONArray("members") ?: return false
            return (0 until members.length()).any { members.optJSONObject(it)?.opt("can_receive") == true }
        }

        /** With several people in the circle the reply does not say who wrote it, so no name may be shown. */
        fun singleRecipient(me: JSONObject): Boolean {
            val members = me.optJSONObject("circle")?.optJSONArray("members") ?: return false
            return (0 until members.length()).count { members.optJSONObject(it)?.opt("can_receive") == true } == 1
        }
    }
}
