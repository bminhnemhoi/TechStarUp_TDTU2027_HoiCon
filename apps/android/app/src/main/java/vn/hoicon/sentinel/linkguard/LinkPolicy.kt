package vn.hoicon.sentinel.linkguard

import java.net.URI
import java.net.URISyntaxException
import java.net.URLDecoder
import vn.hoicon.sentinel.BuildConfig
import vn.hoicon.sentinel.domain.lookup.UrlHint
import vn.hoicon.sentinel.domain.lookup.UrlSanitizer

internal enum class Risk { OFFICIAL, UNKNOWN, CAUTION, BLOCK, INVALID }

internal class LinkCheck(val risk: Risk, val host: String = "")

/** Local policy. Only the browser receives the original URL. Never rebuild a URL from a display string. */
internal object LinkPolicy {
    private val official = setOf(
        "vneid.gov.vn", "dichvucong.gov.vn", "nospam.vncert.vn", "chinhphu.vn", "bocongan.gov.vn",
        "tdtu.edu.vn", "www.tdtu.edu.vn", "www.vietcombank.com.vn", "vietcombank.com.vn",
        "www.agribank.com.vn", "bidv.com.vn", "www.bidv.com.vn", "www.vietinbank.vn",
        "www.mbbank.com.vn", "techcombank.com", "google.com", "www.google.com",
    )
    private val reviewedHomes = official + BuildConfig.REVIEWED_HOME_HOSTS.split(',')
    private val institutions = official.map { it.removePrefix("www.") }.toSet() - setOf("google.com", "tdtu.edu.vn")
    private val brands = institutions.map { if (it == "nospam.vncert.vn") "nospamvncert" else it.substringBefore('.') }
    private val executable = Regex("""(?i)\.(apk|xapk|apks|exe|bat|scr)(?=$|[/?&#;=])""")
    private val controls = Regex("""[\s\\\p{Cc}\p{Cf}]""")
    private val shorteners = setOf("bit.ly", "tinyurl.com", "t.co", "is.gd", "cutt.ly")

    fun impersonates(host: String): Boolean {
        if (institutions.any { host == it || host.endsWith(".$it") }) return false
        val compact = host.replace("-", "").replace(".", "")
        return brands.any { it in compact }
    }

    /** Only a literal misplaced institutional domain or an exact feed match can block DNS. */
    fun blockDomain(host: String, listed: (String) -> Boolean): Boolean =
        listed(host) || (impersonates(host) && institutions.any { ".$it." in ".$host" })

    fun check(raw: String, listed: (String) -> Boolean): LinkCheck {
        val invalid = LinkCheck(Risk.INVALID)
        if (raw.length !in 1..2048 || controls.containsMatchIn(raw)) return invalid
        val uri = try {
            URI(raw)
        } catch (_: URISyntaxException) {
            return invalid
        }
        val host = uri.host?.lowercase()?.removeSuffix(".") ?: return invalid
        if (uri.scheme !in setOf("http", "https") || uri.rawUserInfo != null ||
            uri.port !in -1..65535 || uri.port == 0 || uri.rawAuthority.endsWith(':') ||
            '.' !in host || host.length > 253 || host.last().isDigit() || ':' in host
        ) return invalid
        val decoded = URLDecoder.decode(raw, "UTF-8")
        val risk = when {
            blockDomain(host, listed) || executable.containsMatchIn(decoded) || UrlSanitizer.hint(raw) == UrlHint.DOWNLOAD -> Risk.BLOCK
            impersonates(host) || uri.scheme == "http" || uri.port != -1 ||
                host.split('.').any { it.startsWith("xn--") } || host in shorteners -> Risk.CAUTION
            host in reviewedHomes && UrlSanitizer.hint(raw) == UrlHint.HOMEPAGE -> Risk.OFFICIAL
            else -> Risk.UNKNOWN
        }
        return LinkCheck(risk, host)
    }
}
