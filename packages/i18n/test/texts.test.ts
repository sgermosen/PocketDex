/** Every text of every area, in every language. A missing translation turns this red, not the app. */

import { forbiddenWord, WHY_NOT } from '@game/content';
import {
  AGE_BANDS,
  COSMETIC_SLOTS,
  DAYPARTS,
  ELEMENTS,
  EMOTES,
  MOODS,
  NICKNAME_FIRST,
  NICKNAME_SECOND,
  RARITIES,
  SEALS,
  WALK_MODES,
} from '@game/core';
import { describe, expect, it } from 'vitest';
import { compareTexts, TRANSLATIONS } from '../src/compare.ts';
import { en } from '../src/en/index.ts';
import { createTranslator } from '../src/index.ts';
import { flatten, isPlural } from '../src/translator.ts';

const trees: Array<[language: string, object]> = Object.entries({ en, ...TRANSLATIONS });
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

  it('writes a hyphen that our letters have, and nothing that nobody can see: <Words> keeps "grown-up" together by itself', () => {
    expect(lines(tree).filter(([, text]) => /[\u2010\u2011\u200b\u2060\ufeff]/.test(text))).toEqual([]);
  });

  it('never uses a word that we do not write', () => {
    const bad = lines(tree).flatMap(([key, text]) => {
      const found = key.startsWith('harness.') ? null : forbiddenWord(text, language);
      return found ? [`src/${language}/${key.replace('.', '.ts ')}: "${found.word}" ${WHY_NOT[found.why]}`] : [];
    });
    expect(bad).toEqual([]);
  });

  it('gives nobody a name with such a word', () => {
    const { nickname } = createTranslator(language);
    const names = NICKNAME_FIRST.flatMap((first) => NICKNAME_SECOND.map((second) => nickname(`${first} ${second}`)));
    expect(names).toHaveLength(1600);
    expect(names.filter((name) => forbiddenWord(name, language))).toEqual([]);
  });
});

describe('Spanish', () => {
  const spanish = lines(TRANSLATIONS.es!);

  it('never puts an hour behind "a las": at one o\'clock it is "a la una"', () => {
    // "las condiciones" are no hour
    expect(spanish.filter(([, text]) => /\blas \{(?!terms\})/.test(text))).toEqual([]);
    expect(createTranslator('es')('home.well.rests', { time: '1:05' })).toBe('Se está llenando. Próximo deseo: 1:05');
  });

  it('calls a grown-up "un adulto": "una persona mayor" is elderly', () => {
    const elderly = spanish
      .filter(([, text]) => /personas? (mayor|grande)|para mayores/i.test(text))
      .map(([key]) => key);
    // The sentence of docs/legal/STORE_FORMS.md, word for word, until T-114 changes both
    expect(elderly).toEqual(['ar.safety.words']);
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
