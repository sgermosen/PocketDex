import type { LatLng } from '@game/core';
import { buildGlobeMap } from '../src/index.ts';
import { makeTown, packsOf } from './town.ts';

export const center: LatLng = { lat: 40.4168, lng: -3.7038 };
/** The hand-made town as a finished map: everybody who walks in the tests walks here. */
export const map = buildGlobeMap(
  { center, radiusM: 800, salt: 'AAECAwQFBgcICQoLDA0ODw' },
  packsOf(makeTown(800), center, 800),
);
