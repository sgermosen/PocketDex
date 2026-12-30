/** The map of the player for everything that draws it. Without the engine: a phone that has no 3D picture needs it as well. */
import type { GlobeMap } from '@game/globe';
import { emptyGlobeMap } from '@game/globe';
import { useWorld } from '../../state/index.ts';

let meadow: GlobeMap | null = null;
/** Map of the player, or the invented meadow until a grown-up has placed the globe. One object: places are remembered for it. */
export function useMap(): GlobeMap {
  const map = useWorld((state) => state.map);
  if (map) return map;
  meadow ??= emptyGlobeMap();
  return meadow;
}
