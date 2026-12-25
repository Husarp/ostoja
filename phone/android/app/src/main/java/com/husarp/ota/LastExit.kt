package com.husarp.ota

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import android.util.Log
import java.time.Instant

/** How the app ended last time, in Android's own words (Android 11 and newer), if it did not end well while it was on the screen. */
internal object LastExit {
    private val BAD = mapOf(
        ApplicationExitInfo.REASON_CRASH to "crash", ApplicationExitInfo.REASON_CRASH_NATIVE to "native crash",
        ApplicationExitInfo.REASON_ANR to "did not answer", ApplicationExitInfo.REASON_LOW_MEMORY to "out of memory",
        ApplicationExitInfo.REASON_SIGNALED to "killed", ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE to "used too much",
        ApplicationExitInfo.REASON_INITIALIZATION_FAILURE to "could not start")

    /** Each end is told once. */
    fun take(context: Context): String? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null
        return try {
            val manager = context.getSystemService(ActivityManager::class.java)
            val exit = manager.getHistoricalProcessExitReasons(context.packageName, 0, 10)
                .firstOrNull { it.processName == context.packageName } ?: return null
            val seen = context.getSharedPreferences("startup-crash", Context.MODE_PRIVATE)
            if (exit.timestamp <= seen.getLong("lastExit", 0)) return null
            seen.edit().putLong("lastExit", exit.timestamp).apply()
            val what = BAD[exit.reason] ?: return null
            // In the background Android ends apps all the time.
            if (exit.importance > ActivityManager.RunningAppProcessInfo.IMPORTANCE_VISIBLE) return null
            "$what, status ${exit.status}, memory ${exit.rss / 1024} MB, ${exit.description.orEmpty().take(120)} (${Instant.ofEpochMilli(exit.timestamp)})"
        } catch (error: RuntimeException) {
            Log.w("OstojaStartup", "Could not read how the app ended", error)
            null
        }
    }
}
