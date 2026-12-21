package vn.hoicon.sentinel.linkguard

import android.content.Context
import android.util.AtomicFile
import androidx.core.content.edit
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.net.URL
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.util.concurrent.TimeUnit
import javax.net.ssl.HttpsURLConnection

/** Versioned, local only. The OS owns both grants. No family ID or browsing data in this ledger. */
internal enum class GuardPurpose(val version: Int) { OPEN_LINKS(1), LOCAL_DNS(2), QUAD9(2) }

internal object GuardConsent {
    private const val WORK = "link-domain-feed"

    fun accepted(context: Context, purpose: GuardPurpose): Boolean =
        context.getSharedPreferences(WORK, Context.MODE_PRIVATE).getInt(purpose.name, 0) == purpose.version

    fun recordFilter(context: Context, granted: Boolean): Unit {
        record(context, GuardPurpose.LOCAL_DNS, granted)
        record(context, GuardPurpose.QUAD9, granted)
    }

    fun filterAccepted(context: Context): Boolean =
        accepted(context, GuardPurpose.LOCAL_DNS) && accepted(context, GuardPurpose.QUAD9)

    fun record(context: Context, purpose: GuardPurpose, granted: Boolean): Unit {
        val prefs = context.getSharedPreferences(WORK, Context.MODE_PRIVATE)
        if (accepted(context, purpose) != granted) {
            val index = prefs.getInt("entries", 0)
            prefs.edit {
                putInt(purpose.name, if (granted) purpose.version else 0)
                putString("event_$index", "$purpose/${purpose.version}/$granted/" + System.currentTimeMillis())
                putInt("entries", index + 1)
            }
        }
        val work = WorkManager.getInstance(context)
        if (accepted(context, GuardPurpose.OPEN_LINKS) || accepted(context, GuardPurpose.LOCAL_DNS)) {
            val request = PeriodicWorkRequestBuilder<DomainFeedWorker>(6, TimeUnit.HOURS)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            work.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.KEEP, request)
        } else {
            work.cancelUniqueWork(WORK)
        }
    }
}

internal class DomainList(private val entries: LongArray, private val fetched: Long) {
    val size: Int get() = entries.size

    fun fresh(now: Long): Boolean = now - fetched in 0 until TimeUnit.HOURS.toMillis(48)

    fun contains(host: String): Boolean = fresh(System.currentTimeMillis()) &&
        entries.binarySearch(key(host, MessageDigest.getInstance("SHA-256"))) >= 0

    fun write(out: DataOutputStream): Unit {
        out.writeLong(fetched)
        out.writeInt(size)
        entries.forEach(out::writeLong)
        out.flush()
    }

    companion object {
        private const val MAX = 500_000
        private val domain = Regex("""(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}""")

        private fun key(host: String, sha: MessageDigest): Long =
            ByteBuffer.wrap(sha.digest(host.toByteArray(Charsets.US_ASCII))).long

        fun read(input: DataInputStream): DomainList? {
            val time = input.readLong()
            val count = input.readInt()
            if (count !in 1000..MAX) return null
            val values = LongArray(count) { input.readLong() }
            if (input.read() != -1 || (1 until count).any { values[it] <= values[it - 1] }) return null
            return DomainList(values, time)
        }

        fun parse(input: InputStream): DomainList? {
            val values = LongArray(MAX)
            val sha = MessageDigest.getInstance("SHA-256")
            var good = 0
            var lines = 0
            val line = StringBuilder()
            val buffer = input.buffered()
            var length = 0
            while (true) {
                val c = buffer.read()
                if (++length > 24 * 1024 * 1024 || line.length > 255) return null
                if (c != -1 && c != 10) {
                    line.append(c.toChar())
                    continue
                }
                if (line.isNotEmpty()) {
                    if (++lines > MAX) return null
                    val host = line.toString().trim().lowercase()
                    if (host.length <= 253 && domain.matches(host)) values[good++] = key(host, sha)
                    line.clear()
                }
                if (c == -1) break
            }
            values.sort(0, good)
            var unique = 0
            for (i in 0 until good) {
                if (unique == 0 || values[i] != values[unique - 1]) values[unique++] = values[i]
            }
            if (unique < 1000 || unique * 5 < lines * 4) return null
            return DomainList(values.copyOf(unique), System.currentTimeMillis())
        }
    }
}

internal object DomainFeed {
    @Volatile private var current: DomainList? = null
    fun listed(host: String): Boolean = current?.contains(host) == true
    fun count(): Int = current?.takeIf { it.fresh(System.currentTimeMillis()) }?.size ?: 0

    private fun file(context: Context): AtomicFile = AtomicFile(File(context.noBackupFilesDir, "blocked-domains.v1"))

    @Synchronized
    fun load(context: Context): Unit {
        if (current != null) return
        current = try {
            DataInputStream(file(context).openRead().buffered()).use { DomainList.read(it) }
        } catch (_: IOException) {
            null // First start or interrupted file. Built-in checks still apply.
        }
    }

    @Synchronized
    fun replace(context: Context, list: DomainList): Boolean {
        if (list.size < count() / 2) return false
        val destination = file(context)
        val stream = destination.startWrite()
        try {
            list.write(DataOutputStream(stream.buffered()))
            destination.finishWrite(stream)
        } catch (e: IOException) {
            destination.failWrite(stream)
            throw e
        }
        current = list
        return true
    }
}

/** All devices download the same public file. No lookup, URL or DNS question is sent to this host. */
class DomainFeedWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val browser = GuardConsent.accepted(applicationContext, GuardPurpose.OPEN_LINKS) &&
            BrowserRoute.holdsRole(applicationContext)
        val vpn = GuardConsent.accepted(applicationContext, GuardPurpose.LOCAL_DNS) &&
            GuardVpnService.status.value in setOf(GuardVpnService.Status.ACTIVE, GuardVpnService.Status.STARTING)
        if (!browser && !vpn) return Result.success()
        DomainFeed.load(applicationContext)
        val source = URL("https://raw.githubusercontent.com/phishdestroy/destroylist/main/list.txt")
        val connection = source.openConnection() as HttpsURLConnection
        return try {
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 10_000
            connection.readTimeout = 20_000
            if (connection.responseCode != 200) return Result.retry()
            val list = connection.inputStream.use { DomainList.parse(it) } ?: return Result.retry()
            if (isStopped || !DomainFeed.replace(applicationContext, list)) Result.retry() else Result.success()
        } catch (_: IOException) {
            Result.retry()
        } finally {
            connection.disconnect()
        }
    }
}
