import { content } from '@game/content';
import { charmEffect, ONBOARDED_FLAG, STARTER_FLAG } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { Beat } from '../../src/features/welcome/beats.ts';
import { BEAT_FLAG, beatBefore, beatOf } from '../../src/features/welcome/beats.ts';
import { rehearsalFor } from '../../src/features/welcome/rehearsal.ts';

const playing = (flags: Record<string, number> = {}): Beat => beatOf({ phase: 'playing', flags });

describe('where the welcome begins', () => {
  it('begins with the lantern when nobody has played here yet', () => {
    expect(beatOf({ phase: 'new', flags: {} })).toBe(1);
    expect(beatOf({ phase: 'loading', flags: {} })).toBe(1);
  });

  it('begins with the keeper as soon as there is a player: nobody is asked for an age twice', () => {
    expect(playing()).toBe(3);
    expect(playing({ 'tip:weather': 12 })).toBe(3);
  });

  it('goes on with the story or the three friends', () => {
    expect(playing({ [BEAT_FLAG]: 4 })).toBe(4);
    expect(playing({ [BEAT_FLAG]: 5 })).toBe(5);
  });

  it('never trusts a number that makes no sense', () => {
    expect(playing({ [BEAT_FLAG]: 1 })).toBe(3);
    expect(playing({ [BEAT_FLAG]: 6 })).toBe(5);
    expect(playing({ [BEAT_FLAG]: -4 })).toBe(3);
  });

  it('stands at the door when the first friend is there', () => {
    expect(playing({ [STARTER_FLAG]: 1_780_000_000_000 })).toBe(7);
    expect(playing({ [STARTER_FLAG]: 1_780_000_000_000, [BEAT_FLAG]: 4, [ONBOARDED_FLAG]: 1 })).toBe(7);
  });
});

describe('the way back', () => {
  it('leads one beat back', () => {
    expect(([2, 3, 4, 5, 6] as const).map((beat) => beatBefore(beat, true))).toEqual([1, 2, 3, 4, 5]);
  });

  it('ends at the lantern and at the door', () => {
    expect(beatBefore(1, true)).toBeNull();
    expect(beatBefore(7, true)).toBeNull();
  });

  it('never leads a child with an account to the question for its age', () => {
    expect(beatBefore(3, false)).toBeNull();
    expect(beatBefore(4, false)).toBe(3);
  });
});

describe('the first meeting', () => {
  const starters = content.starters.map((id) => content.speciesById.get(id)!);
  const players = Array.from({ length: 60 }, (_, i) => `player-${i}`);

  it('has three first friends to choose from', () => {
    expect(starters.map(({ id }) => id)).toEqual(['fortling', 'plumpo', 'snoozle']);
  });

  it.each(starters)('offers one soft and two nice charms for $name, never a grumble', (species) => {
    for (const player of players) {
      const { charms, soft } = rehearsalFor(species, player);
      expect(charms.map((charm) => charmEffect(charm, species.element)).sort()).toEqual(['plain', 'plain', 'soft']);
      expect(new Set(charms).size).toBe(3);
      expect(charmEffect(soft, species.element)).toBe('soft');
      expect(charms).toContain(soft);
    }
  });

  it.each(starters)('shows three different faces for $name, one of them is right', (species) => {
    for (const player of players) {
      const { feelings } = rehearsalFor(species, player);
      expect(new Set(feelings).size).toBe(3);
      expect(feelings).toContain(species.mood);
    }
  });

  it('puts the right answer at every place, but always at the same one for the same player', () => {
    const [fortling] = starters;
    const places = new Set(players.map((player) => rehearsalFor(fortling!, player).feelings.indexOf('shy')));
    expect([...places].sort()).toEqual([0, 1, 2]);
    expect(rehearsalFor(fortling!, 'player-7')).toEqual(rehearsalFor(fortling!, 'player-7'));
  });

  it('never puts a face beside the right one that looks nearly the same', () => {
    for (const player of players) expect(rehearsalFor(starters[0]!, player).feelings).not.toContain('scared');
  });
});
