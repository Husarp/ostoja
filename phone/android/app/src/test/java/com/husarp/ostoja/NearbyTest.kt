package com.husarp.ostoja

import android.app.Application
import android.app.Notification
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import com.getcapacitor.annotation.CapacitorPlugin
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowPowerManager
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class)
class NearbyTest {
    @Test fun aRoomIsKnownByItsCodeAndName() {
        assertEquals("ACDEFG" to "Ola", NearbyWire.room("ACDEFG|Ola"))
        assertEquals("ACDEFG" to "a|b", NearbyWire.room("ACDEFG|a|b"))
        for (other in listOf("", "Ola", "ACDEF|Ola", "acdefg|Ola", "ACDEFGH|Ola")) assertNull(other, NearbyWire.room(other))
    }

    @Test fun theTermOfARoomIsReadFromItsLabel() {
        assertEquals("ACDEFG" to "Ola|3|2|0a1b2c3d", NearbyWire.room("ACDEFG|Ola|3|2|0a1b2c3d"))
        assertEquals("ACDEFG" to "Szesnaście znakó|1000|999|0a1b2c3d", NearbyWire.room("ACDEFG|Szesnaście znakó|1000|999|0a1b2c3d"))
        assertEquals(3, NearbyWire.term("ACDEFG|Ola|3|2|0a1b2c3d"))
        for (none in listOf("ACDEFG|Ola", "ACDEFG|Ola|x|2", "ACDEFG|Ola|99999999999|2", "")) assertEquals(none, 0, NearbyWire.term(none))
    }

    @Test fun aLongMessageArrivesWholeWhereverItIsCut() {
        val text = "zażółć gęślą jaźń ".repeat(40)
        for (most in listOf(2, 3, 7, 64, 100_000)) {
            val reader = NearbyWire.Reader(1 shl 20)
            repeat(2) {
                val pieces = NearbyWire.pieces(text, most)
                assertTrue(pieces.all { it.size in 2..most })
                val heard = pieces.map(reader::add)
                assertTrue(heard.dropLast(1).all { it == null })
                assertEquals(text, heard.last())
            }
        }
        assertArrayEquals(byteArrayOf('e'.code.toByte()), NearbyWire.pieces("", 8).single())
        assertEquals("", NearbyWire.Reader(8).add(NearbyWire.pieces("", 8).single()))
    }

    @Test fun aMessageWithoutAnEndIsStopped() {
        val reader = NearbyWire.Reader(100)
        val piece = ByteArray(60) { 'm'.code.toByte() }
        assertNull(reader.add(piece))
        assertThrows(IllegalStateException::class.java) { reader.add(piece) }
    }

    // What is asked for must be in the manifest for that very version of Android, else the answer is always no.
    @Test fun everythingThatIsAskedForIsInTheManifest() {
        val nodes = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(File("src/main/AndroidManifest.xml")).getElementsByTagName("uses-permission")
        val until = (0 until nodes.length).associate {
            val a = nodes.item(it).attributes
            a.getNamedItem("android:name").nodeValue to (a.getNamedItem("android:maxSdkVersion")?.nodeValue?.toInt() ?: Int.MAX_VALUE)
        }
        val asked = NearbyPlugin::class.java.getAnnotation(CapacitorPlugin::class.java)!!.permissions.associate { it.alias to it.strings.toList() }
        assertEquals(setOf("26", "31", "33"), asked.keys)
        for (sdk in 26..36) for (name in asked.getValue(if (sdk >= 33) "33" else if (sdk >= 31) "31" else "26")) assertTrue("$name on $sdk", (until[name] ?: 0) >= sdk)
    }

    @Test @Config(qualifiers = "pl") fun theNoticeIsInPolishToo() {
        val context = RuntimeEnvironment.getApplication()
        assertEquals("Na tym telefonie trwa gra", context.getString(R.string.near_title))
        assertTrue(context.getString(R.string.near_text).startsWith("Pozostałe"))
        assertTrue(context.getString(R.string.near_channel).startsWith("Gra"))
    }

    @Test fun theHostStaysAwakeUntilTheRoomIsLeft() {
        val context = RuntimeEnvironment.getApplication()
        val info = context.packageManager.getServiceInfo(android.content.ComponentName(context, NearbyService::class.java), PackageManager.GET_META_DATA)
        assertEquals(ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE, info.foregroundServiceType)
        assertFalse(info.exported)
        val service = Robolectric.buildService(NearbyService::class.java).create().startCommand(0, 1)
        val notice = shadowOf(service.get()).lastForegroundNotification
        assertNotNull(notice)
        assertEquals("A game is running on this phone", notice.extras.getString(Notification.EXTRA_TITLE))
        val lock = ShadowPowerManager.getLatestWakeLock()
        assertTrue(lock.isHeld)
        service.destroy()
        assertFalse(lock.isHeld)
    }
}
