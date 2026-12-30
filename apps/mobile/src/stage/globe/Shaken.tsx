/** A snow globe wants to be shaken: a tap lets it rock on its table, and what lies in it whirls up and settles again. */
import { ViroNode } from '@reactvision/react-viro';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { services } from '../../services/index.ts';
import { cameraNow } from '../camera/now.ts';
import { Particles } from '../effects/Effects.tsx';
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
import { SPECK, whirlOf } from './small-moves.ts';

/** The foot stands so far below the middle of the glass. */
const FOOT = 0.62;
/** Seconds until the last flake lies still. */
const SETTLES_S = 8;
/** Degrees per second of the first push. */
const PUSH = 42;

interface ShakenProps {
  /** Metres from the middle of the glass to its edge. */
  glass: number;
  air: AirKind;
  colors?: readonly [string, string] | undefined;
  /** How many specks always float in it, on a good phone. */
  floating: number;
  /** A finger has touched the glass. Without it the glass gives no answer. */
  onTouch?: (() => void) | undefined;
  /** Counts how often somebody has gone through the glass: that makes a breath of wind. */
  passed: number;
  children: ReactNode;
}
export function Shaken({ glass, air, colors, floating, onTouch, passed, children }: ShakenProps) {
  const calm = useCalm();
  const { level } = useQuality();
  const node = useRef<ViroNode>(null);
  const [spring] = useState(() => createSpring(60, 3.4));
  /** Counts the pushes. 0 = everything lies still. */
  const [whirls, setWhirls] = useState(0);
  const until = useRef(0);
  const side = useRef(1);

  const whirl = useCallback((): void => {
    until.current = loop.frame.time + SETTLES_S;
    setWhirls((n) => n + 1);
  }, []);
  const push = (strength: number): void => {
    if (calm) return;
    side.current = -side.current;
    spring.push(PUSH * Math.min(1, strength) * side.current);
    whirl();
  };
  useEffect(() => {
    if (!passed) return;
    services.audio.play('wind-chime', { volume: 0.7 });
    whirl();
  }, [passed, whirl]);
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
        {flakes && whirls && drift && files
          ? whirlOf(drift, colors).map((layer, i) => (
              <Particles key={`${whirls}-${i}`} layer={layer} file={files[drift.sprite]!} height={1} grow={1} />
            ))
          : null}
      </ViroNode>
    </ViroNode>
  );
}
