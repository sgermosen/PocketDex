/** Draws the pictures of art.mjs with a real browser and writes them next to this folder: node apps/mobile/assets/draw/render.mjs [names] */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { PICTURES } from './art.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const target = join(import.meta.dirname, '..');
const wanted = process.argv.slice(2);
mkdirSync(target, { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  for (const [name, { size, svg, opaque = false, stencil = false }] of Object.entries(PICTURES)) {
    if (wanted.length && !wanted.includes(name)) continue;
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;isolation:isolate}</style>${svg}`,
    );
    // stencils cut their eyes out: SVG has no such paint, a canvas has
    const data = stencil
      ? await page.evaluate(
          async ([text, side]) => {
            const draw = async (source) => {
              const image = new Image();
              image.src = `data:image/svg+xml;utf8,${encodeURIComponent(source)}`;
              await image.decode();
              return image;
            };
            const [solid, holes] = [
              text.replace(/<g fill="#000"[\s\S]*?<\/g>/, ''),
              text.replace(/<path fill-rule[\s\S]*?(?=<g fill="#000")/, ''),
            ];
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = side;
            const context = canvas.getContext('2d');
            context.drawImage(await draw(solid), 0, 0, side, side);
            context.globalCompositeOperation = 'destination-out';
            context.drawImage(await draw(holes), 0, 0, side, side);
            return canvas.toDataURL('image/png').split(',')[1];
          },
          [svg, size],
        )
      : (await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size }, omitBackground: !opaque })).toString(
          'base64',
        );
    writeFileSync(join(target, name), Buffer.from(data, 'base64'));
    console.log(name, size);
  }
} finally {
  await browser.close();
}
