package com.husarp.ota

import android.app.AlertDialog
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.graphics.drawable.RippleDrawable
import android.view.ContextThemeWrapper
import android.widget.Button
import android.widget.TextView
import androidx.core.view.ViewCompat
import com.husarp.ostoja.R
import kotlin.math.roundToInt

internal object NativeLook {
    private const val LIGHT = "light"
    private const val ACCENT = "accent"
    private val accentHex = Regex("#[0-9a-fA-F]{6}")
    val accent = Color.rgb(168, 90, 36)
    val updateGold = 0xFFE9B25E.toInt()
    val danger = Color.rgb(192, 57, 43)

    data class Palette(val bg: Int, val surface: Int, val surface2: Int, val line: Int, val text: Int, val muted: Int)

    private val dark = Palette(0xFF0C2530.toInt(), 0xFF143540.toInt(), 0xFF1D4451.toInt(), 0xFF3B6470.toInt(), 0xFFF7ECD2.toInt(), 0xFFB9C4BE.toInt())
    private val light = Palette(0xFFF3E7CC.toInt(), 0xFFFBF3E0.toInt(), 0xFFEBDDBE.toInt(), 0xFFCDB88D.toInt(), 0xFF2B1D10.toInt(), 0xFF5C4A36.toInt())

    private fun prefs(context: Context) = context.getSharedPreferences(NativeStrings.PREFS, Context.MODE_PRIVATE)

    fun light(context: Context) = prefs(context).getBoolean(LIGHT, false)

    fun accent(context: Context) = prefs(context).getInt(ACCENT, noticeColor(context))

    fun saveAppearance(context: Context, light: Boolean, language: String?, accent: String?) {
        prefs(context).edit().putBoolean(LIGHT, light).apply {
            NativeStrings.supported(language)?.let { putString(NativeStrings.LANG, it) }
            if (accent != null && accentHex.matches(accent)) putInt(ACCENT, Color.parseColor(accent))
        }.apply()
    }

    fun palette(lightMode: Boolean) = if (lightMode) light else dark

    private fun palette(context: Context) = palette(light(context))

    // Notices and dialogs mark their state in the gold of the game (light mode: the brown of its buttons).
    fun noticeColor(context: Context) = if (light(context)) 0xFF7A4416.toInt() else updateGold
    fun noticeOutline(context: Context) = if (light(context)) 0xFFCDB88D.toInt() else 0xFF3B6470.toInt()

    fun noticeMark(context: Context, symbol: String, color: Int = noticeColor(context)) = TextView(context).apply {
        text = symbol
        textSize = 17f
        typeface = Typeface.DEFAULT_BOLD
        gravity = android.view.Gravity.CENTER
        setTextColor(color)
        background = surface(context, (color and 0xFFFFFF) or 0x20000000).apply {
            cornerRadius = context.dp(8).toFloat()
        }
        importantForAccessibility = android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }

    private fun theme(context: Context) = if (light(context)) R.style.OtaDialog_Light else R.style.OtaDialog_Dark

    fun context(localized: Context) = ContextThemeWrapper(localized, theme(localized))

    fun heading(context: Context) = context.resources.getFont(R.font.cinzel)

    fun dialog(context: Context, title: CharSequence? = null): AlertDialog.Builder =
        AlertDialog.Builder(context, theme(context)).apply {
            if (title != null) setCustomTitle(title(context, title).apply {
                setPadding(context.dp(20), context.dp(16), context.dp(20), context.dp(8))
            })
        }

    fun show(dialog: AlertDialog, primaryButton: Int? = AlertDialog.BUTTON_POSITIVE, destructiveButton: Int? = null, outlined: Boolean = false) {
        dialog.show()
        val context = dialog.context
        val palette = palette(context)
        dialog.window?.setBackgroundDrawable(InsetDrawable(
            surface(context, palette.surface, if (outlined) palette.line else null), context.dp(16)
        ))
        for (which in listOf(AlertDialog.BUTTON_POSITIVE, AlertDialog.BUTTON_NEGATIVE, AlertDialog.BUTTON_NEUTRAL)) {
            dialog.getButton(which)?.let { styleButton(it, which == primaryButton, which == destructiveButton) }
        }
    }

    fun title(context: Context, text: CharSequence) = TextView(context).apply {
        this.text = text
        textSize = 24f
        typeface = heading(context)
        setTextColor(palette(context).text)
        setPadding(context.dp(20), 0, context.dp(20), 0)
        ViewCompat.setAccessibilityHeading(this, true)
    }

    fun surface(context: Context, color: Int, outline: Int? = null) = GradientDrawable().apply {
        cornerRadius = context.dp(12).toFloat()
        setColor(color)
        outline?.let { setStroke(context.dp(1), it) }
    }

    fun button(context: Context, primary: Boolean = false, ghost: Boolean = false) = Button(context).apply {
        styleButton(this, primary, ghost = ghost)
    }

    private fun styleButton(button: Button, primary: Boolean, destructive: Boolean = false, ghost: Boolean = false) = with(button) {
        val palette = palette(context)
        val enabled = if (primary) accent else palette.surface2
        val disabled = intArrayOf(-android.R.attr.state_enabled)
        val fill = surface(context, enabled, if (primary) null else palette.line).apply {
            color = ColorStateList(arrayOf(disabled, intArrayOf()), intArrayOf(palette.surface2, enabled))
        }
        backgroundTintList = null
        val ripple = if (ghost) RippleDrawable(ColorStateList.valueOf(0x22888888), null, surface(context, Color.WHITE))
            else RippleDrawable(ColorStateList.valueOf(0x22888888), fill, null)
        background = InsetDrawable(ripple, context.dp(2))
        stateListAnimator = null
        setTextColor(ColorStateList(
            arrayOf(disabled, intArrayOf()),
            intArrayOf(palette.muted, if (primary) Color.WHITE else if (destructive) danger else if (ghost) palette.muted else palette.text)
        ))
        if (destructive) fill.setStroke(context.dp(1), danger)
        typeface = Typeface.DEFAULT
        isAllCaps = false
        minimumHeight = context.dp(48)
        setPadding(context.dp(12), context.dp(4), context.dp(12), context.dp(4))
    }

    private fun Context.dp(value: Int) = (value * resources.displayMetrics.density).roundToInt()
}
