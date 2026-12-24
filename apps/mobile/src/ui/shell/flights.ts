/**
 * Rewards fly from where they were earned into their place in the HUD. The places register themselves, whoever gives
 * a reward only says what and how much: flyRewards([{ icon: 'light', amount: 5, to: 'light' }], from).
 */
import type { ComponentRef } from 'react';
import type { View } from 'react-native';
import { create } from 'zustand';
import type { IconName } from '../icons/names.ts';

export type FlightTarget = 'light' | 'buttons' | 'thread' | 'keeper' | 'bag' | 'garden' | 'album';
export interface Spot {
  x: number;
  y: number;
}
export interface Reward {
  icon: IconName;
  /** How many were earned. More than a handful still flies as a handful. */
  amount: number;
  to: FlightTarget;
}
export interface FlyingThing {
  id: number;
  icon: IconName;
  to: FlightTarget;
  from: Spot;
  at: Spot;
  /** Position in its group, for the delay. */
  turn: number;
  /** The first arrival lets the number in the HUD run. */
  first: boolean;
}

interface FlightStore {
  flying: FlyingThing[];
  /** Flights on their way, by target. */
  onTheWay: Partial<Record<FlightTarget, number>>;
  /** Counts arrivals, so that the target can hop. */
  arrived: Partial<Record<FlightTarget, number>>;
}
export const useFlights = create<FlightStore>(() => ({ flying: [], onTheWay: {}, arrived: {} }));

/** The view on the screen, as a ref gives it. */
export type Place = ComponentRef<typeof View>;
const places = new Map<FlightTarget, Place>();
let screen: { width: number; height: number } = { width: 390, height: 844 };
let nextId = 1;
/** Few pictures say "many" just as well and keep every phone fast. */
export const HANDFUL = 7;

export const setFlightScreen = (size: { width: number; height: number }): void => {
  screen = size;
};
export function registerTarget(target: FlightTarget, view: Place | null): void {
  if (view) places.set(target, view);
  else places.delete(target);
}
const measured = (view: Place): Promise<Spot | null> =>
  new Promise((done) => {
    view.measureInWindow((x, y, width, height) => done(width > 0 ? { x: x + width / 2, y: y + height / 2 } : null));
  });

export const piecesFor = (amount: number): number => Math.max(1, Math.min(HANDFUL, Math.round(amount <= 5 ? amount : 4 + Math.log2(amount / 5))));

const count = (targets: Iterable<FlightTarget>, by: 1 | -1): void =>
  useFlights.setState((state) => {
    const onTheWay = { ...state.onTheWay };
    for (const target of targets) onTheWay[target] = Math.max(0, (onTheWay[target] ?? 0) + by);
    return { onTheWay };
  });

/** from: place on the screen, default a little above the middle. Rewards without a visible place are left out. */
export async function flyRewards(rewards: readonly Reward[], from?: Spot): Promise<void> {
  const start = from ?? { x: screen.width / 2, y: screen.height * 0.46 };
  const wanted = rewards.filter((reward) => reward.amount > 0 && places.has(reward.to));
  // at once, not after measuring: otherwise the number in the HUD runs before its reward has taken off
  count(
    wanted.map((reward) => reward.to),
    1,
  );
  const spots = await Promise.all(wanted.map((reward) => measured(places.get(reward.to)!)));
  const flying: FlyingThing[] = [];
  wanted.forEach((reward, group) => {
    const at = spots[group];
    if (!at) return;
    const pieces = piecesFor(reward.amount);
    for (let turn = 0; turn < pieces; turn++) {
      flying.push({ id: nextId++, icon: reward.icon, to: reward.to, from: start, at, turn: turn + group * 2, first: turn === 0 });
    }
  });
  count(
    wanted.filter((_, group) => !spots[group]).map((reward) => reward.to),
    -1,
  );
  if (flying.length) useFlights.setState((state) => ({ flying: [...state.flying, ...flying] }));
}

export function landed(thing: FlyingThing): void {
  useFlights.setState((state) => ({
    flying: state.flying.filter((one) => one.id !== thing.id),
    arrived: { ...state.arrived, [thing.to]: (state.arrived[thing.to] ?? 0) + 1 },
    ...(thing.first ? { onTheWay: { ...state.onTheWay, [thing.to]: Math.max(0, (state.onTheWay[thing.to] ?? 1) - 1) } } : {}),
  }));
}
