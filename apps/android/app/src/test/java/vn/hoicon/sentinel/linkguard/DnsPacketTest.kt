package vn.hoicon.sentinel.linkguard

import java.nio.ByteBuffer
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import org.junit.Test

class DnsPacketTest {
    private val question = byteArrayOf(3) + "WwW".toByteArray() + 7 + "Example".toByteArray() +
        byteArrayOf(0, 0, 1, 0, 1)
    private val query = byteArrayOf(18, 52, 1, 32, 0, 1, 0, 0, 0, 0, 0, 0) + question
    private val source = byteArrayOf(192.toByte(), 0, 2, 1)
    private val dest = byteArrayOf(192.toByte(), 0, 2, 2)

    private fun frame(dns: ByteArray = query, options: Int = 0): ByteArray {
        val size = 28 + options + dns.size
        val packet = ByteBuffer.allocate(size)
        packet.put((0x45 + options / 4).toByte()).put(0).putShort(size.toShort()).putInt(0)
        packet.put(64).put(17).putShort(0).put(source).put(dest).put(ByteArray(options))
        packet.putShort(7070).putShort(53).putShort((8 + dns.size).toShort()).putShort(0).put(dns)
        return packet.array()
    }

    private fun parse(bytes: ByteArray): DnsPacket = assertNotNull(DnsPacket.parse(bytes, bytes.size))

    @Test
    fun parsesOnlyTheReadBytesAndDoesNotRetainTheBuffer(): Unit {
        val bytes = frame(options = 4)
        val buffer = bytes + ByteArray(128) { 42 }
        val packet = assertNotNull(DnsPacket.parse(buffer, bytes.size))
        buffer.fill(0)
        assertEquals("www.example", packet.host)
        assertContentEquals(query, packet.query)
    }

    @Test
    fun rejectsTruncatedMalformedAndUnrelatedTraffic(): Unit {
        val bytes = frame()
        for (length in -1..bytes.size + 1) {
            if (length != bytes.size) assertNull(DnsPacket.parse(bytes, length))
        }
        for (length in query.indices) {
            val cut = frame(query.copyOf(length))
            assertNull(DnsPacket.parse(cut, cut.size))
        }
        // IP family, IHL, fragments, protocol, destination, port, UDP size, QR, question count, labels.
        for ((index, value) in listOf(
            0 to 0x65, 0 to 0x44, 0 to 0x4f, 6 to 32, 7 to 1, 9 to 6, 19 to 3, 23 to 54,
            25 to 8, 30 to 128, 33 to 2, 40 to 64, 40 to 192, 41 to 46, 41 to 0,
        )) {
            val invalid = bytes.copyOf().apply { this[index] = value.toByte() }
            assertNull(DnsPacket.parse(invalid, invalid.size), "offset $index")
        }
        val label = byteArrayOf(63) + ByteArray(63) { 97 }
        val long = frame(query.copyOf(12) + label + label + label + label + byteArrayOf(0, 0, 1, 0, 1))
        assertNull(DnsPacket.parse(long, long.size))
    }

    private fun assertChecksum(data: ByteArray): Unit {
        val sum = data.withIndex().sumOf { (i, octet) ->
            (octet.toInt() and 255) * if (i % 2 == 0) 256 else 1
        }
        assertEquals(0, sum % 65535)
    }

    private fun assertWire(packet: ByteArray, dns: ByteArray): Unit {
        val ip = ByteBuffer.wrap(packet)
        assertEquals(28 + dns.size, packet.size)
        assertEquals(packet.size, ip.getShort(2).toInt())
        assertContentEquals(dest + source, packet.copyOfRange(12, 20))
        assertEquals(53, ip.getShort(20).toInt())
        assertEquals(7070, ip.getShort(22).toInt())
        assertEquals(dns.size + 8, ip.getShort(24).toInt())
        assertContentEquals(dns, packet.copyOfRange(28, packet.size))
        assertChecksum(packet.copyOf(20))
        val pseudo = dest + source + byteArrayOf(0, 17, packet[24], packet[25])
        assertChecksum(pseudo + packet.copyOfRange(20, packet.size))
    }

