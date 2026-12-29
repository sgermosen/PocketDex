/** The dream pots at the front of the garden: empty, with a sprout that grows while we walk, or in full bloom. */
import type { Pot } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import type { Pose2 } from '../actors/pilot.ts';
import { useTarget } from '../targets.ts';
import { useBounce } from '../use-bounce.ts';
import { GroundRing } from './GroundRing.tsx';
import { potPlace } from './garden-places.ts';
import { Thing } from './Scenery.tsx';

const HONEY = '#ffbf3a';

function DreamPot({ pot, at }: { pot: Pot; at: Pose2 }) {
  const { node, bounce } = useBounce();
  const state = !pot.seed ? 'empty' : pot.seed.walked >= pot.seed.meters ? 'bloom' : 'sprout';
  useTarget(() => ({
    at: [at.x, 0.4, at.z],
    radius: 0.42,
    tap: { on: 'pot', id: pot.id },
    onTap: () => bounce(),
  }));
  return (
    <ViroNode position={[at.x, 0, at.z]}>
      <ViroNode ref={node}>
        {state === 'empty' ? <Thing id="dream-pot-empty" at={[0, 0, 0]} height={0.61} /> : null}
        {state === 'sprout' ? <Thing id="dream-pot-sprout" at={[0, 0, 0]} height={0.8} /> : null}
        {state === 'bloom' ? <Thing id="dream-pot-bloom" at={[0, 0, 0]} height={1.1} /> : null}
      </ViroNode>
      {state === 'bloom' ? <GroundRing color={HONEY} width={1.15} /> : null}
    </ViroNode>
  );
}

export function GardenPots({ pots }: { pots: readonly Pot[] }) {
  return (
    <>
      {pots.map((pot, i) => (
        <DreamPot key={pot.id} pot={pot} at={potPlace(i, pots.length)} />
      ))}
    </>
  );
}
