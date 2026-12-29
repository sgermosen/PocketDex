import { isNickname, NICKNAME_FIRST, NICKNAME_SECOND, nickname } from '@game/core';
import { describe, expect, it } from 'vitest';
import { createTranslator } from '../src/index.ts';

const en = createTranslator('en');
const es = createTranslator('es-MX');
const pairs = NICKNAME_FIRST.flatMap((first) => NICKNAME_SECOND.map((second) => `${first} ${second}`));

describe('the name of a player', () => {
  it('puts the noun first in Spanish, and the other word follows its gender', () => {
    expect(es.nickname('Brave Lantern')).toBe('Farol Valiente');
    expect(es.nickname('Golden Otter')).toBe('Nutria Dorada');
    expect(es.nickname('Golden Hedgehog')).toBe('Erizo Dorado');
    expect(es.nickname('Honey Hedgehog')).toBe('Erizo de Miel');
    expect(es.nickname('Rainy Raindrop')).toBe('Gotita de Lluvia');
  });

  it('stays English for whoever reads English', () => {
    for (const name of [...pairs, 'Otter', 'Los Rayos de Sol']) expect(en.nickname(name)).toBe(name);
  });

  it('is different for all 1,600 pairs, fits on one line and has no English left', () => {
    const english = new Set<string>([...NICKNAME_FIRST, ...NICKNAME_SECOND]);
    const spanish = pairs.map((name) => es.nickname(name));
    expect(new Set(spanish).size).toBe(1600);
    expect(spanish.filter((name) => name.length > 22)).toEqual([]);
    // whole words: "Coralino" is Spanish, "Coral" is a word of the list
    expect(spanish.filter((name) => name.split(' ').some((word) => english.has(word)))).toEqual([]);
  });

  it('is only for the eyes: what is stored stays the English pair', () => {
    const stored = nickname(7);
    expect(isNickname(stored)).toBe(true);
    expect(isNickname(es.nickname(stored))).toBe(false);
  });
});

describe('the name of a family', () => {
  it('is the noun alone', () => {
    expect(es.nickname('Otter')).toBe('Nutria');
    const nouns = NICKNAME_SECOND.map((second) => es.nickname(second));
    expect(new Set(nouns).size).toBe(NICKNAME_SECOND.length);
  });

  it('stays as somebody has typed it', () => {
    for (const typed of ['Los Rayos de Sol', 'Golden', 'Golden Retrievers', 'otter', 'Otter House', 'constructor', ''])
      expect(es.nickname(typed)).toBe(typed);
  });
});

it('keeps a name of an old save that this version does not know', () => {
  expect(es.nickname('Brave Doorbell')).toBe('Brave Doorbell');
  expect(es.nickname('Shiny Lantern')).toBe('Shiny Lantern');
});
