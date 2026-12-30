import type { SealId, Vec2 } from '@game/core';
import { distance, Rng, SEAL_PATHS, SEALS, strandsOf } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Strand } from '../../src/meet/tracing.ts';
import { anew, lifted, nearestOf, restOf, TRIES, untouched } from '../../src/meet/tracing.ts';

const draw = (line: readonly Vec2[], drawn: readonly Vec2[], strand: Partial<Strand> = {}) =>
  lifted({ ...untouched(line), ...strand }, drawn, 1);

/** The hand of a small child: slow, wide swings beside the line, and a little shaking on top. */
function shaky(line: readonly Vec2[], seed: number): Vec2[] {
  const rng = new Rng(seed);
  const swing = rng.next() * 6;
  return line.map((p, i) => ({
    x: p.x + Math.sin(i / 7 + swing) * 0.032 + (rng.next() - 0.5) * 0.02,
    y: p.y + Math.cos(i / 9 + swing) * 0.032 + (rng.next() - 0.5) * 0.02,
  }));
}

describe.each(SEALS)('%s', (seal: SealId) => {
  const line = SEAL_PATHS[seal];

  it('is taken when it is drawn well, in both directions', () => {
    const { verdict, strand } = draw(line, line);
    expect(verdict).toBe('taken');
    expect(strand.quality).toBeCloseTo(1, 1);
    expect(draw(line, [...line].reverse()).verdict).toBe('taken');
  });

  it('is taken from the shaky hand of a small child', () => {
    for (let seed = 1; seed <= 20; seed++) expect(draw(line, shaky(line, seed)).verdict, `hand ${seed}`).toBe('taken');
  });

  it('is drawn once more when it became another shape, but the third one is always taken', () => {
    const other = SEAL_PATHS[seal === 'zigzag' ? 'circle' : 'zigzag'];
    let strand = untouched(line);
    const verdicts = Array.from({ length: TRIES }, () => {
      const lift = lifted(strand, other, 1);
      strand = lift.strand;
      return lift.verdict;
    });
    expect(verdicts).toEqual(['again', 'again', 'taken']);
  });

  it('waits when the finger lets go on the way, and is finished from there', () => {
    const half = Math.ceil(line.length * 0.5);
    const { verdict, strand } = draw(line, line.slice(0, half));
    expect(verdict).toBe('more');
    expect(strand.before).toBe(0);
    expect(distance(strand.rest[0]!, line[half - 1]!)).toBeLessThan(0.05);
    expect(lifted(strand, line, 1).verdict).toBe('taken');
  });

  it('does not wait for ever', () => {
    const part = line.slice(0, Math.ceil(line.length * 0.5));
    const { strand } = draw(line, part);
    // the same piece once more is not further
    expect(lifted(strand, part, 1)).toMatchObject({ verdict: 'again', strand: { before: 1, had: 0 } });
    // and beginning anew counts as well
    expect(anew(strand)).toMatchObject({ before: 1, had: 0 });
  });

  it('has two halves for two people, each with a place of its own to begin', () => {
    const [first, second] = strandsOf(seal, true) as [Vec2[], Vec2[]];
    expect(distance(first[0]!, second[0]!)).toBeGreaterThan(0.25);
    for (const half of [first, second]) {
      expect(draw(half, half).verdict).toBe('taken');
      expect(draw(half, shaky(half, 5)).verdict).toBe('taken');
    }
    // together they cover the whole ribbon
    const all = [...first, ...second];
    expect(line.every((p) => all.some((q) => distance(p, q) < 0.02))).toBe(true);
  });
});

it('is one line for one finger', () => {
  expect(strandsOf('wave', false)).toEqual([SEAL_PATHS.wave]);
});

it('does not count a touch as a ribbon, not even as the last one', () => {
  const line = SEAL_PATHS.star;
  expect(draw(line, []).verdict).toBe('touch');
  expect(draw(line, [line[0]!]).verdict).toBe('touch');
  expect(draw(line, line.slice(0, 2), { before: TRIES - 1 })).toMatchObject({
    verdict: 'touch',
    strand: { quality: null },
  });
});

it('does not lose half a ribbon when somebody only touches it, not even with the last one', () => {
  const line = SEAL_PATHS.circle;
  const half = line.slice(0, Math.ceil(line.length * 0.5));
  for (const before of [0, TRIES - 1]) {
    const { strand } = draw(line, half);
    const waiting = { ...strand, before };
    const touched = [...half, { x: 0.5, y: 0.7 }];
    expect(lifted(waiting, touched, 1, 0.02)).toEqual({ verdict: 'touch', strand: waiting });
  }
});

it('is finished by a short piece when only that was missing', () => {
  const line = SEAL_PATHS.circle;
  const most = line.slice(0, Math.ceil(line.length * 0.7));
  const { verdict, strand } = draw(line, most);
  expect(verdict).toBe('more');
  expect(lifted(strand, line.slice(0, Math.ceil(line.length * 0.8)), 1, 0.1).verdict).toBe('taken');
});

it('knows what is missing, whichever way the hand came', () => {
  const line = SEAL_PATHS.wave;
  const rest = restOf(line, line.slice(0, 30));
  expect(rest[0]).toEqual(line[29]);
  expect(rest.at(-1)).toEqual(line.at(-1));
  const backwards = restOf(line, line.slice(40).reverse());
  expect(backwards[0]).toEqual(line[40]);
  expect(backwards.at(-1)).toEqual(line[0]);
  expect(restOf(line, [])).toEqual(line);
});

it('glides into the shape from where the hand was', () => {
  const line = SEAL_PATHS.heart;
  const hand = shaky(line, 3);
  const from = nearestOf(line, hand);
  expect(from).toHaveLength(line.length);
  for (const [i, p] of from.entries()) expect(distance(p, line[i]!)).toBeLessThanOrEqual(distance(hand[i]!, line[i]!));
  expect(nearestOf(line, [])).toEqual(line);
});
