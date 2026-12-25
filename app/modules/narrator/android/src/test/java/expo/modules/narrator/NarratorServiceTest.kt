package expo.modules.narrator

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Looper
import android.speech.tts.TextToSpeech
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ServiceController
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowMediaPlayer
import org.robolectric.shadows.ShadowTextToSpeech
import java.time.Duration
import java.util.Locale

/** The reading itself, on a simulated Android: every sound lasts a second, every pause between lines half of one. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], manifest = Config.NONE)
class NarratorServiceTest {
  private val app: Context get() = RuntimeEnvironment.getApplication()
  private lateinit var service: ServiceController<NarratorService>
  private val now get() = NarratorService.now

  @Before
  fun up() {
    ShadowTextToSpeech.addLanguageAvailability(Locale("en", "IN"))
    ShadowMediaPlayer.setMediaInfoProvider { ShadowMediaPlayer.MediaInfo(1000, 0) }
  }

  @After
  fun down() {
    if (::service.isInitialized) service.destroy()
  }

  private fun unit(id: String, lines: Int, vararg parts: Int) = JSONObject()
    .put("id", id).put("title", "Unit $id")
    .put("parts", JSONArray(parts.map { JSONObject().put("title", "Part at $it").put("at", it) }))
    .put("lines", JSONArray((0 until lines).map { JSONArray(listOf("$id line $it.", 500)) }))

  private fun queue(vararg us: JSONObject, unit: String = "a", line: Int = 0) =
    JSONObject().put("rate", 1.0).put("unit", unit).put("line", line).put("units", JSONArray(us.toList())).toString()

  /** Start as the app does, then let the voice engine come up. */
  private fun start(json: String, voice: Int = TextToSpeech.SUCCESS) {
    NarratorService.start(app, json)
    val i: Intent = shadowOf(RuntimeEnvironment.getApplication()).nextStartedService
    service = Robolectric.buildService(NarratorService::class.java, i).create().startCommand(0, 1)
    val tts = shadowOf(ShadowTextToSpeech.getLastTextToSpeechInstance())
    tts.simulateSynthesizeToFileResult(voice)
    tts.onInitListener.onInit(TextToSpeech.SUCCESS)
    pass(0)
  }

  private fun pass(ms: Long) = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms))

  private fun at(status: String, unit: String, line: Int) = assertEquals(listOf(status, unit, line), listOf(now.status, now.unit, now.line))

  @Test
  fun readsLineByLineThenTheNextUnitThenStops() {
    start(queue(unit("a", 2, 0), unit("b", 1, 0)))
    at("playing", "a", 0)
    pass(1600)
    at("playing", "a", 1)
    pass(1500)
    at("playing", "b", 0)
    pass(1600)
    at("done", "b", 0)
    assertTrue(shadowOf(service.get()).isStoppedBySelf)
  }

  @Test
  fun runsAsAForegroundServiceAndKeepsThePlaceOnDisk() {
    start(queue(unit("a", 5, 0), line = 3))
    at("playing", "a", 3)
    assertTrue(shadowOf(service.get()).lastForegroundNotification != null)
    pass(1600)
    assertEquals(4, NarratorService.lastPlace(app)!!.getInt("line"))
  }

  @Test
  fun pauseHoldsTheLineAndPlayCarriesOn() {
    start(queue(unit("a", 3, 0)))
    pass(300)
    NarratorService.command("pause")
    pass(60_000)
    at("paused", "a", 0)
    NarratorService.command("play")
    pass(100)
    at("playing", "a", 0)
    pass(1300)
    at("playing", "a", 1)
  }

  @Test
  fun pausedInTheGapBetweenLinesStillCarriesOn() {
    start(queue(unit("a", 3, 0)))
    pass(1200)
    NarratorService.command("pause")
    pass(5_000)
    at("paused", "a", 0)
    NarratorService.command("play")
    pass(10)
    at("playing", "a", 1)
  }

  @Test
  fun skipsByLineAndByPart() {
    start(queue(unit("a", 9, 0, 3, 6), unit("b", 2, 0)))
    NarratorService.seek(4)
    pass(10)
    at("playing", "a", 4)
    NarratorService.command("next")
    pass(10)
    at("playing", "a", 6)
    NarratorService.command("prev")
    pass(10)
    at("playing", "a", 3)
    NarratorService.seek(8)
    NarratorService.command("next")
    pass(10)
    at("playing", "b", 0)
    NarratorService.command("prev")
    pass(10)
    at("playing", "a", 6)
  }

  @Test
  fun unitsAddedLaterArePlayedOnce() {
    start(queue(unit("a", 1, 0)))
    NarratorService.append(JSONObject().put("units", JSONArray(listOf(unit("a", 1, 0), unit("b", 2, 0)))).toString())
    pass(1600)
    at("playing", "b", 0)
  }

  @Test
  fun aCallPausesAndTheEndOfItResumes() {
    start(queue(unit("a", 3, 0)))
    val audio = shadowOf(app.getSystemService(Context.AUDIO_SERVICE) as AudioManager)
    val f = audio.lastAudioFocusRequest.audioFocusRequest.onAudioFocusChangeListenerForTest()
    f.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT)
    pass(30_000)
    at("paused", "a", 0)
    f.onAudioFocusChange(AudioManager.AUDIOFOCUS_GAIN)
    pass(10)
    at("playing", "a", 0)
  }

  @Test
  fun leftPausedItEndsItself() {
    start(queue(unit("a", 3, 0)))
    NarratorService.command("pause")
    pass(11 * 60_000L)
    assertTrue(shadowOf(service.get()).isStoppedBySelf)
  }

  @Test
  fun aVoiceThatCannotSpeakIsReportedNotLoopedOn() {
    start(queue(unit("a", 9, 0)), voice = TextToSpeech.ERROR)
    pass(100)
    assertEquals("voice", now.error)
    service.destroy()
    assertEquals("idle", now.status)
    assertEquals("voice", now.error)
    assertTrue(shadowOf(service.get()).isStoppedBySelf)
  }

  @Test
  fun nothingIsLeftToPlayAfterStop() {
    start(queue(unit("a", 3, 0)))
    service.destroy()
    assertEquals("idle", now.status)
    assertNull(now.error)
  }

  private fun android.media.AudioFocusRequest.onAudioFocusChangeListenerForTest() =
    javaClass.getDeclaredMethod("getOnAudioFocusChangeListener").invoke(this) as AudioManager.OnAudioFocusChangeListener
}
