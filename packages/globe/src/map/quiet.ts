/** "Not here": what a grown-up has touched on the own phone, as a circle that stays where it is when the globe is moved. */
import type { AtlasPack, QuietCircle, Vec2 } from '@game/core';
import { atlasPacks, project, unproject } from '@game/core';
import { settle } from '../placement.ts';
import type { PlacedGlobe } from '../types.ts';
import { cornerOf } from './join.ts';

export interface QuietSpot extends QuietCircle {
  /** The square in whose metres the circle is written down, '12/x/y'. */
  id: AtlasPack['id'];
}

/** `pos` in metres from the middle of the globe. The answer tells where a family walks: it never leaves the phone. */
export function quietSpot(globe: PlacedGlobe, pos: Vec2, radiusM: number): QuietSpot {
  const place = unproject(settle(globe).center, pos);
  const id = atlasPacks(place, 0)[0]!;
  const { x, y } = project(cornerOf(id)!, place);
  return { id, x: Math.round(x), y: Math.round(y), r: radiusM };
}
