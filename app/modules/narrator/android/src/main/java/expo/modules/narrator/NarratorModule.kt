package expo.modules.narrator

import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the player screen calls. The service owns the queue and the place in it, so it needs no JavaScript to carry on. */
class NarratorModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Narrator")
    Events("change")

    OnStartObserving {
      NarratorService.listener = { sendEvent("change", bundle()) }
    }
    OnStopObserving {
      NarratorService.listener = null
    }

    OnDestroy {
      NarratorService.listener = null
    }

    // { rate, unit, line, units: [{ id, title, parts: [{ title, at }], lines: [[say, gapMs], ...] }] }
    Function("start") { json: String ->
      NarratorService.start(context, json)
    }
    // More units for the end of the queue, in the same shape: { units: [...] }.
    Function("append") { json: String ->
      NarratorService.append(json)
    }
    // play | pause | next | prev | stop
    Function("command") { name: String ->
      NarratorService.command(name)
    }
    Function("seek") { line: Int ->
      NarratorService.seek(line)
    }
    Function("setRate") { rate: Double ->
      NarratorService.setRate(rate.toFloat())
    }
    Function("state") {
      bundle()
    }
    // The place is also kept on disk, for when Android ends the app while its screen is off.
    Function("lastPlace") {
      NarratorService.lastPlace(context)
    }
    Function("openVoiceSettings") {
      try {
        context.startActivity(Intent("com.android.settings.TTS_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (e: Exception) {
        context.startActivity(Intent(android.provider.Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }
  }

  private fun bundle(): Bundle = NarratorService.now.let { s ->
    Bundle().apply {
      putString("status", s.status)
      putString("unit", s.unit)
      putInt("line", s.line)
      putString("error", s.error)
    }
  }
}
