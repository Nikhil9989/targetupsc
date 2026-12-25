package expo.modules.narrator

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.MediaPlayer
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import org.json.JSONObject
import java.io.File
import java.util.Locale

/**
 * Reads a list of units aloud. The phone's voice engine writes each line to a small sound file a few lines ahead,
 * and this service plays the files itself. That gives a true pause and speed control, and keeps the sound coming
 * from this app's own media service, which Android 17 requires for playback with the screen off.
 *
 * Everything runs on the main thread; engine callbacks are posted to it. The service starts only from a tap in the
 * open app, and stays in the foreground for a while after a pause so the earphone button can resume it.
 */
class NarratorService : Service() {
  class Line(val say: String, val gap: Long)
  class Part(val title: String, val at: Int)
  class UnitScript(val id: String, val title: String, val parts: List<Part>, val lines: List<Line>)

  /** status: idle | loading | playing | paused | done. error: voice (no usable voice on the phone) | sound. */
  data class State(val status: String = "idle", val unit: String? = null, val line: Int = 0, val error: String? = null)

  private val main = Handler(Looper.getMainLooper())
  private var units: List<UnitScript> = emptyList()
  private var u = 0
  private var l = 0
  private var rate = 1f
  private var wantPlay = false
  private var done = false
  private var error: String? = null
  private var shownCard = ""

  private var tts: TextToSpeech? = null
  private var ttsReady = false
  /** Bumped when the queue changes, so a late callback for an old line is ignored. */
  private var gen = 0
  private enum class Made { WAITING, READY, FAILED }
  private val made = HashMap<String, Made>()
  private var failures = 0

  private var player: MediaPlayer? = null
  /** The line whose sound has finished, while its closing pause runs. */
  private var inGap = false
  private lateinit var session: MediaSession
  private lateinit var audio: AudioManager
  private lateinit var wake: PowerManager.WakeLock
  private var focus: AudioFocusRequest? = null
  private var hasFocus = false
  private var resumeOnFocus = false
  private val dir by lazy { File(cacheDir, "narrator") }

  private val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
  private val step = Runnable { inGap = false; advance() }
  private val giveUp = Runnable { stopSelf() }
  /** An engine that never answers must not leave the player loading for ever. */
  private val stuck = Runnable { fail("voice") }

  /** Earphones pulled out: stop talking to the whole bus. */
  private val noisy = object : BroadcastReceiver() {
    override fun onReceive(c: Context?, i: Intent?) = pause()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    wake = (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "targetupsc:narrator").apply { setReferenceCounted(false) }
    session = MediaSession(this, "listen").apply {
      setCallback(object : MediaSession.Callback() {
        override fun onPlay() = play()
        override fun onPause() = pause()
        override fun onStop() = stopSelf()
        override fun onSkipToNext() = part(1)
        override fun onSkipToPrevious() = part(-1)
      }, main)
      isActive = true
    }
    val filter = IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(noisy, filter, Context.RECEIVER_NOT_EXPORTED) else registerReceiver(noisy, filter)
    dir.deleteRecursively()
    dir.mkdirs()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Android wants the notification within seconds of the start, whatever happens next.
    foreground()
    when (intent?.action) {
      LOAD -> pending?.let { pending = null; load(it) } ?: if (units.isEmpty()) stopSelf() else Unit
      TOGGLE -> if (wantPlay) pause() else play()
      NEXT -> part(1)
      PREV -> part(-1)
      else -> if (units.isEmpty()) stopSelf()
    }
    return START_NOT_STICKY
  }

