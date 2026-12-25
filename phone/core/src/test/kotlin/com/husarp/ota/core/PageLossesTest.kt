package com.husarp.ota.core

import org.junit.Assert.*
import org.junit.Test

class PageLossesTest {
    @Test fun aLostStartIsTriedOnceMoreThenLeavesATrial() {
        val losses = PageLosses()
        assertEquals(PageLosses.Next.AGAIN, losses.next("a", ready = false, trial = true, now = 1_000))
        assertEquals(PageLosses.Next.BACK, losses.next("a", ready = false, trial = true, now = 90_000))
        assertEquals(PageLosses.Next.AGAIN, losses.next("b", ready = false, trial = false, now = 91_000))
        assertEquals(PageLosses.Next.STOP, losses.next("b", ready = false, trial = false, now = 92_000))
    }
    @Test fun inAGameOnlyASecondLossWithinHalfAMinuteStops() {
        val losses = PageLosses()
        assertEquals(PageLosses.Next.AGAIN, losses.next("a", ready = true, trial = false, now = 1_000))
        assertEquals(PageLosses.Next.AGAIN, losses.next("a", ready = true, trial = false, now = 40_000))
        assertEquals(PageLosses.Next.STOP, losses.next("a", ready = true, trial = false, now = 50_000))
    }
}
