package com.husarp.ostoja

import android.content.Intent
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** navigator.share is missing in Android's WebView: this opens the phone's own list of apps. */
@CapacitorPlugin(name = "Share")
class SharePlugin : Plugin() {
    @PluginMethod fun share(call: PluginCall) {
        val text = call.getString("text") ?: return call.reject("text missing")
        val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        activity.startActivity(Intent.createChooser(send, call.getString("title")))
        call.resolve()
    }
}
