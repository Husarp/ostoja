package com.husarp.ota.core

import java.io.File
import org.junit.Assert.*
import org.junit.Test

// 0.5.0 was the first version phones got as changed files over an older app. For every picture the page asked for, the list of all
// 1200 files was read and checked anew, twice: the app closed before the page was up.
class ServedFilesTest {
    private fun big(version: String, page: String) = bundle(version, listOf(entry("index.html", page)) + (1..1200).map { entry("parts/p$it.webp", "same") })

    private fun Harness.start(next: Manifest) {
        val stage = stage(next); File(stage, "files").mkdirs(); File(stage, "files/index.html").writeText("page")
        engine.commit(next, stage); assertEquals(next.version, engine.coldStart().version)
    }

    @Test fun aRunningPageNeverReadsTheListAgain() {
        val h = Harness(embedded = big("1.0.0", "embedded")); val next = big("1.1.0", "page")
        h.start(next)
        val list = File(h.engine.bundles, "1.1.0/bundle.json"); assertTrue(list.isFile)
        list.writeText("damaged")
        repeat(400) { assertTrue(h.engine.hasPath("parts/p${it + 1}.webp")) }
        assertNotNull(h.engine.overlayFile("index.html"))
        assertFalse(h.engine.hasPath("other.js")); assertFalse(h.engine.hasPath("../state.json")); assertNull(h.engine.overlayFile("../bundle.json"))
    }
    @Test fun aPageStillGetsAnswersAfterItsBundleIsGone() {
        val h = Harness(); h.start(bundle("1.1.0"))
        assertNotNull(h.engine.overlayFile("index.html"))
        h.engine.reset()
        assertTrue(h.engine.hasPath("index.html")); assertNull(h.engine.overlayFile("index.html"))
    }
    @Test fun pageFilesDoNotWaitForTheLock() {
        val h = Harness(); h.start(bundle("1.1.0"))
        var answered = false
        synchronized(h.engine) { Thread { answered = h.engine.hasPath("index.html") && h.engine.overlayFile("index.html") != null }.apply { start(); join(5_000) } }
        assertTrue(answered)
    }
    @Test fun oneCertainCrashAtTheStartIsEnoughToGoBack() {
        val h = Harness(); h.pending("1.1.0"); assertEquals("1.1.0", h.engine.coldStart(diedStarting = true).version) // the crash was the old version's
        val back = Harness(h.root).engine.coldStart(diedStarting = true)
        assertEquals("1.0.0", back.version); assertTrue(back.fallback)
    }
}
