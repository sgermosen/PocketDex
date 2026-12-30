import type { RawContent } from '@game/core';
import { describe, expect, it } from 'vitest';
import { albumProblems } from '../src/album.ts';
import { rawContent, rawContentIn, translations } from '../src/index.ts';

const copy = () => JSON.parse(JSON.stringify(rawContent)) as RawContent;
const said = (raw: RawContent) => albumProblems(raw).map((p) => `${p.level} ${p.where}: ${p.message}`);

describe('the album', () => {
  it('has four creatures in every festival, and no two English names that a child mixes up', () => {
    expect(said(rawContent)).toEqual([]);
    for (const language of Object.keys(translations))
      expect(albumProblems(rawContentIn(language)).filter((p) => p.level === 'error')).toEqual([]);
  });

  it('has no room for a fifth creature of a festival, and none is missing', () => {
    const raw = copy();
    const [one] = raw.species.filter((s) => s.eventId);
    raw.species.push({ ...one!, id: 'nobodare', name: 'Zuckerwattewicht', line: 'nobodare', no: 369 });
    expect(said(raw)).toEqual([
      expect.stringContaining(`error festival ${one!.eventId}: has 5 creatures instead of 4`),
    ]);
    raw.species = raw.species.filter((s) => s.eventId !== one!.eventId || s.id === one!.id);
    expect(said(raw)).toEqual([expect.stringContaining('has 1 creatures instead of 4')]);
  });

  it('warns about a name that is nearly there already, but not inside one family', () => {
    const raw = copy();
    const nobodear = raw.species.find((s) => s.name === 'Nobodear')!;
    const other = raw.species.find((s) => s.line !== nobodear.line)!;
    other.name = 'Nobodare';
    expect(said(raw)).toEqual([expect.stringMatching(/^warning .*"Nobod(are|ear)" is nearly "Nobod(are|ear)"/)]);
    other.line = nobodear.line;
    expect(said(raw)).toEqual([]);
  });
});
