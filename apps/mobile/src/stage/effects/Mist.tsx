/** The Mist: two drifting shells around a creature and low clouds that creep over the ground. Silver-blue, soft, never dark. */
import { ViroNode, ViroQuad, ViroSphere } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import type { MaterialName } from '../look/materials.ts';
import { engineName, materialInUse, paint } from '../look/materials.ts';
import { FOR_PARTICLES, useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import { ease, mix } from '../math.ts';
import { place, size } from '../place.ts';
import { Particles } from './Effects.tsx';
import type { Layer } from './recipes.ts';
import { veilOf } from './veil.ts';

export interface MistState {
  /** 0-1, how much of the creature is covered. */
  amount: number;
  /** How far the colours are back, from the feet (0) to the head (1). -0.2 = not at all. */
  colours: number;
  /** Grows while the Mist bursts. */
  burst: number;
}
export const NO_MIST: MistState = { amount: 0, colours: 1.3, burst: 0 };

const PUFFS = Array.from({ length: 7 }, (_, i) => ({
  angle: (i / 7) * Math.PI * 2,
  away: 0.62 + (i % 3) * 0.17,
  speed: 0.1 + (i % 2) * 0.05,
  width: 0.95 + (i % 3) * 0.28,
}));

interface MistProps {
  /** Read in every frame. */
  state: RefObject<MistState>;
  height: number;
  shell: Extract<MaterialName, 'mistA' | 'mistB'>;
  hero: Extract<MaterialName, 'heroA' | 'heroB'>;
  /** Little lights drift in it. */
  covered: boolean;
  /** Height of the feet in the world. */
  floor?: number;
}
/** Silver in the Mist: somebody lovely is in there. */
const GLINTS: Layer = {
  sprite: 'spark',
  colors: ['#ffffff', '#cfe0ff'],
  count: 9,
  over: 2,
  life: [0.8, 1.6],
  size: [0.11, 0.02],
  room: [0.45, 0.4, 0.3],
  height: 0.55,
  speed: [
    [-0.05, 0.02, -0.05],
    [0.05, 0.14, 0.05],
  ],
  shine: true,
};

export function Mist({ state, height, shell, hero, covered, floor = 0 }: MistProps) {
  const shells = useRef<ViroNode>(null);
  const clouds = useRef(PUFFS.map(() => ({ current: null as ViroNode | null })));
  const sprites = useSprites(['spark'], FOR_PARTICLES);
  const glints = covered && sprites?.spark;

  useEffect(() => {
    let shown = state.current.amount;
    const leaving = [materialInUse(shell), materialInUse('cloud')];
    const stop = loop.onFrame(({ dt, time }) => {
      const { amount, colours, burst } = state.current;
      shown = mix(shown, amount, ease(0.22, dt));
      paint(hero, 'stage_mist', [shown, floor, height, colours]);
      const air = Math.max(0, veilOf(shown) * (1 - burst));
      paint(shell, 'stage_mist', [air, floor, height, colours]);
      const wide = (1 + burst * 1.6) * mix(0.8, 1, Math.min(1, shown * 1.6));
      const breath = 1 + Math.sin(time * 1.1) * 0.025;
      size(shells, air < 0.01 ? [0.0001, 0.0001, 0.0001] : [wide * breath, wide / breath, wide * breath]);
      PUFFS.forEach((puff, i) => {
        const node = clouds.current[i]!;
        const angle = puff.angle + time * puff.speed * (i % 2 ? 1 : -1);
        const away = height * puff.away * (1 + burst * 2.2);
        place(node, [Math.sin(angle) * away, height * puff.width * 0.25 * (1 + burst), Math.cos(angle) * away]);
        const grown = Math.max(0.0001, Math.min(1, shown * 1.7 - (i % 3) * 0.22)) * (1 - burst * 0.7);
        size(node, [grown, grown * (0.9 + 0.1 * Math.sin(time * 0.8 + i)), grown]);
      });
    });
    return () => {
      stop();
      for (const leave of leaving) leave();
    };
  }, [state, height, shell, hero, floor]);

  const common = {
    materials: [engineName(shell)],
    shadowCastingBitMask: 0,
    lightReceivingBitMask: 0,
    widthSegmentCount: 40,
    heightSegmentCount: 26,
    ignoreEventHandling: true,
  };
  return (
    <>
      <ViroNode ref={shells}>
        <ViroSphere
          {...common}
          position={[0, height * 0.52, 0]}
          radius={0.5}
          scale={[height * 1.75, height * 1.55, height * 1.7]}
          renderingOrder={20}
        />
        <ViroSphere
          {...common}
          position={[0, height * 0.46, 0]}
          radius={0.5}
          scale={[height * 1.35, height * 1.2, height * 1.35]}
          rotation={[20, 60, 0]}
          renderingOrder={19}
        />
      </ViroNode>
      {PUFFS.map((puff, i) => (
        <ViroNode key={puff.angle} ref={clouds.current[i] as RefObject<ViroNode>}>
          <ViroQuad
            width={height * puff.width}
            height={height * puff.width * 0.62}
            transformBehaviors={['billboard']}
            materials={[engineName('cloud')]}
            shadowCastingBitMask={0}
            renderingOrder={18}
            ignoreEventHandling
          />
        </ViroNode>
      ))}
      {glints ? <Particles layer={GLINTS} file={glints} height={height} grow={1} endless /> : null}
    </>
  );
}
