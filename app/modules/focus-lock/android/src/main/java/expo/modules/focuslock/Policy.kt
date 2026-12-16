package expo.modules.focuslock

import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.telecom.TelecomManager
import android.view.inputmethod.InputMethodManager
import org.json.JSONObject

/**
 * The lock schedule the app writes (as JSON) and the service reads. The app works out the windows from
 * the day plan, so the phone never needs the app running to know when to lock:
 *  { on, windows: [{ id, start, end, label, detail }], allow: [package], contacts: [{ name, phone }], unlockUntil,
 *    leisure: [package], leisureUntil, leisureLine, ifThen }
 * Leisure apps stay closed all day except in the leisure window earned by finishing the day's blocks.
 * Times are absolute milliseconds. A window the person has earned (task done) is simply left out.
 */
data class LockWindow(val id: String, val start: Long, val end: Long, val label: String, val detail: String)
data class Contact(val name: String, val phone: String)

class Policy(
  val on: Boolean,
  val windows: List<LockWindow>,
  val allow: Set<String>,
  val contacts: List<Contact>,
  val unlockUntil: Long,
  val leisure: Set<String> = emptySet(),
  val leisureUntil: Long = 0L,
  val leisureLine: String = "",
  val ifThen: String = "",
) {
  /** A leisure app outside its earned window, while the lock is on and no emergency unlock runs. */
  fun leisureLocked(pkg: String, now: Long): Boolean = on && now >= unlockUntil && pkg in leisure && now >= leisureUntil

  fun active(now: Long): LockWindow? =
    if (!on || now < unlockUntil) null else windows.firstOrNull { it.start <= now && now < it.end }

  fun next(now: Long): LockWindow? = if (!on) null else windows.filter { it.start > now }.minByOrNull { it.start }

  companion object {
    const val PREFS = "focus_lock"
    const val KEY = "policy"
    private var cachedRaw: String? = null
    private var cached: Policy = empty()

    fun empty() = Policy(false, emptyList(), emptySet(), emptyList(), 0L)

    fun save(context: Context, raw: String) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, raw).apply()
    }

    fun load(context: Context): Policy {
      val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return empty()
      if (raw == cachedRaw) return cached
      cached = try {
        parse(raw)
      } catch (e: Exception) {
        empty()
      }
      cachedRaw = raw
      return cached
    }

    fun parse(raw: String): Policy {
      val o = JSONObject(raw)
      val ws = o.optJSONArray("windows")
      val windows = mutableListOf<LockWindow>()
      if (ws != null) for (i in 0 until ws.length()) {
        val w = ws.getJSONObject(i)
        windows.add(LockWindow(w.optString("id"), w.optLong("start"), w.optLong("end"), w.optString("label"), w.optString("detail")))
      }
      val al = o.optJSONArray("allow")
      val allow = mutableSetOf<String>()
      if (al != null) for (i in 0 until al.length()) allow.add(al.getString(i))
      val cs = o.optJSONArray("contacts")
      val contacts = mutableListOf<Contact>()
      if (cs != null) for (i in 0 until cs.length()) {
        val c = cs.getJSONObject(i)
        val phone = c.optString("phone")
        if (phone.isNotBlank()) contacts.add(Contact(c.optString("name", phone), phone))
      }
      val le = o.optJSONArray("leisure")
      val leisure = mutableSetOf<String>()
      if (le != null) for (i in 0 until le.length()) leisure.add(le.getString(i))
      return Policy(
        o.optBoolean("on", false), windows, allow, contacts, o.optLong("unlockUntil", 0L),
        leisure, o.optLong("leisureUntil", 0L), o.optString("leisureLine", ""), o.optString("ifThen", ""),
      )
    }

    /**
     * Packages that always stay open: this app, the phone app and the in-call screen, the home screen,
     * the clock (alarms), the system UI (notifications, quick settings), keyboards and the emergency screens.
     * Settings and the package installer are not here on purpose: during a lock they would be a one-tap way out.
     */
    fun alwaysAllowed(context: Context): Set<String> {
      val out = mutableSetOf(
        context.packageName,
        "android",
        "com.android.systemui",
        "com.android.server.telecom",
        "com.android.phone",
        "com.android.emergency",
        "com.google.android.apps.safetyhub",
        "com.android.incallui",
        "com.google.android.dialer",
        "com.samsung.android.incallui",
        "com.samsung.android.dialer",
      )
      try {
        val tm = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
        tm?.defaultDialerPackage?.let { out.add(it) }
      } catch (e: Exception) {
      }
      try {
        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        context.packageManager.queryIntentActivities(home, 0).forEach { out.add(it.activityInfo.packageName) }
      } catch (e: Exception) {
      }
      // Alarms must ring, also at night.
      try {
        val alarms = Intent(android.provider.AlarmClock.ACTION_SHOW_ALARMS)
        context.packageManager.queryIntentActivities(alarms, 0).forEach { out.add(it.activityInfo.packageName) }
      } catch (e: Exception) {
      }
      out.addAll(listOf("com.google.android.deskclock", "com.android.deskclock", "com.sec.android.app.clockpackage", "com.oneplus.deskclock", "com.coloros.alarmclock"))
      try {
        val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.enabledInputMethodList?.forEach { out.add(it.packageName) }
      } catch (e: Exception) {
      }
      try {
        Settings.Secure.getString(context.contentResolver, "default_input_method")?.substringBefore('/')?.let { out.add(it) }
      } catch (e: Exception) {
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) out.add("com.android.permissioncontroller")
      return out
    }
  }
}