    @Test
    fun negativeResponseDropsEdnsDataAndPreservesOnlyRelevantFlags(): Unit {
        val edns = byteArrayOf(0, 0, 41, 4, 0, 0, 0, 0, 0, 0, 0)
        val packet = parse(frame(query.copyOf().apply { this[11] = 1 } + edns))
        val denied = byteArrayOf(18, 52, 0x81.toByte(), 0x83.toByte(), 0, 1, 0, 0, 0, 0, 0, 0) + question
        assertWire(packet.error(3), denied)
    }

    @Test
    fun restoresTransactionIdAndComputesChecksumsForEvenAndOddSizes(): Unit {
        val packet = parse(frame())
        val answer = query.copyOf().apply { this[2] = 0x81.toByte(); this[3] = 0x80.toByte() }
        assertWire(packet.reply(answer), answer)
        val extra = byteArrayOf(0, 0, 41, 4, 0, 0, 0, 0, 0, 0, 0)
        val withEdns = answer.apply { this[11] = 1 } + extra
        val rewritten = withEdns.copyOf().apply { this[0] = 0; this[1] = 0 }
        assertWire(packet.reply(rewritten), withEdns)
        assertEquals(0, rewritten[0].toInt())
    }

    @Test
    fun publicQuestionRemovesOriginalIdAndEdnsMetadata(): Unit {
        val withExtra = query.copyOf().apply { this[11] = 1 } + ByteArray(55) { 45 }
        val request = assertNotNull(parse(frame(withExtra)).publicQuestion())
        assertContentEquals(byteArrayOf(0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1) + question +
            byteArrayOf(0, 0, 41, 4, -48, 0, 0, 0, 0, 0, 0), request)
        assertNull(parse(frame(query.copyOf().apply { this[lastIndex - 2] = 16 })).publicQuestion())
        val local = query.copyOf(12) + 3 + "lan".toByteArray() + byteArrayOf(0, 0, 1, 0, 1)
        assertNull(parse(frame(local)).publicQuestion())
        assertNull(parse(frame(query.copyOf(12) + 3 + "www".toByteArray() + local.copyOfRange(12, local.size))).publicQuestion())
    }

    @Test
    fun providerBlockRequiresMatchingQuestionAndExplicitExtendedError(): Unit {
        val packet = parse(frame())
        val negative = query.copyOf().apply { this[2] = -127; this[3] = -125; this[11] = 1 }
        val blocked = negative + byteArrayOf(0, 0, 41, 4, -48, 0, 0, 0, 0, 0, 6, 0, 15, 0, 2, 0, 17)
        assertTrue(packet.filteredByProvider(blocked))
        assertTrue(packet.filteredByProvider(blocked.copyOf().apply { this[lastIndex] = 15 }))
        assertFalse(packet.filteredByProvider(negative.copyOf().apply { this[11] = 0 }))
        assertFalse(packet.filteredByProvider(blocked.copyOf().apply { this[lastIndex] = 6 }))
        assertFalse(packet.filteredByProvider(blocked.copyOf().apply { this[3] = -128 }))
        assertFalse(packet.filteredByProvider(blocked.copyOf().apply { this[13] = 65 }))
        assertFalse(packet.filteredByProvider(blocked.copyOf().apply { this[lastIndex - 2] = 40 }))
        for (i in blocked.indices) assertFalse(packet.filteredByProvider(blocked.copyOf(i)))
    }

    @Test
    fun mismatchedOrIncompleteResolverAnswerYieldsServfail(): Unit {
        val packet = parse(frame())
        val wrong = query.copyOf().apply { this[2] = 0x81.toByte(); this[13] = 88 }
        for (invalid in listOf(ByteArray(0), query, wrong, wrong.copyOf(65536))) {
            assertContentEquals(packet.error(2), packet.reply(invalid))
        }
    }
}
