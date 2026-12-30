/** The dream pots at the front of the garden: empty, with a seedling that grows while we walk, or in full bloom. */
import type { Pot } from '@game/core';
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { speciesOf } from '../actors/Creature.tsx';
import { Made } from '../actors/Model.tsx';
import type { Pose2 } from '../actors/pilot.ts';
import { dreamStar, seedBed, seedling } from '../clay/garden.ts';
import { burst } from '../effects/Effects.tsx';
import { POOF } from '../effects/recipes.ts';
import { fetchModel } from '../files/models.ts';
import { loop } from '../loop.ts';
import { clamp, mix } from '../math.ts';
import { place, size, turn } from '../place.ts';
import { createSpring } from '../spring.ts';
import { useTarget } from '../targets.ts';
import { useBounce } from '../use-bounce.ts';
import { useCalm } from '../use-quality.ts';
import { GroundRing } from './GroundRing.tsx';
import type { Garden } from './garden-places.ts';
import { POT } from './garden-places.ts';
import { Thing } from './Scenery.tsx';

const HONEY = '#ffbf3a';

export type PotState = 'empty' | 'growing' | 'ready';
export const stateOf = ({ seed }: Pot): PotState =>
  !seed ? 'empty' : seed.walked >= seed.meters ? 'ready' : 'growing';

/** Swings to this size, and starts from nothing when it appears while somebody looks. */
function Pops({
  to,
  at,
  appears,
  children,
}: {
  to: number;
  at: [number, number, number];
  appears: boolean;
  children: ReactNode;
}) {
  const node = useRef<ViroNode>(null);
  const [spring] = useState(() => createSpring(120, 11, appears ? 0 : to));
  // from then on the loop decides: React must not make it jump when the plant has grown
  const [first] = useState(() => Math.max(0.001, appears ? 0 : to));
  useEffect(() => {
    spring.pull(to);
    return loop.onFrame(({ dt }) => {
      const now = Math.max(0.001, spring.step(dt));
      size(node, [now, now, now]);
    });
  }, [spring, to]);
  return (
    <ViroNode ref={node} position={at} scale={[first, first, first]}>
      {children}
    </ViroNode>
  );
}

/** Two leaves at first, later a closed bud. The star over it is the dream. */
function Seedling({ share, appears }: { share: number; appears: boolean }) {
  const bud = share >= 0.5;
  const [asBud] = useState(bud);
  const star = useRef<ViroNode>(null);
  const grown = bud ? mix(0.72, 1, (share - 0.5) * 2) : mix(0.62, 1, share * 2);
  const top = POT.earth + (bud ? 0.5 : 0.36) * grown;
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        place(star, [0, top + Math.sin(time * 1.7) * 0.018, 0.01]);
        turn(star, [0, Math.sin(time * 0.9) * 40, 0]);
      }),
    [top],
  );
  return (
    <>
      <Pops key={bud ? 'bud' : 'sprout'} to={grown} at={[0, POT.earth, 0]} appears={appears || bud !== asBud}>
        <Made
          name={`garden-seedling-${bud ? 'bud' : 'sprout'}`}
          build={() => writeGlb(seedling(bud).document('seedling'))}
        />
      </Pops>
      <ViroNode ref={star} position={[0, top, 0.01]}>
        <Made name="garden-dream" build={() => writeGlb(dreamStar().document('dream'))} />
      </ViroNode>
    </>
  );
}

const WOBBLE_S = 3.4;

function DreamPot({ pot, at }: { pot: Pot; at: Pose2 }) {
  const calm = useCalm();
  const { node, bounce } = useBounce();
  const state = stateOf(pot);
  const { x, z } = at;
  const [before, setBefore] = useState({ state, changed: false });
  if (before.state !== state) setBefore({ state, changed: true });
  const { changed } = before;
  // whoever grows in here may come from a globe that is not on this phone yet. Nobody sees that its model is on the way
  const inside = pot.seed && speciesOf(pot.seed.speciesId);
  useEffect(() => {
    if (inside) fetchModel(inside);
  }, [inside]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: every new state is one puff
  useEffect(() => {
    if (!changed) return;
    burst({ recipe: POOF, at: [x, 0.3, z], height: 0.7 });
    bounce();
  }, [state, changed]);
  // somebody in there wants to come out, and has all the time in the world
  useEffect(() => {
    if (state !== 'ready' || calm) return;
    let next = 1 + ((pot.id * 1.3) % WOBBLE_S);
    return loop.onFrame(({ dt }) => {
      next -= dt;
      if (next > 0) return;
      next = WOBBLE_S;
      bounce(0.35);
    });
  }, [state, calm, bounce, pot.id]);
  useTarget(() => ({ at: [x, 0.4, z], radius: 0.42, tap: { on: 'pot', id: pot.id }, onTap: () => bounce() }));

  return (
    <ViroNode position={[x, 0, z]}>
      <ViroNode ref={node}>
        {state === 'ready' ? (
          <Pops to={1} at={[0, 0, 0]} appears={changed}>
            <Thing id="dream-pot-bloom" at={[0, 0, 0]} height={1.1} />
          </Pops>
        ) : null}
        {/* the flower brings its own pot. This one waits unseen: whoever climbs out must not stand in the air until it is loaded */}
        <ViroNode visible={state !== 'ready'}>
          <Thing id="dream-pot-empty" at={[0, 0, 0]} height={0.61} />
          <ViroNode position={[0, POT.earth, 0]}>
            <Made name="garden-seed-bed" build={() => writeGlb(seedBed().document('bed'))} shadow={false} />
          </ViroNode>
        </ViroNode>
        {state === 'growing' ? (
          <Seedling share={clamp(pot.seed!.walked / pot.seed!.meters, 0, 1)} appears={changed} />
        ) : null}
      </ViroNode>
      {state === 'ready' ? <GroundRing color={HONEY} width={1.1} /> : null}
    </ViroNode>
  );
}

export function GardenPots({ pots, garden }: { pots: readonly Pot[]; garden: Garden }) {
  return pots.map((pot, i) => {
    const at = garden.pots[i];
    return at ? <DreamPot key={pot.id} pot={pot} at={at} /> : null;
  });
}
