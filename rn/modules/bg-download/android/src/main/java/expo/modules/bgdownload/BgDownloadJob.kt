package expo.modules.bgdownload

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.util.Log
import androidx.annotation.RequiresApi

/**
 * Da Android 14: "trasferimento di dati avviato dall'utente" al posto del servizio in primo piano. Le immagini le scarica
 * sempre l'app (src/offline.ts); finché questo lavoro è attivo Android non la sospende e mostra la notifica. Se manca la
 * rete Android ferma il lavoro e lo riavvia quando torna: l'app riprende dall'immagine a cui era. Se invece Android ha
 * chiuso l'app, il lavoro riparte senza niente da fare e finisce subito: si riprende alla prossima apertura (OFF.run).
 */
@RequiresApi(34)
class BgDownloadJob : JobService() {
  private var params: JobParameters? = null
  private var wifi: WifiManager.WifiLock? = null

  companion object {
    private const val JOB = 4272
    @Volatile private var active = false
    private var live: BgDownloadJob? = null
    private var title = ""
    private var text = ""
    private var done = 0
    private var total = 0

    private fun scheduler(ctx: Context) = ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler

    /** Va chiamata con l'app visibile (Android rifiuta gli altri casi). bytes = peso stimato, 0 se non si sa. */
    fun begin(ctx: Context, title: String, text: String, bytes: Long): Boolean {
      this.title = title
      this.text = text
      done = 0
      total = 0
      val net = NetworkRequest.Builder()
        .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
        .addCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        .build()
      val b = JobInfo.Builder(JOB, ComponentName(ctx, BgDownloadJob::class.java))
        .setUserInitiated(true)
        .setRequiredNetwork(net)
        .setBackoffCriteria(JobInfo.MIN_BACKOFF_MILLIS, JobInfo.BACKOFF_POLICY_LINEAR)
      if (bytes > 0) b.setEstimatedNetworkBytes(bytes, JobInfo.NETWORK_BYTES_UNKNOWN.toLong())
      active = true
      val ok = scheduler(ctx).schedule(b.build()) == JobScheduler.RESULT_SUCCESS
      if (!ok) active = false
      return ok
    }

    /** Senza lavoro attivo (rete assente) non si mostra niente: resterebbe una notifica ferma se Android chiudesse l'app. */
    fun progress(title: String, text: String, done: Int, total: Int) {
      this.title = title
      this.text = text
      this.done = done
      this.total = total
      live?.show()
    }

    fun end(ctx: Context) {
      active = false
      live?.finish()
      scheduler(ctx).cancel(JOB)
    }
  }

  private fun show() {
    val p = params ?: return
    try {
      setNotification(p, BgDownloadService.ID, BgDownloadService.build(this, title, text, done, total), JOB_END_NOTIFICATION_POLICY_REMOVE)
    } catch (e: Exception) {
      Log.w("DGBG", "notifica: " + e)
    }
  }

  private fun finish() {
    val p = params ?: return
    release()
    jobFinished(p, false)
  }

  private fun release() {
    params = null
    if (live === this) live = null
    try {
      if (wifi?.isHeld == true) wifi?.release()
    } catch (e: Exception) {}
    wifi = null
  }

  override fun onStartJob(p: JobParameters): Boolean {
    if (!active) return false
    params = p
    live = this
    show()
    // Wi-Fi acceso anche a schermo spento, come nel servizio (il processore lo tiene sveglio Android)
    try {
      val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
      @Suppress("DEPRECATION")
      wifi = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "DigitalGate:download").also {
        it.setReferenceCounted(false)
        it.acquire()
      }
    } catch (e: Exception) {}
    Log.i("DGBG", "lavoro avviato")
    return true
  }

  override fun onStopJob(p: JobParameters): Boolean {
    Log.i("DGBG", "lavoro fermato da Android, motivo " + p.stopReason)
    release()
    return active // con lo scaricamento ancora in corso Android lo riavvia
  }

  override fun onDestroy() {
    release()
    super.onDestroy()
  }
}
