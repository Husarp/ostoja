package com.husarp.ostoja

import java.io.ByteArrayOutputStream

/** What the phones say to each other in a game over Bluetooth, without anything of Android's radio in it. */
internal object NearbyWire {
    private val CODE = Regex("[A-Z0-9]{6}")

    /** What a phone that looks around sees of a host: "CODE|name", the name with everything the page put behind it. Null: not one of ours. */
    fun room(label: String): Pair<String, String>? {
        val code = label.substringBefore('|', "")
        return if (CODE.matches(code)) code to label.substringAfter('|').take(40) else null
    }

    /** How often the room of this label has changed hands ("CODE|name|term|..."): of two phones that show the same room, the higher one leads. */
    fun term(label: String): Int = label.split('|').getOrNull(2)?.toIntOrNull() ?: 0

    /** A message as pieces of at most `most` bytes; the first byte of each says whether more comes ('m') or this was the end ('e'). */
    fun pieces(text: String, most: Int): List<ByteArray> {
        val bytes = text.toByteArray(Charsets.UTF_8)
        val size = most - 1
        val count = maxOf(1, (bytes.size + size - 1) / size)
        return List(count) { i ->
            val from = i * size
            byteArrayOf((if (i == count - 1) 'e' else 'm').code.toByte()) + bytes.copyOfRange(from, minOf(bytes.size, from + size))
        }
    }

    /** Puts the pieces of one connection together again. */
    class Reader(private val limit: Int) {
        private val whole = ByteArrayOutputStream()

        /** The whole message with its last piece, else null. Throws when somebody sends without an end. */
        fun add(piece: ByteArray): String? {
            if (piece.isEmpty()) return null
            check(whole.size() + piece.size <= limit) { "message too long" }
            whole.write(piece, 1, piece.size - 1)
            if (piece[0] != 'e'.code.toByte()) return null
            return whole.toString("UTF-8").also { whole.reset() }
        }
    }
}
