package vn.hoicon.sentinel.pause

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import vn.hoicon.sentinel.R
import vn.hoicon.sentinel.data.local.TokenStorage
import vn.hoicon.sentinel.sensing.HcSpikeLog

/**
 * "Nhắn người thân": opens the phone's own messaging app with the words ready; the person presses send. Needs no SMS
 * permission, no server and no data connection. Without a saved number the recipient is left empty.
 */
object FamilyMessage {
    fun open(context: Context): Boolean = try {
        context.startActivity(
            Intent(Intent.ACTION_SENDTO, Uri.fromParts("smsto", TokenStorage.create(context).callbackNumber().orEmpty(), null))
                .putExtra("sms_body", context.getString(R.string.family_message))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
        true
    } catch (e: ActivityNotFoundException) {
        HcSpikeLog.w("no messaging app")
        false
    } catch (e: SecurityException) {
        HcSpikeLog.w("messaging app refused")
        false
    }
}
