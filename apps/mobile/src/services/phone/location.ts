/** Position of the phone, only for grown-ups who switched it on. Fixes go to @game/globe and are never kept here. */
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import type { LocationService, Permission } from '../../contracts/services.ts';
import { permissionOnTouch } from './permission.ts';

/** Builds with LOCATION=off carry neither the permission nor this mode. */
const supported = (Constants.expoConfig?.extra as { location?: string } | undefined)?.location !== 'off';

/**
 * Also when nobody moves. With a distance the phone says nothing to somebody who sits on a bench, exactly as if the satellites were gone, and the
 * battery gains nothing: the receiver runs either way.
 */
const WATCH: Location.LocationOptions = {
  accuracy: Location.Accuracy.High,
  timeInterval: 2_000,
  distanceInterval: 0,
  mayShowUserSettingsDialog: true,
};

export const location: LocationService = {
  supported,
  async status(): Promise<Permission> {
    return supported ? permissionOnTouch(await Location.getForegroundPermissionsAsync()) : 'unavailable';
  },
  async request(): Promise<Permission> {
    if (!supported) return 'unavailable';
    const permission = permissionOnTouch(await Location.requestForegroundPermissionsAsync());
    // allowed for the app but switched off for the whole phone
    if (permission === 'granted' && !(await Location.hasServicesEnabledAsync())) return 'denied';
    return permission;
  },
  watch(onFix) {
    if (!supported) return () => undefined;
    let stopped = false;
    let subscription: Location.LocationSubscription | null = null;
    Location.watchPositionAsync(
      WATCH,
      ({ coords, timestamp }) => {
        if (stopped) return;
        onFix({
          lat: coords.latitude,
          lng: coords.longitude,
          accuracyM: coords.accuracy ?? 999,
          ...(coords.speed !== null && coords.speed >= 0 ? { speed: coords.speed } : {}),
          t: timestamp,
        });
      },
      () => undefined,
    )
      .then((s) => {
        subscription = s;
        if (stopped) s.remove();
      })
      .catch(() => console.warn('Watching the position did not start'));
    return () => {
      stopped = true;
      subscription?.remove();
    };
  },
  async once() {
    if (!supported) return null;
    try {
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      return { lat: coords.latitude, lng: coords.longitude };
    } catch {
      return null;
    }
  },
};
