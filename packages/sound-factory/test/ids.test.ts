import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../src/effects/index.ts';
import { fileName, groupOf } from '../src/files/render.ts';
import { recipeOf } from '../src/files/sources.ts';
import {
  GLOBE_MUSIC_IDS,
  MUSIC_IDS,
  SOUND_GROUPS,
  SOUND_IDS,
  STEP_SOUND_IDS,
  WONDER_MUSIC_IDS,
  wonderOf,
} from '../src/ids.ts';
import { MUSIC } from '../src/music/index.ts';

const everything = [...MUSIC_IDS, ...SOUND_IDS];

describe('the names of all sounds', () => {
  it('stay free of audio code, because the app imports them', () => {
    const source = readFileSync(new URL('../src/ids.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/^import/m);
    const index = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
    expect([...index.matchAll(/from '([^']+)'/g)].map((match) => match[1])).toEqual(['./ids.ts']);
  });

  it('are unique and in kebab-case', () => {
    expect(new Set(everything).size).toBe(everything.length);
    for (const id of everything) expect(id).toMatch(/^[a-z]+(-[a-z0-9]+)*$/);
  });

  it('cover the whole game', () => {
    expect(SOUND_IDS.length).toBeGreaterThanOrEqual(70);
    expect(WONDER_MUSIC_IDS).toEqual(GLOBE_MUSIC_IDS.map(wonderOf));
    expect(SOUND_GROUPS.encounter.filter((id) => id.startsWith('charm-'))).toHaveLength(12);
    expect(SOUND_GROUPS.voice).toHaveLength(9);
  });

  it('all have a recipe', () => {
    expect(Object.keys(MUSIC).sort()).toEqual([...MUSIC_IDS].sort());
    expect(Object.keys(EFFECTS).sort()).toEqual([...SOUND_IDS].sort());
    for (const id of everything) expect(readFileSync(recipeOf(id), 'utf8').length, id).toBeGreaterThan(0);
  });

  it('never lead to two files with the same name', () => {
    const files = SOUND_IDS.flatMap((id) => Array.from({ length: EFFECTS[id].variations }, (_, v) => fileName(id, v)));
    expect(new Set([...files, ...MUSIC_IDS.map((id) => fileName(id, 0))]).size).toBe(files.length + MUSIC_IDS.length);
  });

  it('know their group', () => {
    expect(groupOf('cozy-hollow-wonder')).toBe('music');
    expect(groupOf('breath-in')).toBe('mini-game');
    expect(groupOf('emote-hug')).toBe('together');
  });

  it('give creatures three phrases per mood, and scales enough steps', () => {
    for (const id of SOUND_GROUPS.voice) expect(EFFECTS[id].variations, id).toBe(3);
    for (const id of STEP_SOUND_IDS) expect(EFFECTS[id].variations, id).toBeGreaterThanOrEqual(5);
  });
});
