package com.husarp.ota

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.util.Locale
import javax.xml.parsers.DocumentBuilderFactory

class NativeStringsTest {
    @Test fun theChosenLanguageElseTheOneOfThePhone() {
        val polish = Locale.forLanguageTag("pl-PL")
        for (system in listOf(Locale.US, Locale.GERMANY, polish)) {
            assertEquals("pl", NativeStrings.language("pl", system))
            assertEquals("en", NativeStrings.language("en", system))
        }
        for (unknown in listOf(null, "de")) {
            assertEquals("pl", NativeStrings.language(unknown, polish))
            assertEquals("en", NativeStrings.language(unknown, Locale.US))
            assertEquals("en", NativeStrings.language(unknown, Locale.GERMANY))
        }
    }

    private fun texts(folder: String): Map<String, String> {
        val nodes = DocumentBuilderFactory.newInstance().newDocumentBuilder()
            .parse(File("src/main/res/$folder/ota_strings.xml")).getElementsByTagName("string")
        return (0 until nodes.length).associate { nodes.item(it).attributes.getNamedItem("name").nodeValue to nodes.item(it).textContent }
    }

    @Test fun bothLanguagesHaveTheSameTextsWithTheSamePlaces() {
        val english = texts("values")
        val polish = texts("values-pl")
        val place = Regex("%\\d\\$[.\\d]*[a-z]")
        assertTrue(polish.size > 100)
        assertEquals(polish.keys, english.keys)
        for ((name, text) in polish) for (one in listOf(text, english.getValue(name))) {
            assertFalse(name, one.isBlank())
            assertFalse(name, one.contains("Lexling", ignoreCase = true))
            assertEquals(name, place.findAll(text).map { it.value }.sorted().toList(), place.findAll(one).map { it.value }.sorted().toList())
        }
        assertFalse(english.values.any { Regex("[ąćęłńóśźż]", RegexOption.IGNORE_CASE).containsMatchIn(it) })
    }
}
