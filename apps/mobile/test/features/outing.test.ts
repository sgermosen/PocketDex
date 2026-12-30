import type { Creature, Outing, PlayerState, Species } from '@game/core';
import { describe, expect, it } from 'vitest';
import { faceAt, guestsOf, MOST_SEATS, metOn, seatsFor } from '../../src/features/outing/friends.ts';

const kinds = Array.from({ length: 12 }, (_, i) => `kind-${i}`);
const content = { speciesById: new Map(kinds.map((id) => [id, { id, name: id } as Species])) };
const START = 1_000;
const creature = (uid: string, speciesId: string, more: Partial<Creature> = {}): Creature =>
  ({ uid, speciesId, metAt: START + 10, prismatic: false, size: 'normal', ...more }) as Creature;
const owned = (...all: Creature[]): PlayerState['creatures'] => Object.fromEntries(all.map((one) => [one.uid, one]));
const walk = (...purified: string[]) => ({ startedAt: START, purified }) as unknown as Outing;

describe('who was found on this walk', () => {
  it('is nobody after a quiet walk', () => {
    expect(metOn(walk(), {}, content)).toEqual([]);
  });

  it('names each kind once, and remembers the sparkling one', () => {
    const creatures = owned(
      creature('a', 'kind-1', { size: 'tiny', prismatic: true }),
      creature('b', 'kind-1', { metAt: START + 900, size: 'big' }),
      creature('old', 'kind-2', { metAt: START - 900, prismatic: true }),
      creature('new', 'kind-2', { size: 'big' }),
    );
    expect(metOn(walk('kind-1', 'kind-2', 'kind-1'), creatures, content)).toMatchObject([
      { species: { id: 'kind-1' }, prismatic: true, size: 'tiny' },
      { species: { id: 'kind-2' }, prismatic: false, size: 'big' },
    ]);
  });

  it('still knows somebody who was let go, and leaves out what this version does not know', () => {
    expect(metOn(walk('kind-3', 'from-the-future'), {}, content)).toMatchObject([
      { species: { id: 'kind-3' }, prismatic: false, size: 'normal' },
    ]);
  });
});

describe('who sits at the fire', () => {
  const buddy = creature('buddy', 'kind-1', { metAt: 1, prismatic: true });

  it('is everybody from today, then the buddy and the team, never the same kind twice', () => {
    const creatures = owned(buddy, creature('t', 'kind-4', { metAt: 2 }), creature('new', 'kind-1'));
    const guests = guestsOf(
      { outing: walk('kind-1'), creatures, buddy: 'buddy', team: ['buddy', 't', 'gone'] },
      content,
    );
    expect(guests.map(({ key }) => key)).toEqual(['today:kind-1', 't']);
  });

  it('is the buddy when nobody was found, and nobody when there is no buddy yet', () => {
    expect(guestsOf({ outing: walk(), creatures: owned(buddy), buddy: 'buddy', team: [] }, content)).toEqual([
      { key: 'buddy', speciesId: 'kind-1', prismatic: true, size: 'normal' },
    ]);
    expect(guestsOf({ outing: null, creatures: {}, buddy: null, team: [] }, content)).toEqual([]);
  });

  it('are never more than places around the fire', () => {
    expect(guestsOf({ outing: walk(...kinds), creatures: {}, buddy: null, team: [] }, content)).toHaveLength(10);
  });
});

describe('places around the painted fire', () => {
  const counts = Array.from({ length: MOST_SEATS }, (_, i) => i + 1);

  it.each(counts)(
    '%i: nobody sits on somebody else or in the fire, and the narrowest phone shows all of them',
    (count) => {
      const [seats, face] = [seatsFor(count), faceAt(count)];
      expect(seats).toHaveLength(count);
      for (const [i, one] of seats.entries()) {
        expect(Math.abs(one.x) + face / 2).toBeLessThanOrEqual(160);
        // the logs are 146 points wide, and end a hand below the foot of the fire
        expect(Math.abs(one.x) - face / 2 > 73 || one.y - face / 2 > 10).toBe(true);
        for (const other of seats.slice(i + 1))
          expect(Math.hypot(one.x - other.x, one.y - other.y)).toBeGreaterThanOrEqual(face);
      }
    },
  );
});
