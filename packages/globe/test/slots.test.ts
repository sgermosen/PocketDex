import { MAX_SLOTS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { newSalt } from '../src/index.ts';
import { cellGrid, SlotCode } from '../src/slots.ts';

const saltOf = (seed: number): string =>
  newSalt((n) => Uint8Array.from({ length: n }, (_, i) => Math.imul(seed + 1, 2654435761 + i * 40503) >>> 24));

describe('slot numbers', () => {
  it('are a permutation of 0-4095 that the family can turn back', () => {
    const code = new SlotCode(saltOf(1));
    const slots = Array.from({ length: MAX_SLOTS }, (_, cell) => code.slotOf(cell));
    expect(new Set(slots).size).toBe(MAX_SLOTS);
    expect(Math.min(...slots)).toBe(0);
    expect(Math.max(...slots)).toBe(MAX_SLOTS - 1);
    slots.forEach((slot, cell) => {
      expect(code.cellOf(slot)).toBe(cell);
    });
    expect(() => code.slotOf(MAX_SLOTS)).toThrow();
  });

  it('are the same for the same salt and unrelated for another one', () => {
    const [a, b, c] = [new SlotCode(saltOf(5)), new SlotCode(saltOf(5)), new SlotCode(saltOf(6))];
    let same = 0;
    for (let cell = 0; cell < MAX_SLOTS; cell++) {
      expect(a.slotOf(cell)).toBe(b.slotOf(cell));
      if (a.slotOf(cell) === c.slotOf(cell)) same++;
    }
    expect(same).toBeLessThan(10); // one is expected by chance
  });

  it('fit even the largest globe', () => {
    for (const r of [200, 800, 1234, 2000]) {
      const grid = cellGrid(r);
      expect(grid.across ** 2).toBeLessThanOrEqual(MAX_SLOTS);
      expect(grid.origin).toBeLessThanOrEqual(-r);
      expect(grid.origin + grid.across * grid.sizeM).toBeGreaterThanOrEqual(r);
    }
  });
});

describe('what the server could learn from slot numbers', () => {
  const across = cellGrid(2000).across;
  const cells = across * across;

  it('nothing about the position of a cell', () => {
    // correlation between slot and column / row over many families
    const families = 60;
    for (const axis of ['column', 'row'] as const) {
      let worst = 0;
      for (let f = 0; f < families; f++) {
        const code = new SlotCode(saltOf(1000 + f));
        const mean = (across - 1) / 2;
        let xy = 0;
        let xx = 0;
        let yy = 0;
        for (let cell = 0; cell < cells; cell++) {
          const x = (axis === 'column' ? cell % across : Math.floor(cell / across)) - mean;
          const y = code.slotOf(cell) - (MAX_SLOTS - 1) / 2;
          xy += x * y;
          xx += x * x;
          yy += y * y;
        }
        worst = Math.max(worst, Math.abs(xy / Math.sqrt(xx * yy)));
      }
      expect(worst).toBeLessThan(4.2 / Math.sqrt(cells));
    }
  });

  it('nothing about neighbours: the distance of two slots does not depend on the distance of their cells', () => {
    const bins = (pair: (code: SlotCode, cell: number) => [number, number]): number[] => {
      const out = new Array<number>(16).fill(0);
      for (let f = 0; f < 40; f++) {
        const code = new SlotCode(saltOf(f * 7));
        for (let cell = 0; cell + across + 1 < cells; cell += 3) {
          const [a, b] = pair(code, cell);
          out[Math.floor((((a - b) & (MAX_SLOTS - 1)) * 16) / MAX_SLOTS)]!++;
        }
      }
      return out;
    };
    const chi = (list: number[]): number => {
      const expected = list.reduce((a, b) => a + b, 0) / list.length;
      return list.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
    };
    // 15 degrees of freedom: 37.7 is the 99.9 % limit
    expect(chi(bins((code, cell) => [code.slotOf(cell), code.slotOf(cell + 1)]))).toBeLessThan(37.7);
    expect(chi(bins((code, cell) => [code.slotOf(cell), code.slotOf(cell + across)]))).toBeLessThan(37.7);
  });

  it('nothing from one family about another: the centre cell can have any number', () => {
    const count = new Array<number>(16).fill(0);
    const centre = Math.floor(cells / 2);
    const families = 3200;
    for (let f = 0; f < families; f++) count[new SlotCode(saltOf(f)).slotOf(centre) >> 8]!++;
    const expected = families / 16;
    expect(count.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0)).toBeLessThan(37.7);
  });
});
