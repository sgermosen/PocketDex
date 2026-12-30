/** Two worlds share one place: what stands there grows out of the ground and folds into it again. */
import type { ViroNode } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { cameraNow } from '../camera/now.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { size } from '../place.ts';
import type { Worlds } from './flight.ts';

/** What can be seen right now, and how far the globe is turned on its table in degrees. Written by the camera of the globe in every frame. */
export const worldsNow: Worlds & { turned: number } = { little: 0, streets: 1, mist: 0, turned: 0 };

const RAD = Math.PI / 180;
/**
 * A place of the little world in the room where the globe stands, however it is turned, and what one unit measures there: for fingers and effects, which
 * know nothing about the globe. 0 = nobody sees it from outside.
 */
export function inTheRoom([x, y, z]: V3, glass: number): { at: V3; unit: number } {
  const unit = cameraNow.scale < 1 ? glass * cameraNow.scale : 0;
  const [sin, cos] = [Math.sin(worldsNow.turned * RAD), Math.cos(worldsNow.turned * RAD)];
  return { at: [(x * cos + z * sin) * unit, y * unit, (z * cos - x * sin) * unit], unit };
}

/** Flatter than this it is not drawn. */
const FLAT = 0.02;

/** Ref for a node with everything of one world in it, and whether it can be seen. */
export function useRising(world: 'little' | 'streets'): [node: RefObject<ViroNode | null>, stands: boolean] {
  const node = useRef<ViroNode>(null);
  const [stands, setStands] = useState(() => worldsNow[world] > FLAT);
  useEffect(
    () =>
      loop.onFrame(() => {
        const high = worldsNow[world];
        setStands(high > FLAT);
        size(node, [1, Math.max(FLAT, high), 1]);
      }),
    [world],
  );
  return [node, stands];
}
