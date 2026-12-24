import { LANGUAGES } from '@game/i18n';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GrownUpGate } from '../src/services/grown-up/gate.ts';
import { createGrownUpGate } from '../src/services/grown-up/gate.ts';
import { numberWord } from '../src/services/grown-up/number-words.ts';

describe('numbers as words', () => {
  it('exist in every language of the app, each only once', () => {
    for (const { id: language } of LANGUAGES) {
      const words = Array.from({ length: 100 }, (_, n) => numberWord(n, language));
      expect(new Set(words).size, language).toBe(100);
      expect(
        words.filter((w) => /\d/.test(w)),
        language,
      ).toEqual([]);
    }
  });
  it('are written correctly', () => {
    expect([12, 20, 29, 41, 99].map((n) => numberWord(n, 'en'))).toEqual([
      'twelve',
      'twenty',
      'twenty-nine',
      'forty-one',
      'ninety-nine',
    ]);
    expect([12, 16, 22, 26, 29, 30, 41].map((n) => numberWord(n, 'es'))).toEqual([
      'doce',
      'dieciséis',
      'veintidós',
      'veintiséis',
      'veintinueve',
      'treinta',
      'cuarenta y uno',
    ]);
    expect(numberWord(100, 'en')).toBe('100');
    expect(numberWord(5, 'fr' as never)).toBe('5');
  });
});

describe('the question for grown-ups', () => {
  let gate: GrownUpGate;
  let now: number;
  const product = (): number => {
    const { factors } = gate.current()!;
    return factors[0] * factors[1];
  };
  beforeEach(() => {
    now = 1_000_000;
    let seed = 1;
    gate = createGrownUpGate(
      () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647,
      () => now,
    );
  });

  it('opens with the right answer', async () => {
    const asked = gate.ask('Buy something');
    expect(gate.current()).toMatchObject({ reason: 'Buy something', round: 0 });
    expect(gate.answer(product())).toBe(true);
    expect(await asked).toBe(true);
    expect(gate.current()).toBeNull();
  });

  it('never asks something that is known by heart', () => {
    for (let i = 0; i < 500; i++) {
      void gate.ask('x');
      const [a, b] = gate.current()!.factors;
      expect(a * b).toBeGreaterThanOrEqual(12 * 13);
      expect(a * b).toBeLessThan(1_000);
      expect([a, b].some((n) => n % 10 === 0 || n === 11)).toBe(false);
    }
  });

  it('asks something else after a wrong answer and rests after three', async () => {
    const asked = gate.ask('x');
    for (let i = 1; i <= 3; i++) {
      expect(gate.answer(1)).toBe(false);
      expect(gate.current()!.round).toBe(i);
    }
    expect(gate.current()!.restUntil).toBeGreaterThan(now);
    // even the right answer has to wait
    expect(gate.answer(product())).toBe(false);
    // and closing the question does not help
    gate.cancel();
    expect(await asked).toBe(false);
    void gate.ask('x');
    expect(gate.answer(product())).toBe(false);
    now += 21_000;
    expect(gate.answer(product())).toBe(true);
  });

  it('means no when it is closed or replaced', async () => {
    const first = gate.ask('one');
    const second = gate.ask('two');
    expect(await first).toBe(false);
    gate.cancel();
    expect(await second).toBe(false);
  });
});
