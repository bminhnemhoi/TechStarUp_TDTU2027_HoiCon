package vn.hoicon.sentinel.intervention

import java.io.IOException
import java.util.concurrent.TimeUnit
import okhttp3.Cookie
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

internal class AlertFailure(val status: Int) : IOException()

/** A dedicated, host-bound v2 session. Never forward the paired device bearer, phone number or call content. */
internal class AlertApi(base: String) {
    private val origin = base.toHttpUrl().newBuilder().encodedPath("/").query(null).fragment(null).build()
    private val client = OkHttpClient.Builder().followRedirects(false).followSslRedirects(false)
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

    fun me(session: String): JSONObject = request("me", session).first

    fun setMode(session: String, mode: AlertMode): Boolean {
        val updated = request("me", session, mode.patch(), "PATCH").first
        return AlertMode.fromMe(updated) == mode && AlertPurpose.entries.all {
            updated.optJSONObject("consents")?.opt(it.wire) == mode.permits(it)
        }
    }

    fun send(session: String, reason: AlertReason): Boolean =
        request("alerts", session, reason.body()).first.optString("id").isNotBlank()

    companion object {
        fun hasRecipient(me: JSONObject): Boolean {
            val members = me.optJSONObject("circle")?.optJSONArray("members") ?: return false
            return (0 until members.length()).any { members.optJSONObject(it)?.opt("can_receive") == true }
        }
    }
}
