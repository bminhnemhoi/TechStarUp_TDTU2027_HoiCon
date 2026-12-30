package vn.hoicon.sentinel.intervention

import com.sun.net.httpserver.HttpServer
import java.net.InetSocketAddress
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Test
import vn.hoicon.sentinel.data.FakePrefs
import vn.hoicon.sentinel.data.local.TokenStorage

class FamilyDeliveryTest {
    @Test fun onlyConfirmedRepliesForThisOutgoingAlert(): Unit {
        val id = UUID.randomUUID()
        fun reply(decision: String, member: Boolean): JSONObject =
            JSONObject().put("from_member", member).put("decision", decision)
        val replies = JSONArray().put(reply("scam", false)).put(reply("unknown", true))
        val item = JSONObject().put("id", id.toString()).put("direction", "sent")
            .put("is_drill", false).put("status", "answered").put("replies", replies)
        assertNull(familyReply(item, id))
        replies.put(reply("ok", true))
        assertEquals(FamilyReply.KNOWN, familyReply(item, id))
        replies.put(reply("call_me", true))
        assertEquals(FamilyReply.CALL_ME, familyReply(item, id))
        replies.put(reply("scam", true))
        assertEquals(FamilyReply.SCAM, familyReply(item, id))
        assertNull(familyReply(item, UUID.randomUUID()))
        assertNull(familyReply(item.put("direction", "received"), id))
        assertNull(familyReply(item.put("direction", "sent").put("is_drill", true), id))
        assertNull(familyReply(item.put("is_drill", false).put("status", "expired"), id))
    }

    @Test fun workDoesNotSurviveAConsentChangeOrNewSession(): Unit {
        val prefs = FakePrefs()
        val storage = TokenStorage(prefs)
        val session = UUID.randomUUID().toString()
        assertTrue(storage.saveAlerts(session, AlertMode.RISK))
        val binding = checkNotNull(storage.deliveryBinding(session, true))
        assertNotEquals(session, binding)
        assertEquals(binding, TokenStorage(prefs).deliveryBinding(session))
        storage.guardianAlertsOff = true
        storage.guardianAlertsOff = false
        assertNull(storage.deliveryBinding(session))
        val second = checkNotNull(storage.deliveryBinding(session, true))
        assertNotEquals(binding, second)
        storage.allowVoice(false)
        assertNull(storage.deliveryBinding(session))
        storage.deliveryBinding(session, true)
        storage.pendingDeleteId = "requested"
        storage.pendingDeleteId = null
        assertNull(storage.deliveryBinding(session))
        storage.deliveryBinding(session, true)
        val other = UUID.randomUUID().toString()
        storage.saveAlerts(other, AlertMode.RISK)
        assertNull(storage.deliveryBinding(session, true))
        assertNull(storage.deliveryBinding(other))
    }

    @Test fun differentOfflineCallsHaveSeparateOpaqueJobs(): Unit {
        val binding = UUID.randomUUID().toString()
        val episode = callEpisode(101)
        val key = manualWorkName(binding, episode)
        assertEquals(key, manualWorkName(binding, episode))
        assertNotEquals(key, manualWorkName(binding, callEpisode(102)))
        assertNotEquals(key, manualWorkName(UUID.randomUUID().toString(), episode))
        assertFalse(key.contains(episode))
    }

    @Test fun onlyQueueAnExplicitRequestThatHasNotBeenPosted(): Unit {
        assertTrue(canQueueManual(manual = true, posting = false, offline = true))
        assertFalse(canQueueManual(manual = false, posting = false, offline = true))
        assertFalse(canQueueManual(manual = true, posting = true, offline = true))
        assertFalse(canQueueManual(manual = true, posting = false, offline = false))
    }

    @Test fun onlyFirstManualSendAttemptAndBoundedPolling(): Unit {
        assertTrue(deliveryCurrent(100, 120099, true, 0))
        assertFalse(deliveryCurrent(100, 120100, true, 0))
        assertFalse(deliveryCurrent(100, 200, true, 1))
        assertFalse(deliveryCurrent(100, 99, false, 0))
        assertTrue(deliveryCurrent(100, 300099, false, 5))
        assertFalse(deliveryCurrent(100, 300100, false, 1))
    }

    @Test fun orderClientPreservesIdsAndRejectsInvalidSets(): Unit {
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/v2/circle/recipient-order") { exchange ->
            val data = exchange.requestBody.readBytes()
            val status = if (exchange.requestMethod == "PUT") 200 else 405
            exchange.sendResponseHeaders(status, data.size.toLong())
            exchange.responseBody.use { it.write(data) }
        }
        server.start()
        try {
            val api = AlertApi("http://127.0.0.1:${server.address.port}")
            val ids = List(3) { UUID.randomUUID() }
            val session = UUID.randomUUID().toString()
            assertTrue(api.setRecipientOrder(session, ids))
            assertTrue(api.setRecipientOrder(session, emptyList()))
            assertFailsWith<IllegalArgumentException> { api.setRecipientOrder(session, ids + UUID.randomUUID()) }
            assertFailsWith<IllegalArgumentException> { api.setRecipientOrder(session, listOf(ids[0], ids[0])) }
        } finally {
            server.stop(0)
        }
    }

    @Test fun leavingTheCircleRemovesEveryMemberOnTheServer(): Unit {
        val id = UUID.randomUUID()
        val calls = mutableListOf<String>()
        val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0)
        server.createContext("/v2") { exchange ->
            calls += "${exchange.requestMethod} ${exchange.requestURI.path} ${exchange.requestHeaders.getFirst("Cookie")}"
            if (exchange.requestMethod == "DELETE") exchange.sendResponseHeaders(204, -1) else {
                val body = """{"circle":{"members":[{"id":"$id"}]}}""".toByteArray()
                exchange.sendResponseHeaders(200, body.size.toLong())
                exchange.responseBody.write(body)
            }
            exchange.close()
        }
        server.start()
        try {
            AlertApi("http://127.0.0.1:${server.address.port}").leave("phone-session")
        } finally {
            server.stop(0)
        }
        assertEquals(listOf("GET /v2/me sp_session=phone-session", "DELETE /v2/circle/members/$id sp_session=phone-session"), calls)
    }
}
