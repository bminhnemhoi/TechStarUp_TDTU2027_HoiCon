package vn.hoicon.sentinel.intervention

import android.app.Application
import android.app.StatusBarManager
import android.content.ComponentName
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONException
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.SentinelServices
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.ui.MotionScreen
import vn.hoicon.sentinel.ui.NoticePanel
import vn.hoicon.sentinel.ui.OnboardingScaffold
import vn.hoicon.sentinel.ui.PrimaryButton
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedTextFieldDefaults
import vn.hoicon.sentinel.ui.sp.Sp
import vn.hoicon.sentinel.ui.sp.SpButton
import vn.hoicon.sentinel.ui.sp.SpIcon
import vn.hoicon.sentinel.ui.sp.SpLevel
import vn.hoicon.sentinel.ui.sp.SpLevelScreen
import vn.hoicon.sentinel.ui.sp.SpNavBar
import vn.hoicon.sentinel.ui.sp.SpNote
import vn.hoicon.sentinel.ui.sp.SpNotice
import vn.hoicon.sentinel.ui.sp.SpScreen
import vn.hoicon.sentinel.ui.sp.SpType
import vn.hoicon.sentinel.ui.SecondaryButton

internal class InterventionModel(app: Application) : AndroidViewModel(app) {
    private val store = TokenStorage.create(app)
    private val device = store.load()?.deviceId
    private val api get() = AutoAlerts.api
    var saved by mutableStateOf(store.alertMode())
        private set
    var selected by mutableStateOf(saved)
    var login by mutableStateOf(false)
    var connected by mutableStateOf(store.alertSession() != null)
        private set
    var busy by mutableStateOf(false)
        private set
    var notice by mutableStateOf<Int?>(when {
        store.alertUpdatePending() -> R.string.alert_offline
        store.alertReconfirmNeeded() -> R.string.alert_reconfirm
        else -> null
    })
    val pending: Boolean get() = store.alertUpdatePending()
    val reconfirmNeeded: Boolean get() = store.alertReconfirmNeeded()

    private fun available(): Boolean = device != null && device == store.load()?.deviceId &&
        !store.needsRepair && store.pendingDeleteId == null && SentinelServices.of(getApplication()).mayShare()

    private fun runRequest(disabling: Boolean = false, action: () -> Int?): Unit {
        if (busy) return
        busy = true
        notice = null
        viewModelScope.launch {
            try {
                notice = withContext(Dispatchers.IO) {
                    try {
                        action()
                    } catch (failure: AlertFailure) {
                        when {
                            failure.status == 401 && login -> R.string.alert_login_error
                            failure.status == 401 -> {
                                store.saveAlerts(null, AlertMode.MANUAL)
                                R.string.alert_login_again
                            }
                            disabling -> R.string.alert_offline
                            else -> R.string.alert_failed
                        }
                    } catch (_: IOException) {
                        if (disabling) R.string.alert_offline else R.string.alert_failed
                    } catch (_: JSONException) {
                        if (disabling) R.string.alert_offline else R.string.alert_failed
                    }
                }
                saved = store.alertMode()
                connected = store.alertSession() != null
                if (connected) login = false
            } finally {
                busy = false
            }
        }
    }

    fun signIn(email: String, password: String): Unit = runRequest {
        if (!available()) return@runRequest R.string.alert_privacy
        val session = api.login(email, password)
        if (available() && store.saveAlerts(session, AlertMode.MANUAL)) null else R.string.alert_failed
    }

    fun save(): Unit {
        val mode = selected
        val session = store.alertSession()
        if (session == null) {
            // The account sign-in is useless until a family member is connected: say so instead of asking for a password.
            if (device == null && mode != AlertMode.MANUAL) notice = R.string.sp_level_not_connected
            else login = mode != AlertMode.MANUAL
            return
        }
        // Restrict local sharing before any network request, even on a disconnected device.
        val off = mode == AlertMode.MANUAL
        val reducing = off || mode.level < saved.level
        if (reducing) {
            if (!store.saveAlerts(session, mode, pending = true)) {
                notice = R.string.alert_failed
                return
            }
            saved = mode
        }
        runRequest(reducing) {
            if (!off) {
                if (!available()) return@runRequest R.string.alert_privacy
                if (!AlertApi.hasRecipient(api.me(session))) return@runRequest R.string.alert_missing
            }
            if (store.alertSession() != session || !api.setMode(session, mode)) {
                return@runRequest if (reducing) R.string.alert_offline else R.string.alert_failed
            }
            if ((!off && !available()) || store.alertSession() != session || !store.saveAlerts(session, mode)) {
                return@runRequest R.string.alert_failed
            }
            R.string.alert_saved
        }
    }

