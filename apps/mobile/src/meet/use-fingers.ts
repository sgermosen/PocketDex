import type { Vec2 } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useManualGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { RibbonPoint } from '../fx/index.ts';
import { addPoint } from '../fx/index.ts';
import { useInFront } from '../nav/index.ts';
import type { Hand, Measures } from './hands.ts';
import { lineFor, NOBODY, wayOf } from './hands.ts';

const IDLE = { finger: NOBODY, sure: false, kept: 0, way: 0, sinceTick: 0 };
/** What a finger has done that has no line. */
interface Loose {
  id: number;
  path: RibbonPoint[];
}

export interface FingersProps {
  /** Two at most: one person has one line, two people have one half each. Points of the pane. */
  lines: ReadonlyArray<{ open: boolean; waits: boolean; at: Vec2; length: number; ribbon: SharedValue<RibbonPoint[]> }>;
  measures: Measures;
  onBegin(line: number, goesOn: boolean): void;
  /** Twelve times on a whole line. way = points since the finger came down. */
  onTick(line: number, way: number): void;
  /** kept = so many points of `drawn` lay there before the finger came. */
  onLift(line: number, drawn: RibbonPoint[], way: number, kept: number): void;
}

/** Fingers draw the lines, each its own. Everything runs on the UI thread, so that the ribbon stays under the finger. */
export function useFingers({ lines, measures, onBegin, onTick, onLift }: FingersProps) {
  const hands = useSharedValue<Hand[]>([]);
  const loose = useSharedValue<Loose[]>([]);
  const [lifts, setLifts] = useState(0);
  const latest = useRef({ onBegin, onTick, onLift });
  latest.current = { onBegin, onTick, onLift };
  const tell = useMemo(
    () => ({
      begin: (line: number, goesOn: boolean) => latest.current.onBegin(line, goesOn),
      tick: (line: number, way: number) => latest.current.onTick(line, way),
      lift: (line: number, drawn: RibbonPoint[], way: number, kept: number) => {
        latest.current.onLift(line, drawn, way, kept);
        setLifts((count) => count + 1);
      },
    }),
    [],
  );
  const known = lines.map(({ open, waits, at }) => ({ open, waits, at: { x: at.x, y: at.y } }));
  const key = JSON.stringify(known);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key says everything about them, and every lift opens its line again
  useEffect(() => {
    scheduleOnUI(() => {
      'worklet';
      hands.value = known.map((one, i) => ({ ...(hands.value[i] ?? IDLE), ...one }));
    });
  }, [key, lifts]);

  const ribbons = lines.map((line) => line.ribbon);
  const ticks = lines.map((line) => line.length / 12);

  /** Gives this finger a line, if it wants to draw and there is one for it. */
  const begin = (id: number, path: RibbonPoint[]): void => {
    'worklet';
    const others = loose.value.filter((one) => one.id !== id);
    const found = lineFor(hands.value, path, measures);
    const ribbon = found && ribbons[found.line];
    if (!found || !ribbon) {
      loose.value = [...others, { id, path }];
      return;
    }
    const { line, sure } = found;
    const goesOn = sure && hands.value[line]!.waits;
    const before = goesOn ? ribbon.value : [];
    ribbon.value = [...before, ...path];
    const mine = { finger: id, sure, kept: before.length, way: wayOf(path), sinceTick: 0 };
    hands.value = hands.value.map((hand, i) => (i === line ? { ...hand, ...mine } : hand));
    // a thumb that has slipped a little while nobody was drawing starts from there again
    loose.value = others.map((one) => ({ id: one.id, path: one.path.slice(-1) }));
    scheduleOnRN(tell.begin, line, goesOn);
  };
  const move = (id: number, p: RibbonPoint): void => {
    'worklet';
    const line = hands.value.findIndex((hand) => hand.finger === id);
    const ribbon = ribbons[line];
    if (!ribbon) {
      const path = loose.value.find((one) => one.id === id)?.path;
      const further = path && addPoint(path, p, 5, 400);
      if (further && further !== path) begin(id, further);
      return;
    }
    const before = ribbon.value;
    const after = addPoint(before, p, 5, 400);
    if (after === before) return;
    ribbon.value = after;
    const from = before[before.length - 1];
    const to = after[after.length - 1]!;
    const step = from ? Math.hypot(to.x - from.x, to.y - from.y) : 0;
    const hand = hands.value[line]!;
    const tick = hand.sinceTick + step >= ticks[line]!;
    const way = hand.way + step;
    const sinceTick = tick ? 0 : hand.sinceTick + step;
    hands.value = hands.value.map((one, i) => (i === line ? { ...one, way, sinceTick } : one));
    if (tick) scheduleOnRN(tell.tick, line, way);
  };
  const up = (id: number): void => {
    'worklet';
    loose.value = loose.value.filter((one) => one.id !== id);
    const line = hands.value.findIndex((hand) => hand.finger === id);
    const ribbon = ribbons[line];
    if (!ribbon) return;
    const { way, kept } = hands.value[line]!;
    // closed until it is clear what has become of the ribbon, so that a quick finger does not mix two of them
    hands.value = hands.value.map((hand, i) => (i === line ? { ...hand, finger: NOBODY, open: false } : hand));
    scheduleOnRN(tell.lift, line, ribbon.value, way, kept);
  };

  // something lies over the pane, for example because somebody walks on: the finger below it has let go
  const inFront = useInFront();
  const letGo = useRef(up);
  letGo.current = up;
  useEffect(() => {
    if (inFront) return;
    const lift = letGo.current;
    scheduleOnUI(() => {
      'worklet';
      for (const { finger } of hands.value) if (finger !== NOBODY) lift(finger);
      loose.value = [];
    });
  }, [inFront, hands, loose]);

  return useManualGesture({
    onTouchesDown: (event) => {
      'worklet';
      for (const { id, x, y } of event.changedTouches) begin(id, [{ x, y }]);
    },
    onTouchesMove: (event) => {
      'worklet';
      for (const { id, x, y } of event.changedTouches) move(id, { x, y });
    },
    onTouchesUp: (event) => {
      'worklet';
      for (const { id } of event.changedTouches) up(id);
    },
    onTouchesCancel: (event) => {
      'worklet';
      for (const { id } of event.changedTouches) up(id);
    },
  });
}
