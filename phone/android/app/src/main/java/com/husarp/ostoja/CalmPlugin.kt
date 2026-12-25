package com.husarp.ostoja

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** With the simple fields the screen is asked for 60 pictures a second: a 120 Hz screen would double the work for nothing. */
@CapacitorPlugin(name = "Calm")
class CalmPlugin : Plugin() {
    @PluginMethod fun set(call: PluginCall) {
        val calm = call.getBoolean("on") == true
        activity.runOnUiThread {
            activity.window.attributes = activity.window.attributes.apply { preferredRefreshRate = if (calm) 60f else 0f }
            call.resolve()
        }
    }
}
