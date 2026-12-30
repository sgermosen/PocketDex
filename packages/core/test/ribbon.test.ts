import { describe, expect, it } from 'vitest';
import type { SealId, Vec2 } from '../src/index.ts';
import { BALANCE, distance, duetHalves, gradeOf, Rng, SEAL_PATHS, SEALS, scoreTrace, strandsOf } from '../src/index.ts';

const { helper, ribbonWidth } = BALANCE.purify;

/**
 * How a small child draws: slow waves next to the line, a slightly wrong size and place, a tremble, uneven speed and
 * an end that does not quite meet the start.
 */
function childStroke(line: readonly Vec2[], seed: number, wobble: number): Vec2[] {
  const rng = new Rng(seed);
  const wave = (): { size: number; turns: number; start: number } => ({
    size: wobble * rng.range(0.5, 1),
    turns: rng.range(1, 3),
    start: rng.range(0, Math.PI * 2),
  });
  const [wx, wy] = [wave(), wave()];
  const scale = 1 + rng.range(-wobble, wobble);
  const shift = { x: rng.range(-wobble, wobble) * 0.6, y: rng.range(-wobble, wobble) * 0.6 };
  const out: Vec2[] = [];
  const last = line.length - 1 - Math.floor(rng.next() * 3);
  for (let i = Math.floor(rng.next() * 3); i <= last; i += 1 + Math.floor(rng.next() * 3)) {
    const p = line[i]!;
    const t = i / last;
    const at = (w: typeof wx): number => Math.sin(w.start + t * w.turns * Math.PI * 2) * w.size;
    const tremble = (): number => rng.range(-1, 1) * wobble * 0.25;
    out.push({
      x: 0.5 + (p.x - 0.5) * scale + shift.x + at(wx) + tremble(),
      y: 0.5 + (p.y - 0.5) * scale + shift.y + at(wy) + tremble(),
    });
  }
  return out;
}
const accepted = (seal: SealId, wobble: number, tolerance: number, tries = 40): number =>
  Array.from({ length: tries }, (_, i) =>
    scoreTrace(SEAL_PATHS[seal], childStroke(SEAL_PATHS[seal], i + 1, wobble), tolerance),
  ).filter((r) => r.ok).length / tries;

