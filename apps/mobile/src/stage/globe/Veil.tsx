/**
 * Mist before our own eyes, for those for whom nothing flies: the haze covers what stands in the land, but lamps, sparks and rings of light would
 * shine through it and go out all at once when the worlds change.
 */
import { ViroNode, ViroSphere } from '@reactvision/react-viro';
import { useEffect, useRef, useState } from 'react';
import { cameraNow } from '../camera/now.ts';
import { engineName, materialInUse, paint } from '../look/materials.ts';
import { loop } from '../loop.ts';
import { place } from '../place.ts';
import { worldsNow } from './rising.ts';

/** Metres. The camera must not leave it between two pictures. */
const AROUND = 100;

export function Veil() {
  const node = useRef<ViroNode>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => materialInUse('veil'), []);
  useEffect(
    () =>
      loop.onFrame(() => {
        const { mist } = worldsNow;
        setSeen(mist > 0);
        place(node, cameraNow.position);
        paint('veil', 'stage_mist', [mist, 0, 1, 0]);
      }),
    [],
  );
  return (
    <ViroNode ref={node} visible={seen}>
      <ViroSphere
        radius={AROUND}
        widthSegmentCount={12}
        heightSegmentCount={8}
        materials={[engineName('veil')]}
        // after everything else
        renderingOrder={40}
        shadowCastingBitMask={0}
        lightReceivingBitMask={0}
        ignoreEventHandling
      />
    </ViroNode>
  );
}
