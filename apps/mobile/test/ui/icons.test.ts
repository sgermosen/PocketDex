import { content } from '@game/content';
import type { AvatarLook } from '@game/core';
import {
  AIDS,
  COSMETIC_SLOTS,
  DEFAULT_AVATAR,
  ELEMENTS,
  EMOTES,
  HAIR_COLORS,
  HAIR_STYLES,
  MOODS,
  RARITIES,
  SEALS,
  SKIN_TONES,
} from '@game/core';
import { describe, expect, it } from 'vitest';
import { CAST_COLOURS, castDrawing } from '../../src/ui/icons/cast.ts';
import { creatureDrawing } from '../../src/ui/icons/creature.ts';
import type { Drawing } from '../../src/ui/icons/draw.ts';
import { FACES } from '../../src/ui/icons/expression.ts';
import { keeperDrawing } from '../../src/ui/icons/keeper.ts';
import type { IconName } from '../../src/ui/icons/names.ts';
import { DRAWINGS, ICON_NAMES, iconOr, isIconName } from '../../src/ui/icons/names.ts';
import { toSvg } from '../../src/ui/icons/svg-text.ts';

/** What is wrong with a drawing: a number that is none is an invisible icon on the phone. */
function faults(drawing: Drawing): string[] {
  const paths = drawing.flatMap(({ d, clip, within }) => [d, clip, within].filter((path) => path !== undefined));
  return [
    ...(drawing.length ? [] : ['empty']),
    ...paths.filter((path) => !/^M[\d\s.,\-a-zA-Z]+$/.test(path) || /NaN|undefined|Infinity|e-/.test(path)),
    ...(drawing.every(({ fill, stroke }) => fill ?? stroke) ? [] : ['a mark without colour']),
  ];
}
const checked = (drawing: Drawing, name: string): void => expect(faults(drawing), name).toEqual([]);

describe('pictures instead of words', () => {
  it('there are enough of them, and none is broken', () => {
    expect(ICON_NAMES.length).toBeGreaterThan(110);
    for (const name of ICON_NAMES) checked(DRAWINGS[name], name);
  });

  it('every thing of the game has its picture', () => {
    const wanted = [
      ...content.items.map(({ id, icon }) => [`item ${id}`, icon]),
      ...[...content.allOffersById.values()].map(({ id, icon }) => [`offer ${id}`, icon]),
      ...content.events.map(({ id, theme }) => [`festival ${id}`, theme.icon]),
      ...ELEMENTS.flatMap((one) => [
        [`element ${one}`, `element-${one}`],
        [`badge ${one}`, `badge-${one}`],
      ]),
      ...MOODS.map((one) => [`mood ${one}`, `mood-${one}`]),
      ...SEALS.map((one) => [`ribbon ${one}`, `ribbon-${one}`]),
      ...RARITIES.map((one) => [`rarity ${one}`, `button-${one}`]),
      ...COSMETIC_SLOTS.map((one) => [`wardrobe ${one}`, `slot-${one}`]),
      ...EMOTES.map((one) => [`greeting ${one}`, `emote-${one}`]),
      ...[...new Set(content.realms.flatMap(({ stages }) => stages.map(({ kind }) => kind)))].map((one) => [
        `stage ${one}`,
        `stage-${one}`,
      ]),
    ] as Array<[string, string]>;
    const missing = wanted.filter(([, icon]) => !isIconName(icon)).map(([what, icon]) => `${what}: "${icon}"`);
    expect(missing, 'draw them in src/ui/icons or use a name from ICON_NAMES').toEqual([]);
  });

  it('two elements, moods or rarities never share a picture', () => {
    for (const group of [
      ELEMENTS.map((e) => `badge-${e}`),
      MOODS.map((m) => `mood-${m}`),
      RARITIES.map((r) => `button-${r}`),
      SEALS.map((s) => `ribbon-${s}`),
    ] as IconName[][])
      expect(new Set(group.map((name) => JSON.stringify(DRAWINGS[name]))).size).toBe(group.length);
  });

  it('an unknown name falls back to something', () => {
    expect(iconOr('no-such-thing', 'gift')).toBe('gift');
    expect(iconOr(undefined)).toBe('spark');
    expect(isIconName('constructor')).toBe(false);
  });

  it('can be turned into plain SVG', () => {
    const text = toSvg(DRAWINGS['tab-globe'], 64);
    expect(text).toMatch(/^<svg [^>]*width="64"/);
    expect(text.match(/<g/g)?.length ?? 0).toBe(text.match(/<\/g>/g)?.length ?? 0);
    expect(toSvg(DRAWINGS['sign-back'], 24, { color: '#123456', shade: '#654321' })).toContain('#123456');
  });
});

describe('drawn people and creatures', () => {
  it('every keeper that can be put together has a face', () => {
    const looks: Array<Partial<AvatarLook>> = [
      ...HAIR_STYLES.flatMap((hair) =>
        Object.keys(SKIN_TONES).map((skin) => ({ hair, skin: skin as AvatarLook['skin'] })),
      ),
      ...Object.keys(HAIR_COLORS).map((hairColor) => ({ hairColor: hairColor as AvatarLook['hairColor'] })),
      ...AIDS.map((aid) => ({ aid })),
    ];
    for (const look of looks) checked(keeperDrawing({ ...DEFAULT_AVATAR, ...look }), JSON.stringify(look));
  });

  it('every character shows every feeling differently', () => {
    for (const who of ['wick', 'nana', 'hurry', 'rushling'] as const) {
      const faces = FACES.map((face) => castDrawing(who, face));
      faces.forEach((face, i) => checked(face, `${who} ${FACES[i]}`));
      expect(new Set(faces.map((face) => JSON.stringify(face))).size, who).toBe(FACES.length);
    }
    expect(Object.keys(CAST_COLOURS)).toContain('narrator');
  });

  it('every creature can be drawn while its picture is missing, always the same', () => {
    for (const species of content.species)
      for (const look of ['friend', 'misted', 'shape'] as const)
        checked(creatureDrawing(species, look), `${species.id} ${look}`);
    expect(creatureDrawing(content.species[0]!)).toEqual(creatureDrawing(content.species[0]!));
  });

  it('a creature nobody has met yet does not give itself away', () => {
    const [one, other] = [content.species[0]!, content.species.find(({ line }) => line !== content.species[0]!.line)!];
    const shape = JSON.stringify(creatureDrawing(one, 'shape'));
    for (const tint of one.tint) expect(shape.toLowerCase()).not.toContain(tint.toLowerCase());
    expect(other).toBeDefined();
  });
});