    fun disconnect(): Unit {
        val session = store.alertSession() ?: return
        if (!store.saveAlerts(null, AlertMode.MANUAL)) {
            notice = R.string.alert_failed
            return
        }
        saved = AlertMode.MANUAL
        selected = saved
        connected = false
        runRequest { api.logout(session); null }
    }
}

class InterventionActivity : ComponentActivity() {
    private val model: InterventionModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?): Unit {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        if (Build.VERSION.SDK_INT >= 31) window.setHideOverlayWindows(true)
        setContent {
            SideEffect {
                if (model.login) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            }
            MotionScreen(if (model.login) 1 else 0) {
                BackHandler(model.login || model.busy) { if (!model.busy) back() }
                if (model.login) Account() else Modes()
            }
        }
    }

    private fun back(): Unit {
        if (model.login) {
            model.login = false
            model.notice = null
        } else finish()
    }

    private fun title(mode: AlertMode): String = getString(when (mode) {
        AlertMode.MANUAL -> R.string.alert_manual
        AlertMode.RISK -> R.string.alert_risk
        AlertMode.OPEN -> R.string.alert_open
    })

    private fun level(mode: AlertMode): SpLevel = SpLevel.entries[mode.level]

    @Composable
    private fun Modes(): Unit {
        val off = model.selected == AlertMode.MANUAL
        val action = when {
            !off -> R.string.alert_save
            model.saved != AlertMode.MANUAL || model.pending || model.reconfirmNeeded -> R.string.alert_disable
            else -> null
        }
        val extras = buildList {
            add(getString(R.string.urged_tile_add) to { addTile(urgent = true) })
            add(getString(R.string.call_tile_add) to { addTile(urgent = false) })
            if (model.connected) add(getString(R.string.alert_logout) to model::disconnect)
        }
        SpLevelScreen(
            selected = level(model.selected),
            onSelect = { lv -> model.selected = AlertMode.entries.first { it.level == lv.ordinal }; model.notice = null },
            onSave = { if (action != null) model.save() else finish() },
            busy = model.busy,
            message = model.notice?.let { getString(it) },
            onBack = ::back,
            saveText = getString(action ?: R.string.sp_done),
            status = getString(R.string.alert_saved_mode, title(model.saved)),
            extras = extras,
        )
    }

    @Composable
    private fun Account(): Unit {
        var email by remember { mutableStateOf("") }
        var password by remember { mutableStateOf("") }
        val ready = email.isNotBlank() && password.isNotEmpty()
        SpScreen(
            top = { SpNavBar(getString(R.string.alert_sign_in), ::back, getString(R.string.sp_back), null) },
            dock = {
                SpButton(getString(if (model.busy) R.string.sp_loading else R.string.alert_sign_in), {
                    model.signIn(email, password)
                    password = ""
                }, enabled = ready && !model.busy, icon = SpIcon.Lock)
            },
            gap = 14.dp,
        ) {
            model.notice?.let { SpNotice(getString(it)) }
            SpNote(getString(R.string.alert_login_info), SpIcon.Info)
            SpField(email, { email = it }, getString(R.string.alert_email), KeyboardType.Email)
            SpField(password, { password = it }, getString(R.string.alert_password), KeyboardType.Password, secret = true)
        }
    }

    @Composable
    private fun SpField(value: String, onChange: (String) -> Unit, label: String, type: KeyboardType, secret: Boolean = false) {
        OutlinedTextField(
            value, onChange, Modifier.fillMaxWidth().heightIn(min = 64.dp), singleLine = true,
            textStyle = SpType.Body.copy(color = Sp.Ink), label = { Text(label, style = SpType.Label) },
            keyboardOptions = KeyboardOptions(keyboardType = type),
            visualTransformation = if (secret) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
            shape = RoundedCornerShape(18.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Sp.Teal, unfocusedBorderColor = Sp.Line, focusedContainerColor = Sp.Paper, unfocusedContainerColor = Sp.Paper,
            ),
        )
    }

    private fun addTile(urgent: Boolean): Unit {
        val help = if (urgent) R.string.urged_tile_help else R.string.call_tile_help
        if (Build.VERSION.SDK_INT < 33) {
            model.notice = help
            return
        }
        getSystemService(StatusBarManager::class.java).requestAddTileService(
            ComponentName(this, if (urgent) UrgedTile::class.java else CallAssistTile::class.java),
            getString(if (urgent) R.string.urged_tile else R.string.call_tile),
            Icon.createWithResource(this, R.drawable.ic_stat_shield), mainExecutor,
        ) { result ->
            model.notice = when (result) {
                StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED,
                StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> if (urgent) R.string.urged_tile_added else R.string.call_tile_added
                else -> help
            }
        }
    }
}
