package game.motion

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.sqrt

private const val PUSHES = "pushes"
private const val TURNED = "turned"

/** One event carries the pushes of about half a second. A little less than what Android keeps back, so that nothing waits for the next half. */
private const val BUNDLE_MS = 440.0
/** Never more than this in one event, whatever the clock of a sensor says: some stand still, and some jump back. */
private const val BUNDLE_MAX = 200
/** Some phones tell more often than they were asked. Nobody can see more than 25 pictures of a compass in a second. */
private const val CALM_MS = 38.0

/**
 * What the phone feels, on a thread of its own: a main thread that is busy drawing loses nothing. No permission is needed, because Android asks for
 * one only above 200 events in a second. Whoever wants to know goes through apps/mobile/src/services/phone/motion.ts.
 */
class MotionModule : Module() {
  private val pushes = Pushes()
  private val turns = Turns()

  private val sensors by lazy { appContext.reactContext?.getSystemService(Context.SENSOR_SERVICE) as? SensorManager }

  @Volatile
  private var isAway = false

  /** These two belong to whoever holds the lock of the module. */
  private var thread: HandlerThread? = null
  private var isOver = false

  override fun definition() = ModuleDefinition {
    Name("Motion")
    Events(PUSHES, TURNED)

    Function("hasPushes") { pushes.sensor() != null }
    Function("hasTurns") { turns.sensor() != null }

    OnStartObserving(PUSHES) { onOurThread { pushes.want(true) } }
    OnStopObserving(PUSHES) { onOurThread { pushes.want(false) } }
    OnStartObserving(TURNED) { onOurThread { turns.want(true) } }
    OnStopObserving(TURNED) { onOurThread { turns.want(false) } }

    OnActivityEntersBackground { away(true) }
    OnActivityEntersForeground { away(false) }

    OnDestroy { end() }
  }

  /** Without a thread nobody has wished for anything yet, and this alone is no reason to begin one. */
  @Synchronized
  private fun away(isAway: Boolean) {
    this.isAway = isAway
    if (thread == null) return
    onOurThread {
      pushes.follow()
      turns.follow()
    }
  }

  /** The thread begins with the first wish: a phone with a step counter whose compass nobody looks at needs none. */
  @Synchronized
  private fun onOurThread(work: () -> Unit) {
    if (isOver) return
    val running = thread ?: HandlerThread("game.motion").also {
      it.start()
      thread = it
    }
    Handler(running.looper).post(work)
  }

  /** Waits for a word that is just being said: afterwards the JavaScript that could hear it is taken apart. */
  @Synchronized
  private fun end() {
    isOver = true
    val running = thread ?: return
    Handler(running.looper).post {
      pushes.want(false)
      turns.want(false)
    }
    running.quitSafely()
  }

  /** null = Android did not switch the sensor on. */
  @Synchronized
  private fun tell(event: String, values: DoubleArray?) {
    if (!isOver) sendEvent(event, mapOf("values" to values))
  }

  /** One sensor that is on while somebody wants it and the app is in front. The first of `types` that this phone has. Lives on our own thread. */
  private abstract inner class Feeler(
    private val event: String,
    private val everyUs: Int,
    private val togetherUs: Int,
    private vararg val types: Int
  ) : SensorEventListener {
    private var isWanted = false
    private var isOn = false

    fun sensor(): Sensor? = types.asSequence().mapNotNull { sensors?.getDefaultSensor(it) }.firstOrNull()

    fun want(wanted: Boolean) {
      isWanted = wanted
      follow()
    }

    /** Switches on or off what has to be. Only on our own thread. */
    fun follow() {
      val shallBeOn = isWanted && !isAway
      if (shallBeOn == isOn) return
      if (shallBeOn) {
        isOn = switchOn()
        // never silence: the other side takes the library then
        if (!isOn) tell(event, null)
      } else {
        isOn = false
        sensors?.unregisterListener(this)
        rest()
      }
    }

    private fun switchOn(): Boolean = try {
      // without a handler Android would hand everything over on the main thread
      val here = Handler(checkNotNull(Looper.myLooper()))
      sensors?.registerListener(this, sensor(), everyUs, togetherUs, here) ?: false
    } catch (error: RuntimeException) {
      // more than 128 listeners in one app, or a phone with ideas of its own
      false
    }

    /** The sensor is off now. */
    protected open fun rest() = Unit

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
  }

  /** How hard the ground pushes: time of the sensor in milliseconds, size in units of gravity, time, size … */
  private inner class Pushes : Feeler(PUSHES, 40_000, 500_000, Sensor.TYPE_ACCELEROMETER) {
    private val bundle = ArrayList<Double>()

    override fun onSensorChanged(event: SensorEvent) {
      val at = event.timestamp / 1_000_000.0
      if (bundle.isNotEmpty() && at < bundle[0]) rest()
      val (x, y, z) = event.values
      bundle.add(at)
      bundle.add((sqrt(x * x + y * y + z * z) / SensorManager.GRAVITY_EARTH).toDouble())
      if (at - bundle[0] >= BUNDLE_MS || bundle.size >= BUNDLE_MAX) rest()
    }

    override fun rest() {
      if (bundle.isEmpty()) return
      tell(PUSHES, bundle.toDoubleArray())
      bundle.clear()
    }
  }

  /** How the phone is held: time of the sensor in milliseconds, then alpha, beta and gamma as DeviceMotionModule.kt of expo-sensors makes them. */
  private inner class Turns :
    Feeler(TURNED, 50_000, 0, Sensor.TYPE_ROTATION_VECTOR, Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR) {
    private val matrix = FloatArray(9)
    private val angles = FloatArray(3)
    private var toldAt = 0.0

    override fun onSensorChanged(event: SensorEvent) {
      val at = event.timestamp / 1_000_000.0
      // earlier than the last one = its clock has jumped back, and waiting for the old time could take for ever
      if (at >= toldAt && at - toldAt < CALM_MS) return
      toldAt = at
      SensorManager.getRotationMatrixFromVector(matrix, event.values)
      SensorManager.getOrientation(matrix, angles)
      tell(TURNED, doubleArrayOf(at, -angles[0].toDouble(), -angles[1].toDouble(), angles[2].toDouble()))
    }
  }
}
