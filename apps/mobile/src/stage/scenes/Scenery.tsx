/** Trees, lamps and cushions of a globe around a small stage. What is not on the phone yet is simply not there. */
import type { RealmDef } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import { useMemo } from 'react';
import { services } from '../../services/index.ts';
import { Model } from '../actors/Model.tsx';
import type { Layout } from './scenery.ts';
import { arrange } from './scenery.ts';

export function Scenery({ realm, layout, room = 1 }: { realm: RealmDef; layout: Layout; room?: number }) {
  const things = useMemo(() => arrange(realm, layout, room), [realm, layout, room]);
  return (
    <>
      {things.map(({ key, id, at, yaw, height }) => {
        const source = services.assets.model(id);
        const tall = services.assets.info(id)?.height ?? 1;
        if (!source) return null;
        const scale = height / tall;
        return (
          <ViroNode key={key} position={at} rotation={[0, yaw, 0]} scale={[scale, scale, scale]}>
            <Model source={source} />
          </ViroNode>
        );
      })}
    </>
  );
}
