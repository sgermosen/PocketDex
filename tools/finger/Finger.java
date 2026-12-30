import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.UiAutomation;
import android.graphics.Rect;
import android.os.HandlerThread;
import android.os.Looper;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.lang.reflect.Constructor;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Eyes and fingers on an Android phone, for tools/finger/hand.ts. Runs beside the app as the user of "adb shell", like Google's
 * uiautomator, but does not wait until nothing moves any more: in this game something always moves. It reads one order per line and
 * answers each with one line of JSON.
 *
 *   look                                 everything that a screen reader would find, in every window
 *   draw 1200 100,200 110,215 120,230    a finger along these points in so many milliseconds. One point = it stays there
 *   draw 3000 100,900 / 300,900          every line has a finger of its own, and all are on the glass at the same time
 */
public final class Finger {
  private static final int EYES =
      AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
          | AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS
          | AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
  /**
   * Fifty things with one question (Android 13 and later). A phone answers only between two pictures, and an emulator needs a second for one
   * picture: asked for one thing after the other, a page of the story took longer than somebody needs to read it aloud.
   */
  private static final int TOGETHER =
      AccessibilityNodeInfo.FLAG_PREFETCH_DESCENDANTS_DEPTH_FIRST | AccessibilityNodeInfo.FLAG_PREFETCH_UNINTERRUPTIBLE;
  /** Between two places of a finger that moves. */
  private static final long MOVE_MS = 12;

  private static UiAutomation phone;

  public static void main(String[] unused) {
    // an accident in one of Android's own threads would take the whole program away without a word
    Thread.setDefaultUncaughtExceptionHandler((thread, problem) -> problem.printStackTrace());
    // its eyes look for the letter box of the main thread, and a program of the shell has none by itself
    Looper.prepareMainLooper();
    new Thread(Finger::work, "orders").start();
    Looper.loop();
  }

  private static void work() {
    try {
      listen();
    } catch (Throwable problem) {
      // left alone, Android writes it into the log of the phone and nothing at all here
      problem.printStackTrace();
      System.exit(1);
    }
    // the main thread and the connection would never end
    System.exit(0);
  }

  private static void listen() throws Exception {
    PrintStream answers = new PrintStream(System.out, true, "UTF-8");
    phone = connect();
    answers.println(new JSONObject().put("ready", true));
    BufferedReader orders = new BufferedReader(new InputStreamReader(System.in, "UTF-8"));
    for (String order = orders.readLine(); order != null; order = orders.readLine()) {
      try {
        answers.println(obey(order.trim()));
      } catch (Exception problem) {
        answers.println(new JSONObject().put("problem", problem.toString()));
      }
    }
  }

  /** The way of uiautomator. Android hides it from apps, not from the shell. */
  private static UiAutomation connect() throws Exception {
    HandlerThread thread = new HandlerThread("finger");
    thread.start();
    Object door = Class.forName("android.app.UiAutomationConnection").getDeclaredConstructor().newInstance();
    Constructor<UiAutomation> make =
        UiAutomation.class.getDeclaredConstructor(
            Looper.class, Class.forName("android.app.IUiAutomationConnection"));
    make.setAccessible(true);
    UiAutomation made = make.newInstance(thread.getLooper(), door);
    UiAutomation.class.getMethod("connect").invoke(made);
    AccessibilityServiceInfo eyes = made.getServiceInfo();
    eyes.flags |= EYES;
    made.setServiceInfo(eyes);
    return made;
  }

  private static JSONObject obey(String order) throws Exception {
    if (order.equals("look")) return look();
    String[] words = order.split(" ", 3);
    if (!words[0].equals("draw") || words.length < 3) throw new IllegalArgumentException("What is \"" + order + "\"?");
    return new JSONObject().put("drawn", draw(Long.parseLong(words[1]), words[2].split(" */ *")));
  }

  private static JSONObject look() throws Exception {
    JSONArray windows = new JSONArray();
    // what was seen a moment ago may have moved without telling anybody
    phone.clearCache();
    // the one in front comes first
    for (AccessibilityWindowInfo window : phone.getWindows()) {
      AccessibilityNodeInfo root = window.getRoot(TOGETHER);
      if (root == null) continue;
      JSONArray things = new JSONArray();
      collect(root, -1, things);
      windows.put(
          new JSONObject()
              .put("app", root.getPackageName())
              .put("system", window.getType() == AccessibilityWindowInfo.TYPE_SYSTEM)
              .put("things", things));
    }
    return new JSONObject().put("windows", windows);
  }

