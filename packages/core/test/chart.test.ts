import { describe, expect, it } from 'vitest';
import {
  BALANCE,
  charmEffect,
  charmMultiplier,
  ELEMENTS,
  effectOn,
  GRUMBLES,
  MINI_GAMES,
  MOODS,
  miniGameFor,
  neededBy,
  RARITIES,
  SOFT_SPOTS,
  softSpotsFor,
  softSpotsOf,
} from '../src/index.ts';

describe('the soft-spot chart is fair', () => {
  it('everybody needs exactly two others and is needed by exactly two', () => {
    expect(ELEMENTS).toHaveLength(12);
    for (const e of ELEMENTS) {
      const needs = softSpotsOf(e);
      expect(new Set(needs).size, e).toBe(2);
      expect(needs, e).not.toContain(e);
      expect(neededBy(e), e).toHaveLength(2);
    }
  });

  it('everybody grumbles at exactly one and annoys exactly one', () => {
    expect(new Set(ELEMENTS.map((e) => GRUMBLES[e].at)).size).toBe(12);
    for (const e of ELEMENTS) {
      expect(GRUMBLES[e].at).not.toBe(e);
      expect(softSpotsOf(e)).not.toContain(GRUMBLES[e].at);
    }
  });

  it('has one answer for every pair, and a reason that can be read aloud', () => {
    for (const target of ELEMENTS) {
      const effects = ELEMENTS.map((charm) => charmEffect(charm, target));
      expect(effects.filter((x) => x === 'soft')).toHaveLength(2);
      expect(effects.filter((x) => x === 'prickly')).toHaveLength(1);
      expect(charmEffect(target, target)).toBe('plain');
      for (const { because } of [...SOFT_SPOTS[target], GRUMBLES[target]]) {
        expect(because.length).toBeGreaterThan(8);
        expect(because.length).toBeLessThan(60);
      }
    }
    const { soft, prickly } = BALANCE.purify;
    expect(new Set(ELEMENTS.flatMap((t) => ELEMENTS.map((c) => charmMultiplier(c, t))))).toEqual(
      new Set([1, soft, prickly]),
    );
  });

  it('leads everywhere: following what somebody needs visits many others', () => {
    for (const start of ELEMENTS) {
      const seen = new Set([start]);
      for (const e of seen) for (const next of softSpotsOf(e)) seen.add(next);
      expect(seen.size, start).toBe(12);
    }
  });
});

describe('the soft spot that only one has', () => {
  const flap = { element: 'sweet', softSpot: { needs: 'breeze', because: 'It has to fly.' } } as const;

  it('comes first, and in addition to the two of the element', () => {
    expect(softSpotsFor(flap)).toEqual(['breeze', ...softSpotsOf('sweet')]);
    for (const charm of ELEMENTS)
      expect(effectOn(charm, flap), charm).toBe(charm === 'breeze' ? 'soft' : charmEffect(charm, 'sweet'));
  });

  it('is not missed by those who have none: they follow the chart', () => {
    for (const element of ELEMENTS) {
      expect(softSpotsFor({ element })).toEqual(softSpotsOf(element));
      for (const charm of ELEMENTS) expect(effectOn(charm, { element })).toBe(charmEffect(charm, element));
    }
  });
});

describe('the eight soothing games', () => {
  it('one per feeling, easier for the youngest, a bit longer for rare ones, never hectic', () => {
    expect(new Set(MOODS.map((m) => MINI_GAMES[m])).size).toBe(8);
    for (const mood of MOODS) {
      for (const rarity of RARITIES) {
        const [little, classic, explorer] = (['little', 'classic', 'explorer'] as const).map((h) =>
          miniGameFor(mood, h, rarity),
        );
        expect(little!.steps).toBeLessThanOrEqual(classic!.steps);
        expect(classic!.steps).toBeLessThanOrEqual(explorer!.steps);
        expect(little!.speed).toBeLessThan(classic!.speed);
        expect(little!.tolerance).toBeGreaterThan(classic!.tolerance);
        for (const g of [little!, classic!, explorer!]) {
          expect(g.seconds).toBeGreaterThanOrEqual(12);
          expect(g.seconds).toBeLessThanOrEqual(25);
          expect(g.steps).toBeGreaterThanOrEqual(2);
          expect(g.tolerance).toBeGreaterThan(0.6);
        }
      }
    }
  });
});
