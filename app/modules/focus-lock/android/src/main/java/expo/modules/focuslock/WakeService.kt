package expo.modules.focuslock

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator

/**
 * Rings the wake-up alarm until the app says three cards are done (or 30 minutes pass, as a safety stop).
 * A foreground service, so the sound keeps going while the cards are open in the app.
 */
class WakeService : Service() {
  private var player: MediaPlayer? = null
  private var vibrator: Vibrator? = null
  private val handler = Handler(Looper.getMainLooper())

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == STOP) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (ringing) return START_STICKY
    ringing = true
    val n = notification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    else startForeground(ID, n)
    ring()
    // Try to bring the wake screen up straight away; the full-screen notification does it otherwise.
    try {
      startActivity(Intent(this, WakeActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
    }
    handler.postDelayed({ stopSelf() }, 30 * 60_000L)
    return START_STICKY
  }

  private fun notification(): Notification {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val ch = NotificationChannel(CHANNEL, "Wake-up alarm", NotificationManager.IMPORTANCE_HIGH)
      ch.setSound(null, null)
      ch.description = "Rings at your wake time until three revision cards are done"
      nm.createNotificationChannel(ch)
    }
    val open = PendingIntent.getActivity(
      this, 7303, Intent(this, WakeActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val b = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL) else Notification.Builder(this)
    return b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Good morning. Three cards to stop the alarm")
      .setContentText("Open UPSC Prepare and answer three revision cards.")
      .setCategory(Notification.CATEGORY_ALARM)
      .setOngoing(true)
      .setContentIntent(open)
      .setFullScreenIntent(open, true)
      .build()
  }

  private fun ring() {
    try {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      player = MediaPlayer().apply {
        setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
        setDataSource(this@WakeService, uri)
        isLooping = true
        prepare()
        start()
      }
    } catch (e: Exception) {
    }
    try {
      @Suppress("DEPRECATION")
      vibrator = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      val pattern = longArrayOf(0, 800, 600)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) vibrator?.vibrate(VibrationEffect.createWaveform(pattern, 0))
      else vibrator?.vibrate(pattern, 0)
    } catch (e: Exception) {
    }
  }

  override fun onDestroy() {
    ringing = false
    handler.removeCallbacksAndMessages(null)
    try {
      player?.stop()
      player?.release()
    } catch (e: Exception) {
    }
    player = null
    try {
      vibrator?.cancel()
    } catch (e: Exception) {
    }
    super.onDestroy()
  }

  companion object {
    private const val CHANNEL = "wake-alarm"
    private const val ID = 7304
    private const val STOP = "stop"

    @Volatile
    var ringing = false

    fun start(c: Context) {
      val i = Intent(c, WakeService::class.java)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i) else c.startService(i)
    }

    fun stop(c: Context) {
      c.stopService(Intent(c, WakeService::class.java))
    }
  }
}
