import type { SkPathBuilder } from '@shopify/react-native-skia';

/** Adds a four-pointed light to a path. Many of them in one path cost as much as one. */
export function star(path: SkPathBuilder, x: number, y: number, r: number): void {
  'worklet';
  if (r <= 0.2) return;
  const thin = r * 0.22;
  path
    .moveTo(x, y - r)
    .quadTo(x + thin, y - thin, x + r, y)
    .quadTo(x + thin, y + thin, x, y + r)
    .quadTo(x - thin, y + thin, x - r, y)
    .quadTo(x - thin, y - thin, x, y - r)
    .close();
}
