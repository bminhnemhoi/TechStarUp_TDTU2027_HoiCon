package vn.hoicon.sentinel.linkguard

import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.res.stringResource
import java.io.IOException
import java.net.InetAddress
import java.net.Proxy
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Call
import okhttp3.ConnectionPool
import okhttp3.CookieJar
import okhttp3.Dns
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.jsoup.Jsoup
import vn.hoicon.sentinel.BuildConfig
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import vn.hoicon.sentinel.ui.screenMotion
import vn.hoicon.sentinel.ui.theme.HoiConTheme

/** No WebView, cookies, scripts, forms, secondary resources, external intents or redirects. */
internal object ReadOnlyPage {
    private const val MAX_BYTES = 512L * 1024
    private const val MAX_TEXT = 12000

    internal fun publicAddress(ip: InetAddress): Boolean {
        if (ip.isAnyLocalAddress || ip.isSiteLocalAddress || ip.isLinkLocalAddress ||
            ip.isLoopbackAddress || ip.isMulticastAddress) return false
        val octets = ip.address.map { it.toInt() and 255 }
        if (octets.size == 16) {
            return octets[0] in 0x20..0x3f && !(octets[0] == 0x20 && octets[1] in setOf(1, 2) &&
                (octets[1] == 2 || octets[2] < 2 || (octets[2] == 13 && octets[3] == 184)))
        }
        val (a, b, c) = octets
        return a in 1..223 && !(a == 100 && b in 64..127) &&
            !(a == 192 && (b == 0 || (b == 88 && c == 99))) &&
            !(a == 198 && (b in 18..19 || (b == 51 && c == 100))) &&
            !(a == 203 && b == 0 && c == 113)
    }

    // Filter the very addresses used for the connection, not a separate DNS preflight.
    private val publicDns = object : Dns {
        override fun lookup(hostname: String): List<InetAddress> =
            Dns.SYSTEM.lookup(hostname).also { if (!it.all(::publicAddress)) throw UnknownHostException() }
    }

    private val client by lazy {
        OkHttpClient.Builder().dns(publicDns).proxy(Proxy.NO_PROXY).cookieJar(CookieJar.NO_COOKIES)
            .followRedirects(false).followSslRedirects(false).retryOnConnectionFailure(false)
            .connectionPool(ConnectionPool(0, 1, TimeUnit.SECONDS)).callTimeout(10, TimeUnit.SECONDS).build()
    }

    fun request(raw: String): Call? {
        val check = LinkPolicy.check(raw, DomainFeed::listed)
        if (check.risk != Risk.UNKNOWN) return null
        val url = raw.toHttpUrlOrNull() ?: return null
        if (!url.isHttps || url.port != 443 || url.host != check.host ||
            url.host.endsWith(".local") || url.host.endsWith(".internal")) return null
        val request = Request.Builder().url(url).header("Accept", "text/html, text/plain")
            .header("Cache-Control", "no-store").build()
        return client.newCall(request)
    }

    fun read(call: Call): String? = try {
        call.execute().use { response ->
            val body = response.body
            val type = body.contentType()
            if (response.code != 200 || type?.type != "text" ||
                type.subtype !in setOf("html", "plain") || response.header("Content-Disposition") != null ||
                body.contentLength() > MAX_BYTES || body.source().request(MAX_BYTES + 1)) return null
            val content = body.string()
            if (type.subtype == "html") extract(content) else plain(content)
        }
    } catch (_: IOException) {
        null
    } catch (_: IllegalArgumentException) {
        null
    }

    private fun plain(text: String): String? = text.take(MAX_TEXT).replace(Regex("""\p{Cf}"""), "").trim().ifBlank { null }

    internal fun extract(html: String): String? {
        val body = Jsoup.parse(html).body()
        body.select("script, style, form, input, button, textarea, select, iframe, svg, object, template, [hidden]").remove()
        return plain(body.text())
    }
}

/** Non-exported. The previous screen explicitly requested a read-only view. */
class ReadOnlyActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (!BuildConfig.DEBUG) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)
        val raw = intent.getStringExtra(IntentKey).orEmpty()
        setContent { HoiConTheme { Page(raw) } }
    }

    @Composable
    private fun Page(raw: String): Unit {
        var text by remember { mutableStateOf<String?>(null) }
        var loading by remember { mutableStateOf(true) }
        val call = remember(raw) { ReadOnlyPage.request(raw) }
        DisposableEffect(call) { onDispose { call?.cancel() } }
        LaunchedEffect(call) {
            text = withContext(Dispatchers.IO) { call?.let(ReadOnlyPage::read) }
            loading = false
        }
        OnboardingScaffold(
            pinned = { Text(stringResource(R.string.guard_preview_note), style = MaterialTheme.typography.bodyMedium) },
            actions = { PrimaryButton(stringResource(R.string.guard_return), ::finish) },
        ) {
            Text(stringResource(R.string.guard_preview_title), style = MaterialTheme.typography.headlineSmall)
            Text(raw.toHttpUrlOrNull()?.host.orEmpty(), style = MaterialTheme.typography.bodyMedium)
            // Fade the text directly instead of allocating an offscreen buffer as tall as the article.
            val article = Modifier.screenMotion(
                depth = if (text == null) 0 else 1,
                strategy = CompositingStrategy.ModulateAlpha,
            )
            if (loading) Text(stringResource(R.string.guard_preview_loading))
            else text?.let { Text(it, modifier = article, style = MaterialTheme.typography.bodyLarge) }
                ?: NoticePanel(stringResource(R.string.guard_preview_error))
        }
    }

    internal companion object {
        const val IntentKey = "preview_url"
    }
}
