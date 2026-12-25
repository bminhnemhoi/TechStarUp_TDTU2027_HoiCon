package vn.hoicon.sentinel.linkguard

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.content.Intent
import android.net.DnsResolver
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.VpnService
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.system.StructPollfd
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.sensing.HcSpikeLog

/** Only 192.0.2.2/32 goes to TUN. The app itself uses the underlying network, avoiding recursive DNS. */
class GuardVpnService : VpnService() {
    internal enum class Status { OFF, STARTING, ACTIVE, ERROR }
    internal companion object {
        const val STOP = "vn.hoicon.sentinel.STOP_DNS"
        fun strictDns(networks: ConnectivityManager): Boolean =
            networks.getLinkProperties(networks.activeNetwork)?.privateDnsServerName != null
        val status = MutableStateFlow(Status.OFF)
        val blocked = MutableStateFlow(0)
        val queries = MutableStateFlow(0)
        val providerReplies = MutableStateFlow(0)
        val providerBlocks = MutableStateFlow(0)
        val providerFailures = MutableStateFlow(0)
        val usingFallback = MutableStateFlow(false)

        /**
         * The person turned the filter on and never off, but its process died (memory, an update, a restart of the phone).
         * Quiet when Android refuses a background start: the next open of the app or the next check tries again.
         */
        fun resume(context: Context): Unit {
            if (status.value == Status.ACTIVE || status.value == Status.STARTING) return
            if (!GuardConsent.filterAccepted(context) || prepare(context) != null) return
            // Checked before the start: a foreground service that gives up at once crashes the app.
            if (strictDns(context.getSystemService(ConnectivityManager::class.java))) return
            try {
                context.startForegroundService(Intent(context, GuardVpnService::class.java))
            } catch (_: IllegalStateException) {
                HcSpikeLog.w("dns filter resume refused")
            }
        }

        /** "Xóa toàn bộ dữ liệu": both link protections go off with everything else. */
        fun turnOff(context: Context): Unit {
            GuardConsent.record(context, GuardPurpose.OPEN_LINKS, false)
            GuardConsent.recordFilter(context, false)
            if (status.value == Status.ACTIVE || status.value == Status.STARTING) {
                context.startService(Intent(context, GuardVpnService::class.java).setAction(STOP))
            }
        }

        private const val STATUS_CHANNEL = "local_dns"
        private const val ALERT_CHANNEL = "blocked_dns"
        private const val STATUS_ID = 8701
        private const val BLOCK_ID = 8702
    }

