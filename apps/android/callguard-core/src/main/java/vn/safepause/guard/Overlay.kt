package vn.safepause.guard

import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Màu đi kèm biểu tượng + chữ, tương phản >= 7:1 (luật 15). */
enum class Tone(val background: Int, val text: Int, val icon: String) {
    CALM(0xFFFBF8F3.toInt(), 0xFF14273F.toInt(), "🛡"),
    WATCH(0xFFFFF1D6.toInt(), 0xFF14273F.toInt(), "⚠"),
    HIGH(0xFF8E1B10.toInt(), Color.WHITE, "⛔"),
}

/** Luật 6: thẻ đầu tiên của mỗi cuộc gọi mở đầu bằng câu này (có test). */
const val AI_NOTICE = "Đây là trợ lý AI SafePause, có thể nhầm."

data class Card(
    val tone: Tone,
    val title: String,
    val lines: List<String> = emptyList(),
    val phrases: List<String> = emptyList(),
    val primary: Pair<String, () -> Unit>? = null,
    val secondary: Pair<String, () -> Unit>? = null,
    val header: String? = null,
)

fun Card.disclosed(): Card = copy(header = AI_NOTICE)

/**
 * Thẻ cảnh báo nổi trên màn hình gọi, vẽ bằng cửa sổ TYPE_ACCESSIBILITY_OVERLAY của dịch vụ trợ năng (không cần quyền
 * "hiển thị trên app khác"). Nằm ở nửa trên, không lấy tiêu điểm, chạm ngoài thẻ vẫn tới màn hình gọi: nút cúp máy của
 * điện thoại luôn bấm được. Tối đa 2 nút (luật 15). Cao tối đa nửa màn hình (cỡ chữ 200% vẫn không che nút cúp máy):
 * phần chữ cuộn được, hàng nút luôn hiện.
 */
class Overlay(private val context: Context) {
    private val windows = context.getSystemService(WindowManager::class.java)
    private var view: View? = null

    fun show(card: Card): Boolean {
        val (next, box, scroll) = build(card)
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP
            y = dp(40)
        }
        val screen = context.resources.displayMetrics
        val cap = screen.heightPixels / 2
        next.measure(View.MeasureSpec.makeMeasureSpec(screen.widthPixels, View.MeasureSpec.EXACTLY), View.MeasureSpec.UNSPECIFIED)
        if (next.measuredHeight > cap) {
            params.height = cap
            box.layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.MATCH_PARENT)
            scroll.layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        hide()
        return runCatching { windows.addView(next, params) }.onSuccess { view = next }.isSuccess
    }

    fun hide() {
        view?.let { runCatching { windows.removeView(it) } }
        view = null
    }

    private fun build(card: Card): Triple<View, LinearLayout, ScrollView> {
        val body = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
        val box = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(18), dp(20), dp(18))
            background = GradientDrawable().apply {
                setColor(card.tone.background)
                cornerRadius = dp(20).toFloat()
                setStroke(dp(2), card.tone.text)
            }
            elevation = dp(8).toFloat()
        }
        card.header?.let { body.addView(text(it, 20f, card.tone.text).apply { setPadding(0, 0, 0, dp(6)) }) }
        body.addView(text("${card.tone.icon}  ${card.title}", 24f, card.tone.text, bold = true))
        if (card.phrases.isNotEmpty()) {
            // Micro nghe cả giọng bác và tiếng xung quanh, nên không gán cho "người gọi".
            body.addView(text("Vừa nghe thấy:", 20f, card.tone.text).apply { setPadding(0, dp(10), 0, 0) })
            body.addView(text(card.phrases.joinToString("   ") { "«$it»" }, 24f, card.tone.text, bold = true))
        }
        card.lines.forEach { body.addView(text(it, 20f, card.tone.text).apply { setPadding(0, dp(8), 0, 0) }) }
        val scroll = ScrollView(context).apply { addView(body) }
        box.addView(scroll, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        val buttons = listOfNotNull(card.primary, card.secondary)
        if (buttons.isNotEmpty()) {
            val stacked = context.resources.configuration.fontScale > 1.3f // chữ to: hai nút cạnh nhau sẽ gãy chữ
            val row = LinearLayout(context).apply {
                orientation = if (stacked) LinearLayout.VERTICAL else LinearLayout.HORIZONTAL
                isBaselineAligned = false // nút chữ hai dòng không bị đẩy lệch xuống dưới
                setPadding(0, dp(14), 0, 0)
            }
            buttons.forEachIndexed { i, (label, action) ->
                val size = if (stacked) LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
                else LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                row.addView(button(label, card.tone, primary = i == 0, action), size.apply {
                    if (i > 0 && stacked) topMargin = dp(10) else if (i > 0) marginStart = dp(12)
                })
            }
            box.addView(row)
        }
        val root = LinearLayout(context).apply {
            setPadding(dp(12), 0, dp(12), 0)
            addView(box, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        }
        return Triple(root, box, scroll)
    }

    private fun text(value: String, sp: Float, color: Int, bold: Boolean = false) = TextView(context).apply {
        text = value
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
        setTextColor(color)
        if (bold) typeface = Typeface.DEFAULT_BOLD
        setLineSpacing(0f, 1.15f)
    }

    private fun button(label: String, tone: Tone, primary: Boolean, action: () -> Unit) = Button(context).apply {
        text = label
        isAllCaps = false
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
        typeface = Typeface.DEFAULT_BOLD
        minHeight = dp(64)
        minimumHeight = dp(64)
        setPadding(dp(8), dp(6), dp(8), dp(6))
        val fill = if (primary) tone.text else tone.background
        setTextColor(if (primary) tone.background else tone.text)
        background = GradientDrawable().apply {
            setColor(fill)
            cornerRadius = dp(14).toFloat()
            setStroke(dp(2), tone.text)
        }
        setOnClickListener { action() }
    }

    private fun dp(value: Int): Int = (value * context.resources.displayMetrics.density).toInt()
}
