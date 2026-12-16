package expo.modules.focuslock

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar
import java.util.TimeZone

/**
 * Wake-up proof: an alarm at the wake time that keeps ringing until three revision cards are answered in the
 * app. Scheduled with setAlarmClock, so it fires on time even in battery saver, and re-arms itself for the
 * next day when it rings and after a restart, so it works even if the app isn't opened.
 */
object WakeAlarm {
  private const val ON = "wake_on"
  private const val HOUR = "wake_h"
  private const val MIN = "wake_m"
  const val ACTION = "expo.modules.focuslock.WAKE"

  private fun prefs(c: Context) = c.getSharedPreferences(Policy.PREFS, Context.MODE_PRIVATE)

  fun set(c: Context, on: Boolean, hour: Int, minute: Int) {
    prefs(c).edit().putBoolean(ON, on).putInt(HOUR, hour).putInt(MIN, minute).apply()
    if (on) arm(c) else cancel(c)
  }

  fun isOn(c: Context) = prefs(c).getBoolean(ON, false)

  /** The next time the wake time comes round, India time. */
  fun nextAt(c: Context, from: Long = System.currentTimeMillis()): Long {
    val cal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"))
    cal.timeInMillis = from
    cal.set(Calendar.HOUR_OF_DAY, prefs(c).getInt(HOUR, 5))
    cal.set(Calendar.MINUTE, prefs(c).getInt(MIN, 30))
    cal.set(Calendar.SECOND, 0)
    cal.set(Calendar.MILLISECOND, 0)
    if (cal.timeInMillis <= from + 1000) cal.add(Calendar.DAY_OF_YEAR, 1)
    return cal.timeInMillis
  }

  private fun fire(c: Context) = PendingIntent.getBroadcast(
    c, 7301, Intent(c, WakeReceiver::class.java).setAction(ACTION), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun show(c: Context) = PendingIntent.getActivity(
    c, 7302, Intent(c, WakeActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  fun arm(c: Context) {
    if (!isOn(c)) return
    val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val at = nextAt(c)
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire(c))
      } else {
        am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show(c)), fire(c))
      }
    } catch (e: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, fire(c))
    }
  }

  fun cancel(c: Context) {
    val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    am.cancel(fire(c))
  }
}

class WakeReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      WakeAlarm.ACTION -> {
        if (!WakeAlarm.isOn(context)) return
        WakeService.start(context)
        WakeAlarm.arm(context) // tomorrow
      }
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> WakeAlarm.arm(context)
    }
  }
}
