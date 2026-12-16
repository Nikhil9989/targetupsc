package expo.modules.focuslock

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * The screen a locked app opens to. Built in plain Android views so it shows even when the app itself is
 * not running. It names the task and when the lock ends, and offers only the ways forward:
 * do the task in UPSC Prepare, make a call, or call an emergency contact. Back goes to the home screen.
 */
class BlockActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())
  private val ink = Color.parseColor("#171B3D")
  private val blue = Color.parseColor("#1B2A8C")
  private val saffron = Color.parseColor("#FF8A1F")
  private val mute = Color.parseColor("#5B6080")
  private val soft = Color.parseColor("#F4F5FA")

  private val isLeisure get() = intent?.getStringExtra("id") == "leisure"

  private fun over(): Boolean {
    val policy = Policy.load(this)
    val now = System.currentTimeMillis()
    return if (isLeisure) now < policy.unlockUntil || now < policy.leisureUntil || !policy.on else policy.active(now) == null
  }

  private val closeWhenOver = object : Runnable {
    override fun run() {
      if (over()) {
        finish()
        return
      }
      handler.postDelayed(this, 10_000)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    render()
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    render()
  }

  override fun onResume() {
    super.onResume()
    handler.removeCallbacks(closeWhenOver)
    handler.post(closeWhenOver)
  }

  override fun onPause() {
    handler.removeCallbacks(closeWhenOver)
    super.onPause()
  }

  @Deprecated("Back leaves to the home screen instead of the locked app")
  override fun onBackPressed() {
    goHome()
  }

  private fun goHome() {
    startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    finish()
  }

  private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

  private fun text(s: String, size: Float, color: Int = ink, bold: Boolean = false, top: Int = 0): TextView =
    TextView(this).apply {
      text = s
      setTextColor(color)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
      if (bold) typeface = Typeface.DEFAULT_BOLD
      setLineSpacing(0f, 1.25f)
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }
    }

  private fun button(label: String, fill: Int, fg: Int, top: Int = 12, onTap: () -> Unit): Button =
    Button(this).apply {
      text = label
      isAllCaps = false
      setTextColor(fg)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      typeface = Typeface.DEFAULT_BOLD
      background = GradientDrawable().apply {
        cornerRadius = dp(28).toFloat()
        setColor(fill)
      }
      stateListAnimator = null
      setPadding(dp(20), dp(14), dp(20), dp(14))
      layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(top) }
      setOnClickListener { onTap() }
    }

  private fun hhmm(ms: Long): String {
    val f = SimpleDateFormat("HH:mm", Locale.US)
    f.timeZone = TimeZone.getTimeZone("Asia/Kolkata")
    return f.format(Date(ms))
  }

  private fun render() {
    val policy = Policy.load(this)
    val now = System.currentTimeMillis()
    if (over()) {
      finish()
      return
    }
    val w = if (isLeisure) null else policy.active(now)
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(28), dp(56), dp(28), dp(32))
      setBackgroundColor(Color.WHITE)
    }
    val night = w != null && w.id.startsWith("bed")
    if (w == null) {
      root.addView(text("Earned, not given", 15f, saffron, bold = true))
      root.addView(text("Leisure opens later", 28f, ink, bold = true, top = 6))
      root.addView(text(policy.leisureLine.ifBlank { "Finish today’s blocks and it opens for a while, on your terms." }, 17f, ink, top = 20))
    } else {
      root.addView(text(if (night) "Phone is resting" else "Locked for focus", 15f, saffron, bold = true))
      root.addView(text(w.label, 28f, ink, bold = true, top = 6))
      if (w.detail.isNotBlank()) root.addView(text(w.detail, 16f, mute, top = 6))
      val opens = if (night) "Opens at ${hhmm(w.end)}. Sleep is when today’s learning settles."
        else "Opens at ${hhmm(w.end)}, or as soon as you finish this in UPSC Prepare."
      root.addView(text(opens, 17f, ink, top = 20))
    }
    if (policy.ifThen.isNotBlank()) {
      root.addView(text("Your plan for today", 15f, mute, bold = true, top = 24))
      root.addView(text(policy.ifThen, 17f, ink, top = 4))
    }

    root.addView(button(if (night) "Open UPSC Prepare" else "Do it now in UPSC Prepare", blue, Color.WHITE, top = 28) {
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("targetupsc://focus")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        startActivity(open)
      } catch (e: Exception) {
        packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
      }
      finish()
    })
    root.addView(button("Phone", soft, ink) {
      startActivity(Intent(Intent.ACTION_DIAL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    })

    if (policy.contacts.isNotEmpty()) {
      root.addView(text("Emergency contacts", 15f, mute, bold = true, top = 24))
      for (c in policy.contacts) {
        root.addView(button("Call ${c.name}", soft, ink, top = 8) {
          startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + c.phone)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        })
      }
    }
    root.addView(text("A real emergency? Open UPSC Prepare and use Emergency unlock. It asks for a reason and a one-minute wait.", 14f, mute, top = 24))
    root.addView(View(this).apply { layoutParams = LinearLayout.LayoutParams(1, dp(24)) })

    val scroll = ScrollView(this).apply {
      setBackgroundColor(Color.WHITE)
      isFillViewport = true
      addView(root)
    }
    root.gravity = Gravity.TOP
    setContentView(scroll)
  }
}
