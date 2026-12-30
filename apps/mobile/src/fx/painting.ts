/**
 * Painting a large picture once, in small pieces between everything else, so that later nothing has to move but this one picture. The map on
 * which a globe is placed and the globe on a phone without the 3D picture are made like this.
 */
import type { SkCanvas, SkImage, SkPaint, SkPath } from '@shopify/react-native-skia';
import { PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia';

/** Painting makes a pause after so many milliseconds, so that a finger and everything else that lives beside it goes on. */
const SLICE_MS = 8;
/** The old picture is still on the screen in the moment when the new one is laid down. */
const FAREWELL_MS = 1_000;

export const fill = (colour: string): SkPaint => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  return paint;
};
export const line = (colour: string, width: number): SkPaint => {
  const paint = fill(colour);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  return paint;
};

/** Many lines in one go: x, y, x, y... */
export function pathOf(lines: Iterable<readonly number[]>, closed: boolean): SkPath {
  const builder = Skia.PathBuilder.Make();
  for (const p of lines) {
    if (p.length < 4) continue;
    builder.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) builder.lineTo(p[i]!, p[i + 1]!);
    if (closed) builder.close();
  }
  const path = builder.build();
  builder.dispose();
  return path;
}

export interface Easel {
  /** Points. */
  width: number;
  height: number;
  /** Pixels per point of this screen. */
  density: number;
  /** A tablet gets a picture that is a little softer before a phone runs out of memory. */
  mostPixels: number;
}

/** `draw` may stop after every piece of work. null = nobody wants this picture any more, or this phone could not do it. */
export async function paintSlowly(
  { width, height, density, mostPixels }: Easel,
  wanted: () => boolean,
  draw: (canvas: SkCanvas) => Iterable<unknown>,
): Promise<SkImage | null> {
  const fine = Math.min(density, Math.sqrt(mostPixels / (width * height)));
  const surface = Skia.Surface.Make(Math.ceil(width * fine), Math.ceil(height * fine));
  if (!surface) return null;
  try {
    const canvas = surface.getCanvas();
    canvas.scale(fine, fine);
    let since = performance.now();
    for (const _ of draw(canvas)) {
      if (performance.now() - since < SLICE_MS) continue;
      await new Promise((done) => setTimeout(done, 0));
      if (!wanted()) return null;
      since = performance.now();
    }
    surface.flush();
    return surface.makeImageSnapshot();
  } finally {
    surface.dispose();
  }
}

export const retire = (image: SkImage | null | undefined): void => {
  if (image) setTimeout(() => image.dispose(), FAREWELL_MS);
};
