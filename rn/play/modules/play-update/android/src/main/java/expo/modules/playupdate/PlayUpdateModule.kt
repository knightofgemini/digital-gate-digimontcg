package expo.modules.playupdate

import android.util.Log
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * "PlayUpdate" per src/UpdatePlay.tsx: aggiornamento "flessibile" del Play Store. La richiesta di aggiornare è la finestra di Google,
 * lo scaricamento lo fa il Play Store mentre si usa l'app, finish() riavvia l'app con la versione nuova.
 * Se l'app non viene dal Play Store (emulatore, APK installato a mano) check() risponde "" e non succede niente.
 */
class PlayUpdateModule : Module() {
  private var mgr: AppUpdateManager? = null
  private val listener = InstallStateUpdatedListener { s ->
    if (s.installStatus() == InstallStatus.DOWNLOADED) sendEvent("pronta")
  }

  private fun manager(): AppUpdateManager {
    mgr?.let { return it }
    val ctx = requireNotNull(appContext.reactContext) { "contesto non disponibile" }
    return AppUpdateManagerFactory.create(ctx.applicationContext).also {
      it.registerListener(listener)
      mgr = it
    }
  }

  override fun definition() = ModuleDefinition {
    Name("PlayUpdate")
    Events("pronta")

    // stato: "" niente, "nuova" da scaricare, "pronta" già scaricata; v = numero della versione nuova
    AsyncFunction("check") { promise: Promise ->
      try {
        manager().appUpdateInfo
          .addOnSuccessListener { i ->
            val s = when {
              i.installStatus() == InstallStatus.DOWNLOADED -> "pronta"
              i.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && i.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) -> "nuova"
              else -> ""
            }
            Log.i("DGPLAY", "stato: " + s)
            promise.resolve(mapOf("stato" to s, "v" to i.availableVersionCode()))
          }
          .addOnFailureListener { e ->
            Log.i("DGPLAY", "Play Store non disponibile: " + e.message)
            promise.resolve(mapOf("stato" to "", "v" to 0))
          }
      } catch (e: Exception) {
        promise.resolve(mapOf("stato" to "", "v" to 0))
      }
    }

    // apre la finestra di Google; true se l'utente accetta
    AsyncFunction("start") { promise: Promise ->
      try {
        val m = manager()
        m.appUpdateInfo
          .addOnSuccessListener { i ->
            val a = appContext.currentActivity
            if (a == null || i.updateAvailability() != UpdateAvailability.UPDATE_AVAILABLE) {
              promise.resolve(false)
            } else {
              try {
                m.startUpdateFlow(i, a, AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build())
                  .addOnSuccessListener { r -> promise.resolve(r == android.app.Activity.RESULT_OK) }
                  .addOnFailureListener { promise.resolve(false) }
              } catch (e: Exception) {
                promise.resolve(false)
              }
            }
          }
          .addOnFailureListener { promise.resolve(false) }
      } catch (e: Exception) {
        promise.resolve(false)
      }
    }

    Function("finish") {
      mgr?.completeUpdate()
      Unit
    }

    OnDestroy {
      mgr?.unregisterListener(listener)
      mgr = null
    }
  }
}
