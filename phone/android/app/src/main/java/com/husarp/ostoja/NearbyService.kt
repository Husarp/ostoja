package com.husarp.ostoja

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.ServiceCompat
import com.husarp.ota.MainActivity
import com.husarp.ota.NativeLook
import com.husarp.ota.NativeStrings

/**
 * While this phone runs a room for the phones around, Android must not put the app to sleep when the screen goes dark or a call comes:
 * a notice says that the game is on, and the processor stays awake. Only for the host, and only until the room is left or the app is closed.
 */
class NearbyService : Service() {
    private var lock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        try {
            ServiceCompat.startForeground(this, NOTICE, notice(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } catch (e: RuntimeException) {          // not allowed right now: the game goes on as long as the screen is on
            Log.w("Ostoja", "No service for the room on this phone", e)
            stopSelf()
            return START_NOT_STICKY
        }
        if (lock == null) lock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Ostoja:room").apply { acquire(LONGEST) }
        return START_NOT_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) = stopSelf()

    override fun onDestroy() {
        lock?.takeIf { it.isHeld }?.release()
        lock = null
    }

    private fun notice(): Notification {
        val strings = NativeStrings.context(this)
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, strings.getString(R.string.near_channel), NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_update)
            .setColor(NativeLook.accent)
            .setContentTitle(strings.getString(R.string.near_title))
            .setContentText(strings.getString(R.string.near_text))
            .setContentIntent(open).setOngoing(true).build()
    }

    companion object {
        private const val NOTICE = 710
        private const val CHANNEL = "nearby-room"
        private const val LONGEST = 6 * 3_600_000L

        fun start(context: Context) {
            try { context.startService(Intent(context, NearbyService::class.java)) }
            catch (e: RuntimeException) { Log.w("Ostoja", "No service for the room on this phone", e) }          // the app is not on the screen
        }

        fun stop(context: Context) { context.stopService(Intent(context, NearbyService::class.java)) }
    }
}
