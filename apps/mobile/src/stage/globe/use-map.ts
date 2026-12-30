/** The map of the player for everything that draws it. Without the engine: a phone that has no 3D picture needs it as well. */

import { BALANCE } from '@game/core';
import type { GlobeMap } from '@game/globe';
import { useWorld } from '../../state/index.ts';

/**
 * Bare and flat ground for the first moments, in which the world still draws the map of this family or its meadow. Nobody builds a model of
 * it: an old phone would do the work of a minute for nothing. One object: places are remembered for it.
 */
export const BARE: GlobeMap = {
  globe: { center: { lat: 0, lng: 0 }, radiusM: BALANCE.reach.defaultGlobeM, salt: '' },
  radiusM: BALANCE.reach.defaultGlobeM,
  roads: [],
  parks: [],
  water: [],
  buildings: [],
  quiet: [],
  places: [],
  attribution: '',
};
export const useMap = (): GlobeMap => useWorld((state) => state.map) ?? BARE;
