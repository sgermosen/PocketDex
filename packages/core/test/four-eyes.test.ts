import { describe, expect, it } from 'vitest';
import type { Grant } from '../src/index.ts';
import { BALANCE, needsSecondPerson as rule } from '../src/index.ts';
import { toy } from './support/toy-content.ts';

const { items, amount } = BALANCE.support;
const needsSecondPerson = (grants: readonly Grant[]) => rule(grants, toy);
const item = (id: string, qty: number): Grant => ({ type: 'item', id, qty });
const AMOUNTS = ['buttons', 'thread', 'light', 'xp'] as const;

describe('what one person of the support team gives alone', () => {
  it('is some items, whatever they are, and not one more', () => {
    expect(needsSecondPerson([item('apple', items)])).toBe(false);
    expect(needsSecondPerson([item('apple', items + 1)])).toBe(true);
    expect(needsSecondPerson([item('apple', items - 1), item('blanket', 1)])).toBe(false);
    expect(needsSecondPerson([item('apple', items - 1), item('blanket', 1), item('chime', 1)])).toBe(true);
  });

  it.each(AMOUNTS)('is a little %s, added up', (type) => {
    expect(needsSecondPerson([{ type, amount }])).toBe(false);
    expect(needsSecondPerson([{ type, amount: amount + 1 }])).toBe(true);
    const pieces = Array.from({ length: 20 }, (): Grant => ({ type, amount: amount / 20 }));
    expect(needsSecondPerson(pieces)).toBe(false);
    expect(needsSecondPerson([...pieces, { type, amount: 1 }])).toBe(true);
  });

  it('is as much as that of every kind at the same time', () => {
    const everything = [item('apple', items), ...AMOUNTS.map((type): Grant => ({ type, amount }))];
    expect(needsSecondPerson(everything)).toBe(false);
    expect(needsSecondPerson([])).toBe(false);
  });
});

describe('what a second person has to look at', () => {
  const large: Grant[] = [
    { type: 'pass', days: 1 },
    { type: 'creature', speciesId: 'tadpole' },
    { type: 'meet', speciesId: 'tadpole' },
    { type: 'cosmetic', id: 'hat' },
    { type: 'seed', speciesId: 'tadpole', meters: 1 },
    { type: 'pot' },
  ];
  it.each(large)('is every $type, also behind something small', (grant) => {
    expect(needsSecondPerson([grant])).toBe(true);
    expect(needsSecondPerson([item('apple', 1), grant])).toBe(true);
  });

  it('is a dream seed from the bag, because a creature comes out of it, and nothing else that lies there', () => {
    expect(needsSecondPerson([item('seed-small', 1)])).toBe(true);
    expect(needsSecondPerson([item('apple', 1), item('seed-small', 1)])).toBe(true);
    const small = toy.items.filter(({ id }) => !needsSecondPerson([item(id, items)]));
    expect(small).toEqual(toy.items.filter(({ kind }) => kind !== 'seed'));
  });

  it('is a kind of gift or a thing that this rule has never heard of', () => {
    expect(needsSecondPerson([{ type: 'castle', amount: 1 } as unknown as Grant])).toBe(true);
    for (const id of ['castle', '', '__proto__']) expect(needsSecondPerson([item(id, 1)]), id).toBe(true);
  });

  it('is a number that would make the sum smaller, or none at all', () => {
    for (const n of [-1, -1e9, 0, 0.5, Number.NaN, Number.POSITIVE_INFINITY, '7' as unknown as number]) {
      expect(needsSecondPerson([item('apple', n)]), `${n} items`).toBe(true);
      expect(needsSecondPerson([{ type: 'buttons', amount: n }]), `${n} buttons`).toBe(true);
    }
    expect(needsSecondPerson([item('apple', items + 5), item('blanket', -5)])).toBe(true);
    expect(needsSecondPerson([{ type: 'xp' } as unknown as Grant])).toBe(true);
  });
});
