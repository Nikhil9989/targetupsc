package expo.modules.focuslock

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** Shown over the lock screen when the wake-up alarm rings. The only way on is the three cards in the app. */
class WakeActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    if (!WakeService.ringing) {
      openApp()
      return
    }
    val dp = { v: Int -> TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt() }
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(28), dp(72), dp(28), dp(32))
      setBackgroundColor(Color.parseColor("#1B2A8C"))
    }
    fun text(s: String, size: Float, bold: Boolean, top: Int) = TextView(this).apply {
      text = s
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
      if (bold) typeface = Typeface.DEFAULT_BOLD
      setLineSpacing(0f, 1.25f)
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }
    }
    root.addView(text("Good morning", 16f, true, 0))
    root.addView(text("Three cards and the alarm stops", 30f, true, 8))
    root.addView(text("Recalling something first thing wakes the mind up faster than a snooze ever does.", 17f, false, 16))
    root.addView(Button(this).apply {
      text = "Answer three cards"
      isAllCaps = false
      setTextColor(Color.parseColor("#171B3D"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      typeface = Typeface.DEFAULT_BOLD
      background = GradientDrawable().apply {
        cornerRadius = dp(28).toFloat()
        setColor(Color.parseColor("#FF8A1F"))
      }
      stateListAnimator = null
      setPadding(dp(20), dp(16), dp(20), dp(16))
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(36) }
      setOnClickListener { openApp() }
    })
    setContentView(root)
  }

  private fun openApp() {
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("targetupsc://wake")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
      packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }
    finish()
  }

  @Deprecated("The alarm keeps ringing; back just leaves this screen")
  override fun onBackPressed() {
    finish()
  }
}