  /** What is inside of another thing knows its place in the list. */
  private static void collect(AccessibilityNodeInfo node, int inside, JSONArray things) throws Exception {
    if (!node.isVisibleToUser()) return;
    Rect at = new Rect();
    node.getBoundsInScreen(at);
    int place = things.length();
    JSONObject thing = new JSONObject().put("in", inside);
    thing.put("at", new JSONArray().put(at.left).put(at.top).put(at.right).put(at.bottom));
    say(thing, "id", node.getViewIdResourceName());
    say(thing, "label", node.getContentDescription());
    say(thing, "text", node.getText());
    say(thing, "state", node.getStateDescription());
    if (node.isClickable()) thing.put("press", true);
    if (node.isImportantForAccessibility()) thing.put("read", true);
    if (node.isScrollable()) thing.put("scroll", true);
    if (node.isEditable()) thing.put("write", true);
    if (!node.isEnabled()) thing.put("off", true);
    things.put(thing);
    for (int i = 0; i < node.getChildCount(); i++) {
      AccessibilityNodeInfo child = node.getChild(i, TOGETHER);
      // it can go while we look
      if (child != null) collect(child, place, things);
    }
  }

  private static void say(JSONObject thing, String what, CharSequence words) throws Exception {
    if (words != null && words.length() > 0) thing.put(what, words.toString());
  }

  /** Returns how long it took. A busy phone is slower than a finger. */
  private static long draw(long ms, String[] lines) {
    List<float[][]> fingers = new ArrayList<>();
    for (String line : lines) fingers.add(points(line));
    long down = SystemClock.uptimeMillis();
    for (int n = 1; n <= fingers.size(); n++)
      touch(n == 1 ? MotionEvent.ACTION_DOWN : MotionEvent.ACTION_POINTER_DOWN, n - 1, down, fingers, n, 0);
    long start = SystemClock.uptimeMillis();
    for (long now = start; now < start + ms; now = SystemClock.uptimeMillis()) {
      touch(MotionEvent.ACTION_MOVE, 0, down, fingers, fingers.size(), (now - start) / (float) ms);
      SystemClock.sleep(MOVE_MS);
    }
    touch(MotionEvent.ACTION_MOVE, 0, down, fingers, fingers.size(), 1);
    for (int n = fingers.size(); n >= 1; n--)
      touch(n == 1 ? MotionEvent.ACTION_UP : MotionEvent.ACTION_POINTER_UP, n - 1, down, fingers, n, 1);
    return SystemClock.uptimeMillis() - down;
  }

  private static float[][] points(String line) {
    String[] all = line.trim().split(" +");
    float[][] points = new float[all.length][];
    for (int i = 0; i < all.length; i++) {
      String[] both = all[i].split(",");
      points[i] = new float[] {Float.parseFloat(both[0]), Float.parseFloat(both[1])};
    }
    return points;
  }

  /** @param along 0 = every finger where its line begins, 1 = where it ends */
  private static void touch(int action, int which, long down, List<float[][]> fingers, int count, float along) {
    MotionEvent.PointerProperties[] names = new MotionEvent.PointerProperties[count];
    MotionEvent.PointerCoords[] places = new MotionEvent.PointerCoords[count];
    for (int i = 0; i < count; i++) {
      float[][] line = fingers.get(i);
      float far = along * (line.length - 1);
      int from = Math.min((int) far, line.length - 1);
      int to = Math.min(from + 1, line.length - 1);
      names[i] = new MotionEvent.PointerProperties();
      names[i].id = i;
      names[i].toolType = MotionEvent.TOOL_TYPE_FINGER;
      places[i] = new MotionEvent.PointerCoords();
      places[i].x = line[from][0] + (line[to][0] - line[from][0]) * (far - from);
      places[i].y = line[from][1] + (line[to][1] - line[from][1]) * (far - from);
      places[i].pressure = 1;
      places[i].size = 1;
    }
    MotionEvent event =
        MotionEvent.obtain(
            down,
            SystemClock.uptimeMillis(),
            action | (which << MotionEvent.ACTION_POINTER_INDEX_SHIFT),
            count,
            names,
            places,
            0,
            0,
            1,
            1,
            0,
            0,
            InputDevice.SOURCE_TOUCHSCREEN,
            0);
    // glass does not wait for a busy app. Only whoever has let go wants to see what came of it
    phone.injectInputEvent(event, action == MotionEvent.ACTION_UP);
    event.recycle();
  }
}
