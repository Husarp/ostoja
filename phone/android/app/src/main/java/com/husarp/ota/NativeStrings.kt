package com.husarp.ota

import android.content.Context
import android.content.res.Configuration
import android.os.LocaleList
import java.util.Locale

internal object NativeStrings {
    const val PREFS = "native-appearance"
    const val LANG = "lang"

    fun supported(language: String?) = language?.takeIf { it == "pl" }

    // Ostoja speaks Polish only, on every phone.
    fun language(preferred: String?, system: Locale): String = supported(preferred) ?: "pl"

    fun language(context: Context): String = language(
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(LANG, null),
        LocaleList.getDefault()[0]
    )

    fun context(context: Context, language: String = language(context)): Context {
        val locales = LocaleList(Locale.forLanguageTag(language))
        if (context.resources.configuration.locales == locales) return context
        // Keep Android's other configuration values and write numbers and dates the Polish way.
        return context.createConfigurationContext(Configuration().apply { setLocales(locales) })
    }
}
