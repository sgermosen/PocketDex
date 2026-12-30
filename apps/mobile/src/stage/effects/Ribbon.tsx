/** The ribbon of light: it spirals up around somebody and closes above the head. */
import { writeGlb } from '@game/glb';
import { ViroNode } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { Made } from '../actors/Model.tsx';
import { modeller } from '../clay/kit.ts';
import { paint } from '../look/materials.ts';
import { sceneLight } from '../look/tone.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { clamp, mix, smooth } from '../math.ts';
import { turn } from '../place.ts';
import { useCalm } from '../use-quality.ts';

/** One metre tall, a little wider than whoever stands inside. */
const spiral = (): Uint8Array => {
  const path = Array.from({ length: 150 }, (_, i): V3 => {
    const t = i / 149;
    const angle = t * Math.PI * 2 * 3.25;
    const radius = mix(0.62, 0.2, t ** 2.2);
    return [Math.sin(angle) * radius, t, Math.cos(angle) * radius];
  });
  return writeGlb(
    modeller()
      .band(path, (t) => 0.085 * Math.sin(Math.PI * clamp(t * 0.96 + 0.03, 0, 1)) ** 0.4, {
        finish: 'glow',
        color: '#ffffff',
      })
      .document('ribbon'),
  );
};

export interface RibbonRun {
  /** Time of the loop when it began. */
  start: number;
  seconds: number;
  color: string;
}

interface RibbonProps {
  run: RefObject<RibbonRun | null>;
  height: number;
  at?: V3;
  /** Height of the feet in the world, where the set itself does not lie at 0. */
  floor?: number;
}

export function Ribbon({ run, height, at = [0, 0, 0], floor = at[1] }: RibbonProps) {
  const node = useRef<ViroNode>(null);
  const turns = useCalm() ? 40 : 130;
  useEffect(() => {
    paint('ribbon', 'stage_ribbon', [floor, height * 1.12, 0, 0]);
    return loop.onFrame(({ time }) => {
      const now = run.current;
      if (!now) return;
      const t = (time - now.start) / now.seconds;
      if (t > 1.1) {
        run.current = null;
        paint('ribbon', 'stage_ribbon', [floor, height * 1.12, 0, 0]);
        return;
      }
      paint('ribbon', 'stage_glow', [...sceneLight(now.color), 1]);
      paint('ribbon', 'stage_ribbon', [
        floor,
        height * 1.12,
        1.04 * smooth(0, 0.78, t),
        1.1 * smooth(0.4, 1.05, t) - 0.45 * (1 - smooth(0.4, 1.05, t)),
      ]);
      turn(node, [0, -time * turns, 0]);
    });
  }, [run, height, floor, turns]);
  return (
    <ViroNode ref={node} position={at} scale={[height, height * 1.12, height]}>
      <Made name="ribbon" build={spiral} material="ribbon" shadow={false} />
    </ViroNode>
  );
}
