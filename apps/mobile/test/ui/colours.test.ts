import { content } from '@game/content';
import { ELEMENTS, MOODS, RARITIES } from '@game/core';
import { describe, expect, it } from 'vitest';
import { contrast, highlight, luminance, mix, readableUnder, shadow, toHsl } from '../../src/ui/theme/colour-math.ts';
import {
  colours,
  ELEMENT_COLOURS,
  HOME_REALM,
  MOOD_COLOURS,
  RARITY_COLOURS,
  realmColours,
  vinyl,
} from '../../src/ui/theme/colours.ts';

describe('readable in the sun', () => {
  it('text on every paper', () => {
    for (const paper of [colours.paper, colours.paperLight, colours.paperDeep]) {
      expect(contrast(colours.ink, paper)).toBeGreaterThan(10);
      expect(contrast(colours.inkSoft, paper)).toBeGreaterThan(4.5);
    }
  });

  /** Whatever colour somebody chooses. */
  const chosen = (
    [
      ...content.realms.map(({ id, theme }) => [id, theme.accent]),
      ...content.species.flatMap(({ id, tint }) => tint.map((one) => [id, one])),
      ...ELEMENTS.map((one) => [one, ELEMENT_COLOURS[one].main]),
      ...MOODS.map((one) => [one, MOOD_COLOURS[one]]),
      ...RARITIES.map((one) => [one, RARITY_COLOURS[one]]),
      ...[
        colours.coral,
        colours.honey,
        colours.good,
        colours.careful,
        colours.stop,
        '#000000',
        '#ffffff',
        '#808080',
      ].map((one) => [one, one]),
    ] as Array<[string, string]>
  ).map(([name, colour]) => ({ name, colour, ...vinyl(colour) }));

  it('text on every toy, whatever colour somebody chooses', () => {
    expect(chosen.filter(({ face, on }) => contrast(face, on) < 4.5)).toEqual([]);
  });

  it('the colour of a white handkerchief as a word on paper', () => {
    for (const paper of [colours.paper, colours.paperLight, colours.paperDeep])
      expect(chosen.filter(({ ink }) => contrast(ink, paper) < 4.5)).toEqual([]);
    // what can be read already stays as it is
    expect(vinyl(colours.navy).ink).toBe(colours.navy);
  });

  it('a toy has a lit edge above and a darker underside', () => {
    for (const { theme } of content.realms) {
      const { face, light, lip, rim } = vinyl(theme.accent);
      expect(luminance(light)).toBeGreaterThan(luminance(face));
      expect(luminance(lip)).toBeLessThan(luminance(face));
      expect(luminance(rim)).toBeLessThan(luminance(lip));
    }
  });
});

describe('colour sums', () => {
  it('shadow and light keep the colour, they do not turn it grey', () => {
    for (const colour of [colours.coral, colours.leaf, colours.sky, colours.honey]) {
      expect(toHsl(shadow(colour, 0.3)).s).toBeGreaterThan(toHsl(colour).s * 0.9);
      expect(luminance(highlight(colour, 0.4))).toBeGreaterThan(luminance(colour));
    }
  });
  it('mix goes from one colour to the other', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#ff0000', '#0000ff', 0.5)).toBe('#800080');
  });
  it('a pale colour is darkened just enough to carry white text', () => {
    const dark = readableUnder('#ffc0cb', '#ffffff', 4.5);
    expect(contrast(dark, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark, '#ffffff')).toBeLessThan(5.2);
    expect(readableUnder('#102030', '#ffffff', 4.5)).toBe('#102030');
  });
  it('white gets grey, and not a colour that does not exist', () => {
    const grey = readableUnder('#ffffff', '#ffffff', 4.5);
    expect(grey).toMatch(/^#([0-9a-f]{2})\1\1$/);
    expect(contrast(grey, '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('colours of the globes', () => {
  it('each globe has its own accent', () => {
    expect(new Set(content.realms.map(({ theme }) => theme.accent)).size).toBe(content.realms.length);
  });
  it('without a globe there is still a look', () => {
    expect(realmColours(undefined)).toBe(HOME_REALM);
    expect(realmColours(content.realms[0]!.theme).accent).toBe(content.realms[0]!.theme.accent);
  });
});
