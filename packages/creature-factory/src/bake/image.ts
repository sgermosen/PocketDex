import type { Canvas2d } from '../paint/pen.ts';
import { encodePng } from './png.ts';
import { quantise } from './quantise.ts';

export interface EncodedImage {
  mime: 'image/png' | 'image/jpeg';
  data: Uint8Array;
  width: number;
  height: number;
}

export function makeCanvas(width: number, height: number): Canvas2d {
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('This browser cannot paint');
  return context;
}

export async function asPng(context: Canvas2d, colours = 256): Promise<EncodedImage> {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  return { mime: 'image/png', data: await encodePng(quantise(data, width, height, colours)), width, height };
}

export async function asJpeg(context: Canvas2d, quality: number): Promise<EncodedImage> {
  const { width, height } = context.canvas;
  const blob = await context.canvas.convertToBlob({ type: 'image/jpeg', quality });
  return { mime: 'image/jpeg', data: new Uint8Array(await blob.arrayBuffer()), width, height };
}

/** Flat colours stay perfect in a palette, airbrushed ones are smaller and smoother as a photograph. */
export async function smallest(context: Canvas2d, quality: number): Promise<EncodedImage> {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  const reduced = quantise(data, width, height);
  const photo = await asJpeg(context, quality);
  if (reduced.error > 1.6) return photo;
  const png = await encodePng(reduced);
  return png.length <= photo.data.length ? { mime: 'image/png', data: png, width, height } : photo;
}
