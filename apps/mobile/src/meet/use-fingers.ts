import type { Vec2 } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useManualGesture } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { RibbonPoint } from '../fx/index.ts';
import { addPoint } from '../fx/index.ts';
import { useInFront } from '../nav/index.ts';

/** One line that waits for a finger, or follows one. */
interface Hand {
  /** Id of the touch that draws it. */
  finger: number;
  open: boolean;
  /** Half a ribbon lies there already, and a finger near its end goes on. */
  waits: boolean;
  /** Place of its light. */
  at: RibbonPoint;
  /** Drawn since the finger came down, and since the last tick. */
  way: number;
  sinceTick: number;
}
const NOBODY = -1;
const IDLE = { finger: NOBODY, way: 0, sinceTick: 0 };

export interface FingersProps {
  /** Two at most: one person has one line, two people have one half each. Points of the pane. */
  lines: ReadonlyArray<{ open: boolean; waits: boolean; at: Vec2; length: number; ribbon: SharedValue<RibbonPoint[]> }>;
  /** A finger this near to the light goes on with the ribbon that waits there. */
  reach: number;
  onBegin(line: number, goesOn: boolean): void;
  /** Twelve times on a whole line. way = points since the finger came down. */
  onTick(line: number, way: number): void;
  onLift(line: number, drawn: RibbonPoint[]): void;
}

/**
 * Whose finger draws which line. Everything runs on the UI thread, so that the ribbon stays under the finger. A touch belongs to the
 * nearest light that is free, until it is lifted.
 */
export function useFingers({ lines, reach, onBegin, onTick, onLift }: FingersProps) {
  const hands = useSharedValue<Hand[]>([]);
  const [lifts, setLifts] = useState(0);
  const latest = useRef({ onBegin, onTick, onLift });
  latest.current = { onBegin, onTick, onLift };
  const tell = useMemo(
    () => ({
      begin: (line: number, goesOn: boolean) => latest.current.onBegin(line, goesOn),
      tick: (line: number, way: number) => latest.current.onTick(line, way),
      lift: (line: number, drawn: RibbonPoint[]) => {
        latest.current.onLift(line, drawn);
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

  const down = (id: number, p: RibbonPoint): void => {
    'worklet';
    let line = -1;
    let near = Number.POSITIVE_INFINITY;
    hands.value.forEach((hand, i) => {
      const far = Math.hypot(p.x - hand.at.x, p.y - hand.at.y);
      if (!hand.open || hand.finger !== NOBODY || far >= near) return;
      near = far;
      line = i;
    });
    const ribbon = ribbons[line];
    if (!ribbon) return;
    const goesOn = hands.value[line]!.waits && near < reach;
    ribbon.value = goesOn ? addPoint(ribbon.value, p, 5, 400) : [p];
    hands.value = hands.value.map((hand, i) => (i === line ? { ...hand, finger: id, way: 0, sinceTick: 0 } : hand));
    scheduleOnRN(tell.begin, line, goesOn);
  };
  const move = (id: number, p: RibbonPoint): void => {
    'worklet';
    const line = hands.value.findIndex((hand) => hand.finger === id);
    const ribbon = ribbons[line];
    if (!ribbon) return;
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
    const line = hands.value.findIndex((hand) => hand.finger === id);
    const ribbon = ribbons[line];
    if (!ribbon) return;
    // closed until it is clear what has become of the ribbon, so that a quick finger does not mix two of them
    hands.value = hands.value.map((hand, i) => (i === line ? { ...hand, finger: NOBODY, open: false } : hand));
    scheduleOnRN(tell.lift, line, ribbon.value);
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
    });
  }, [inFront, hands]);

  return useManualGesture({
    onTouchesDown: (event) => {
      'worklet';
      for (const { id, x, y } of event.changedTouches) down(id, { x, y });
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
