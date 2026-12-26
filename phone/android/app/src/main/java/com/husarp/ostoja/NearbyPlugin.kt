package com.husarp.ostoja

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.location.LocationManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.AdvertisingOptions
import com.google.android.gms.nearby.connection.ConnectionInfo
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback
import com.google.android.gms.nearby.connection.ConnectionOptions
import com.google.android.gms.nearby.connection.ConnectionResolution
import com.google.android.gms.nearby.connection.ConnectionType
import com.google.android.gms.nearby.connection.ConnectionsClient
import com.google.android.gms.nearby.connection.ConnectionsStatusCodes
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo
import com.google.android.gms.nearby.connection.DiscoveryOptions
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback
import com.google.android.gms.nearby.connection.Payload
import com.google.android.gms.nearby.connection.PayloadCallback
import com.google.android.gms.nearby.connection.PayloadTransferUpdate
import com.google.android.gms.nearby.connection.Strategy

/**
 * The link between phones in a game over Bluetooth (src/nearby.js runs the room over it): Google's Nearby Connections, one host and the others around it.
 * It finds phones by itself and takes Bluetooth, or the Wi-Fi the phones share or make between them, whichever works; nothing goes to the internet.
 * A room is known by its code, which a guest looks for again after a break; when its host has gone, another phone shows the same code with a higher term. The page asks who may come in; here everybody who found the room is connected.
 * All of it runs on the main thread, where Nearby calls back, too.
 */
@CapacitorPlugin(
    name = "Nearby",
    permissions = [
        Permission(alias = "33", strings = [Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT,
            Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.NEARBY_WIFI_DEVICES]),
        Permission(alias = "31", strings = [Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT,
            Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION]),
        Permission(alias = "26", strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION])
    ]
)
class NearbyPlugin : Plugin() {
    private class Seen(val endpoint: String, val term: Int)
    private class Join(val code: String, val call: PluginCall) { var endpoint: String? = null }

    private val main = Handler(Looper.getMainLooper())
    private val rooms = HashMap<String, Seen>()          // code of a room around -> its host
    private val links = HashMap<String, NearbyWire.Reader>()          // open connections by Nearby's id
    private var label: String? = null          // what this phone shows while it hosts
    private var searching = false          // the page wants to see the rooms around
    private var discovering = false
    private var join: Join? = null

    private val client: ConnectionsClient by lazy { Nearby.getConnectionsClient(context.applicationContext) }
    private val bluetooth: BluetoothAdapter?
        get() = context.getSystemService(BluetoothManager::class.java)?.adapter
    private val alias = when {
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> "33"
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> "31"
        else -> "26"
    }

