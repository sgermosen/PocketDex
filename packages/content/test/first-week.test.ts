/** Brothers and sisters of four, nine and fifteen walk together: each of them has a good first week, and nobody runs ahead. */
import { describe, expect, it } from 'vitest';
import { content } from '../src/index.ts';
import type { FamilyResult } from './family/index.ts';
import { HAND_IN_HAND, playFamily } from './family/index.ts';

const FAMILIES = 10;
const DAYS = 21;
const WEEK = 7;

const played = HAND_IN_HAND.map((habit) => ({
  title: habit.title,
  children: Array.from({ length: FAMILIES }, (_, number) => playFamily(content, habit, number, DAYS)[0]!),
}));
const middle = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
const walksOfWeekOne = ({ diary }: FamilyResult) => diary.outings.filter((o) => o.kind === 'walk' && o.day <= WEEK);
/** Stages that were done after so many outings. */
const stagesAfter = ({ diary }: FamilyResult, outings: number): number =>
  Object.values(diary.stages).filter((n) => n <= outings).length;

describe.each(played)('$title', ({ children }) => {
  it('helps somebody in every outing of the first week', () => {
    const walks = children.flatMap(walksOfWeekOne);
    expect(walks.length).toBeGreaterThanOrEqual(FAMILIES * 2);
    expect(Math.min(...walks.map((o) => o.helped))).toBeGreaterThanOrEqual(3);
  });

  it('has a dozen pages and four stages after a week, and never an outing without a new face', () => {
    expect(Math.min(...children.map((c) => c.diary.pages[WEEK]!))).toBeGreaterThanOrEqual(12);
    expect(Math.min(...children.map((c) => stagesAfter(c, 3)))).toBeGreaterThanOrEqual(4);
    expect(children.flatMap(walksOfWeekOne).filter((o) => !o.newPages)).toEqual([]);
  });

  it('sees the first Glow-Up in the second or third outing, and wins the first Cheer-Off in two tries at most', () => {
    expect(middle(children.map((c) => c.diary.firstGlowUp ?? Number.POSITIVE_INFINITY))).toBeLessThanOrEqual(3);
    for (const { diary } of children) expect(diary.tries['ch-04'], 'ch-04').toBeLessThanOrEqual(2);
  });
});

it('nobody runs ahead: after three weeks all three are at the same stage, give or take one', () => {
  const stages = played.map(({ children }) => middle(children.map((c) => stagesAfter(c, DAYS))));
  expect(Math.max(...stages) - Math.min(...stages), stages.join(' ')).toBeLessThanOrEqual(1);
});
