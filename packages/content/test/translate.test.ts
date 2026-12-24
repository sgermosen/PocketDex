import { DEFAULT_LIVE } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { ContentTranslation } from '../src/index.ts';
import { contentWith, missingTexts, rawContent, rawContentIn, translateContent } from '../src/index.ts';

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

  it('reaches the engine in the language of the player', () => {
    const spanish = contentWith(DEFAULT_LIVE, 'es');
    expect(spanish.species).toHaveLength(rawContent.species.length);
    expect(spanish.species.map((s) => s.no)).toEqual(rawContent.species.map((s) => s.no));
  });
});