    // Bluetooth off and on again: Android has forgotten that this phone hosts.
    private val radio = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            if (intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1) == BluetoothAdapter.STATE_ON) label?.let { advertise(it) {} }
        }
    }

    override fun load() {
        ContextCompat.registerReceiver(context, radio, IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED), ContextCompat.RECEIVER_EXPORTED)
    }

    // ---- may it, can it: asked step by step, only when somebody starts to play this way

    /** { why }: noplay (no Google Play services), none (no Bluetooth), denied, off, location; without it everything is ready. */
    @PluginMethod fun ready(call: PluginCall) {
        when {
            bluetooth == null -> answer(call, "none")
            GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) != ConnectionResult.SUCCESS -> answer(call, "noplay")
            getPermissionState(alias) != PermissionState.GRANTED -> requestPermissionForAlias(alias, call, "allowed")
            else -> switchOn(call)
        }
    }

    @PermissionCallback private fun allowed(call: PluginCall) {
        if (getPermissionState(alias) == PermissionState.GRANTED) switchOn(call) else answer(call, "denied")
    }

    private fun switchOn(call: PluginCall) {
        if (bluetooth?.isEnabled == true) return located(call)
        try { startActivityForResult(call, Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), "switched") }
        catch (_: RuntimeException) { answer(call, "off") }
    }

    @ActivityCallback private fun switched(call: PluginCall?, @Suppress("UNUSED_PARAMETER") result: ActivityResult) {
        if (call == null) return
        if (bluetooth?.isEnabled == true) located(call) else answer(call, "off")
    }

    // Up to Android 11 phones find nothing while Location is off.
    private fun located(call: PluginCall) = answer(call, if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R && !locationOn()) "location" else null)

    private fun locationOn(): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) context.getSystemService(LocationManager::class.java)?.isLocationEnabled != false
        else @Suppress("DEPRECATION") (Settings.Secure.getInt(context.contentResolver, Settings.Secure.LOCATION_MODE, 0) != 0)

    private fun answer(call: PluginCall, why: String?) = call.resolve(JSObject().apply { if (why != null) put("why", why) })

    // ---- the host

    private val beat = object : Runnable {
        override fun run() {
            if (label == null) return
            notifyListeners("beat", JSObject())
            main.postDelayed(this, 1000)
        }
    }

    /** Shows this phone to the others as "CODE|name|..."; called again, when that changes. A guest who takes the room over stops looking for it. */
    @PluginMethod fun host(call: PluginCall) {
        val shown = call.getString("label")?.takeIf { NearbyWire.room(it) != null } ?: return call.reject("label missing")
        main.post {
            failed("hosting")
            val first = label == null
            label = shown
            advertise(shown) { error ->
                if (label != shown) return@advertise call.reject("stopped")
                if (error != null) { if (first) label = null; return@advertise call.reject(error) }
                if (first) { NearbyService.start(context); main.removeCallbacks(beat); main.post(beat) }
                call.resolve()
            }
        }
    }

    private fun advertise(shown: String, done: (String?) -> Unit) {
        client.stopAdvertising()
        val options = AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).setConnectionType(ConnectionType.BALANCED).build()
        client.startAdvertising(shown, SERVICE, lifecycle, options)
            .addOnSuccessListener { done(null) }
            .addOnFailureListener { if (code(it) == ConnectionsStatusCodes.STATUS_ALREADY_ADVERTISING) done(null) else done(why(it)) }
    }

    /** Nobody new finds this phone; who is connected stays until close(). */
    @PluginMethod fun unhost(call: PluginCall) { main.post { stopHosting(); call.resolve() } }

    private fun stopHosting() {
        if (label == null) return
        label = null
        main.removeCallbacks(beat)
        client.stopAdvertising()
        NearbyService.stop(context)
    }

    // ---- looking around, coming in

    private val finder = object : EndpointDiscoveryCallback() {
        override fun onEndpointFound(id: String, info: DiscoveredEndpointInfo) {
            val (code, name) = NearbyWire.room(info.endpointName) ?: return
            val term = NearbyWire.term(info.endpointName)
            if (rooms[code]?.let { it.endpoint != id && it.term > term } != true) rooms[code] = Seen(id, term)
            if (searching) notifyListeners("found", JSObject().put("code", code).put("name", name))
            join?.takeIf { it.code == code && it.endpoint == null }?.let { connect(it, id) }
        }
        override fun onEndpointLost(id: String) {
            val code = rooms.entries.find { it.value.endpoint == id }?.key ?: return
            rooms.remove(code)
            if (searching) notifyListeners("missing", JSObject().put("code", code))
        }
    }

    private fun discover(done: (String?) -> Unit) {
        if (discovering) return done(null)
        discovering = true
        rooms.clear()
        client.startDiscovery(SERVICE, finder, DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build())
            .addOnSuccessListener { done(null) }
            .addOnFailureListener {
                if (code(it) == ConnectionsStatusCodes.STATUS_ALREADY_DISCOVERING) return@addOnFailureListener done(null)
                discovering = false
                done(why(it))
            }
    }

    private fun stopDiscovery() {
        if (!discovering) return
        discovering = false
        client.stopDiscovery()
    }

    @PluginMethod fun search(call: PluginCall) {
        main.post {
            searching = true
            stopDiscovery()          // from the beginning, so that every room is said again
            discover { if (it == null) call.resolve() else { searching = false; call.reject(it) } }
        }
    }

    @PluginMethod fun rest(call: PluginCall) {
        main.post {
            searching = false
            if (join == null || join?.endpoint != null) stopDiscovery()
            call.resolve()
        }
    }

    /** Connects with the room `code`: at once when it was seen a moment ago, else, or with `fresh` (its host has just changed), it is looked for. */
    @PluginMethod fun join(call: PluginCall) {
        val code = call.getString("code") ?: return call.reject("code missing")
        main.post {
            failed("another one")
            if (call.getBoolean("fresh") == true) rooms.remove(code)
            val mine = Join(code, call)
            join = mine
            main.postDelayed({ if (join === mine) failed("not found") }, PATIENCE)
            val seen = rooms[code]
            if (seen != null) {          // a host that is gone may not answer for long: then the next try looks around
                connect(mine, seen.endpoint)
                main.postDelayed({ if (join === mine) failed("no answer") }, BRIEF)
            } else discover { if (it != null && join === mine) failed(it) }
        }
    }

    private fun connect(mine: Join, endpoint: String) {
        mine.endpoint = endpoint
        stopDiscovery()          // a search beside it makes connecting slow and unsure
        client.requestConnection("guest", endpoint, lifecycle, ConnectionOptions.Builder().setConnectionType(ConnectionType.BALANCED).build())
            .addOnFailureListener { if (join === mine) failed(why(it)) }
    }

    private fun failed(why: String) {
        val mine = join ?: return
        join = null
        rooms.remove(mine.code)          // looked for afresh the next time: a host that started again has another id
        mine.endpoint?.let { client.disconnectFromEndpoint(it) }
        if (!searching) stopDiscovery()
        mine.call.reject(why)
    }

    // ---- connections, the same for both sides

    private val lifecycle = object : ConnectionLifecycleCallback() {
        override fun onConnectionInitiated(id: String, info: ConnectionInfo) {
            val wanted = if (info.isIncomingConnection) label != null else join?.endpoint == id
            if (wanted) client.acceptConnection(id, payloads) else client.rejectConnection(id)
        }
        override fun onConnectionResult(id: String, result: ConnectionResolution) {
            val mine = join?.takeIf { it.endpoint == id }
            if (!result.status.isSuccess) { if (mine != null) failed(ConnectionsStatusCodes.getStatusCodeString(result.status.statusCode)); return }
            if (mine == null && label == null) return client.disconnectFromEndpoint(id)
            links[id] = NearbyWire.Reader(LONGEST)
            if (mine == null) return notifyListeners("connected", JSObject().put("id", id))
            join = null
            mine.call.resolve(JSObject().put("id", id))
        }
        override fun onDisconnected(id: String) = gone(id)
    }

    private val payloads = object : PayloadCallback() {
        override fun onPayloadReceived(id: String, payload: Payload) {
            val reader = links[id] ?: return
            val bytes = payload.asBytes() ?: return
            val text = try { reader.add(bytes) } catch (_: IllegalStateException) { return cut(id) }
            if (text != null) notifyListeners("message", JSObject().put("id", id).put("text", text))
        }
        // A message that did not get through: the link is given up, and the new one brings everything that is missing.
        override fun onPayloadTransferUpdate(id: String, update: PayloadTransferUpdate) {
            if (update.status == PayloadTransferUpdate.Status.FAILURE) cut(id)
        }
    }

    private fun cut(id: String) {
        if (id in links) client.disconnectFromEndpoint(id)
        gone(id)
    }

    private fun gone(id: String) {
        if (links.remove(id) != null) notifyListeners("disconnected", JSObject().put("id", id))
    }

    @PluginMethod fun send(call: PluginCall) {
        val id = call.getString("id")
        val text = call.getString("text")
        main.post {
            if (id == null || text == null || id !in links) return@post call.reject("not connected")
            for (piece in NearbyWire.pieces(text, ConnectionsClient.MAX_BYTES_DATA_SIZE)) client.sendPayload(id, Payload.fromBytes(piece))
            call.resolve()
        }
    }

    /** One connection; without an id all of them, the hosting and the search. */
    @PluginMethod fun close(call: PluginCall) {
        val id = call.getString("id")
        main.post {
            if (id == null) closeAll() else if (links.remove(id) != null) client.disconnectFromEndpoint(id)
            call.resolve()
        }
    }

    private fun closeAll() {
        stopHosting()
        searching = false
        failed("closed")
        stopDiscovery()
        for (id in links.keys) client.disconnectFromEndpoint(id)
        links.clear()
    }

    override fun handleOnDestroy() {
        closeAll()
        context.unregisterReceiver(radio)
    }

    private fun code(e: Exception) = (e as? ApiException)?.statusCode ?: -1
    private fun why(e: Exception) = (e as? ApiException)?.let { ConnectionsStatusCodes.getStatusCodeString(it.statusCode) } ?: e.toString()

    private companion object {
        const val SERVICE = "com.husarp.ostoja.room"
        const val PATIENCE = 25_000L
        const val BRIEF = 10_000L
        const val LONGEST = 1 shl 20
    }
}