  /** Swiped away from recents while paused: nothing left to keep. While reading, it carries on. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    if (!wantPlay) stopSelf()
  }

  override fun onDestroy() {
    main.removeCallbacksAndMessages(null)
    drop()
    tts?.shutdown()
    tts = null
    unfocus()
    try {
      unregisterReceiver(noisy)
    } catch (e: Exception) {
    }
    session.isActive = false
    session.release()
    if (wake.isHeld) wake.release()
    dir.deleteRecursively()
    instance = null
    if (now.status != "done") now = now.copy(status = "idle", error = error)
    listener?.invoke()
    super.onDestroy()
  }

  // Queue

  private fun parse(o: JSONObject): List<UnitScript> {
    val us = o.getJSONArray("units")
    return (0 until us.length()).map { i ->
      val x = us.getJSONObject(i)
      val ps = x.getJSONArray("parts")
      val ls = x.getJSONArray("lines")
      UnitScript(
        x.getString("id"), x.getString("title"),
        (0 until ps.length()).map { p -> ps.getJSONObject(p).let { Part(it.getString("title"), it.getInt("at")) } },
        (0 until ls.length()).map { n -> ls.getJSONArray(n).let { Line(it.getString(0), it.getLong(1)) } },
      )
    }.filter { it.lines.isNotEmpty() }
  }

  private fun load(json: String) {
    val o = JSONObject(json)
    units = parse(o)
    if (units.isEmpty()) return stopSelf()
    rate = o.optDouble("rate", 1.0).toFloat()
    error = null
    failures = 0
    go(units.indexOfFirst { it.id == o.optString("unit") }.coerceAtLeast(0), o.optInt("line", 0))
    play()
  }

  /** Move to a line. Lines already being written for the old place are dropped. */
  private fun go(unit: Int, line: Int) {
    drop()
    gen++
    made.clear()
    tts?.stop()
    dir.listFiles()?.forEach { it.delete() }
    done = false
    u = unit.coerceIn(0, units.size - 1)
    l = line.coerceIn(0, units[u].lines.size - 1)
    if (ttsReady) prepareAhead()
    if (wantPlay) speak()
    report()
  }

  private fun after(unit: Int, line: Int): Pair<Int, Int>? = when {
    line + 1 < units[unit].lines.size -> unit to line + 1
    unit + 1 < units.size -> unit + 1 to 0
    else -> null
  }

  private fun advance() {
    val n = after(u, l)
    file(u, l).delete()
    if (n == null) {
      done = true
      wantPlay = false
      report()
      return stopSelf()
    }
    u = n.first
    l = n.second
    prepareAhead()
    if (wantPlay) speak()
    report()
  }

  /** Next or previous part; previous goes to the start of this part first, unless it has only just begun. */
  private fun part(d: Int) {
    if (units.isEmpty()) return
    val ps = units[u].parts
    val i = ps.indexOfLast { it.at <= l }.coerceAtLeast(0)
    when {
      d > 0 && i + 1 < ps.size -> go(u, ps[i + 1].at)
      d > 0 && u + 1 < units.size -> go(u + 1, 0)
      d > 0 -> return
      l - (ps.getOrNull(i)?.at ?: 0) > 1 -> go(u, ps[i].at)
      i > 0 -> go(u, ps[i - 1].at)
      u > 0 -> go(u - 1, units[u - 1].parts.lastOrNull()?.at ?: 0)
      else -> go(u, 0)
    }
  }

  // Voice: lines to files

  private fun key(unit: Int, line: Int) = "$gen-$unit-$line"
  private fun file(unit: Int, line: Int) = File(dir, key(unit, line) + ".wav")

  private fun startVoice() {
    if (tts != null) return
    main.postDelayed(stuck, 20_000)
    tts = TextToSpeech(this) { status -> main.post { voiceUp(status) } }
  }

