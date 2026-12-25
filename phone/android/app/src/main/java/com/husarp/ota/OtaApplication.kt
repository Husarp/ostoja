package com.husarp.ota

import android.app.Application
import com.husarp.ota.core.*
import com.husarp.ostoja.BuildConfig
import java.io.File
import java.util.Base64

class OtaApplication : Application() {
    internal lateinit var startupCrashGuard: StartupCrashGuard
        private set
    @Volatile internal var startingBuiltIn = false
    internal var retryingStartup = false
    // The page or the whole app died while this version was starting: a version on trial is left at once.
    private var diedStarting = false
    private var updatesScheduled = false

    override fun onCreate() {
        startupCrashGuard = StartupCrashGuard(this).also { it.installExceptionHandler() }
        super.onCreate()
    }

    private val engine by lazy {
        val embedded = assets.open("embedded-manifest.json").bufferedReader().use { json.fromJson(it, Manifest::class.java) }
        validateManifest(embedded)
        val root = File(filesDir, "ota")
        Engine(root, embedded, BuildConfig.SHELL_API, EventLog(File(root, "updater.log")), BuildConfig.VERSION_CODE.toLong())
    }

    val updater by lazy {
        val key = assets.open("public-key.b64").bufferedReader().use { Base64.getDecoder().decode(it.readText().trim()) }
        Updater(this, engine, ManifestVerifier(key))
    }

    /** Kept for the logs and the error reports; the page itself knows nothing about its own end. */
    internal fun lost(text: String) {
        engine.log.add("Lost: $text")
        startupCrashGuard.lastLoss = System.currentTimeMillis() to text
    }

    /** The next start of this process chooses the version anew. */
    internal fun leaveVersion() {
        diedStarting = true
        updater.forgetLaunch()
    }

    /** Runs before the version is chosen. */
    internal fun takeDiedStarting(): Boolean {
        val exit = LastExit.take(this)
        val starting = startupCrashGuard.light
        if (exit != null) lost("app ${engine.snapshot().current}, ${if (starting) "while starting" else "while running"}: $exit")
        return (diedStarting || exit != null && starting).also { diedStarting = false }
    }

    internal fun bundleSelected() {
        startingBuiltIn = false
        retryingStartup = false
        if (updatesScheduled) return
        updatesScheduled = true
        UpdateWorker.schedule(this)
        engine.log.add("Automatic check frequency: ${updater.updateSettings().checkFrequency}; network constraint follows update settings")
    }

    internal fun resetToBuiltin(label: String) {
        engine.resetWebBundle(label)
    }
}
