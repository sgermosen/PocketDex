/** Whoever has earned or bought something must be able to see it: on its plate, around the globe and in the hand. */
import { rawContent } from '@game/content';
import type { CosmeticDef } from '@game/core';
import { describe, expect, it } from 'vitest';
import { KNOWN_RIBBONS, ribbonLook, ribbonTint } from '../../src/fx/ribbon-look.ts';
import { frostFace } from '../../src/stage/globe/frost-face.ts';
import { CLEAR_GLASS, edgeLight, glassColour, glassLook, KNOWN_GLASSES, SWING_S } from '../../src/stage/globe/glass.ts';
import { HATS } from '../../src/stage/keeper/hats.ts';
import { slotIcons } from '../../src/ui/icons/clothes.ts';
import { cosmeticDrawing, KNOWN_EFFECTS } from '../../src/ui/icons/cosmetics.ts';

const all: readonly CosmeticDef[] = rawContent.cosmetics;
const effects = all.filter((one) => one.style.fx !== undefined);
const inDrawer = (slot: CosmeticDef['slot']) => all.filter((one) => one.slot === slot);
const looks = (values: readonly unknown[]) => new Set(values.map((one) => JSON.stringify(one))).size;

describe('pictures of everything to wear', () => {
  it.each(all.map((one) => [one.id, one] as const))('%s has a drawing', (_, cosmetic) => {
    const drawing = cosmeticDrawing(cosmetic);
    expect(drawing.length).toBeGreaterThan(2);
    for (const mark of drawing) expect(mark.d).not.toMatch(/NaN|undefined|Infinity/);
  });

  it.each(['ribbon', 'trail', 'globe'] as const)('no two of the drawer %s look the same', (slot) => {
    const drawings = inDrawer(slot).map(cosmeticDrawing);
    expect(looks(drawings)).toBe(drawings.length);
  });

  it('every effect of the content is drawn on purpose', () => {
    for (const { id, slot, style } of effects) {
      expect(KNOWN_EFFECTS[slot as keyof typeof KNOWN_EFFECTS], id).toContain(style.fx);
      expect(style.colors!.length, id).toBeGreaterThan(1);
    }
  });

  it('what this version does not know looks like its drawer, and nothing breaks', () => {
    expect(cosmeticDrawing({ slot: 'hat', style: { model: 'hat-of-next-year' } })).toBe(slotIcons['slot-hat']);
    expect(cosmeticDrawing({ slot: 'globe', style: {} })).toBe(slotIcons['slot-globe']);
    expect(cosmeticDrawing({ slot: 'ribbon', style: { fx: 'fireworks', colors: ['#ffffff'] } }).length).toBeGreaterThan(
      2,
    );
    expect(cosmeticDrawing({ slot: 'trail', style: { fx: 'fireworks', colors: ['#ff0000'] } }).length).toBeGreaterThan(
      2,
    );
    expect(cosmeticDrawing({ slot: 'cape' as never, style: {} }).length).toBeGreaterThan(2);
  });
});

describe('the glass around the globe', () => {
  const glasses = inDrawer('globe').map((one) => glassLook(one.style));

  it('no two of them look the same, and all effects are known', () => {
    expect(looks(glasses)).toBe(glasses.length);
    for (const { id, style } of inDrawer('globe')) expect(KNOWN_GLASSES, id).toContain(style.fx);
  });

  it('nothing chosen, the classic one and something unknown are clear', () => {
    const classic = all.find((one) => one.id === 'globe-classic')!;
    expect(glassLook(undefined)).toEqual(CLEAR_GLASS);
    expect(glassLook(classic.style)).toEqual(CLEAR_GLASS);
    expect(glassLook({ fx: 'lava', colors: ['#ff0000', '#000000'] })).toEqual(CLEAR_GLASS);
    expect(glassLook({ fx: 'tint' })).toEqual(CLEAR_GLASS);
  });

  it('it stays glass: light between 0 and 1, never so dense that the map disappears', () => {
    for (const { rgb, second, dense } of glasses) {
      for (const v of [...rgb, ...(second ?? [])]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      // the shader shows a twentieth of it in the middle of the ball
      expect(dense * 0.05).toBeLessThan(0.2);
      // and close by even the darkest one is light
      expect(Math.max(...edgeLight(rgb))).toBeCloseTo(1);
    }
  });

  it('the face on the frosted one lies on the glass, and only there', () => {
    for (const { id, style } of inDrawer('globe')) expect(glassLook(style).face, id).toBe(style.fx === 'frost');
    const { positions } = frostFace().document('face').meshes[0]!.parts[0]!;
    for (let v = 0; v < positions.length; v += 3)
      expect(Math.abs(Math.hypot(positions[v]!, positions[v + 1]!, positions[v + 2]!) - 1)).toBeLessThan(0.03);
  });

  it('aurora swings between its colours, and stands still in the middle without time', () => {
    const aurora = glassLook(all.find((one) => one.id === 'globe-aurora')!.style);
    expect(glassColour(aurora, 0)).toEqual(aurora.rgb);
    glassColour(aurora, SWING_S / 2).forEach((v, i) => expect(v).toBeCloseTo(aurora.second![i]!));
    expect(glassColour(aurora, SWING_S)[0]).toBeCloseTo(aurora.rgb[0]);
    expect(glassColour(aurora, null)[0]).toBeCloseTo((aurora.rgb[0] + aurora.second![0]) / 2);
  });
});

describe('the heart on the thank-you hat', () => {
  it('has its tip below: it is wide above and narrow below', () => {
    const marks: { above: number; middle: number }[] = [];
    HATS['hat-supporter']!({
      lathe: () => undefined,
      box: () => undefined,
      tube: () => undefined,
      ball: (size, { at, turn }) => {
        if (typeof size === 'number' || !turn) return;
        // the upper end of the long half of the heart
        const lean = (turn[2] * Math.PI) / 180;
        marks.push({ above: at![0] - Math.sin(lean) * size[1], middle: at![0] });
      },
    });
    expect(marks).toHaveLength(2);
    for (const { above, middle } of marks) {
      expect(Math.sign(above)).toBe(Math.sign(middle));
      expect(Math.abs(above), 'the halves lean apart above').toBeGreaterThan(Math.abs(middle));
    }
  });
});

describe('the ribbon in the hand', () => {
  const ribbons = inDrawer('ribbon').map((one) => ribbonLook(one.style)!);

  it('no two of them look the same, and all effects are known', () => {
    expect(looks(ribbons)).toBe(ribbons.length);
    for (const { id, style } of inDrawer('ribbon')) expect(KNOWN_RIBBONS, id).toContain(style.fx);
  });

  it('nothing chosen keeps the colour of the friend, something unknown is a plain ribbon in its colours', () => {
    expect(ribbonLook(undefined)).toBeUndefined();
    expect(ribbonLook({ fx: 'plain' })).toBeUndefined();
    expect(ribbonLook({ fx: 'fireworks', colors: ['#ffffff', '#ff0000'] })).toEqual(
      ribbonLook({ fx: 'plain', colors: ['#ffffff', '#ff0000'] }),
    );
  });

  it('the rainbow has a strip for each colour, and every ribbon has two colours for the way to the friend', () => {
    const rainbow = all.find((one) => one.id === 'ribbon-rainbow')!;
    expect(ribbonLook(rainbow.style)!.tints).toEqual(rainbow.style.colors);
    for (const look of ribbons) for (const colour of ribbonTint(look)) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
  });
});
