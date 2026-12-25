package com.husarp.ota.core

/**
 * What to do when Android ends the page's own process (memory, a fault in the WebView). The app is never closed for it.
 * A lost start is tried once more: the page then starts light ("?light", web/start.js). Lost again, the version before comes back
 * if this one was on trial, else the safe mode screen. In a game the page starts again; a second loss within half a minute stops.
 */
class PageLosses {
    enum class Next { AGAIN, BACK, STOP }
    private var launch = ""
    private var starts = 0
    private var last = 0L

    fun next(token: String, ready: Boolean, trial: Boolean, now: Long): Next {
        if (token != launch) { launch = token; starts = 0; last = 0 }
        if (!ready) {
            if (++starts < 2) return Next.AGAIN
            starts = 0
            return if (trial) Next.BACK else Next.STOP
        }
        val soon = last != 0L && now - last < 30_000
        last = if (soon) 0 else now
        return if (soon) Next.STOP else Next.AGAIN
    }
}
