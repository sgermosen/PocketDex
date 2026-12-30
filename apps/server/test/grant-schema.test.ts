/** The form of a reward by itself. Offers and festivals of the console use it as well, and there no rule looks at them again. */
import type { Grant } from '@game/core';
import { BALANCE } from '@game/core';
import { expect, it } from 'vitest';
import { grantSchema } from '../src/services/grant-schema.ts';

const good: { [K in Grant['type']]: Extract<Grant, { type: K }> } = {
  item: { type: 'item', id: 'popcorn', qty: 2 },
  buttons: { type: 'buttons', amount: 1 },
  thread: { type: 'thread', amount: 1 },
  light: { type: 'light', amount: BALANCE.limits.grantMax },
  xp: { type: 'xp', amount: 1 },
  cosmetic: { type: 'cosmetic', id: 'hat-paper-crown' },
  creature: { type: 'creature', speciesId: 'snoozle' },
  meet: { type: 'meet', speciesId: 'snoozle' },
  seed: { type: 'seed', speciesId: 'snoozle', meters: 1 },
  pot: { type: 'pot' },
  pass: { type: 'pass', days: 30 },
};
const accepts = (grant: unknown): boolean => grantSchema.safeParse(grant).success;

it.each(Object.values(good))('$type is taken as it is, and nothing can hide in it', (grant) => {
  expect(grantSchema.parse(grant)).toEqual(grant);
  expect(accepts({ ...grant, sparkling: true })).toBe(false);
  expect(accepts({ ...grant, type: 'love' })).toBe(false);
  for (const [field, value] of Object.entries(grant)) {
    const without = Object.fromEntries(Object.entries(grant).filter(([name]) => name !== field));
    const wrong = typeof value === 'number' ? [0, -1, 1.5, BALANCE.limits.grantMax + 1, 1e300] : ['', 'x'.repeat(81)];
    expect(accepts(without), field).toBe(false);
    for (const other of [...wrong, null, true, [value], { value }, typeof value === 'number' ? String(value) : 7])
      expect(accepts({ ...grant, [field]: other }), `${field}: ${JSON.stringify(other)}`).toBe(false);
  }
});
