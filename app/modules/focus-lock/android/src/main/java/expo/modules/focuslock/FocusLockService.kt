package expo.modules.focuslock

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent

/**
 * Watches which app comes to the front. During a lock window, any app that is not always allowed and not on
 * the person's allowlist is covered by the lock screen (BlockActivity). It reads only the package name of the
 * window that opened, never the screen's content.
 */
class FocusLockService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private var lastPkg: String? = null
  private var always: Set<String> = emptySet()
  private var alwaysAt = 0L
  private var lastBlockAt = 0L

  /** A lock can start while an app is already open; check the front app every 15 seconds too. */
  private val tick = object : Runnable {
    override fun run() {
      lastPkg?.let { check(it) }
      handler.postDelayed(this, 15_000)
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    running = true
    handler.removeCallbacks(tick)
    handler.postDelayed(tick, 15_000)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null || event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val pkg = event.packageName?.toString() ?: return
    lastPkg = pkg
    check(pkg)
  }

  private fun refreshAlways(now: Long) {
    // Installed apps change rarely; refresh the always-open set every ten minutes.
    if (now - alwaysAt > 600_000) {
      always = Policy.alwaysAllowed(this)
      alwaysAt = now
    }
  }

  private fun allowed(pkg: String, policy: Policy): Boolean = pkg in always || pkg in policy.allow

  private fun check(pkg: String) {
    val policy = Policy.load(this)
    val now = System.currentTimeMillis()
    refreshAlways(now)
    val w = policy.active(now)
    val extras: Intent.() -> Unit
    val lockName: String
    if (w != null && !allowed(pkg, policy)) {
      lockName = w.label
      extras = { putExtra("id", w.id) }
    } else if (policy.leisureLocked(pkg, now) && pkg !in always) {
      lockName = "Earned leisure"
      extras = { putExtra("id", "leisure") }
    } else return
    // The lock screen is already coming up: don't stack it.
    if (now - lastBlockAt < 800) return
    lastBlockAt = now
    Urges.record(this, pkg, lockName)
    val i = Intent(this, BlockActivity::class.java)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NO_ANIMATION)
      .putExtra("blocked", pkg)
    i.extras()
    try {
      startActivity(i)
    } catch (e: Exception) {
      // If the system refuses to show it, at least leave the app.
      performGlobalAction(GLOBAL_ACTION_HOME)
    }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    running = false
    handler.removeCallbacks(tick)
    super.onDestroy()
  }

  companion object {
    @Volatile
    var running = false
  }
}
