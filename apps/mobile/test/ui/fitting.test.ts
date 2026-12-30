import { expect, it } from 'vitest';
import { afterFitting, pixelsOf, steadySize } from '../../src/ui/text/fitting.ts';
import { TYPE } from '../../src/ui/theme/type.ts';

/** Every screen between 120 and 640 dots per inch: people choose the size of everything in the settings of their phone. */
const DENSITIES = Array.from({ length: 521 }, (_, more) => Math.fround((120 + more) / 160));
const LARGER = [1, 1.1, 1.15, 1.2, 1.3, 1.4, 1.5, 1.7];
const SIZES = Object.values(TYPE).flatMap(({ fontSize, grow }) =>
  LARGER.filter((times) => times <= grow).map((times) => fontSize * times),
);

it('knows what Android makes of letters that fit', () => {
  // the photo of the real app that showed it: "For rainy days" was 119 pixels wide, as with letters of 18 pixels
  expect(pixelsOf(17, 1.3125)).toBe(23);
  expect(afterFitting(23, 1.3125)).toBe(18);
  // and a cheap phone, which measures more than once
  expect(pixelsOf(17, 2)).toBe(34);
  expect(afterFitting(34, 2)).toBe(31);
  expect(afterFitting(31, 2)).toBe(29);
  expect(afterFitting(29, 2)).toBe(29);
});

it('draws a line that fits as large as it is meant, on every phone', () => {
  const wrong: string[] = [];
  for (const density of DENSITIES)
    for (const size of SIZES) {
      const [wanted, drawn] = [pixelsOf(size, density), pixelsOf(steadySize(size, density), density)];
      if (afterFitting(drawn, density) !== drawn) wrong.push(`${size} at ${density}: ${drawn} pixels do not stay`);
      if (Math.abs(drawn - wanted) > Math.max(1, wanted * 0.04))
        wrong.push(`${size} at ${density}: ${wanted} > ${drawn}`);
    }
  expect(wrong).toEqual([]);
});

it('touches no size that Android leaves alone', () => {
  expect(steadySize(17, 2.625)).toBe(17);
  const touched = DENSITIES.flatMap((density) =>
    SIZES.filter((size) => {
      const pixels = pixelsOf(size, density);
      return afterFitting(pixels, density) === pixels && steadySize(size, density) !== size;
    }),
  );
  expect(touched).toEqual([]);
});
