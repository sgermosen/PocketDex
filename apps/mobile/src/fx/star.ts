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

/** An eighth note. r = half of its height. */
export function note(path: SkPathBuilder, x: number, y: number, r: number): void {
  'worklet';
  if (r <= 0.3) return;
  const thick = r * 0.2;
  const stem = x + r * 0.3;
  path
    .moveTo(stem - thick, y + r * 0.6)
    .lineTo(stem - thick, y - r)
    .quadTo(stem + r * 0.75, y - r * 0.6, stem + r * 0.6, y + r * 0.1)
    .quadTo(stem + r * 0.45, y - r * 0.35, stem, y - r * 0.4)
    .lineTo(stem, y + r * 0.6)
    // the head, a lying drop
    .cubicTo(stem, y + r * 1.15, stem - r * 1.05, y + r * 1.2, stem - r * 1.05, y + r * 0.72)
    .cubicTo(stem - r * 1.05, y + r * 0.35, stem - r * 0.4, y + r * 0.25, stem - thick, y + r * 0.42)
    .close();
}

export function heart(path: SkPathBuilder, x: number, y: number, r: number): void {
  'worklet';
  if (r <= 0.3) return;
  path
    .moveTo(x, y + r)
    .cubicTo(x - r * 1.5, y + r * 0.1, x - r * 1.1, y - r * 1.1, x, y - r * 0.35)
    .cubicTo(x + r * 1.1, y - r * 1.1, x + r * 1.5, y + r * 0.1, x, y + r)
    .close();
}

/** A small flame. */
export function ember(path: SkPathBuilder, x: number, y: number, r: number): void {
  'worklet';
  if (r <= 0.3) return;
  path
    .moveTo(x, y - r * 1.2)
    .cubicTo(x + r * 0.2, y - r * 0.4, x + r * 0.8, y - r * 0.1, x + r * 0.7, y + r * 0.45)
    .cubicTo(x + r * 0.55, y + r * 1.1, x - r * 0.55, y + r * 1.1, x - r * 0.7, y + r * 0.45)
    .cubicTo(x - r * 0.8, y - r * 0.1, x - r * 0.2, y - r * 0.4, x, y - r * 1.2)
    .close();
}
