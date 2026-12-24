/** Finding creatures, and everything the content browser says about them. */
import { rawContent } from '@game/content';
import type { ItemEffect } from '@game/core';
import { ELEMENTS, MOODS, RARITIES } from '@game/core';
import { describe, expect, it } from 'vitest';
import { appearancesOf } from '../src/lib/appearances.ts';
import { cosmeticChoices, homeOf, itemChoices, speciesChoices } from '../src/lib/names.ts';
import { findCreatures } from '../src/pages/content/creatures.tsx';
import { describeEffect } from '../src/pages/content/things.tsx';
import type { Choice } from '../src/ui/combo.tsx';
import { findChoices } from '../src/ui/combo.tsx';

const { species } = rawContent;
const one = species[Math.floor(species.length / 2)]!;

describe('the search in long lists', () => {
  const choices: Choice[] = [
    { id: 'river-song', label: 'River Song', note: 'Look' },
    { id: 'rose', label: 'Driver Rose', note: 'Creature' },
    { id: 'elan', label: 'Élan', note: 'by the river' },
    { id: 'jar', label: 'Firefly Jar', note: 'Light' },
  ];
  const ids = (search: string): string[] => findChoices(choices, search).map((c) => c.id);

  it('puts names that start with the word first, then names with it, then the rest', () => {
    expect(ids('river')).toEqual(['river-song', 'rose', 'elan']);
  });

  it('needs every word, in any order, with or without accents and capitals', () => {
    expect(ids('JAR fire')).toEqual(['jar']);
    expect(ids('elan')).toEqual(['elan']);
    expect(ids('ÉLAN river')).toEqual(['elan']);
    expect(ids('river moon')).toEqual([]);
  });

  it('shows the beginning of the list before anything is typed, but never all of a long one', () => {
    expect(ids('  ')).toEqual(choices.map((c) => c.id));
    const many = Array.from({ length: 500 }, (_, i) => ({ id: `n${i}`, label: `Name ${i}` }));
    expect(findChoices(many, '').length).toBeLessThan(100);
    expect(findChoices(many, 'name').length).toBeLessThan(100);
    expect(findChoices(many, 'name 499').map((c) => c.id)).toEqual(['n499']);
  });

  it('finds everything of the game by its name', () => {
    for (const list of [speciesChoices(), itemChoices(), cosmeticChoices()]) {
      expect(new Set(list.map((c) => c.id)).size).toBe(list.length);
      for (const choice of list) expect(findChoices(list, choice.label).map((c) => c.id)).toContain(choice.id);
    }
  });
});

describe('the list of creatures', () => {
  it('shows all of them without a filter', () => {
    expect(findCreatures(species, {})).toEqual(species);
  });

  it('filters by one thing or by several at once', () => {
    for (const element of ELEMENTS)
      expect(findCreatures(species, { element }).every((s) => s.element === element)).toBe(true);
    const parts = [
      ELEMENTS.map((element) => ({ element })),
      MOODS.map((mood) => ({ mood })),
      RARITIES.map((rarity) => ({ rarity })),
    ];
    for (const filters of parts)
      expect(filters.reduce((n, f) => n + findCreatures(species, f).length, 0)).toBe(species.length);
    const { element, mood, rarity } = one;
    const found = findCreatures(species, { element, mood, rarity, home: one.eventId ?? one.realm });
    expect(found).toContain(one);
    expect(found.length).toBeLessThan(findCreatures(species, { element }).length);
  });

  it('finds a creature by name, by number and by words of its texts', () => {
    expect(findCreatures(species, { q: one.name.toUpperCase() })).toContain(one);
    expect(findCreatures(species, { q: String(one.no) })).toContain(one);
    expect(findCreatures(species, { q: one.moment.split(' ').slice(0, 5).join('  ') })).toContain(one);
    expect(findCreatures(species, { q: 'no creature has this word: xylograph' })).toEqual([]);
  });

  it('counts creatures of a festival to the festival, not to a globe', () => {
    const guest = species.find((s) => s.eventId)!;
    expect(findCreatures(species, { home: guest.eventId! })).toContain(guest);
    expect(findCreatures(species, { home: guest.realm })).not.toContain(guest);
    expect(homeOf(guest)).toBe(rawContent.events.find((e) => e.id === guest.eventId)!.name);
  });
});

describe('where a creature is used', () => {
  it('names the globe that it guards, with a link', () => {
    const globe = rawContent.realms[0]!;
    expect(appearancesOf(globe.guardian, rawContent)).toContainEqual({
      where: globe.name,
      as: 'is the guardian',
      link: ['content', 'globes', globe.id],
    });
  });

  it('finds the legend at the end of its festival', () => {
    const legend = species.find((s) => s.eventId && s.rarity === 'legendary')!;
    const found = appearancesOf(legend.id, rawContent);
    expect(found.some((a) => a.as === 'is a reward' && a.link.join('/') === `live/festivals/${legend.eventId}`)).toBe(
      true,
    );
  });

  it('finds the first friends', () => {
    for (const id of rawContent.starters)
      expect(appearancesOf(id, rawContent).map((a) => a.as)).toContain('can be chosen as the first friend');
  });

  it('is empty for a creature that nobody uses', () => {
    expect(appearancesOf('gone', rawContent)).toEqual([]);
  });
});

describe('what items do', () => {
  it('is said for every item of the game', () => {
    for (const item of rawContent.items) {
      const text = describeEffect(item.effect, rawContent);
      expect(text).toMatch(/^[+A-Z].{6,}$/);
      expect(text).not.toMatch(/undefined|NaN|\{/);
    }
  });

  it('names the pool of a seed, or its id if there is none', () => {
    const pool = rawContent.seedPools[0]!;
    const seed = (id: string): ItemEffect => ({ type: 'seed', pool: id, meters: 1500 }) as ItemEffect;
    expect(describeEffect(seed(pool.id), rawContent)).toBe(`Dream seed from "${pool.name}", opens after 1.5 km`);
    expect(describeEffect(seed('gone'), rawContent)).toContain('"gone"');
  });
});
