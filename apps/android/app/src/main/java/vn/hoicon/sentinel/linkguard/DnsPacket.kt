package vn.hoicon.sentinel.linkguard

/** One DNS question on the VPN's dedicated IPv4 route. Never retain the shared TUN read buffer. */
internal class DnsPacket private constructor(
    val host: String,
    val query: ByteArray,
    private val questionEnd: Int,
    private val source: ByteArray,
    private val port: Int,
) {
    companion object {
        private const val IP = 20
        private const val UDP = 8
        private const val DNS = 12
        private const val HEADERS = IP + UDP
        private val server = byteArrayOf(192.toByte(), 0, 2, 2)

        fun parse(frame: ByteArray, length: Int): DnsPacket? {
            if (length !in HEADERS + DNS..minOf(frame.size, 65535)) return null
            val ihl = (frame.octet(0) and 15) * 4
            if (frame.octet(0) ushr 4 != 4 || ihl < IP || ihl + UDP + DNS > length) return null
            // No fragments. Allow DF. Only traffic addressed to this local resolver belongs here.
            if (frame.word(2) != length || frame.word(6) and 0xbfff != 0 || frame.octet(9) != 17) return null
            if (!server.indices.all { frame[16 + it] == server[it] }) return null
            if (frame.word(ihl + 2) != 53 || frame.word(ihl + 4) != length - ihl) return null
            val query = frame.copyOfRange(ihl + UDP, length)
            // Standard query, one question. Keep RD, AD and CD, allow EDNS data after the question.
            if (query.word(2) and 0xfecf != 0 || query.word(4) != 1) return null
            val name = StringBuilder()
            var offset = DNS
            while (offset < query.size) {
                val size = query.octet(offset++)
                if (size == 0) {
                    if (name.isEmpty() || offset + 4 > query.size || offset - DNS > 255) return null
                    return DnsPacket(name.toString(), query, offset + 4, frame.copyOfRange(12, 16), frame.word(ihl))
                }
                // The first question has no earlier name that a compression pointer could refer to.
                if (size > 63 || offset + size > query.size || offset + size - DNS >= 255) return null
                if (name.isNotEmpty()) name.append('.')
                repeat(size) {
                    val c = query.octet(offset++).toChar()
                    if (c !in '!'..'~' || c == '.') return null
                    name.append(c.lowercaseChar())
                }
            }
            return null
        }
    }

    /** Send just the question and an empty OPT for extended DNS errors, never client subnet or cookies. */
    fun publicQuestion(): ByteArray? {
        val suffix = host.substringAfterLast('.')
        if ('.' !in host || suffix in setOf("local", "lan", "home", "internal", "arpa", "invalid", "localhost", "test") ||
            query.word(questionEnd - 2) != 1 || query.word(questionEnd - 4) !in setOf(1, 28, 64, 65)
        ) return null
        val message = query.copyOf(questionEnd)
        message.setWord(0, 0)
        message.setWord(2, 0x0100)
        message.fill(0, 6, DNS)
        message.setWord(10, 1)
        return message + byteArrayOf(0, 0, 41, 4, -48, 0, 0, 0, 0, 0, 0)
    }

    /** DnsResolver can rewrite the transaction ID. Match the question before restoring the ID. */
    fun matches(answer: ByteArray): Boolean =
        answer.size in questionEnd..65535 - HEADERS && answer.word(2) and 0xf800 == 0x8000 &&
            answer.word(4) == 1 && (DNS until questionEnd).all { i ->
                answer[i] == query[i] || (i < questionEnd - 4 &&
                    answer.octet(i).toChar().equals(query.octet(i).toChar(), ignoreCase = true))
            }

    /** Quad9 negative answer with a single root OPT record. Ordinary NXDOMAIN is not a threat. */
    fun filteredByProvider(answer: ByteArray): Boolean {
        if (!matches(answer) || answer.word(2) and 15 !in 2..3 ||
            answer.word(6) != 0 || answer.word(8) != 0 || answer.word(10) != 1
        ) return false
        var offset = questionEnd + 11
        if (offset > answer.size || answer.octet(questionEnd) != 0 || answer.word(questionEnd + 1) != 41 ||
            answer.word(offset - 2) != answer.size - offset
        ) return false
        var filtered = false
        while (offset < answer.size) {
            if (offset + 4 > answer.size) return false
            val option = answer.word(offset)
            val size = answer.word(offset + 2)
            offset += 4
            if (offset + size > answer.size) return false
            if (option == 15 && size >= 2 && answer.word(offset) in setOf(15, 17)) filtered = true
            offset += size
        }
        return filtered
    }

    fun reply(answer: ByteArray): ByteArray {
        return if (matches(answer)) response(answer) else error(2)
    }

    /** Synthesize a negative answer with only the original question, never any additional data. */
    fun error(rcode: Int): ByteArray {
        val message = query.copyOf(questionEnd)
        message.setWord(2, 0x8080 or (query.word(2) and 0x0110) or (rcode and 15))
        message.fill(0, 6, DNS)
        return response(message)
    }

    private fun response(message: ByteArray): ByteArray {
        val packet = ByteArray(HEADERS + message.size)
        val udpLength = UDP + message.size
        packet[0] = 0x45
        packet.setWord(2, packet.size)
        packet[8] = 64
        packet[9] = 17
        server.copyInto(packet, 12)
        source.copyInto(packet, 16)
        packet.setWord(10, packet.checksum(0, IP))
        packet.setWord(IP, 53)
        packet.setWord(IP + 2, port)
        packet.setWord(IP + 4, udpLength)
        message.copyInto(packet, HEADERS)
        packet.setWord(HEADERS, query.word(0))
        // RFC 768 pseudo-header includes both addresses, protocol and UDP length.
        val sum = packet.checksum(12, packet.size, 17 + udpLength)
        packet.setWord(IP + 6, if (sum == 0) 0xffff else sum)
        return packet
    }
}

private fun ByteArray.octet(i: Int): Int = this[i].toInt() and 255
private fun ByteArray.word(i: Int): Int = (octet(i) shl 8) or octet(i + 1)

private fun ByteArray.setWord(i: Int, value: Int): Unit {
    this[i] = (value ushr 8).toByte()
    this[i + 1] = value.toByte()
}

private fun ByteArray.checksum(start: Int, end: Int, seed: Int = 0): Int {
    var sum = seed
    var i = start
    while (i + 1 < end) {
        sum += word(i)
        i += 2
    }
    if (i < end) sum += octet(i) shl 8
    while (sum > 0xffff) sum = (sum and 0xffff) + (sum ushr 16)
    return sum.inv() and 0xffff
}
