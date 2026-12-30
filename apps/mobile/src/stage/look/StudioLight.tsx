/**
 * The light from all sides, on a phone: one lamp for all sets, so that the old light stays until the new one is there. In a browser every set brings its
 * own, see Weather.tsx.
 */
import { ViroLightingEnvironment } from '@reactvision/react-viro';
import { useEffect, useSyncExternalStore } from 'react';
import { createNextLight } from './next-light.ts';

export const nextLight = createNextLight();

export function StudioLight() {
  const light = useSyncExternalStore(nextLight.subscribe, nextLight.shown);
  useEffect(() => nextLight.again, []);
  if (!light) return null;
  return (
    <ViroLightingEnvironment
      source={light as { uri: string }}
      onLoadEnd={nextLight.arrived}
      onError={nextLight.arrived}
    />
  );
}
