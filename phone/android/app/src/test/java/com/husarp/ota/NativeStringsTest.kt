package com.husarp.ota

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.util.Locale
import javax.xml.parsers.DocumentBuilderFactory

class NativeStringsTest {
    @Test fun polishOnEveryPhone() {
        for (preferred in listOf(null, "pl", "en", "de"))
            for (system in listOf(Locale.US, Locale.GERMANY, Locale.forLanguageTag("pl-PL")))
                assertEquals("pl", NativeStrings.language(preferred, system))
    }

    @Test fun everyTextIsFilledAndSpeaksOfOstoja() {
        val nodes = DocumentBuilderFactory.newInstance().newDocumentBuilder()
            .parse(File("src/main/res/values/ota_strings.xml")).getElementsByTagName("string")
        assertTrue(nodes.length > 100)
        for (index in 0 until nodes.length) {
            val name = nodes.item(index).attributes.getNamedItem("name").nodeValue
            val text = nodes.item(index).textContent
            assertFalse(name, text.isBlank())
            assertFalse(name, text.contains("Lexling", ignoreCase = true))
        }
    }
}
