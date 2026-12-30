/** Kinds of families. The simulator and the "can it be finished?" test play them with the real rules. */
import type { AgeBand } from '@game/core';

export interface Habit {
  id: string;
  title: string;
  /** Days of the week with an outing, 0 = Monday. On other days nobody opens the game. */
  weekdays: readonly number[];
  /** The usual round. */
  meters: number;
  ageBand: AgeBand;
  children: 1 | 2;
  /** Mini games and rhythm, 0-1. The average: every child is a little better or worse. */
  skill: number;
  /** How often the right face and the right charm are found at once, 0-1. The average as well. */
  insight: number;
  /** Every so many weeks it rains all week and the globe is played on the sofa. */
  rainEvery?: number;
  /** The joystick counts fully, for a child who cannot walk much. */
  gentle?: boolean;
  radiusM?: number;
  /** What the grown-ups order each month: the pass first, and as many Rainy-Day packs as the usual monthly cap allows. */
  orders?: 'pass-and-rides' | 'all-rides';
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const TUE_THU_SAT = [1, 3, 5];
const child = { ageBand: 'kid', children: 1, skill: 0.55, insight: 0.6, meters: 1200 } as const;

export const HABITS = [
  { ...child, id: 'three', title: 'Three outings a week', weekdays: TUE_THU_SAT },
  { ...child, id: 'siblings', title: 'The same, two children', weekdays: TUE_THU_SAT, children: 2 },
  { ...child, id: 'daily', title: 'An outing every day', weekdays: EVERY_DAY },
  { ...child, id: 'weekend', title: 'Weekends only', weekdays: [5, 6] },
  { ...child, id: 'rainy', title: 'Every other week it rains', weekdays: TUE_THU_SAT, rainEvery: 2 },
  {
    ...child,
    id: 'little',
    title: 'A four-year-old',
    weekdays: TUE_THU_SAT,
    ageBand: 'little',
    skill: 0.4,
    insight: 0.45,
    meters: 700,
    radiusM: 400,
  },
  { ...child, id: 'gentle', title: 'Gentle mode, joystick', weekdays: TUE_THU_SAT, gentle: true, meters: 1000 },
  { ...child, id: 'pass', title: 'Pays: pass and rides', weekdays: TUE_THU_SAT, orders: 'pass-and-rides' },
  { ...child, id: 'rides', title: 'Pays: only rides', weekdays: TUE_THU_SAT, orders: 'all-rides' },
  {
    ...child,
    id: 'rainy-rides',
    title: 'Pays: rides, and it rains',
    weekdays: TUE_THU_SAT,
    rainEvery: 2,
    orders: 'all-rides',
  },
] as const satisfies readonly Habit[];

export type HabitId = (typeof HABITS)[number]['id'];

/** Children who go out every day until all globes are free. Nobody pays anything. */
export const LONG_ROADS = [
  { ...child, id: 'road-kid', title: 'A child of eight', weekdays: EVERY_DAY },
  { ...HABITS[5], id: 'road-little', title: 'A four-year-old', weekdays: EVERY_DAY },
  { ...HABITS[6], id: 'road-gentle', title: 'Gentle mode, joystick', weekdays: EVERY_DAY },
] as const satisfies readonly Habit[];

/**
 * Three ages on one walk, as slow and as short as the youngest wants it. The gates of a stage are the same for all of
 * them, so that they reach the next one together.
 */
export const HAND_IN_HAND = [
  { ...HABITS[5], id: 'hand-little', title: 'A four-year-old, the youngest of three' },
  { ...child, id: 'hand-kid', title: 'A child of nine on the same walk', weekdays: TUE_THU_SAT, meters: 700 },
  {
    ...child,
    id: 'hand-tween',
    title: 'Somebody of fifteen on the same walk',
    weekdays: TUE_THU_SAT,
    ageBand: 'tween',
    skill: 0.7,
    insight: 0.8,
    meters: 700,
  },
] as const satisfies readonly Habit[];

/** Families that pay are compared with a free family that has the same luck, the same days and the same weather. */
export const FREE_TWIN: Partial<Record<HabitId, HabitId>> = { pass: 'three', rides: 'three', 'rainy-rides': 'rainy' };
/** Shortcuts replace the rain and nothing else: whoever pays must not get past a free family with the same days and dry weather. */
export const DRY_TWIN: HabitId = 'three';
