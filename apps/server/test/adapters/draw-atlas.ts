/**
 * Draws a region pack, to look at it: the invented town, or any pack from a file.
 *
 *   npx tsx apps/server/test/adapters/draw-atlas.ts out.svg [12/x/y | pack.json | pack.json.gz] [left bottom width]
 *
 * The three numbers choose a part of it in metres. An output name that ends with .png needs Playwright's browser.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import type { AtlasPack } from '@game/core';
import { inventTown } from '../../src/atlas/synthetic/town.ts';
import { tileAt } from '../../src/atlas/tile.ts';

const COLOURS = {
  ground: '#f4ecd8',
  major: '#f7c873',
  street: '#ffffff',
  path: '#c98f4e',
  park: '#a9d99a',
  water: '#8fd0ee',
  house: '#e59a7b',
  tall: '#c97f9b',
  small: '#c9a27c',
} as const;
const WIDTH = { major: 11, street: 6.5, path: 2.4 } as const;
const SPOTS: Record<string, string> = {
  park: '#2f8f4e',
  playground: '#ef5da8',
  plaza: '#7a5cd6',
  library: '#3465c9',
  fountain: '#1ba7c9',
  museum: '#b8860b',
  garden: '#6b9e1f',
  sport: '#e2592b',
};

export interface View {
  left: number;
  bottom: number;
  width: number;
}

export function drawPack(pack: AtlasPack, view: View): string {
  const line = (p: number[]): string => {
    let text = '';
    for (let i = 0; i < p.length; i += 2)
      text += `${i ? 'L' : 'M'}${p[i]! - view.left} ${view.width - (p[i + 1]! - view.bottom)}`;
    return text;
  };
  const seen = (p: number[]): boolean => {
    let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < p.length; i += 2) {
      [l, r] = [Math.min(l, p[i]!), Math.max(r, p[i]!)];
      [b, t] = [Math.min(b, p[i + 1]!), Math.max(t, p[i + 1]!)];
    }
    return r >= view.left && l <= view.left + view.width && t >= view.bottom && b <= view.bottom + view.width;
  };
  const areas = (rings: number[][], fill: string): string =>
    `<path fill="${fill}" d="${rings
      .filter(seen)
      .map((p) => `${line(p)}Z`)
      .join('')}"/>`;
  const roads = (c: keyof typeof WIDTH, extra: number, colour: string): string =>
    `<path fill="none" stroke="${colour}" stroke-width="${WIDTH[c] + extra}" stroke-linecap="round" stroke-linejoin="round" d="${pack.roads
      .filter((r) => r.c === c && seen(r.p))
      .map((r) => line(r.p))
      .join('')}"/>`;
  const houses = pack.buildings.filter((b) => seen(b.p));
  const group = (list: typeof houses, fill: string): string =>
    areas(
      list.map((b) => b.p),
      fill,
    );
  const dot = Math.max(4, view.width / 220);
  const spots = pack.spots
    .filter((s) => seen([s.x, s.y]))
    .map(
      (s) =>
        `<circle cx="${s.x - view.left}" cy="${view.width - (s.y - view.bottom)}" r="${dot}" fill="${SPOTS[s.k]}" stroke="#fff" stroke-width="${dot / 3}"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view.width} ${view.width}" width="1200" height="1200">
<rect width="100%" height="100%" fill="${COLOURS.ground}"/>
${areas(pack.parks, COLOURS.park)}
${areas(pack.water, COLOURS.water)}
${roads('path', 0, COLOURS.path)}
${roads('street', 2.4, '#d8cdb4')}${roads('major', 2.4, '#d9a650')}
${roads('street', 0, COLOURS.street)}${roads('major', 0, COLOURS.major)}
${group(
  houses.filter((b) => b.h >= 4 && b.h < 12),
  COLOURS.house,
)}
${group(
  houses.filter((b) => b.h >= 12),
  COLOURS.tall,
)}
${group(
  houses.filter((b) => b.h < 4),
  COLOURS.small,
)}
${spots}
</svg>
`;
}

async function main([out, source = '12/2046/1361', left, bottom, width]: string[]): Promise<void> {
  if (!out) throw new Error('Which file should the picture go to? For example: town.svg 12/2046/1361');
  const numbers = /^12\/(\d+)\/(\d+)$/.exec(source);
  const read = (): AtlasPack => {
    const bytes = readFileSync(source);
    return JSON.parse((source.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8')) as AtlasPack;
  };
  const pack = numbers ? await inventTown(tileAt(Number(numbers[1]), Number(numbers[2]))) : read();
  const size = Math.ceil(tileAt(...(pack.id.split('/').slice(1).map(Number) as [number, number])).width);
  const svg = drawPack(pack, { left: Number(left ?? 0), bottom: Number(bottom ?? 0), width: Number(width ?? size) });
  if (!out.endsWith('.png')) return writeFileSync(out, svg);
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } });
    await page.setContent(`<body style="margin:0">${svg}`);
    await page.screenshot({ path: resolve(out) });
  } finally {
    await browser.close();
  }
}

if (process.argv[1]?.endsWith('draw-atlas.ts')) await main(process.argv.slice(2));
