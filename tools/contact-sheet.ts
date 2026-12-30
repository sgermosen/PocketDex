/**
 * Many Brumigos in one picture. Twins, likenesses and weak outlines are only seen side by side.
 *
 *   npx tsx tools/contact-sheet.ts all.png                        everybody, in the order of the album
 *   npx tsx tools/contact-sheet.ts snow.png --globe snowdrift-lane   one globe or one festival
 *   npx tsx tools/contact-sheet.ts pair.png --ids tiptoad,tallmost --size 240
 *
 *   --size 100        points for each of them. At 60 nobody may be mixed up with a neighbour
 *   --columns 16      how many stand in a row
 *   --ground own      on the ground of their own globe, or any colour: --ground '#f3ece2'
 *   --outline         only the shape, as in the album before the first meeting
 *   --nameless        without names, to ask somebody else "who does this remind you of?"
 *
 * The pictures come from build/assets/creatures (npm run assets:creatures).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { rawContent } from '@game/content';
import type { GameContent, Species } from '@game/core';
import { chromium } from 'playwright';
import { isStarted } from './started.mjs';

const PORTRAITS = fileURLToPath(new URL('../build/assets/creatures/', import.meta.url));
const PAPER = '#f3ece2';

type Album = Pick<GameContent, 'species' | 'realms' | 'events'>;

/** Who stands on the sheet: the ones that were named, one chapter of the album, or everybody. */
export function guests(album: Album, wish: { ids?: string[]; globe?: string }): Species[] {
  if (wish.ids) {
    return wish.ids.map((id) => {
      const found = album.species.find((s) => s.id === id);
      if (!found) throw new Error(`There is no Brumigo "${id}"`);
      return found;
    });
  }
  const inOrder = [...album.species].sort((a, b) => a.no - b.no);
  if (!wish.globe) return inOrder;
  const chapter = inOrder.filter((s) => s.realm === wish.globe || s.eventId === wish.globe);
  if (!chapter.length) throw new Error(`There is no globe and no festival "${wish.globe}"`);
  return chapter;
}

/** Guests of a festival visit every globe, so they stand on paper. */
export const groundOf = (album: Album, s: Species): string =>
  album.realms.find((r) => r.id === s.realm)?.theme.ground ?? PAPER;

interface Look {
  size: number;
  columns: number;
  ground: (s: Species) => string;
  outline: boolean;
  nameless: boolean;
}

export function sheet(species: readonly Species[], pictures: ReadonlyMap<string, string>, look: Look): string {
  const cells = species.map((s) => {
    const picture = pictures.get(s.id);
    const inside = picture ? `<img src="${picture}" alt="">` : '<b>?</b>';
    return `<figure style="background:${look.ground(s)}">${inside}${look.nameless ? '' : `<figcaption>${s.id}</figcaption>`}</figure>`;
  });
  return `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:${PAPER};font:600 11px/16px sans-serif;color:#241c3a}
main{display:grid;grid-template-columns:repeat(${look.columns},${look.size}px);width:max-content}
figure{margin:0;overflow:hidden}
img,b{display:grid;place-items:center;width:${look.size}px;height:${look.size}px${look.outline ? ';filter:brightness(0)' : ''}}
figcaption{background:${PAPER};padding-left:4px;white-space:nowrap}
</style><main>${cells.join('')}</main>`;
}

async function draw(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      globe: { type: 'string' },
      ids: { type: 'string' },
      size: { type: 'string', default: '100' },
      columns: { type: 'string', default: '16' },
      ground: { type: 'string', default: PAPER },
      outline: { type: 'boolean', default: false },
      nameless: { type: 'boolean', default: false },
    },
  });
  const [out] = positionals;
  if (!out) throw new Error('Where to? npx tsx tools/contact-sheet.ts all.png');
  const species = guests(rawContent, { globe: values.globe, ids: values.ids?.split(',') });
  const pictures = new Map<string, string>();
  for (const { id } of species) {
    const file = join(PORTRAITS, `${id}.webp`);
    if (existsSync(file)) pictures.set(id, `data:image/webp;base64,${readFileSync(file).toString('base64')}`);
  }
  const columns = Math.min(Number(values.columns), species.length);
  const html = sheet(species, pictures, {
    size: Number(values.size),
    columns,
    ground: (s) => (values.ground === 'own' ? groundOf(rawContent, s) : values.ground),
    outline: values.outline,
    nameless: values.nameless,
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: columns * Number(values.size), height: 100 } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: resolve(out), fullPage: true });
  } finally {
    await browser.close();
  }
  const missing = species.filter((s) => !pictures.has(s.id)).map((s) => s.id);
  console.log(`${out}: ${pictures.size} of ${species.length} Brumigos`);
  if (missing.length) console.log(`without a picture, npm run assets:creatures makes them: ${missing.join(', ')}`);
}

if (isStarted(import.meta.url)) await draw();
