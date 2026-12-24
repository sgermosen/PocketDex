import { writeGlb } from '@game/glb';
import type { ModelInfo } from '../export/info.ts';
import { buildModel, type ModelOptions } from '../export/model.ts';
import type { Look } from '../look/types.ts';
import { fromBase64, toBase64 } from './bytes.ts';
import { loadModel } from './model.ts';
import { cropped, photograph, type Shot, silhouette } from './portrait.ts';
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
  async model(look: Look, options: ModelOptions): Promise<BuiltFile> {
    const { document, info, warnings } = await buildModel(look, options);
    return { glb: toBase64(writeGlb(document)), info, warnings };
  },

  /** The transparent portrait and, for creatures, its shape in the Mist. */
  async portrait(glb: string, shot: Shot, mist: boolean): Promise<{ picture: string; mist?: string }> {
    studio ??= openStudio();
    const model = await loadModel(fromBase64(glb).buffer);
    try {
      // drawn larger than needed, for smooth edges and because the border is cut away
      const canvas = cropped(photograph(studio, model, { ...shot, size: shot.size * 2.5 }), shot.size);
      return {
        picture: await encoded(canvas, 'image/webp', 0.9),
        ...(mist ? { mist: await encoded(silhouette(canvas), 'image/webp', 0.86) } : {}),
      };
    } finally {
      model.dispose();
    }
  },

  async sheet(plan: SheetPlan, small = false): Promise<string> {
    studio ??= openStudio();
    const sheet = await drawSheet(studio, plan);
    return small ? encoded(sheet, 'image/webp', 0.8) : encoded(sheet, 'image/png');
  },
};

export type Factory = typeof factory;
declare global {
  interface Window {
    factory: Factory;
  }
}
window.factory = factory;
