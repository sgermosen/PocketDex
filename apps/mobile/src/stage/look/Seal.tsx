/**
 * Says at the very end that the picture is solid everywhere. Without bloom (slow phones, battery saver) the engine lays its picture over black, and an
 * emitter also writes into it how solid its own flakes are: petals, snow and leaves got a dark edge. Materials can leave that alone (THROUGH in
 * materials.ts), emitters cannot. With bloom the engine does this by itself.
 */
import { ViroNode, ViroSphere } from '@reactvision/react-viro';
import { useEffect, useRef } from 'react';
import { cameraNow } from '../camera/now.ts';
import { loop } from '../loop.ts';
import { place } from '../place.ts';
import { useQuality } from '../use-quality.ts';
import { engineName } from './materials.ts';

export function Seal() {
  const { bloom } = useQuality();
  return bloom ? null : <Shell />;
}

/** Around the eye, so it covers the whole picture. */
function Shell() {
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
