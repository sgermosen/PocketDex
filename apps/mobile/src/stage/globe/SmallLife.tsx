/** What moves in the little world. Unit: the height of the house. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef } from 'react';
import { Made } from '../actors/Model.tsx';
import { modeller } from '../clay/kit.ts';
import { Swarm } from '../effects/Swarm.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { mix, smooth } from '../math.ts';
import { place, size } from '../place.ts';
import { useCalm } from '../use-quality.ts';
import { puffAt } from './small-moves.ts';

const PUFFS = [0, 1, 2, 3];
/** Seconds from the chimney to the end. */
const RISES_S = 6;

interface SmokeProps {
  slow: boolean;
  /** 1 or -1: on that side the middle of the glass is. */
  inward: number;
}
/** Cotton wool, as in every puppet film. For calm eyes it stands still. */
export function Smoke({ slow, inward }: SmokeProps) {
  return (
    <>
      {PUFFS.map((i) => (
        <Puff key={i} share={i / PUFFS.length} seconds={slow ? RISES_S * 1.7 : RISES_S} inward={inward} />
      ))}
    </>
  );
}

function Puff({ share, seconds, inward }: { share: number; seconds: number; inward: number }) {
  const node = useRef<ViroNode>(null);
  const calm = useCalm();
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const { at, width } = puffAt((share + 0.12 + (calm ? 0 : time / seconds)) % 1, inward);
        place(node, at);
        size(node, [width, width * 0.86, width]);
      }),
    [share, seconds, inward, calm],
  );
  return (
    <ViroNode ref={node}>
      <Made
        name="wool"
        build={() =>
          writeGlb(
            modeller()
              .ball(0.5, { color: '#ffffff', finish: 'cloth', shade: 0.25 }, 8)
              .ball(0.32, { at: [0.36, -0.1, 0.1], color: '#ffffff', finish: 'cloth', shade: 0.25 }, 7)
              .ball(0.34, { at: [-0.32, 0.08, -0.1], color: '#ffffff', finish: 'cloth', shade: 0.25 }, 7)
              .document('wool'),
          )
        }
        shadow={false}
      />
    </ViroNode>
  );
}

const LETTERS = ['#ffffff', '#fff1d6', '#ffffff'];
const LETTER_S = 7.5;
/** Letters rise from whoever sleeps, a child who cannot read knows them, too. For calm eyes they stand still. */
export function Asleep({ at }: { at: V3 }) {
  const calm = useCalm();
  return (
    <ViroNode position={at}>
      <Swarm
        sprite="zed"
        blend="cover"
        colors={LETTERS}
        move={(i, time) => {
          const way = ((calm ? 0.05 : time / LETTER_S) + i / LETTERS.length) % 1;
          // two breaths, then a pause
          if (way > 0.8) return null;
          const t = way / 0.8;
          return {
            at: [0.05 * Math.sin(t * 6) - 0.3 * t, 0.62 * t, 0],
            width: mix(0.09, 0.2, t) * smooth(0, 0.15, t) * smooth(1, 0.8, t),
          };
        }}
      />
    </ViroNode>
  );
}
