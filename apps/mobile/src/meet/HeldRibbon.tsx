import type { Vec2 } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { RibbonPoint } from '../fx/index.ts';
import { evenly, partOf } from '../fx/ribbon.ts';
import { services } from '../services/index.ts';
import { IconButton, useText } from '../ui/index.ts';
import { Board } from './Board.tsx';
import type { RibbonWayProps } from './DrawnRibbon.tsx';
import { DRAWN_FOR_YOU, SIGNS } from './DrawnRibbon.tsx';
import { onGlass, useGlass } from './glass.ts';
import { HoldButton } from './HoldButton.tsx';
import { RibbonOnGlass } from './Ribbon.tsx';
import { useRibbonSound } from './ribbon-sound.ts';
import { strandsOf } from './tracing.ts';

/** So long does a whole ribbon draw itself. Half of it for each half of a duet. */
const WHOLE_MS = 3_000;

/** For hands that cannot follow a line: as long as somebody holds a big button, the ribbon draws itself. Letting go only pauses. */
export function HeldRibbon({ seal, tint, duet, onHands, onDone }: RibbonWayProps) {
  const t = useText();
  const { place, onRoom, onFoot } = useGlass();
  const size = place?.size ?? 0;
  const lines = useMemo(() => strandsOf(seal, duet).map((line) => onGlass(line, size)), [seal, duet, size]);
  const [there, setThere] = useState<readonly number[]>([]);
  const [held, setHeld] = useState<readonly number[]>([]);
  const [closing, setClosing] = useState(false);
  const sound = useRibbonSound();
  const hums = held.some((line) => !there.includes(line));
  useEffect(() => {
    if (!hums) sound.rest();
  }, [hums, sound]);

  const all = there.length === lines.length;
  const latest = useRef(onDone);
  latest.current = onDone;
  const told = useRef(false);
  useEffect(() => {
    if (!all || told.current) return;
    services.haptics.play('success');
    if (duet) services.audio.play('duet-joined');
    const timer = setTimeout(() => {
      told.current = true;
      setClosing(true);
      latest.current({ quality: DRAWN_FOR_YOU, duet });
    }, 300);
    return () => clearTimeout(timer);
  }, [all, duet]);

  const ribbons = lines.map((_, i) => ({
    held: held.includes(i),
    there: there.includes(i),
    hold: (on: boolean) => setHeld((old) => [...old.filter((one) => one !== i), ...(on ? [i] : [])]),
    finish: () => setThere((old) => (old.includes(i) ? old : [...old, i])),
  }));
  return (
    <Board
      seal={seal}
      place={place}
      onRoom={onRoom}
      onFoot={onFoot}
      word={duet ? 'holdDuet' : 'hold'}
      closing={closing}
      onItself={() => setHeld(lines.map((_, i) => i))}
      foot={
        <>
          {ribbons.map((ribbon, i) => (
            <HoldButton
              key={i}
              label={t('encounter.ribbon.button.hold')}
              icon={SIGNS[i]!}
              colour={tint[i] ?? tint[0]}
              onHold={ribbon.hold}
              onActivate={() => ribbon.hold(true)}
              testID={`ribbon-hold-${i + 1}`}
            />
          ))}
          <IconButton
            icon={duet ? 'pointing-hand' : 'hand-in-hand'}
            label={t(`encounter.ribbon.button.${duet ? 'alone' : 'together'}`)}
            onPress={onHands}
            testID="ribbon-hands"
          />
        </>
      }
    >
      {lines.map((line, i) => (
        <SelfDrawn
          key={i}
          line={line}
          ms={WHOLE_MS / lines.length}
          colour={tint[i] ?? tint[0]}
          sign={i}
          held={ribbons[i]!.held}
          there={ribbons[i]!.there}
          onGrow={sound.grow}
          onFull={ribbons[i]!.finish}
        />
      ))}
    </Board>
  );
}

interface SelfDrawnProps {
  line: readonly Vec2[];
  ms: number;
  colour: string;
  sign: number;
  held: boolean;
  there: boolean;
  onGrow(share: number): void;
  onFull(): void;
}
function SelfDrawn({ line, ms, colour, sign, held, there, onGrow, onFull }: SelfDrawnProps) {
  const way = useSharedValue(0);
  const even = useMemo(() => evenly(line, 4), [line]);
  const points = useDerivedValue(() => partOf(even, way.value));
  const latest = useRef({ onGrow, onFull });
  latest.current = { onGrow, onFull };
  const tell = useMemo(
    () => ({ grow: (share: number) => latest.current.onGrow(share), full: () => latest.current.onFull() }),
    [],
  );
  useEffect(() => {
    if (!held) return;
    way.value = withTiming(1, { duration: ms * (1 - way.value), easing: Easing.linear }, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(tell.full);
    });
    return () => cancelAnimation(way);
  }, [held, ms, way, tell]);
  useAnimatedReaction(
    () => Math.floor(way.value * 12),
    (step, before) => {
      if (before !== null && step > before) scheduleOnRN(tell.grow, step / 12);
    },
  );
  return (
    <RibbonOnGlass
      line={line}
      rest={[]}
      points={points as unknown as SharedValue<RibbonPoint[]>}
      colour={colour}
      icon={SIGNS[sign]!}
      state={there ? 'there' : 'busy'}
    />
  );
}
