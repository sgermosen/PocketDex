import { fromBase64 } from './bytes.ts';
import { type LoadedModel, loadModel } from './model.ts';
import { photograph, type Shot, silhouette } from './portrait.ts';
import { stickerOf } from './sticker.ts';
import type { Studio } from './studio.ts';

/** One picture of a contact sheet. */
export interface Cell {
  /** The exported file; missing when it could not be built. */
  glb?: string;
  /** A finished picture (webp in base64) instead of a file. */
  picture?: string;
  shot: Omit<Shot, 'size'>;
  /** Its shape in the Mist, or as small as in a list next to its outline. */
  as?: 'mist' | 'small';
  /** Colour behind it instead of the studio. */
  ground?: string;
  title: string;
  /** Small print, grey. */
  note?: string;
  /** Things the artist has to look at. */
  warnings?: string[];
  errors?: string[];
}

export interface SheetPlan {
  cells: Cell[];
  columns: number;
  size: number;
}

const FONT = 'system-ui, "Segoe UI", Roboto, "DejaVu Sans", sans-serif';

function backdrop(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  height: number,
  ground?: string,
): void {
  const sky = c.createLinearGradient(0, y, 0, y + size);
  sky.addColorStop(0, '#f4efe9');
  sky.addColorStop(0.62, '#e6ddd5');
  sky.addColorStop(1, '#d9cdc4');
  c.fillStyle = ground ?? sky;
  c.fillRect(x, y, size, size);
  c.fillStyle = '#ffffff';
  c.fillRect(x, y + size, size, height - size);
}

function wrapped(c: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && c.measureText(`${line} ${word}`).width > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return [...lines, line];
}

/** Width of a sticker in a list of the app. */
const SMALL = 96;

/** Everything visible of a picture in black. */
function shadow(picture: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  c.drawImage(picture, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#17131f';
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The model of the picture before: most sheets show the same file many times. */
class Guest {
  #glb?: string;
  #model?: LoadedModel;

  async invite(glb: string): Promise<LoadedModel> {
    if (this.#model && this.#glb === glb) return this.#model;
    this.leave();
    this.#glb = glb;
    this.#model = await loadModel(fromBase64(glb).buffer);
    return this.#model;
  }

  leave(): void {
    this.#model?.dispose();
    this.#model = undefined;
  }
}

interface Place {
  x: number;
  y: number;
  size: number;
}

async function draw(c: CanvasRenderingContext2D, studio: Studio, guest: Guest, cell: Cell, { x, y, size }: Place) {
  if (cell.picture) {
    const image = await createImageBitmap(new Blob([fromBase64(cell.picture)], { type: 'image/webp' }));
    c.drawImage(image, x, y, size, size);
    return;
  }
  if (!cell.glb) return;
  const model = await guest.invite(cell.glb);
  if (cell.as === 'mist') c.drawImage(silhouette(stickerOf(studio, model, { ...cell.shot, size })), x, y);
  else if (cell.as === 'small') {
    const little = stickerOf(studio, model, { ...cell.shot, size: SMALL });
    const top = y + (size - SMALL) / 2;
    c.drawImage(little, x + size / 4 - SMALL / 2, top);
    c.drawImage(shadow(little), x + (size * 3) / 4 - SMALL / 2, top);
  } else {
    // drawn larger for smooth edges
    const picture = photograph(studio, model, { ...cell.shot, size: Math.round(size * 1.5) });
    c.drawImage(picture, x, y, size, size);
  }
}

/** Contact sheet for artists: pictures of the exported files with names, numbers and warnings. */
export async function drawSheet(studio: Studio, { cells, columns, size }: SheetPlan): Promise<HTMLCanvasElement> {
  const small = Math.max(11, Math.round(size / 27));
  const big = Math.max(13, Math.round(size / 20));
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  const pad = Math.round(size * 0.03);
  c.font = `${small}px ${FONT}`;
  const texts = cells.map((cell) => [
    ...(cell.note ? wrapped(c, cell.note, size - pad * 2).map((text) => ({ text, color: '#6b6470' })) : []),
    ...(cell.errors ?? []).flatMap((t) => wrapped(c, t, size - pad * 2)).map((text) => ({ text, color: '#c4202c' })),
    ...(cell.warnings ?? []).flatMap((t) => wrapped(c, t, size - pad * 2)).map((text) => ({ text, color: '#b35c00' })),
  ]);
  const rows = Math.ceil(cells.length / columns);
  const heights = Array.from({ length: rows }, (_, row) => {
    const lines = Math.max(0, ...texts.slice(row * columns, (row + 1) * columns).map((t) => t.length));
    return size + Math.round(big * 1.55 + lines * small * 1.32 + pad);
  });
  canvas.width = columns * size;
  canvas.height = heights.reduce((a, b) => a + b, 0);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  const guest = new Guest();
  for (const [i, cell] of cells.entries()) {
    const row = Math.floor(i / columns);
    const x = (i % columns) * size;
    const y = heights.slice(0, row).reduce((a, b) => a + b, 0);
    backdrop(c, x, y, size, heights[row], cell.ground);
    c.imageSmoothingQuality = 'high';
    await draw(c, studio, guest, cell, { x, y, size });
    c.fillStyle = '#2b2430';
    c.font = `600 ${big}px ${FONT}`;
    c.fillText(cell.title, x + pad, y + size + big * 1.15, size - pad * 2);
    c.font = `${small}px ${FONT}`;
    texts[i].forEach(({ text, color }, line) => {
      c.fillStyle = color;
      c.fillText(text, x + pad, y + size + big * 1.55 + (line + 0.8) * small * 1.32, size - pad * 2);
    });
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.strokeRect(x, y, size, heights[row]);
  }
  guest.leave();
  return canvas;
}
