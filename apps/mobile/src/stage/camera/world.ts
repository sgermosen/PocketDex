/**
 * From far away the camera would need a depth of kilometres, and near and far things would flicker through each other. So the
 * world shrinks while the camera flies away from it: on the screen nothing changes. Everything that belongs to the big map
 * hangs on a node from here; its children use real metres.
 */
import type { ViroNode } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { loop } from '../loop.ts';
import { size } from '../place.ts';
import { cameraNow } from './now.ts';

/** Up to this distance in metres one unit is one metre. */
export const TRUE_M = 64;
/** The more the camera is away, the closer it comes to a small model. */
export const scaleFor = (distance: number): number => (distance <= TRUE_M ? 1 : (TRUE_M / distance) ** 1.6);

/** true while the camera is so far up that people and wells are only dots. */
export function useFar(): boolean {
  const [far, setFar] = useState(false);
  useEffect(() => loop.onFrame(() => setFar(cameraNow.scale < 0.62)), []);
  return far;
}

const worlds = new Set<RefObject<ViroNode | null>>();
export function scaleWorlds(scale: number): void {
  for (const node of worlds) size(node, [scale, scale, scale]);
}
/** Ref for a node that shrinks with the world. */
export function useWorldNode(): RefObject<ViroNode | null> {
  const node = useRef<ViroNode>(null);
  useEffect(() => {
    worlds.add(node);
    return () => void worlds.delete(node);
  }, []);
  return node;
}
