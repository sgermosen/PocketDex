import { writeGlb } from '@game/glb';
import { buildCreature, type CreatureOptions, type ModelInfo } from '../export/creature.ts';
import type { Look } from '../look/types.ts';
import { fromBase64, toBase64 } from './bytes.ts';
import { loadModel } from './model.ts';
import { photograph, type Shot } from './portrait.ts';
import { drawSheet, type SheetPlan } from './sheet.ts';
import { openStudio, type Studio } from './studio.ts';

/** Runs inside a headless browser page: painting needs a canvas and portraits a graphics driver. */
export interface BuiltFile {
  glb: string;
  info: ModelInfo;
  warnings: string[];
}

let studio: Studio | undefined;

async function encoded(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<string> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  if (!blob) throw new Error('The picture could not be written');
  return toBase64(new Uint8Array(await blob.arrayBuffer()));
}

const factory = {
  async creature(look: Look, options: CreatureOptions): Promise<BuiltFile> {
    const { document, info, warnings } = await buildCreature(look, options);
    return { glb: toBase64(writeGlb(document)), info, warnings };
  },

  async picture(glb: string, shot: Shot): Promise<string> {
    studio ??= openStudio();
    const model = await loadModel(fromBase64(glb).buffer);
    const canvas = photograph(studio, model, shot);
    const picture = await encoded(canvas, 'image/webp', 0.9);
    model.dispose();
    return picture;
  },

  async sheet(plan: SheetPlan): Promise<string> {
    studio ??= openStudio();
    return encoded(await drawSheet(studio, plan), 'image/png');
  },
};

export type Factory = typeof factory;
declare global {
  interface Window {
    factory: Factory;
  }
}
window.factory = factory;
