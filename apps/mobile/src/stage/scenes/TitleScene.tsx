/** Nana's attic at night: a lantern on a table, a window full of moonlight, and a small flame that wakes up. */
import { writeGlb } from '@game/glb';
import { ViroNode, ViroOmniLight, ViroQuad } from '@reactvision/react-viro';
import { useEffect, useRef } from 'react';
import type { StageScene } from '../../contracts/stage.ts';
import { Made } from '../actors/Model.tsx';
import { SOLID } from '../clay/kit.ts';
import { atticWalls, atticWindow, books, lantern, snowGlobe, table, wick } from '../clay/lantern.ts';
import { burst } from '../effects/Effects.tsx';
import { Air } from '../look/Air.tsx';
import { paint, painted } from '../look/materials.ts';
import { attic } from '../look/moods.ts';
import { spriteMaterial, useSprites } from '../look/sprite-materials.ts';
import { Weather } from '../look/Weather.tsx';
import { loop } from '../loop.ts';
import { ease, mix, pop } from '../math.ts';
import { size, turn } from '../place.ts';
import { useQuality } from '../use-quality.ts';
import { useFit, useShot } from './use-shot.ts';

const DARK = attic(false);
const LIT = attic(true);
const FLAME: [number, number, number] = [0, 0.1, 0];

export function TitleScene({ scene }: { scene: Extract<StageScene, { kind: 'title' }> }) {
  const quality = useQuality();
  const { lit } = scene;
  const distance = useFit(0.6, 0.6, 34, 0.7);
  useShot(
    { target: [0, 0.21, 0], yaw: 0, pitch: 13, distance: Math.max(1.35, distance), fov: 34 },
    { yaw: 14, pitch: [8, 24], zoom: [0.85, 1.2] },
  );
  const sprites = useSprites(['glow', 'streak']);
  const flame = useRef<ViroNode>(null);
  const halo = useRef<ViroNode>(null);
  const woke = useRef(lit);

  // the glass of the lantern belongs to this scene only
  useEffect(() => {
    const before = painted('glass', 'stage_glass');
    return () => paint('glass', 'stage_glass', before);
  }, []);

  useEffect(() => {
    if (lit && !woke.current)
      burst({
        recipe: [
          {
            sprite: 'spark',
            colors: ['#ffe9a8', '#ff9d3c'],
            count: 26,
            life: [0.6, 1.2],
            size: [0.5, 0.05],
            speed: [
              [-0.8, 0.4, -0.4],
              [0.8, 2.2, 0.8],
            ],
            burst: 1.2,
            fall: 2,
            shine: true,
          },
        ],
        at: [0, 0.1, 0.02],
        height: 0.16,
      });
    woke.current = lit;
    let [warmth, since] = [lit ? 0 : 1, 0];
    return loop.onFrame(({ dt, time }) => {
      since += dt;
      warmth = mix(warmth, lit ? 1 : 0, ease(0.25, dt));
      const breath = Math.sin(time * 7.3) * 0.035 + Math.sin(time * 11.9) * 0.02;
      const grown = lit ? 1.2 * pop(since / 0.7) : 0.5;
      size(flame, [grown * (1 - breath * 0.6), grown * (1 + breath * (lit ? 1.4 : 0.5)), grown * (1 - breath * 0.6)]);
      turn(flame, [Math.sin(time * 1.7) * 3, Math.sin(time * 0.9) * 10, Math.sin(time * 2.3) * 4]);
      const glow = mix(0.32, 1 + breath * 1.5, warmth);
      size(halo, [glow, glow, glow]);
      paint('lamp', 'stage_lamp', [mix(0.16, 1.05, warmth) * (1 + breath), 0, 0, 0]);
      paint('glass', 'stage_glass', [mix(0.5, 1, warmth), mix(0.6, 0.86, warmth), mix(0.9, 0.62, warmth), 0.8]);
    });
  }, [lit]);

  const halos = sprites && spriteMaterial('glow', '#ff9b3d', 'shine');
  const beams = sprites && spriteMaterial('streak', '#5f74c4', 'shine');
  return (
    <>
      <Weather mood={lit ? LIT : DARK} shadowWidth={3.2} shadowMap={quality.shadowMap} shadowAt={[0, 0, -0.2]} />
      {/* a little in front of the lantern, so that its own brass gets some of the light */}
      <ViroOmniLight
        position={[0, 0.42, 0.42]}
        color="#ffb061"
        intensity={lit ? 9 : 0.9}
        attenuationStartDistance={0.4}
        attenuationEndDistance={4.6}
      />
      <Made name="attic-walls" build={() => writeGlb(atticWalls().document('walls'))} />
      <Made name="attic-table" build={() => writeGlb(table().document('table'))} />
      <Made name="lantern-body" build={() => writeGlb(lantern().document('lantern', SOLID))} />
      <Made
        name="lantern-glass"
        build={() => writeGlb(lantern().document('glass', ['glass']))}
        material="glass"
        shadow={false}
      />
      <ViroNode position={FLAME} ref={flame}>
        <Made
          key={String(lit)}
          name={lit ? 'wick-awake' : 'wick-asleep'}
          build={() => writeGlb(wick(lit).document('wick'))}
          material="lamp"
          shadow={false}
        />
      </ViroNode>
      <ViroNode position={[-0.4, 0, -0.22]} rotation={[0, 24, 0]}>
        <Made name="attic-books" build={() => writeGlb(books().document('books'))} />
      </ViroNode>
      <ViroNode position={[0.4, 0, -0.16]} rotation={[0, -20, 0]}>
        <Made name="attic-globe" build={() => writeGlb(snowGlobe().document('globe', SOLID))} />
        <Made
          name="attic-globe-glass"
          build={() => writeGlb(snowGlobe().document('glass', ['glass']))}
          material="glass"
          shadow={false}
        />
      </ViroNode>
      <ViroNode position={[0.62, 1.25, -2.1]}>
        <Made name="attic-window" build={() => writeGlb(atticWindow().document('window', SOLID))} />
        <Made
          name="attic-pane"
          build={() => writeGlb(atticWindow().document('pane', ['glow']))}
          material="flat"
          shadow={false}
        />
      </ViroNode>
      {beams ? (
        <ViroNode position={[0.24, 0.72, -1.2]} rotation={[0, 0, -24]}>
          <ViroQuad
            width={1.5}
            height={2.9}
            opacity={0.32}
            materials={[beams]}
            shadowCastingBitMask={0}
            ignoreEventHandling
          />
          <ViroQuad
            position={[0.2, 0, 0.3]}
            width={0.7}
            height={2.7}
            opacity={0.26}
            materials={[beams]}
            shadowCastingBitMask={0}
            ignoreEventHandling
          />
        </ViroNode>
      ) : null}
      {halos ? (
        <ViroNode ref={halo} position={[0, 0.19, -0.07]}>
          <ViroQuad
            width={1.5}
            height={1.5}
            opacity={lit ? 0.5 : 0.22}
            transformBehaviors={['billboard']}
            materials={[halos]}
            shadowCastingBitMask={0}
            ignoreEventHandling
          />
        </ViroNode>
      ) : null}
      <Air kind="dust" room={[1.3, 0.8, 0.8]} at={[0, 0.55, 0.1]} size={0.012} amount={60} />
    </>
  );
}