  private fun voiceUp(status: Int) {
    val t = tts ?: return
    if (status != TextToSpeech.SUCCESS) return fail("voice")
    // Indian English first: it knows lakh, crore and Indian names.
    val ok = listOf(Locale("en", "IN"), Locale.UK, Locale.US).any { t.setLanguage(it) >= TextToSpeech.LANG_AVAILABLE }
    if (!ok) return fail("voice")
    t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      override fun onStart(id: String) {}
      override fun onDone(id: String) { main.post { written(id, true) } }
      @Deprecated("Deprecated in Java")
      override fun onError(id: String) { main.post { written(id, false) } }
      override fun onError(id: String, code: Int) { main.post { written(id, false) } }
    })
    ttsReady = true
    prepareAhead()
  }

  /** Keep this line and the next few written. */
  private fun prepareAhead() {
    val t = tts ?: return
    if (!ttsReady || units.isEmpty()) return
    var at: Pair<Int, Int>? = u to l
    repeat(AHEAD) {
      val (a, b) = at ?: return
      val k = key(a, b)
      if (made[k] == null) {
        made[k] = Made.WAITING
        if (t.synthesizeToFile(units[a].lines[b].say, Bundle(), file(a, b), k) != TextToSpeech.SUCCESS) main.post { written(k, false) }
      }
      at = after(a, b)
    }
  }

  private fun written(id: String, ok: Boolean) {
    if (made[id] != Made.WAITING) return // from before a skip
    made[id] = if (ok) Made.READY else Made.FAILED
    failures = if (ok) 0 else failures + 1
    if (failures >= 3) return fail("voice")
    if (id == key(u, l) && wantPlay && player == null && !inGap) speak()
  }

  // Sound

  private fun speak() {
    main.removeCallbacks(stuck)
    if (units.isEmpty() || inGap) return
    wake.acquire(10 * 60_000L)
    when (made[key(u, l)]) {
      Made.READY -> sound()
      Made.FAILED -> advance()
      else -> {
        startVoice()
        main.removeCallbacks(stuck)
        main.postDelayed(stuck, 20_000)
      }
    }
  }

  private fun sound() {
    player?.let {
      it.start()
      speed(it)
      return report()
    }
    try {
      val m = MediaPlayer()
      player = m
      m.setAudioAttributes(attrs)
      m.setDataSource(file(u, l).path)
      m.setOnCompletionListener { ended(it) }
      m.setOnErrorListener { p, _, _ -> ended(p); true }
      m.prepare()
      m.start()
      speed(m)
      report()
    } catch (e: Exception) {
      // An empty or broken file: go on to the next line, but not for ever.
      player?.release()
      player = null
      failures++
      if (failures >= 3) fail("sound") else main.post { if (wantPlay && player == null && !inGap) advance() }
    }
  }

  private fun ended(m: MediaPlayer) {
    if (m !== player) return
    m.release()
    player = null
    inGap = true
    main.postDelayed(step, units[u].lines[l].gap)
  }

  /** Setting a speed also starts a paused player, so only ever while playing. */
  private fun speed(m: MediaPlayer) {
    try {
      m.playbackParams = m.playbackParams.setSpeed(rate)
    } catch (e: Exception) {
    }
  }

  private fun drop() {
    main.removeCallbacks(step)
    main.removeCallbacks(stuck)
    inGap = false
    player?.release()
    player = null
  }

  private fun play() {
    if (units.isEmpty()) return
    main.removeCallbacks(giveUp)
    resumeOnFocus = false
    if (!hasFocus && !takeFocus()) {
      // In a call, say. Stay paused; the play button tries again.
      wantPlay = false
      return report()
    }
    wantPlay = true
    error = null
    if (inGap) main.post(step) else speak()
    report()
  }

  private fun pause(keepFocus: Boolean = false) {
    if (!wantPlay) return
    wantPlay = false
    main.removeCallbacks(stuck)
    if (inGap) main.removeCallbacks(step)
    try {
      player?.pause()
    } catch (e: Exception) {
    }
    if (!keepFocus) unfocus()
    if (wake.isHeld) wake.release()
    main.removeCallbacks(giveUp)
    main.postDelayed(giveUp, IDLE_MS)
    report()
  }

  private fun fail(why: String) {
    error = why
    wantPlay = false
    report()
    stopSelf()
  }

  // Sharing the speaker

  private val onFocus = AudioManager.OnAudioFocusChangeListener { c ->
    when (c) {
      AudioManager.AUDIOFOCUS_GAIN -> if (resumeOnFocus) play()
      // A call or a navigation prompt: wait, then carry on. Speech is paused, never talked over.
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT, AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> if (wantPlay) {
        pause(keepFocus = true)
        resumeOnFocus = true
      }
      AudioManager.AUDIOFOCUS_LOSS -> {
        resumeOnFocus = false
        pause()
        unfocus()
      }
    }
  }

  private fun takeFocus(): Boolean {
    val r = if (Build.VERSION.SDK_INT >= 26) {
      val f = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attrs).setWillPauseWhenDucked(true).setOnAudioFocusChangeListener(onFocus, main).build()
      focus = f
      audio.requestAudioFocus(f)
    } else {
      @Suppress("DEPRECATION")
      audio.requestAudioFocus(onFocus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
    }
    hasFocus = r == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    return hasFocus
  }

  private fun unfocus() {
    hasFocus = false
    if (Build.VERSION.SDK_INT >= 26) focus?.let { audio.abandonAudioFocusRequest(it) }
    else @Suppress("DEPRECATION") audio.abandonAudioFocus(onFocus)
  }

  // Telling the app, the lock screen and the notification

  private fun report() {
    val x = units.getOrNull(u) ?: return
    val status = when {
      done -> "done"
      !wantPlay -> "paused"
      player == null && !inGap -> "loading"
      else -> "playing"
    }
    val s = State(status, x.id, l, error)
    if (s == now) return
    val samePlace = now.unit == s.unit && now.line == s.line
    now = s
    if (!samePlace) prefs(this).edit().putString("unit", x.id).putInt("line", l).apply()
    session.setPlaybackState(
      PlaybackState.Builder()
        .setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE or PlaybackState.ACTION_STOP or PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS)
        .setState(if (wantPlay) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, rate)
        .build()
    )
    session.setMetadata(
      MediaMetadata.Builder()
        .putString(MediaMetadata.METADATA_KEY_TITLE, x.title)
        .putString(MediaMetadata.METADATA_KEY_ARTIST, partTitle())
        .build()
    )
    // Once per part, not once per sentence.
    val card = "${x.id} ${partTitle()} $wantPlay"
    if (card != shownCard) {
      shownCard = card
      (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(ID, notification())
    }
    listener?.invoke()
  }

  private fun partTitle() = units.getOrNull(u)?.parts?.lastOrNull { it.at <= l }?.title ?: ""

  private fun foreground() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= 26) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "Listen mode", NotificationManager.IMPORTANCE_LOW).apply { description = "Play and pause a unit being read aloud" })
    }
    val n = notification()
    if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) else startForeground(ID, n)
  }

  private fun notification(): Notification {
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CHANNEL) else @Suppress("DEPRECATION") Notification.Builder(this)
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 7400, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    return b.setSmallIcon(android.R.drawable.ic_media_play)
      .setContentTitle(units.getOrNull(u)?.title ?: "Listen")
      .setContentText(partTitle())
      .setContentIntent(open)
      .setOngoing(wantPlay)
      .setShowWhen(false)
      .setCategory(Notification.CATEGORY_TRANSPORT)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .addAction(action(android.R.drawable.ic_media_previous, "Previous part", PREV))
      .addAction(if (wantPlay) action(android.R.drawable.ic_media_pause, "Pause", TOGGLE) else action(android.R.drawable.ic_media_play, "Play", TOGGLE))
      .addAction(action(android.R.drawable.ic_media_next, "Next part", NEXT))
      .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0, 1, 2))
      .build()
  }

  private fun action(icon: Int, label: String, what: String): Notification.Action {
    val i = Intent(this, NarratorService::class.java).setAction(what)
    val f = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val p = if (Build.VERSION.SDK_INT >= 26) PendingIntent.getForegroundService(this, what.hashCode(), i, f) else PendingIntent.getService(this, what.hashCode(), i, f)
    return Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this, icon), label, p).build()
  }

  companion object {
    private const val CHANNEL = "listen"
    private const val ID = 7401
    private const val LOAD = "load"
    private const val TOGGLE = "toggle"
    private const val NEXT = "next"
    private const val PREV = "prev"
    private const val AHEAD = 4
    private const val IDLE_MS = 10 * 60_000L

    @Volatile private var instance: NarratorService? = null
    @Volatile private var pending: String? = null
    @Volatile var now = State()
      private set
    @Volatile var listener: (() -> Unit)? = null

    private val ui = Handler(Looper.getMainLooper())
    private fun prefs(c: Context) = c.getSharedPreferences("narrator", Context.MODE_PRIVATE)

    fun start(c: Context, json: String) {
      pending = json
      val i = Intent(c, NarratorService::class.java).setAction(LOAD)
      if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i)
    }

    fun append(json: String) {
      ui.post {
        val s = instance ?: return@post
        val have = s.units.map { it.id }.toSet()
        s.units = s.units + s.parse(JSONObject(json)).filter { it.id !in have }
      }
    }

    fun command(name: String) {
      ui.post {
        val s = instance ?: return@post
        when (name) {
          "play" -> s.play()
          "pause" -> s.pause()
          "next" -> s.part(1)
          "prev" -> s.part(-1)
          "stop" -> s.stopSelf()
        }
      }
    }

    fun seek(line: Int) {
      ui.post { instance?.let { if (it.units.isNotEmpty()) it.go(it.u, line) } }
    }

    fun setRate(r: Float) {
      ui.post {
        val s = instance ?: return@post
        s.rate = r
        s.player?.let { if (s.wantPlay) s.speed(it) }
      }
    }

    fun lastPlace(c: Context): Bundle? {
      val p = prefs(c)
      val unit = p.getString("unit", null) ?: return null
      return Bundle().apply {
        putString("unit", unit)
        putInt("line", p.getInt("line", 0))
      }
    }
  }
}
