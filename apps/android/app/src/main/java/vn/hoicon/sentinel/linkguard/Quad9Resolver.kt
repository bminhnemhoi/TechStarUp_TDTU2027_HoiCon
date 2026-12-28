package vn.hoicon.sentinel.linkguard

import java.io.IOException
import java.net.InetAddress
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import okhttp3.Call
import okhttp3.Callback
import okhttp3.Dns
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response

/** One client per VPN session. Bootstrap only the resolver address; TLS still verifies dns.quad9.net. */
internal class Quad9Resolver {
    private val mediaType = "application/dns-message".toMediaType()
    private val client = OkHttpClient.Builder()
        .dns(object : Dns {
            override fun lookup(hostname: String): List<InetAddress> {
                if (hostname != "dns.quad9.net") throw UnknownHostException()
                return listOf("9.9.9.9", "149.112.112.112").map { InetAddress.getByName(it) }
            }
        })
        .followRedirects(false).followSslRedirects(false)
        .callTimeout(3, TimeUnit.SECONDS)
        .connectTimeout(1500, TimeUnit.MILLISECONDS)
        .build()

    init {
        client.dispatcher.maxRequestsPerHost = 16
    }

    fun query(question: ByteArray, complete: (ByteArray?) -> Unit): Unit {
        val request = Request.Builder().url("https://dns.quad9.net/dns-query")
            .header("Accept", mediaType.toString())
            .post(question.toRequestBody(mediaType))
            .build()
        client.newCall(request).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException): Unit = complete(null)

            override fun onResponse(call: Call, response: Response): Unit {
                val answer = try {
                    response.use {
                        val body = it.body
                        if (it.code == 200 && body.contentType() == mediaType &&
                            body.contentLength() <= MAX_BYTES && !body.source().request(MAX_BYTES + 1)
                        ) body.bytes() else null
                    }
                } catch (_: IOException) {
                    null
                }
                complete(answer)
            }
        })
    }

    fun close(): Unit {
        client.dispatcher.cancelAll()
        client.connectionPool.evictAll()
    }

    private companion object {
        const val MAX_BYTES = 32767L - 28
    }
}
