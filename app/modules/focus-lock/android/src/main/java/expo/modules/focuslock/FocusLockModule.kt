package expo.modules.focuslock

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the app's Focus lock screen calls: set the schedule, check the service is on, list apps to allow. */
class FocusLockModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun serviceEnabled(): Boolean {
    val me = ComponentName(context, FocusLockService::class.java)
    val list = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
    return list.split(':').any { ComponentName.unflattenFromString(it) == me }
  }

  override fun definition() = ModuleDefinition {
    Name("FocusLock")

    Function("isEnabled") {
      serviceEnabled()
    }

    Function("setPolicy") { json: String ->
      Policy.save(context, json)
    }

    Function("openAccessibilitySettings") {
      context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    // Android 13+ asks sideloaded apps to "Allow restricted settings" here before the service can be switched on.
    Function("openAppInfo") {
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
    }

    Function("alwaysAllowed") {
      Policy.alwaysAllowed(context).toList()
    }

    // Urge log: every locked app that was opened since the last call, then cleared.
    Function("drainUrges") {
      Urges.drain(context)
    }

    // Wake-up proof.
    Function("setWakeAlarm") { on: Boolean, hour: Int, minute: Int ->
      WakeAlarm.set(context, on, hour, minute)
    }
    Function("stopWakeAlarm") {
      WakeService.stop(context)
    }
    Function("isRinging") {
      WakeService.ringing
    }
    Function("canFullScreen") {
      if (Build.VERSION.SDK_INT >= 34) {
        (context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).canUseFullScreenIntent()
      } else true
    }
    Function("openFullScreenSettings") {
      val i = if (Build.VERSION.SDK_INT >= 34) Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + context.packageName))
        else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))
      context.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    AsyncFunction("listApps") {
      val pm = context.packageManager
      val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      pm.queryIntentActivities(launcher, 0)
        .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
        .filter { it.first != context.packageName }
        .distinctBy { it.first }
        .sortedBy { it.second.lowercase() }
        .map { mapOf("pkg" to it.first, "label" to it.second) }
    }
  }
}
