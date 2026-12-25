package vn.hoicon.sentinel

import android.app.Application
import android.content.res.Resources
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import vn.hoicon.sentinel.data.consent.ConsentLedger
import vn.hoicon.sentinel.data.consent.ConsentSync
import vn.hoicon.sentinel.data.consent.consentTexts
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.data.lookup.LookupChecker
import vn.hoicon.sentinel.data.lookup.LookupInput
import vn.hoicon.sentinel.data.lookup.LookupOutcome
import vn.hoicon.sentinel.data.lookup.NoticeReason
import vn.hoicon.sentinel.data.remote.LookupVia
import vn.hoicon.sentinel.domain.qr.QrContent
import vn.hoicon.sentinel.domain.qr.VietQrParser
import vn.hoicon.sentinel.domain.qr.bankForBin
import vn.hoicon.sentinel.data.remote.LookupApiClient
import vn.hoicon.sentinel.data.remote.PairingApiClient
import vn.hoicon.sentinel.data.threat.ThreatIndexes
import vn.hoicon.sentinel.sensing.HcTiming
import vn.hoicon.sentinel.sensing.SensorPermissions
import vn.hoicon.sentinel.ui.LookupError

enum class LookupStep { CONSENT, INPUT, RESULT }

/**
 * E10 (Spec 026): consent on first use → one box → the answer. The raw text lives only in [text]; "Kiểm tra" turns it
 * into a hash (phone) or a cut link and clears the box, so the number is gone from memory state before the network is
 * touched. Survives rotation and font-scale changes.
 */
class LookupModel(private val app: Application) : AndroidViewModel(app) {
    private val storage = TokenStorage.create(app)
    private val consents = ConsentSync(storage, PairingApiClient(BuildConfig.API_BASE_URL))
    private val checker = LookupChecker(
        gateway = LookupApiClient(BuildConfig.API_BASE_URL),
        index = ThreatIndexes.shared,
        accessToken = { storage.load()?.accessToken },
        consent = { syncConsents() == ConsentSync.Outcome.UP_TO_DATE },
        onUnauthorized = { storage.needsRepair = true },
    )

    // Without a family member nothing is sent (only transfer QR codes are read, on the phone), so there is nothing to agree to yet.
    var step by mutableStateOf(
        if (!storage.hasValidToken() || storage.acceptedLookupsVersion == ConsentLedger.VERSION) LookupStep.INPUT else LookupStep.CONSENT,
    )
        private set
    var text by mutableStateOf("")
        private set
    var error by mutableStateOf<LookupError?>(null)
        private set
    var checking by mutableStateOf(false)
        private set
    var outcome by mutableStateOf<LookupOutcome?>(null)
        private set
    var previewUrl: String? = null
        private set

    /** A link the server cannot answer for (no family member yet, no network): the activity hands it to the on-device check. */
    var localLink by mutableStateOf<String?>(null)
        private set

    /** Set once by the activity from its intent; a malformed id is dropped by the client, never sent. */
    var incidentId: String? = null

    fun onTextChange(value: String) {
        if (checking) return
        if (value.length > MAX_INPUT) {
            text = ""
            error = LookupError.LINK
            return
        }
        text = value
        error = null
    }

    /** The just-in-time consent was accepted: remember it for this version and tell the server in the background. */
    fun acceptConsent(res: Resources) {
        storage.acceptedLookupsVersion = ConsentLedger.VERSION
        step = LookupStep.INPUT
        val texts = consentTexts(res)
        viewModelScope.launch(Dispatchers.IO) { consents.run(SensorPermissions.granted(app), texts) }
    }

    fun check() {
        if (checking) return
        // Never send pasted payment codes to the phone or URL lookup endpoints, even when malformed.
        if (VietQrParser.looksLikeEmv(text)) {
            val code = text
            text = ""
            onScanned(code)
            return
        }
        val input = LookupInput.parse(text)
        error = when (input) {
            LookupInput.Empty -> LookupError.EMPTY
            LookupInput.BadPhone -> LookupError.PHONE
            LookupInput.BadLink -> LookupError.LINK
            else -> null
        }
        if (error != null) return
        val raw = text
        text = ""
        run(input, LookupVia.TYPED, raw)
    }

    /** "Dán đường link": the pasted text goes into the box (the person still presses "Kiểm tra"). */
    fun paste(clip: CharSequence?) {
        val pasted = clip?.toString()?.trim().orEmpty()
        if (pasted.isEmpty()) error = LookupError.PASTE else onTextChange(pasted)
    }

    fun scanFailed() {
        error = LookupError.SCAN
    }

    /** A scanned code is classified HERE: a link or `tel:` is checked (`via = qr`), a VietQR is only read, never sent. */
    fun onScanned(raw: String?) {
        if (checking) return
        when (val content = QrContent.classify(raw)) {
            is QrContent.Transfer -> {
                val qr = content.qr
                val bank = bankForBin(qr.bankBin, app.resources.getStringArray(R.array.vietqr_banks))
                show(LookupOutcome.Transfer(qr.payeeName, qr.amountVnd, bank, qr.accountTail))
            }
            is QrContent.Link -> LookupInput.parse(content.url).let { if (it is LookupInput.Link) run(it, LookupVia.QR, content.url) else unreadable() }
            is QrContent.Phone -> LookupInput.parse(content.number).let { if (it is LookupInput.Phone) run(it, LookupVia.QR, "") else unreadable() }
            QrContent.Unreadable -> unreadable()
        }
    }

    private fun unreadable() = show(LookupOutcome.Notice(NoticeReason.QR_UNREADABLE))

    private fun show(result: LookupOutcome) {
        outcome = result
        step = LookupStep.RESULT
    }

    fun localLinkOpened() {
        localLink = null
    }

    /** [raw] is the whole link, for the check on this phone only: the server gets the cut one in [input]. */
    private fun run(input: LookupInput, via: LookupVia, raw: String) {
        val link = if (input is LookupInput.Link) fullLink(raw) else null
        if (link != null && !storage.hasValidToken()) {
            localLink = link
            return
        }
        previewUrl = (input as? LookupInput.Link)?.takeIf {
            it.hint != vn.hoicon.sentinel.domain.lookup.UrlHint.DOWNLOAD &&
                it.hint != vn.hoicon.sentinel.domain.lookup.UrlHint.AUTHORITY
        }?.url
        checking = true
        HcTiming.mark("lookup_tapped")
        viewModelScope.launch {
            val result = withContext(Dispatchers.IO) { checker.check(input, incidentId, via) }
            checking = false
            if (link != null && result is LookupOutcome.Offline) {
                localLink = link
                return@launch
            }
            outcome = result
            step = LookupStep.RESULT
            HcTiming.mark("lookup_result")
        }
    }

    fun backToInput() {
        previewUrl = null
        outcome = null
        step = LookupStep.INPUT
    }

    private fun syncConsents(): ConsentSync.Outcome = consents.run(SensorPermissions.granted(app), consentTexts(app.resources))

    internal companion object {
        private const val MAX_INPUT = 2048

        /** People type "vietcombank.com.vn"; the on-device check needs a whole address. */
        fun fullLink(raw: String): String = raw.trim().let { if ("://" in it) it else "https://$it" }
    }
}
