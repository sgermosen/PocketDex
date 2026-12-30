package game.hiddenwindow

import android.view.WindowManager.LayoutParams.FLAG_SECURE
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The switch of Android for a window that nobody may photograph: no screenshot, and an empty page in the list of open apps.
 * When it goes on and off is decided in apps/mobile/src/nav/hidden.ts. iPhones have no such switch.
 */
class HiddenWindowModule : Module() {
  /** Only the main thread reads and writes it. */
  private var wanted = false

  override fun definition() = ModuleDefinition {
    Name("HiddenWindow")

    AsyncFunction("hide") { on: Boolean ->
      wanted = on
      flag()
    }.runOnQueue(Queues.MAIN)

    // Android may have made the activity anew in between, and its new window knows nothing. This comes before that window is drawn
    OnActivityEntersForeground {
      if (wanted) flag()
    }

    // the page that wished for it is gone together with its JavaScript, the window may still be there
    OnDestroy {
      appContext.currentActivity?.runOnUiThread {
        wanted = false
        flag()
      }
    }
  }

  /** true = the window is hidden now. Without a window there is nothing to see, and the next one is told when it comes. */
  private fun flag(): Boolean {
    val window = appContext.currentActivity?.window ?: return false
    if (wanted) window.addFlags(FLAG_SECURE) else window.clearFlags(FLAG_SECURE)
    return (window.attributes.flags and FLAG_SECURE) != 0
  }
}
