/** What moves in the little world. Unit: the height of the house. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import { useEffect, useRef } from 'react';
import { Made } from '../actors/Model.tsx';
import { modeller } from '../clay/kit.ts';
import { CHIMNEY } from '../clay/little-world.ts';
import { Swarm } from '../effects/Swarm.tsx';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { mix, smooth } from '../math.ts';
import { place, size } from '../place.ts';
import { useCalm } from '../use-quality.ts';

const PUFFS = [0, 1, 2, 3];
/** Seconds from the chimney to the end. */
const RISES_S = 6;

/** Where a ball of wool is on its way, 0 to 1. */
export function puffAt(way: number): { at: V3; width: number } {
  const [x, y, z] = CHIMNEY;
  return {
    at: [x + 0.16 * way + 0.05 * Math.sin(way * 7), y + 0.62 * way, z + 0.03 * Math.sin(way * 5)],
    width: mix(0.06, 0.15, smooth(0, 0.7, way)) * smooth(0, 0.12, way) * smooth(1, 0.8, way),
  };
}

/** Cotton wool, as in every puppet film. For calm eyes it stands still. */
export function Smoke({ slow }: { slow: boolean }) {
  return (
    <>
      {PUFFS.map((i) => (
        <Puff key={i} share={i / PUFFS.length} seconds={slow ? RISES_S * 1.7 : RISES_S} />
      ))}
    </>
  );
}

function Puff({ share, seconds }: { share: number; seconds: number }) {
  const node = useRef<ViroNode>(null);
  const calm = useCalm();
  useEffect(
    () =>
      loop.onFrame(({ time }) => {
        const { at, width } = puffAt((share + 0.12 + (calm ? 0 : time / seconds)) % 1);
        place(node, at);
        size(node, [width, width * 0.86, width]);
      }),
    [share, seconds, calm],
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
/** The house snores. */
export function Asleep() {
  const calm = useCalm();
  return calm ? null : (
    <Swarm
      sprite="zed"
      blend="cover"
      colors={LETTERS}
      move={(i, time) => {
        const way = (time / LETTER_S + i / LETTERS.length) % 1;
        // two breaths, then a pause
        if (way > 0.8) return null;
        const t = way / 0.8;
        return {
          at: [-0.12 - 0.3 * t + 0.05 * Math.sin(t * 6), 0.92 + 0.62 * t, 0.42],
          width: mix(0.09, 0.2, t) * smooth(0, 0.15, t) * smooth(1, 0.8, t),
        };
      }}
    />
  );
}
