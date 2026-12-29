/** Every text of every area, in every language. A missing translation turns this red, not the app. */

import { AGE_BANDS, COSMETIC_SLOTS, DAYPARTS, ELEMENTS, EMOTES, MOODS, RARITIES, SEALS, WALK_MODES } from '@game/core';
import { describe, expect, it } from 'vitest';
import { compareTexts, TRANSLATIONS } from '../src/compare.ts';
import { en } from '../src/en/index.ts';
import { createTranslator } from '../src/index.ts';
import { flatten, isPlural } from '../src/translator.ts';

/** docs/STORY_BIBLE.md, section 3: words of other games, of hunting and of pressure. */
const NEVER = {
  en: /\b(catch(?:es|ing)?|caught|captur\w*|monsters?|fight\w*|attack\w*|damag\w*|enem(?:y|ies)|kill\w*|\w*dex|evol(?:ve|ves|ved|ution)|trainers?|gyms?|raids?|lures?|shiny|stardust|hurry up|last chance|don.t miss|buy now|misses you|purif\w*|gotcha)\b/i,
  es: /(?<!\p{L})(captur\p{L}*|atrap\p{L}*|caza(?:r|dor)\p{L}*|monstruos?|pelea\p{L}*|lucha\p{L}*|ataca\p{L}*|ataques?|enemig\p{L}*|matar|evoluci\p{L}*|entrenador\p{L}*|gimnasios?|última oportunidad|no te lo pierdas|compra ya|compra ahora|date prisa|te echa de menos|te extraña|purific\p{L}*)(?!\p{L})/iu,
};

const trees = Object.entries({ en, ...TRANSLATIONS }) as Array<[keyof typeof NEVER, object]>;
const lines = (tree: object): Array<[string, string]> =>
  [...flatten(tree)].flatMap(
    ([key, leaf]): Array<[string, string]> =>
      isPlural(leaf)
        ? [
            [key, leaf.one],
            [key, leaf.other],
          ]
        : [[key, leaf]],
  );

describe.each(Object.entries(TRANSLATIONS))('%s', (_, tree) => {
  it('has the same texts with the same parameters as English', () => {
    expect(compareTexts(tree)).toEqual({ missing: [], extra: [], different: [] });
  });
});

describe.each(trees)('%s', (language, tree) => {
  it('has no empty texts and no loose spaces or braces', () => {
    const bad = lines(tree).filter(
      ([, text]) =>
        !text.trim() || text !== text.trim() || / {2}/.test(text) || /[{}]/.test(text.replace(/\{\w+\}/g, '')),
    );
    expect(bad).toEqual([]);
  });

  it('never uses a word that we do not write', () => {
    const bad = lines(tree).filter(([key, text]) => !key.startsWith('harness.') && NEVER[language].test(text));
    expect(bad).toEqual([]);
  });
});

it('notices what is missing, unused or different', () => {
  const source = { a: { x: 'Hi {name}', y: 'Bye' }, n: { one: '{count} hat', other: '{count} hats' } };
  expect(compareTexts({ a: { x: 'Hola {nombre}', z: '?' }, n: 'gorros' }, source)).toEqual({
    missing: ['a.y'],
    extra: ['a.z'],
    different: ['a.x', 'n'],
  });
  expect(compareTexts(source, source)).toEqual({ missing: [], extra: [], different: [] });
});

it('has a word for every id of the game', () => {
  const t = createTranslator('es');
  const ids = {
    element: ELEMENTS,
    mood: MOODS,
    ribbon: SEALS,
    rarity: RARITIES,
    daypart: DAYPARTS,
    walkMode: WALK_MODES,
    ageBand: AGE_BANDS,
    slot: COSMETIC_SLOTS,
    emote: EMOTES,
  };
  for (const [group, list] of Object.entries(ids))
    for (const id of list) expect(t.has(`common.${group}.${id}`), `${group}.${id}`).toBe(true);
});
