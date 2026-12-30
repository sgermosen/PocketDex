/** Trees, lamps and cushions of a globe around a small stage. What is not on the phone yet is simply not there. */
import type { RealmDef } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useId, useMemo } from 'react';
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
  /** false: may arrive later, the curtain does not wait for it. */
  waits?: boolean;
  /** So far away that nobody would see it move. */
  still?: boolean;
  /** Stands here, in real metres, as long as the model of the factory is not on the phone. */
  children?: ReactNode;
}
/** One thing that the asset factory has made. Most of them move a little: water, flags, lamps in the wind. */
export function Thing({ id, at, yaw = 0, height, waits = true, still = false, children }: ThingProps) {
  const found = useModel(id);
  const allStill = useStillThings();
  const key = useId();
  if (!found && !children) return null;
  return (
    <ViroNode position={at} rotation={[0, yaw, 0]}>
      {found ? (
        <ViroNode scale={[height, height, height]}>
          <Model
            key={id}
            name={id}
            source={found.source}
            waits={waits}
            {...ownLife(found.clips, key)}
            still={still || allStill}
          />
        </ViroNode>
      ) : (
        children
      )}
    </ViroNode>
  );
}

interface SceneryProps {
  realm: RealmDef;
  layout: Layout;
  room?: number;
  /** Another picture for each of them. */
  meeting?: string;
}
export function Scenery({ realm, layout, room, meeting }: SceneryProps) {
  const things = useMemo(() => arrange(realm, layout, room, meeting), [realm, layout, room, meeting]);
  return (
    <>
      {things.map(({ key, ...thing }) => (
        <Thing key={key} {...thing} />
      ))}
    </>
  );
}