    private var tunnel: ParcelFileDescriptor? = null
    private val networks: ConnectivityManager get() = getSystemService(ConnectivityManager::class.java)
    private val monitor = object : ConnectivityManager.NetworkCallback() {
        override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties): Unit {
            if (!closed && linkProperties.privateDnsServerName != null) fail()
        }
    }
    private var monitoring = false
    private val pending = ConcurrentHashMap.newKeySet<CancellationSignal>()
    private var provider: Quad9Resolver? = null
    private val outstanding = AtomicInteger()
    private val lastWarning = AtomicLong(-60_000)
    @Volatile private var closed = false

    private fun notification(alert: Boolean): Notification {
        val channel = if (alert) ALERT_CHANNEL else STATUS_CHANNEL
        val title = getString(if (alert) R.string.guard_blocked else R.string.guard_dns)
        val importance = if (alert) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_LOW
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(channel, title, importance).apply {
            setSound(null, null)
            enableVibration(false)
        })
        val settings = PendingIntent.getActivity(
            this, 0, Intent(this, GuardSettingsActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, channel).setSmallIcon(R.drawable.ic_stat_shield)
            .setOngoing(!alert).setAutoCancel(alert).setContentTitle(title)
            .setContentText(getString(if (alert) R.string.guard_dns_warning else R.string.guard_dns_running))
            .setContentIntent(settings).build()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) {
            GuardConsent.recordFilter(this, false)
            shutdown()
            stopSelf()
            return START_NOT_STICKY
        }
        if (tunnel != null) return START_STICKY
        // A null intent is Android bringing the filter back after it killed the process.
        if (!GuardConsent.filterAccepted(this) || prepare(this) != null ||
            strictDns(getSystemService(ConnectivityManager::class.java))) {
            fail()
            return START_NOT_STICKY
        }
        status.value = Status.STARTING
        try {
            startForeground(STATUS_ID, notification(false))
            val fd = Builder().setSession(getString(R.string.guard_dns))
                .addAddress("192.0.2.1", 32).addDnsServer("192.0.2.2").addRoute("192.0.2.2", 32)
                .allowFamily(OsConstants.AF_INET6).setMtu(32767).setBlocking(false)
                .addDisallowedApplication(packageName).establish()
            if (fd == null) {
                fail()
                return START_NOT_STICKY
            }
            tunnel = fd
            networks.registerDefaultNetworkCallback(monitor)
            monitoring = true
            queries.value = 0
            blocked.value = 0
            providerReplies.value = 0
            providerBlocks.value = 0
            providerFailures.value = 0
            usingFallback.value = false
            provider = Quad9Resolver()
            status.value = Status.ACTIVE
            Thread({ readLoop(fd) }, "HoiCon-DNS").start()
        } catch (_: SecurityException) {
            fail()
        } catch (_: IllegalStateException) {
            fail()
        } catch (_: IllegalArgumentException) {
            fail()
        }
        return if (tunnel != null) START_STICKY else START_NOT_STICKY
    }

    private fun readLoop(fd: ParcelFileDescriptor): Unit {
        DomainFeed.load(this)
        val frame = ByteArray(65535)
        val poll = StructPollfd().apply {
            this.fd = fd.fileDescriptor
            events = OsConstants.POLLIN.toShort()
        }
        try {
            while (!closed) {
                if (Os.poll(arrayOf(poll), 500) == 0) continue
                if (closed) return
                if (poll.revents.toInt() and OsConstants.POLLIN == 0) break
                val length = Os.read(fd.fileDescriptor, frame, 0, frame.size)
                if (length <= 0) break
                val packet = DnsPacket.parse(frame, length) ?: continue
                queries.value++
                if (LinkPolicy.blockDomain(packet.host, DomainFeed::listed)) {
                    block(fd, packet)
                } else {
                    val resolver = provider
                    val question = if (resolver != null) packet.publicQuestion() else null
                    if (resolver != null && question != null) resolveSecure(fd, packet, resolver, question)
                    else resolve(fd, packet)
                }
            }
        } catch (_: ErrnoException) {
            if (!closed) fail()
        } catch (_: IOException) {
            if (!closed) fail()
        } finally {
            if (!closed && status.value != Status.ERROR) fail()
        }
    }

    private fun resolveSecure(
        fd: ParcelFileDescriptor, packet: DnsPacket, resolver: Quad9Resolver, question: ByteArray,
    ): Unit {
        if (outstanding.get() >= 64) return send(fd, packet.error(2))
        outstanding.incrementAndGet()
        resolver.query(question) { answer ->
            outstanding.decrementAndGet()
            if (closed) return@query
            if (answer == null || !packet.matches(answer)) {
                usingFallback.value = true
                providerFailures.update { it + 1 }
                resolve(fd, packet)
            } else {
                usingFallback.value = false
                providerReplies.update { it + 1 }
                if (packet.filteredByProvider(answer)) {
                    providerBlocks.update { it + 1 }
                    block(fd, packet)
                } else {
                    send(fd, packet.reply(answer))
                }
            }
        }
    }

    private fun block(fd: ParcelFileDescriptor, packet: DnsPacket): Unit {
        send(fd, packet.error(3))
        blocked.update { it + 1 }
        val now = SystemClock.elapsedRealtime()
        val last = lastWarning.get()
        if (now - last >= 30_000 && lastWarning.compareAndSet(last, now)) warn()
    }

    private fun warn(): Unit {
        if (android.os.Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val manager = getSystemService(NotificationManager::class.java)
        if (manager.areNotificationsEnabled()) manager.notify(BLOCK_ID, notification(true))
    }

    private fun send(fd: ParcelFileDescriptor, bytes: ByteArray): Unit {
        if (closed) return
        try {
            Os.write(fd.fileDescriptor, bytes, 0, bytes.size)
        } catch (e: ErrnoException) {
            if (!closed && e.errno != OsConstants.EAGAIN) fail()
        } catch (_: IOException) {
            if (!closed) fail()
        }
    }

    private fun resolve(fd: ParcelFileDescriptor, packet: DnsPacket): Unit {
        if (closed) return
        if (pending.size >= 64) return send(fd, packet.error(2))
        val cancel = CancellationSignal()
        pending.add(cancel)
        try {
            DnsResolver.getInstance().rawQuery(null, packet.query, DnsResolver.FLAG_EMPTY, mainExecutor, cancel,
                object : DnsResolver.Callback<ByteArray> {
                    override fun onAnswer(answer: ByteArray, rcode: Int): Unit {
                        if (pending.remove(cancel)) send(fd, packet.reply(answer))
                    }
                    override fun onError(error: DnsResolver.DnsException): Unit {
                        if (pending.remove(cancel)) send(fd, packet.error(2))
                    }
                },
            )
        } catch (_: IllegalArgumentException) {
            pending.remove(cancel)
            send(fd, packet.error(2))
        }
    }

    private fun fail(): Unit {
        if (closed) return
        status.value = Status.ERROR
        stopSelf()
    }

    override fun onRevoke(): Unit {
        GuardConsent.recordFilter(this, false)
        stopSelf()
    }

    private fun shutdown(): Unit {
        if (closed) return
        closed = true
        // Closing a live TLS connection writes to the network, which Android forbids (crash) on the main thread.
        provider?.let { Thread(it::close, "HoiCon-DNS-close").start() }
        if (monitoring) networks.unregisterNetworkCallback(monitor)
        try {
            tunnel?.close()
        } catch (_: IOException) {
            status.value = Status.ERROR
        }
        pending.forEach { it.cancel() }
        pending.clear()
        getSystemService(NotificationManager::class.java).cancel(BLOCK_ID)
        if (status.value != Status.ERROR) status.value = Status.OFF
    }

    override fun onDestroy(): Unit {
        shutdown()
        super.onDestroy()
    }
}
