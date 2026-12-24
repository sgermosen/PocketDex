import type { PaintLayer } from '../look/types.ts';
import * as basic from './patterns-basic.ts';
import * as craft from './patterns-craft.ts';
import * as nature from './patterns-nature.ts';
import type { Paint, Pen } from './pen.ts';

/** Everything that can stand in "p" of a paint layer. */
export const PAINTS: Record<string, Paint> = { ...basic, ...craft, ...nature };

export function paintLayers(pen: Pen, base: string | undefined, layers: readonly PaintLayer[]): void {
  if (base) {
    pen.fill(base);
    pen.ctx.fillRect(-8, -8, pen.w + 16, pen.h + 16);
  }
  for (const layer of layers) {
    const paint = PAINTS[layer.p];
    if (!paint) throw new Error(`Unknown paint "${layer.p}"`);
    pen.ctx.save();
    paint.draw(pen, layer);
    pen.ctx.restore();
  }
}