describe('the ten ribbons', () => {
  it('fit into the box and start where the dot glows', () => {
    expect(Object.keys(SEAL_PATHS).sort()).toEqual([...SEALS].sort());
    for (const seal of SEALS) {
      const path = SEAL_PATHS[seal];
      expect(path.length).toBeGreaterThan(60);
      for (const p of path) {
        expect(p.x, seal).toBeGreaterThanOrEqual(0);
        expect(p.x, seal).toBeLessThanOrEqual(1);
        expect(p.y, seal).toBeGreaterThanOrEqual(0);
        expect(p.y, seal).toBeLessThanOrEqual(1);
      }
      // no jumps: a finger can follow it without lifting
      for (let i = 1; i < path.length; i++)
        expect(Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y), seal).toBeLessThan(0.08);
    }
  });

  it.each(SEALS)('%s: a perfect line is perfect, from both ends', (seal) => {
    const path = SEAL_PATHS[seal];
    for (const stroke of [path, [...path].reverse()]) {
      const r = scoreTrace(path, stroke);
      expect(r).toMatchObject({ cover: 1, ok: true });
      expect(r.quality).toBeCloseTo(1);
      expect(gradeOf(r.quality)).toBe('perfect');
    }
  });

  it.each(SEALS)('%s: the shaky line of a child is good enough', (seal) => {
    expect(accepted(seal, 0.035, helper.classic.tolerance)).toBeGreaterThanOrEqual(0.9);
    expect(accepted(seal, 0.06, helper.little.tolerance)).toBeGreaterThanOrEqual(0.9);
    expect(accepted(seal, 0.025, helper.explorer.tolerance)).toBeGreaterThanOrEqual(0.9);
  });

  it.each(SEALS)('%s: a scribble, a half line or another shape is drawn again', (seal) => {
    const path = SEAL_PATHS[seal];
    expect(scoreTrace(path, path.slice(0, Math.floor(path.length * 0.6))).ok).toBe(false);
    expect(
      scoreTrace(path, [
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.9 },
      ]).ok,
    ).toBe(false);
    const rng = new Rng(3);
    const scribble = Array.from({ length: 150 }, () => ({ x: rng.next(), y: rng.next() }));
    for (const { tolerance } of Object.values(helper)) expect(scoreTrace(path, scribble, tolerance).ok).toBe(false);
    const taken = SEALS.filter((other) => other !== seal && scoreTrace(path, SEAL_PATHS[other]).ok);
    // a drop with straight sides is still a drop
    expect(taken).toEqual(seal === 'drop' ? ['triangle'] : []);
  });

  it('a slow and careful finger is worth as much as a quick one', () => {
    for (const seal of SEALS) {
      const path = SEAL_PATHS[seal];
      const quick = childStroke(path, 4, 0.03);
      const rng = new Rng(8);
      // it rests again and again, and the glass reports every tremble
      const slow = quick.flatMap((p) =>
        Array.from({ length: 25 }, () => ({ x: p.x + rng.range(-0.006, 0.006), y: p.y + rng.range(-0.006, 0.006) })),
      );
      const [a, b] = [scoreTrace(path, quick), scoreTrace(path, slow)];
      expect(b.ok).toBe(true);
      expect(b.quality).toBeCloseTo(a.quality, 1);
    }
  });

  it('going round twice is fine', () => {
    const path = SEAL_PATHS.circle;
    expect(scoreTrace(path, [...path, ...childStroke(path, 2, 0.03)]).ok).toBe(true);
  });

  it('nobody can fail for good: a missed ribbon has no price, it says only "again"', () => {
    const r = scoreTrace(SEAL_PATHS.circle, childStroke(SEAL_PATHS.circle, 1, 0.2));
    expect(r.ok).toBe(false);
    expect(Object.keys(r).sort()).toEqual(['close', 'cover', 'ok', 'quality']);
  });

  it('nonsense from the screen does not count', () => {
    const none = { cover: 0, close: 0, quality: 0, ok: false };
    const path = SEAL_PATHS.heart;
    expect(scoreTrace(path, [])).toEqual(none);
    expect(scoreTrace(path, [{ x: 0.5, y: 0.5 }])).toEqual(none);
    expect(
      scoreTrace(path, [
        { x: Number.NaN, y: 0 },
        { x: Infinity, y: 1 },
        { x: 0, y: 0 },
      ]),
    ).toEqual(none);
    expect(scoreTrace(path, path, 0)).toEqual(none);
    const resting = path.flatMap((p, i) => (i % 9 ? [p] : [p, { x: Number.NaN, y: p.y }]));
    expect(scoreTrace(path, resting).ok).toBe(true);
  });
});

describe('a duet', () => {
  it.each(SEALS)('%s: two halves that start at the ends and meet in the middle', (seal) => {
    const [a, b] = duetHalves(seal);
    const path = SEAL_PATHS[seal];
    expect(a[0]).toEqual(path[0]);
    expect(b[0]).toEqual(path.at(-1));
    expect(a.at(-1)).toEqual(b.at(-1));
    for (const half of [a, b]) {
      expect(scoreTrace(half, half).ok).toBe(true);
      expect(scoreTrace(half, childStroke(half, 5, 0.03)).ok).toBe(true);
    }
  });

  it.each(SEALS)('%s: two fingers have room where they begin, and together they draw everything', (seal) => {
    const [first, second] = strandsOf(seal, true);
    expect(distance(first![0]!, second![0]!)).toBeGreaterThan(0.25);
    const all = [...first!, ...second!];
    expect(SEAL_PATHS[seal].every((p) => all.some((q) => distance(p, q) < 0.02))).toBe(true);
    expect(strandsOf(seal, false)).toEqual([SEAL_PATHS[seal]]);
  });
});

it('the line is wide enough for a small finger', () => {
  // on a phone the box is about 5 cm wide: 8 mm on the glass for the youngest, 4 mm for explorers
  expect(ribbonWidth * helper.little.tolerance * 2 * 50).toBeGreaterThan(10);
  expect(ribbonWidth * helper.explorer.tolerance * 2 * 50).toBeGreaterThan(6);
});
