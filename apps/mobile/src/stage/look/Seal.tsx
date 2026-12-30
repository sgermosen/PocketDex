/**
 * Says at the very end that the picture is solid everywhere. The engine lays its picture over black, except in the moments in which something blooms
 * in it, and an emitter also writes into it how solid its own flakes are: petals, snow and leaves got a dark edge. Materials can leave that alone
 * (THROUGH in materials.ts), emitters cannot. What blooms is not touched by this layer: the engine keeps it in a picture of its own.
 */
import { ViroNode, ViroSphere } from '@reactvision/react-viro';
import { useEffect, useRef } from 'react';
import { cameraNow } from '../camera/now.ts';
import { loop } from '../loop.ts';
import { place } from '../place.ts';
import { engineName } from './materials.ts';

/** Around the eye, so it covers the whole picture. */
export function Seal() {
  const node = useRef<ViroNode>(null);
  useEffect(() => loop.onFrame(() => place(node, cameraNow.position)), []);
  return (
    <ViroNode ref={node}>
      <ViroSphere
        radius={3}
        facesOutward={false}
        widthSegmentCount={12}
        heightSegmentCount={8}
        materials={[engineName('seal')]}
        // after everything else: Mist has 20
        renderingOrder={1000}
        shadowCastingBitMask={0}
        lightReceivingBitMask={0}
        ignoreEventHandling
      />
    </ViroNode>
  );
}
