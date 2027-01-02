package vn.hoicon.sentinel.data

import com.sun.net.httpserver.HttpServer
import java.io.File
import java.net.InetSocketAddress
import java.util.Base64
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Test
import vn.hoicon.sentinel.data.local.DeviceSession
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.data.remote.PairingApiClient
import vn.hoicon.sentinel.data.remote.freshSession

/** P2-25: the 30-day token renews itself, so the phone does not silently stop telling the family. */
class SessionRefreshTest {
    private val day = 24L * 60 * 60 * 1000
    private val now = 1_800_000_000_000L
    private val calls = mutableListOf<String>()
    private var status = 200
    private val reply = fixture("auth_refresh.v1.valid.json", 1)
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).also { s ->
        s.createContext("/v1/auth/refresh") { ex ->
            calls += ex.requestBody.readBytes().toString(Charsets.UTF_8)
            val bytes = reply.toString().toByteArray()
            ex.sendResponseHeaders(status, bytes.size.toLong())
            ex.responseBody.use { it.write(bytes) }
        }
        s.start()
    }
    private val api = PairingApiClient("http://127.0.0.1:${server.address.port}", timeoutMs = 2_000)
    private val storage = TokenStorage(FakePrefs())

    @After
    fun stop() = server.stop(0)

    private fun fixture(name: String, index: Int): JSONObject =
        JSONArray(File(System.getProperty("hoicon.schemasDir"), "fixtures/$name").readText()).getJSONObject(index).also { it.remove("_name") }

    private fun jwt(expiresMs: Long): String =
        "h." + Base64.getUrlEncoder().withoutPadding().encodeToString("""{"exp":${expiresMs / 1000}}""".toByteArray()) + ".s"

    private fun paired(access: String): DeviceSession {
        val request = fixture("auth_refresh.v1.valid.json", 0)
        return DeviceSession(
            deviceId = request.getString("device_id"), familyId = "family", memberId = "member", familyName = "Gia đình mẫu",
            accessToken = access, refreshToken = request.getString("refresh_token"),
            alertSession = request.getString("alert_session"),
        ).also { assertTrue(storage.save(it)) }
    }

    @Test
    fun aFreshTokenIsNotRenewed() {
        val session = paired(jwt(now + 30 * day))
        assertEquals(session.accessToken, freshSession(storage, api, now)?.accessToken)
        assertEquals(0, calls.size)
    }

    @Test
    fun aDayOldOrExpiredTokenIsRenewedAndTheAlertSessionStays() {
        for (expires in listOf(now + 28 * day, now - 5 * day)) {
            calls.clear()
            paired(jwt(expires))
            assertEquals(reply.getString("access_token"), freshSession(storage, api, now)?.accessToken)
            val sent = JSONObject(calls.single())
            val expected = fixture("auth_refresh.v1.valid.json", 0)
            assertEquals(expected.length(), sent.length())
            expected.keys().forEach { assertEquals(expected.getString(it), sent.getString(it)) }
            assertEquals(expected.getString("alert_session"), storage.alertSession())
        }
    }

    @Test
    fun aRefusedTokenIsRenewedEvenWhenTheClockSaysItIsFresh() {
        paired(jwt(now + 30 * day))
        storage.needsRepair = true
        freshSession(storage, api, now)
        assertFalse(storage.needsRepair)
    }

    @Test
    fun aLiveTokenWithNobodyToTellStaysDisconnectedUntilTheFamilyIsBack() {
        paired(jwt(now + 28 * day))
        reply.put("can_alert", false)
        freshSession(storage, api, now)
        assertTrue(storage.needsRepair, "E6 must not say it is protecting with the family")
        reply.put("can_alert", true)
        freshSession(storage, api, now)
        assertFalse(storage.needsRepair)
    }

    @Test
    fun aRefusalKeepsThePairingAndTheReconnectFlag() {
        val session = paired(jwt(now - day))
        storage.needsRepair = true
        status = 401
        assertEquals(session.accessToken, freshSession(storage, api, now)?.accessToken)
        assertTrue(storage.needsRepair)
    }

    @Test
    fun aLateReplyNeverOverwritesANewerPairing() {
        paired("new-pairing")
        assertFalse(storage.replaceAccess("old-pairing", "late", lost = false))
        assertEquals("new-pairing", storage.load()?.accessToken)
    }

    @Test
    fun anUnpairedPhoneHasNothingToRenew() {
        assertNull(freshSession(storage, api, now))
        assertEquals(0, calls.size)
    }
}
