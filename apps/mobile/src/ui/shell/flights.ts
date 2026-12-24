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

export const piecesFor = (amount: number): number =>
  Math.max(1, Math.min(HANDFUL, Math.round(amount <= 5 ? amount : 4 + Math.log2(amount / 5))));

/** by: 1 = these groups have taken off, -1 = they will never arrive. */
const count = (groups: readonly Reward[], by: 1 | -1): void => {
  if (!groups.length) return;
  useFlights.setState((state) => {
    const onTheWay = { ...state.onTheWay };
    for (const { to } of groups) onTheWay[to] = Math.max(0, (onTheWay[to] ?? 0) + by);
    return { onTheWay };
  });
};

const kindOf = (reward: Reward): string => `${reward.to}:${reward.icon}`;
/** Same kinds become one group. Large sums would otherwise fill the sky. */
export function together(rewards: readonly Reward[]): Reward[] {
  const groups = new Map<string, Reward>();
  for (const reward of rewards) {
    if (reward.amount <= 0) continue;
    const known = groups.get(kindOf(reward));
    groups.set(kindOf(reward), known ? { ...known, amount: known.amount + reward.amount } : reward);
  }
  return [...groups.values()];
}

let hudThere = true;
let kept: Reward[] = [];

/**
 * The HUD has come in or gone. What is earned while it is away (in an encounter, in a Cheer-Off) waits and flies as soon as
 * it is back. Until then the HUD keeps its old numbers.
 */
export function setHudThere(there: boolean): void {
  hudThere = there;
  if (!there || !kept.length) return;
  const waiting = kept;
  kept = [];
  void takeOff(waiting);
}

/** from: place on the screen, default a little above the middle. Rewards without a visible place are left out. */
export async function flyRewards(rewards: readonly Reward[], from?: Spot): Promise<void> {
  const groups = together(rewards);
  if (hudThere) {
    // at once, not after measuring: otherwise the number in the HUD runs before its reward has taken off
    count(groups, 1);
    return takeOff(groups, from);
  }
  const known = new Set(kept.map(kindOf));
  count(
    groups.filter((group) => !known.has(kindOf(group))),
    1,
  );
  kept = together([...kept, ...groups]);
}

/** Some places only appear when something is on its way to them, for example the thread. */
async function spotOf(target: FlightTarget): Promise<Spot | null> {
  if (!places.has(target)) await new Promise((done) => setTimeout(done, 90));
  // no bag in sight: the keeper puts it in
  const place = places.get(target) ?? (target === 'bag' ? places.get('keeper') : undefined);
  return place ? measured(place) : null;
}

async function takeOff(groups: readonly Reward[], from?: Spot): Promise<void> {
  const start = from ?? { x: screen.width / 2, y: screen.height * 0.46 };
  const spots = await Promise.all(groups.map((group) => spotOf(group.to)));
  const flying = groups.flatMap((group, order): FlyingThing[] => {
    const at = spots[order];
    if (!at) return [];
    return Array.from({ length: piecesFor(group.amount) }, (_, turn) => ({
      id: nextId++,
      icon: group.icon,
      to: group.to,
      from: start,
      at,
      turn: turn + order * 2,
      first: turn === 0,
    }));
  });
  count(
    groups.filter((_, order) => !spots[order]),
    -1,
  );
  if (flying.length) useFlights.setState((state) => ({ flying: [...state.flying, ...flying] }));
}

export function landed(thing: FlyingThing): void {
  useFlights.setState((state) => ({
    flying: state.flying.filter((one) => one.id !== thing.id),
    arrived: { ...state.arrived, [thing.to]: (state.arrived[thing.to] ?? 0) + 1 },
    ...(thing.first
      ? { onTheWay: { ...state.onTheWay, [thing.to]: Math.max(0, (state.onTheWay[thing.to] ?? 1) - 1) } }
      : {}),
  }));
}
