/** The smallest letters that React Native goes down to, in points. */
const SMALLEST = 4;

/**
 * What is left of letters that fit into their line, in pixels. Android looks for the largest size that fits by halving, and cuts off what is behind the
 * point with every step (adjustSpannableFontToFit in TextLayoutManager.kt, React Native 0.88). So letters that fit become smaller as well: with two
 * pixels to a point, 34 pixels come out as 31, and as 29 when it measures once more.
 */
export function afterFitting(pixels: number, density: number): number {
  const least = Math.trunc(Math.fround(SMALLEST * density));
  const high = Math.max(least, pixels);
  let [low, before, size] = [least, high, pixels];
  for (;;) {
    const now = Math.trunc((low + high + 1) / 2);
    const share = Math.fround(now / before);
    size = Math.max(least, Math.trunc(Math.fround(size * share)));
    if (low === high) return size;
    low = now;
    before = now;
  }
}

/** Android rounds letters up to whole pixels (TextAttributeProps.kt). */
export const pixelsOf = (size: number, density: number): number =>
  Math.ceil(Math.fround(Math.fround(size) * density));

/** Farther away than this nobody looks: that happens only to letters that are too small for anybody to read. */
const FAR = 6;
/** The size nearest to `size` that comes through unharmed, however often Android measures. Both in points. */
export function steadySize(size: number, density: number): number {
  const wanted = pixelsOf(size, density);
  const unharmed = (pixels: number): boolean => afterFitting(pixels, density) === pixels;
  if (unharmed(wanted)) return size;
  for (let away = 1; away <= FAR; away++)
    // the smaller one first: what fits as drawn shall not have to shrink because of us
    for (const pixels of [wanted - away, wanted + away]) if (unharmed(pixels)) return (pixels - 0.5) / density;
  return size;
}
