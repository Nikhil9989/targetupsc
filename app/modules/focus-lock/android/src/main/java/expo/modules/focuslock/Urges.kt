package expo.modules.focuslock

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * The urge log: every time a locked app is opened, its name and the time are kept here until the app reads
 * them (self-monitoring). Repeats of the same app within ten seconds count once.
 */
object Urges {
  private const val KEY = "urges"
  private const val MAX = 1000
  private var lastPkg = ""
  private var lastAt = 0L

  @Synchronized
  fun record(context: Context, pkg: String, lock: String) {
    val now = System.currentTimeMillis()
    if (pkg == lastPkg && now - lastAt < 10_000) return
    lastPkg = pkg
    lastAt = now
    val label = try {
      val pm = context.packageManager
      pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
    } catch (e: Exception) {
      pkg
    }
    val prefs = context.getSharedPreferences(Policy.PREFS, Context.MODE_PRIVATE)
    val arr = try {
      JSONArray(prefs.getString(KEY, "[]"))
    } catch (e: Exception) {
      JSONArray()
    }
    arr.put(JSONObject().put("t", now).put("p", pkg).put("a", label).put("l", lock))
    val out = if (arr.length() > MAX) JSONArray().also { for (i in arr.length() - MAX until arr.length()) it.put(arr.get(i)) } else arr
    prefs.edit().putString(KEY, out.toString()).apply()
  }

  /** Hands over everything recorded so far and clears it. */
  @Synchronized
  fun drain(context: Context): String {
    val prefs = context.getSharedPreferences(Policy.PREFS, Context.MODE_PRIVATE)
    val raw = prefs.getString(KEY, "[]") ?: "[]"
    prefs.edit().putString(KEY, "[]").apply()
    return raw
  }
}
