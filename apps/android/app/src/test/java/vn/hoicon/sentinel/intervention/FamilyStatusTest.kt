package vn.hoicon.sentinel.intervention

import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Test

/** "Đã báo" and "Người thân trả lời" (#43): shown only for what really happened. */
class FamilyStatusTest {
    private val id = UUID.randomUUID()

    @Test fun onlyAFreshSendOpensTheScreen(): Unit {
        val sent = FamilySent(id, atMs = 1_000, single = true)
        assertTrue(sent.waiting(1_000))
        assertTrue(sent.waiting(300_999))
        assertFalse(sent.waiting(301_000)) // the reply is no longer polled: the screen must stop saying it waits
        assertFalse(sent.waiting(999)) // the clock went back
    }

    @Test fun keepsAskingUntilScamBecauseAnotherMemberCanStillWarn(): Unit {
        val sent = FamilySent(id, atMs = 1_000, single = false)
        assertTrue(sent.asksAgain(null, 2_000))
        assertTrue(sent.asksAgain(FamilyReply.KNOWN, 2_000))
        assertTrue(sent.asksAgain(FamilyReply.CALL_ME, 2_000))
        assertFalse(sent.asksAgain(FamilyReply.SCAM, 2_000))
        assertFalse(sent.asksAgain(null, 301_000))
    }

    @Test fun anAnswerNeverBecomesMilder(): Unit {
        assertEquals(FamilyReply.KNOWN, strongest(null, FamilyReply.KNOWN))
        assertEquals(FamilyReply.CALL_ME, strongest(FamilyReply.KNOWN, FamilyReply.CALL_ME))
        assertEquals(FamilyReply.SCAM, strongest(FamilyReply.SCAM, FamilyReply.KNOWN))
        assertEquals(FamilyReply.SCAM, strongest(FamilyReply.SCAM, null))
        assertNull(strongest(null, null))
    }

    @Test fun theNameIsShownOnlyWhenOnePersonCanAnswer(): Unit {
        fun me(vararg can: Boolean): JSONObject = JSONObject().put(
            "circle", JSONObject().put("members", JSONArray(can.map { JSONObject().put("can_receive", it) })),
        )
        assertTrue(AlertApi.singleRecipient(me(true)))
        assertTrue(AlertApi.singleRecipient(me(true, false)))
        assertFalse(AlertApi.singleRecipient(me(true, true)))
        assertFalse(AlertApi.singleRecipient(me(false)))
        assertFalse(AlertApi.singleRecipient(JSONObject()))
    }
}
