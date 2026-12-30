/** Trees, lamps and cushions of a globe around a small stage. What is not on the phone yet is simply not there. */
import type { RealmDef } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import { useMemo } from 'react';
import { Model } from '../actors/Model.tsx';
import { useModel } from '../files/models.ts';
import type { V3 } from '../math.ts';
import { useStillThings } from '../use-quality.ts';
import type { Layout } from './scenery.ts';
import { arrange, ownLife } from './scenery.ts';

interface ThingProps {
  id: string;
  at: V3;
  yaw?: number;
  /** Metres tall. */
  height: number;
  /** So far away that nobody would see it move. */
  still?: boolean;
}
/** One thing from the box of a globe. */
export function Thing({ id, at, yaw = 0, height, still = false }: ThingProps) {
  const found = useModel(id);
  const allStill = useStillThings();
  if (!found) return null;
  return (
    <ViroNode position={at} rotation={[0, yaw, 0]} scale={[height, height, height]}>
      <Model name={id} source={found.source} {...ownLife(found.clips, at)} still={still || allStill} />
    </ViroNode>
  );
}

export function Scenery({ realm, layout, room = 1 }: { realm: RealmDef; layout: Layout; room?: number }) {
  const things = useMemo(() => arrange(realm, layout, room), [realm, layout, room]);
  return (
    <>
      {things.map(({ key, ...thing }) => (
        <Thing key={key} {...thing} />
      ))}
    </>
  );
}
