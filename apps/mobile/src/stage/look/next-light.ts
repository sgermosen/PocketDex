/**
 * When the engine may get another light from all sides. Pure, for StudioLight.tsx.
 *
 * As soon as the next light is loaded, the engine of Android throws the picture of the last one away, also when its drawing thread has not taken that
 * one yet. The thread then reads what is no longer there, and the app is gone (`VRTLightingEnvironment.completed` in ViroReact 3.6.0). While a set is
 * built a single picture takes a slow phone longer than a second, and a globe that wakes up asks for two lights within 0.8 s. So the next one waits
 * until the engine has drawn with the last one.
 */
import type { AssetSource, Unsubscribe } from '../../contracts/services.ts';

/** The first of these pictures may have been begun before the light was there. */
const DRAWN = 3;

export function createNextLight() {
  let shown: AssetSource | null = null;
  let wanted: AssetSource | null = null;
  /** Pictures that still have to be drawn with the last light. null = it is on its way, nobody knows for how long. */
  let missing: number | null = 0;
  const listeners = new Set<() => void>();

  const change = (): void => {
    if (missing !== 0 || !wanted || wanted === shown) return;
    shown = wanted;
    missing = null;
    for (const listener of listeners) listener();
  };

  return {
    shown: (): AssetSource | null => shown,
    subscribe(listener: () => void): Unsubscribe {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** A set says which light it needs. Only the newest wish counts. */
    want(source: AssetSource): void {
      wanted = source;
      change();
    },
    /** The engine has loaded the last one, or it never will. */
    arrived(): void {
      missing = DRAWN;
    },
    /** The engine draws a picture. */
    drawn(): void {
      if (!missing) return;
      missing--;
      change();
    },
    /** The engine goes away. The next one begins with the same light, and has to load it again. */
    again(): void {
      shown = null;
      missing = 0;
      change();
    },
  };
}
