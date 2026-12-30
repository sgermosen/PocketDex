import { DEFAULT_LIVE } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { ContentTranslation } from '../src/index.ts';
import { contentWith, missingTexts, rawContent, rawContentIn, translateContent } from '../src/index.ts';
import { fileOf } from '../src/translate.ts';

/** Under these names stand ids, and an id never changes. */
const ID_KEYS = /(^|[a-z])(id|ids|Id|Ids)$|^(species|speciesId|guardian|legend|icon|speaker)$/;

const empty: ContentTranslation = {
  globes: {},
  festivals: {},
  shared: { items: {}, cosmetics: {}, offers: {}, quests: {}, seedPools: {} },
};

describe('texts in another language', () => {
  const globe = rawContent.realms[0]!;
  const one = rawContent.species.find((s) => s.realm === globe.id)!;
  const text = { moment: 'M', mischief: 'T', gift: 'R', askTogether: '¿Y tú?', trick: 'Truco' };
  const partial: ContentTranslation = {
    ...empty,
    globes: {
      [globe.id]: {
        name: 'Globo',
        tagline: 'Lema',
        description: 'Texto',
        wellName: 'Pozo',
        intro: ['Hola'],
        outro: [],
        stages: { [globe.stages[0]!.id]: { title: 'Primera' } },
        creatures: { [one.id]: text },
      },
    },
    shared: {
      ...empty.shared,
      items: { 'wind-chime': { name: 'Campanilla', plural: 'Campanillas', description: 'Suena.' } },
    },
  };
  const raw = translateContent(rawContent, partial);

  it('replaces texts and never rules', () => {
    const translated = raw.species.find((s) => s.id === one.id)!;
    expect(translated).toMatchObject({
      name: one.name,
      moment: 'M',
      askTogether: '¿Y tú?',
      trick: { id: one.trick.id, name: 'Truco' },
    });
    expect({ ...translated, ...one }).toEqual(one);
    expect(raw.realms[0]!.stages[0]).toMatchObject({
      title: 'Primera',
      goals: globe.stages[0]!.goals,
      rewards: globe.stages[0]!.rewards,
    });
    expect(raw.items.find((i) => i.id === 'wind-chime')).toMatchObject({
      name: 'Campanilla',
      kind: rawContent.items.find((i) => i.id === 'wind-chime')!.kind,
    });
  });

  it('says the reason of its own soft spot in that language, and never changes what it needs', () => {
    const own = raw.species.find((s) => s.id === one.id)!.softSpot;
    // this text has none yet
    expect(own).toEqual(one.softSpot);
    expect(missingTexts(rawContent, partial)).toContain(`creature ${one.id} wish`);
    const [there, here] = [rawContentIn('es').species, rawContent.species];
    for (const [i, { id, softSpot }] of here.entries()) {
      expect(there[i]!.softSpot?.needs, id).toBe(softSpot?.needs);
      if (softSpot) expect(there[i]!.softSpot!.because, id).not.toBe(softSpot.because);
    }
  });

  it('falls back to English, line by line', () => {
    expect(raw.realms[0]!.intro[0]!.text).toBe('Hola');
    expect(raw.realms[0]!.intro.slice(1)).toEqual(globe.intro.slice(1));
    expect(raw.events).toEqual(rawContent.events);
    expect(rawContentIn('xx')).toBe(rawContent);
  });

  it('lists what is missing', () => {
    const missing = missingTexts(rawContent, partial);
    expect(missing).toContain(`stage ${globe.stages[1]!.id}`);
    expect(missing).not.toContain(`creature ${one.id}`);
    expect(missing.some((m) => m.startsWith(`globe ${globe.id} intro: 1 lines instead of`))).toBe(true);
  });

  it('says in which file a missing text belongs', () => {
    const file = (where: string) => fileOf(rawContent, where);
    const [festival, item] = [rawContent.events[0]!, rawContent.items[0]!];
    expect(file(`creature ${one.id} wish`)).toBe(`${globe.id}.ts`);
    expect(file(`creature ${festival.species[0]} wish`)).toBe(`${festival.id}.ts`);
    expect(file(`stage ${globe.stages[1]!.id} intro: 0 lines instead of 3`)).toBe(`${globe.id}.ts`);
    expect(file(`globe ${globe.id} intro: 1 lines instead of 4`)).toBe(`${globe.id}.ts`);
    expect(file(`quest ${festival.quests[0]!.id}`)).toBe(`${festival.id}.ts`);
    for (const where of [`quest ${rawContent.quests[0]!.id}`, `item ${item.id}`]) expect(file(where)).toBe('shared.ts');
    // every file that is named is one that a complete language has
    const files = [...rawContent.realms, ...rawContent.events].map(({ id }) => `${id}.ts`);
    expect(new Set(missingTexts(rawContent, empty).map(file))).toEqual(new Set([...files, 'shared.ts']));
  });

  it('reaches the engine in the language of the player', () => {
    const spanish = contentWith(DEFAULT_LIVE, 'es');
    expect(spanish.species).toHaveLength(rawContent.species.length);
    expect(spanish.species.map((s) => s.no)).toEqual(rawContent.species.map((s) => s.no));
  });

  /** Whoever gives a Brumigo a name of its own has to find the old one in every other text, too. */
  it('calls every Brumigo by one name only', () => {
    const spanish = rawContentIn('es');
    const names = spanish.species.map((s) => s.name.toLowerCase());
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);

    const renamed = rawContent.species.filter((s, i) => s.name !== spanish.species[i]!.name).map((s) => s.name);
    const old = new RegExp(`(?<!\\p{L})(${renamed.join('|')})(?!\\p{L})`, 'iu');
    const { species, realms, items, cosmetics, offers, quests, events } = spanish;
    const said = (value: unknown, path: string): string[] => {
      if (typeof value === 'string') return old.test(value) ? [`${path}: ${value}`] : [];
      if (!value || typeof value !== 'object') return [];
      return Object.entries(value).flatMap(([key, v]) => (ID_KEYS.test(key) ? [] : said(v, `${path}.${key}`)));
    };
    expect(said({ species, realms, items, cosmetics, offers, quests, events }, 'es')).toEqual([]);
  });
});
