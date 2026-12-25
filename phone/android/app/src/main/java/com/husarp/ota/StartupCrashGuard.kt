package com.husarp.ota

import android.content.Context
import android.util.Log
import com.husarp.ostoja.BuildConfig
import com.husarp.ota.core.atomicWrite
import com.husarp.ota.core.shouldStartInSafeMode
import java.io.File
import java.time.Instant

internal class StartupCrashGuard(context: Context) {
    private val preferences = context.getSharedPreferences("startup-crash", Context.MODE_PRIVATE)
    private val report = File(context.noBackupFilesDir, "startup-crash.txt")
    private var pending = false
    /** The start before this one never got to the menu: the page starts light (simple fields, nothing got ready ahead). */
    @Volatile var light = false

    private fun unfinishedStarts(): Int =
        if (preferences.getInt("versionCode", -1) == BuildConfig.VERSION_CODE) preferences.getInt("unfinishedStarts", 0)
        else 0

    private fun startupCrashRecorded(unfinishedStarts: Int): Boolean =
        unfinishedStarts > 0 && preferences.getBoolean("startupCrashRecorded", false)

    val safeMode: Boolean
        @Synchronized get() {
            val unfinished = unfinishedStarts()
            return !pending && shouldStartInSafeMode(unfinished, startupCrashRecorded(unfinished))
        }

    @Synchronized fun beginLaunch(retry: Boolean = false): Boolean {
        if (pending) return true
        if (!retry && safeMode) return false
        val unfinished = unfinishedStarts()
        val nextCount = if (startupCrashRecorded(unfinished)) 1 else unfinished.coerceIn(0, 1) + 1
        if (!preferences.edit().putInt("versionCode", BuildConfig.VERSION_CODE)
                .putInt("unfinishedStarts", nextCount).remove("startupCrashRecorded").commit()) {
            Log.w("OstojaStartup", "Could not save unfinished startup")
        }
        light = unfinished > 0
        pending = true
        return true
    }

    @Synchronized fun ready() {
        light = false
        if (!pending) return
        if (!preferences.edit().remove("unfinishedStarts").remove("startupCrashRecorded").commit()) {
            Log.w("OstojaStartup", "Could not clear unfinished startup")
            return
        }
        pending = false
    }

    /** The page was lost again and again: the next activity shows the safe mode screen, not a page that dies once more. */
    @Synchronized fun stop() {
        preferences.edit().putInt("versionCode", BuildConfig.VERSION_CODE).putInt("unfinishedStarts", 2).commit()
        pending = false
    }

    // What went wrong last, kept until something else does: for the logs and, through the page, for the error reports.
    var lastLoss: Pair<Long, String>?
        get() = preferences.getString("loss", null)?.let { preferences.getLong("lossAt", 0) to it }
        set(value) { value?.let { (at, text) -> preferences.edit().putLong("lossAt", at).putString("loss", text).apply() } }

    fun reportText(): String = runCatching { report.readText() }.getOrDefault("")

    fun installExceptionHandler() {
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        var recorded = false
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            try {
                synchronized(this) {
                    if (!recorded) {
                        runCatching {
                            val trace = error.stackTraceToString().take(16_384)
                            val text = "Native crash at ${Instant.now()}\nversionCode: ${BuildConfig.VERSION_CODE}\n" +
                                "Thread: ${thread.name.take(128)}\n\n$trace"
                            atomicWrite(report, text.toByteArray())
                            recorded = true
                            if (pending && !preferences.edit().putBoolean("startupCrashRecorded", true).commit()) {
                                Log.w("OstojaStartup", "Could not save startup crash marker")
                            }
                        }
                    }
                }
            } finally {
                previous?.uncaughtException(thread, error)
            }
        }
    }
}
