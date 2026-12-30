/** A snow globe wants to be shaken: a tap lets it rock on its table, and what lies in it whirls up and settles again. */
import { ViroNode } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { services } from '../../services/index.ts';
import { cameraNow } from '../camera/now.ts';
import { Particles } from '../effects/Effects.tsx';
import type { Layer } from '../effects/recipes.ts';
import type { Drift } from '../look/Air.tsx';
import { Air, DRIFTS } from '../look/Air.tsx';
import type { AirKind } from '../look/moods.ts';
import { useSprites } from '../look/sprite-materials.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { turn } from '../place.ts';
import { useCue } from '../scenes/use-cue.ts';
import { createSpring } from '../spring.ts';
import { useTarget } from '../targets.ts';
import { useCalm, useQuality } from '../use-quality.ts';

/** The foot stands so far below the middle of the glass. */
const FOOT = 0.62;
/** Seconds until the last flake lies still. */
const SETTLES_S = 8;
/** Degrees per second of the first push. */
const PUSH = 42;
/** Usual width of what floats in it. */
const SPECK = 0.02;

/** The specks of this globe, thrown up from the ground. Unit: the radius of the glass. */
export function whirlOf(drift: Drift, colors: readonly [string, string] | undefined): Layer {
  const width = SPECK * drift.size;
  return {
    sprite: drift.sprite,
    colors: colors ? [...colors] : drift.colors,
    count: Math.round(70 * drift.many),
    over: 0.7,
    life: [5.2, 7],
    size: [width, width],
    room: [0.5, 0.06, 0.5],
    height: 0.1,
    speed: [
      [-0.05, 0.16, -0.05],
      [0.05, 0.34, 0.05],
    ],
    fall: 0.085,
    spin: drift.spin,
    shine: drift.shine,
  };
}

interface ShakenProps {
  /** Metres from the middle of the glass to its edge. */
  glass: number;
  air: AirKind;
  colors?: readonly [string, string] | undefined;
  /** How many specks always float in it, on a good phone. */
  floating: number;
  /** A finger has touched the glass. Without it the glass gives no answer. */
  onTouch?: (() => void) | undefined;
  children: ReactNode;
}
export function Shaken({ glass, air, colors, floating, onTouch, children }: ShakenProps) {
  const calm = useCalm();
  const { level } = useQuality();
  const node = useRef<ViroNode>(null);
  const [spring] = useState(() => createSpring(60, 3.4));
  /** Counts the pushes. 0 = everything lies still. */
  const [whirls, setWhirls] = useState(0);
  const until = useRef(0);
  const side = useRef(1);

  const push = (strength: number): void => {
    if (calm) return;
    side.current = -side.current;
    spring.push(PUSH * Math.min(1, strength) * side.current);
    until.current = loop.frame.time + SETTLES_S;
    setWhirls((n) => n + 1);
  };
  useCue((cue) => {
    if (cue.cue === 'shake') push(cue.strength);
  });
  useTarget(() => {
    if (!onTouch || cameraNow.scale >= 1) return null;
    const unit = glass * cameraNow.scale;
    const answer = (): void => {
      services.audio.play('wind-chime');
      services.haptics.play('soft');
      onTouch();
      push(0.7);
    };
    return { at: [0, 0.3 * unit, 0], radius: unit, tap: { on: 'home' }, onTap: answer };
  });
  useEffect(
    () =>
      loop.onFrame(({ dt, time }) => {
        if (!spring.quiet) {
          const by = spring.step(dt);
          turn(node, [by * 0.35, 0, by]);
        }
        if (until.current && time > until.current) {
          until.current = 0;
          setWhirls(0);
        }
      }),
    [spring],
  );

  const drift = air === 'none' ? null : DRIFTS[air];
  const files = useSprites(drift ? [drift.sprite] : []);
  const down: V3 = [0, -FOOT, 0];
  const flakes = level !== 'low' && !calm;
  return (
    <ViroNode ref={node} position={down}>
      <ViroNode position={[0, FOOT, 0]}>
        {children}
        {flakes && floating ? (
          <Air kind={air} room={[0.55, 0.3, 0.55]} at={[0, 0.36, 0]} size={SPECK} amount={floating} />
        ) : null}
        {flakes && whirls && drift && files ? (
          <Particles key={whirls} layer={whirlOf(drift, colors)} file={files[drift.sprite]!} height={1} grow={1} />
        ) : null}
      </ViroNode>
    </ViroNode>
  );
}
