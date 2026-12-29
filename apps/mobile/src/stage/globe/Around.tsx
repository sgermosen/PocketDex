/** The glass around the world: its inside, seen from close by, and the whole snow globe on its foot, seen from far away. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroSphere } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useState } from 'react';
import { Made } from '../actors/Model.tsx';
import { useFar } from '../camera/world.ts';
import { edge, globeFoot, globeTable } from '../clay/outside.ts';
import { engineName, materialInUse, paint } from '../look/materials.ts';
import { loop } from '../loop.ts';
import type { Walk } from './follow.ts';
import { glassOf } from './view.ts';

/** From here on the edge begins to shimmer. */
const SHIMMER_M = 75;

/** Our own edge: it is only there when somebody comes near. */
export function Edge({ radiusM, walker }: { radiusM: number; walker: RefObject<Readonly<Walk>> }) {
  const [close, setClose] = useState(false);
  useEffect(
    () =>
      loop.onFrame(() => {
        const { x, z } = walker.current;
        const near = radiusM - Math.hypot(x, z) < SHIMMER_M;
        if (near !== close) setClose(near);
        if (near) paint('dome', 'stage_dome', [x, 2, z, SHIMMER_M]);
      }),
    [close, radiusM, walker],
  );
  return close ? (
    <Made
      name={`edge-${Math.round(radiusM)}`}
      build={() => writeGlb(edge(radiusM).document('edge'))}
      material="dome"
      shadow={false}
    />
  ) : null;
}

/** The whole snow globe. Unit of its parts: the radius of the glass. */
export function SnowGlobe({ radiusM, accent }: { radiusM: number; accent: string }) {
  const glass = glassOf(radiusM);
  const far = useFar();
  useEffect(() => materialInUse('glass'), []);
  return (
    <ViroNode visible={far} scale={[glass, glass, glass]}>
      <Made name={`globe-foot-${accent.slice(1)}`} build={() => writeGlb(globeFoot(accent).document('foot'))} />
      <Made name="globe-table" build={() => writeGlb(globeTable('#8a5a44').document('table'))} shadow={false} />
      <ViroSphere
        radius={1}
        widthSegmentCount={72}
        heightSegmentCount={44}
        materials={[engineName('glass')]}
        opacity={0.98}
        renderingOrder={20}
        shadowCastingBitMask={0}
        ignoreEventHandling
      />
    </ViroNode>
  );
}
