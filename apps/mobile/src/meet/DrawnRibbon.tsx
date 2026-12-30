import { strandsOf } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GestureDetector } from 'react-native-gesture-handler';
import type { RibbonPoint } from '../fx/index.ts';
import { services } from '../services/index.ts';
import type { IconName } from '../ui/index.ts';
import { Button, useText } from '../ui/index.ts';
import type { RibbonWord } from './Board.tsx';
import { Board } from './Board.tsx';
import { useGlass } from './glass.ts';
import { offGlass, onGlass } from './pane.ts';
import { RibbonOnGlass, SETTLE_MS, useRibbon } from './Ribbon.tsx';
import type { RibbonBoardProps } from './RibbonBoard.tsx';
import { useRibbonSound } from './ribbon-sound.ts';
import type { Strand } from './tracing.ts';
import { anew, lifted, untouched } from './tracing.ts';
import { useFingers } from './use-fingers.ts';

export interface RibbonWayProps extends RibbonBoardProps {
  duet: boolean;
  /** One hand or two. */
  onHands(): void;
}

/** One sign for each hand of a duet. */
export const SIGNS: readonly IconName[] = ['heart', 'star'];
/** What a ribbon is worth that the phone has drawn for somebody. */
export const DRAWN_FOR_YOU = 0.9;

const lengthOf = (line: readonly RibbonPoint[]): number =>
  line.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - line[i - 1]!.x, p.y - line[i - 1]!.y) : 0), 0);

/** Fingers draw on the glass. Nothing runs, nothing is counted, and the third ribbon is always good. */
export function DrawnRibbon({ seal, tint, tolerance, duet, onHands, onDone }: RibbonWayProps) {
  const t = useText();
  const glass = useGlass();
  const size = glass.place?.size ?? 0;
  const [strands, setStrands] = useState(() => strandsOf(seal, duet).map(untouched));
  const [drawing, setDrawing] = useState<readonly number[]>([]);
  const [word, setWord] = useState<RibbonWord>(duet ? 'duet' : 'draw');
  const [closing, setClosing] = useState(false);
  const ribbons = [useRibbon(size), useRibbon(size)];
  const sound = useRibbonSound();
  /** What the fingers have done since the last picture. */
  const now = useRef({ strands, drawing });

  const change = (line: number, strand: Strand): void => {
    now.current.strands = now.current.strands.map((one, i) => (i === line ? strand : one));
    setStrands(now.current.strands);
  };
  const draws = (line: number, on: boolean): void => {
    const others = now.current.drawing.filter((one) => one !== line);
    now.current.drawing = on ? [...others, line] : others;
    setDrawing(now.current.drawing);
    if (now.current.drawing.length === 0) sound.rest();
  };

  const shapes = useMemo(
    () =>
      strands.map(({ line, rest }) => {
        const whole = onGlass(line, size);
        return { line: whole, rest: onGlass(rest, size), length: lengthOf(whole) };
      }),
    [strands, size],
  );

  const gesture = useFingers({
    reach: size * 0.24,
    lines: strands.map(({ quality, had }, i) => ({
      open: quality === null && size > 0,
      waits: had > 0,
      at: shapes[i]!.rest[0] ?? { x: 0, y: 0 },
      length: shapes[i]!.length,
      ribbon: ribbons[i]!.drawn,
    })),
    onBegin: (line, goesOn) => {
      services.haptics.play('soft');
      ribbons[line]!.begin();
      draws(line, true);
      if (!goesOn) change(line, anew(now.current.strands[line]!));
    },
    onTick: (line, way) => sound.grow(now.current.strands[line]!.had + way / shapes[line]!.length),
    onLift: (line, drawn) => {
      draws(line, false);
      const hand = offGlass(drawn, size);
      const { verdict, strand } = lifted(now.current.strands[line]!, hand, tolerance);
      change(line, strand);
      const ribbon = ribbons[line]!;
      if (verdict === 'touch' && strand.had === 0) ribbon.fall();
      if (verdict === 'more') setWord('more');
      if (verdict === 'again') {
        ribbon.fall();
        services.haptics.play('soft');
        setWord(strand.before === 1 ? 'again' : 'nearly');
      }
      if (verdict === 'taken') {
        ribbon.settle(onGlass(strand.line, size), drawn);
        services.haptics.play('light');
        // the other one has not begun yet: it is their turn
        if (now.current.drawing.length === 0 && now.current.strands.some(({ quality }) => quality === null))
          setWord('half');
      }
    },
  });

  const there = strands.every(({ quality }) => quality !== null);
  const latest = useRef(onDone);
  latest.current = onDone;
  const told = useRef(false);
  useEffect(() => {
    if (!there || told.current) return;
    services.haptics.play('success');
    if (duet) services.audio.play('duet-joined');
    const timer = setTimeout(() => {
      told.current = true;
      setClosing(true);
      const all = now.current.strands.map(({ quality }) => quality ?? 0);
      latest.current({ quality: all.reduce((sum, one) => sum + one, 0) / all.length, duet });
    }, SETTLE_MS + 80);
    return () => clearTimeout(timer);
  }, [there, duet]);

  /** The phone draws whatever is still missing. */
  const drawItself = (): void => {
    now.current.strands.forEach((strand, line) => {
      if (strand.quality !== null) return;
      const whole = onGlass(strand.line, size);
      ribbons[line]!.settle(whole, whole);
      change(line, { ...strand, had: 1, rest: [], quality: DRAWN_FOR_YOU });
    });
  };

  return (
    <Board
      seal={seal}
      glass={glass}
      word={word}
      closing={closing}
      onItself={drawItself}
      touch={(pane) => <GestureDetector gesture={gesture}>{pane}</GestureDetector>}
      buttons={
        <Button
          label={t(`encounter.ribbon.button.${duet ? 'alone' : 'together'}`)}
          icon={duet ? 'pointing-hand' : 'hand-in-hand'}
          kind="secondary"
          onPress={onHands}
          testID="ribbon-hands"
        />
      }
    >
      {strands.map(({ quality }, i) => (
        <RibbonOnGlass
          key={i}
          line={shapes[i]!.line}
          rest={shapes[i]!.rest}
          points={ribbons[i]!.points}
          opacity={ribbons[i]!.opacity}
          colour={tint[i] ?? tint[0]}
          icon={SIGNS[i]!}
          state={quality !== null ? 'there' : drawing.includes(i) ? 'busy' : 'waits'}
        />
      ))}
    </Board>
  );
}
