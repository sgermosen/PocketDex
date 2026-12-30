/**
 * Two pictures for the page in Google Play that show no screen of the app: the wide graphic (1024 × 500) and the icon once more in 512 × 512.
 * What is on it, and why: docs/store/PICTURES.md, sections 4 and 5. `npm run store:pictures` calls this, by hand:
 * node apps/mobile/assets/draw/store.mjs [folder, otherwise .data/store/graphic]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { globe, NIGHT, PICTURES } from './art.mjs';

const root = join(import.meta.dirname, '../../../..');
const target = resolve(process.argv[2] ?? join(root, '.data/store/graphic'));
const portrait = join(import.meta.dirname, '../generated/images/soxolo.webp');
if (!existsSync(portrait)) throw new Error('There is no portrait of Soxolo yet: npm run assets');
const soxolo = `data:image/webp;base64,${readFileSync(portrait).toString('base64')}`;

/** A rubber boot, its toe to the left. 200 wide, 290 high, the sole at y = 290. `id` keeps the colours of two of them apart. */
const boot = (id, [light, middle, dark], sole) => `
<defs>
  <linearGradient id="${id}-shaft" x1="0" x2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
  <linearGradient id="${id}-foot" x1=".2" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
</defs>
<path d="M4 262Q0 286 22 288H176Q194 288 193 268L190 246H8Z" fill="${sole}"/>
<path d="M4 266H193" stroke="#fff" stroke-opacity=".28" stroke-width="5"/>
<path d="M78 24L84 150C84 176 66 184 44 194C14 208 2 226 4 256Q5 264 16 264H180Q191 264 191 252L186 24Q132 40 78 24Z" fill="url(#${id}-shaft)"/>
<path d="M84 158C82 178 66 184 44 194C14 208 2 226 4 256Q5 264 16 264H180Q191 264 191 252V214C150 236 108 214 84 158Z" fill="url(#${id}-foot)" opacity=".85"/>
<path d="M74 30Q72 8 90 8Q132 20 174 8Q192 8 190 30Q188 50 172 50Q132 60 92 50Q76 50 74 30Z" fill="${light}"/>
<ellipse cx="132" cy="19" rx="47" ry="9" fill="${dark}"/><ellipse cx="132" cy="21" rx="38" ry="6" fill="#2b1a2c" opacity=".55"/>
<path d="M98 66C96 104 100 132 98 158" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".5" fill="none"/>
<path d="M34 220Q50 204 72 200" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".62" fill="none"/>`;
const placed = (inner, x, y, scale, turn = 0) =>
  `<g transform="translate(${x} ${y}) scale(${scale}) rotate(${turn} 100 290)">${inner}</g>`;

const cloud = (x, y, r, opacity) =>
  `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.62}" fill="url(#mist)" opacity="${opacity}"/>`;
/** Doormats are made of bristles: short strokes in two browns, always the same ones. */
const bristles = Array.from({ length: 260 }, (_, i) => {
  const [x, y] = [322 + ((i * 137.5) % 380), 424 + ((i * 61.8) % 44)];
  return `<path d="M${x} ${y}l${(i % 5) - 2} -7" stroke="${i % 3 ? '#8a5a34' : '#d9a066'}" stroke-width="2" stroke-linecap="round" opacity=".55"/>`;
}).join('');
const stars = [
  [82, 60, 2.2],
  [176, 34, 1.6],
  [268, 78, 2],
  [352, 40, 1.5],
  [430, 24, 1.8],
  [604, 30, 1.6],
  [682, 62, 2.2],
  [772, 36, 1.6],
  [858, 74, 2],
  [946, 44, 1.8],
  [736, 104, 1.4],
  [310, 122, 1.4],
]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff6d6" opacity=".85"/>`)
  .join('');
/** A row of houses on the other side of the street, somebody is at home in all of them. */
const houses = [
  [560, 74, 62, 26],
  [640, 92, 84, 34],
  [738, 80, 58, 26],
  [824, 104, 90, 34],
  [934, 88, 70, 28],
  [20, 86, 70, 28],
  [112, 96, 88, 34],
  [214, 78, 60, 26],
  [292, 96, 80, 30],
  [388, 74, 56, 24],
]
  .map(([x, width, height, roof], i) => {
    const top = 330 - height;
    const window = (dx) =>
      `<rect x="${x + width * dx}" y="${top + height * 0.3}" width="13" height="17" rx="3" fill="#ffd27a" opacity="${i % 3 === 1 && dx > 0.4 ? 0.35 : 0.95}"/>`;
    return `<path d="M${x} 334V${top}L${x + width / 2} ${top - roof}L${x + width} ${top}V334Z" fill="#5a3f6e"/>${window(0.2)}${window(0.6)}`;
  })
  .join('');

const icon = PICTURES['icon.png'];
/** The colours of the globe are in the icon already. */
const globeColours = icon.svg.match(/<defs>([\s\S]*?)<\/defs>/)[1];
const K = 0.415;

export const graphic = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
<defs>${globeColours}
  <linearGradient id="evening" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NIGHT}"/><stop offset=".22" stop-color="#34397c"/><stop offset=".4" stop-color="#8a5a94"/><stop offset=".54" stop-color="#f0875a"/><stop offset=".66" stop-color="#ffc677"/></linearGradient>
  <linearGradient id="step" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d5a4a"/><stop offset="1" stop-color="#4b2b3c"/></linearGradient>
  <linearGradient id="mat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58a50"/><stop offset="1" stop-color="#96602f"/></linearGradient>
  <radialGradient id="shines"><stop offset="0" stop-color="#ffd98a" stop-opacity=".95"/><stop offset=".45" stop-color="#ffab52" stop-opacity=".42"/><stop offset="1" stop-color="#ff9a3e" stop-opacity="0"/></radialGradient>
  <radialGradient id="mist"><stop offset="0" stop-color="#eef4ff" stop-opacity=".95"/><stop offset=".55" stop-color="#c4d6f6" stop-opacity=".6"/><stop offset="1" stop-color="#a9c2ee" stop-opacity="0"/></radialGradient>
  <filter id="blur8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
</defs>
<rect width="1024" height="500" fill="url(#evening)"/>
${stars}
<g opacity=".92">${houses}</g>
<rect y="330" width="1024" height="170" fill="url(#step)"/>
<path d="M0 331H1024" stroke="#ffcf95" stroke-opacity=".5" stroke-width="3"/>
<ellipse cx="512" cy="392" rx="470" ry="122" fill="url(#shines)" style="mix-blend-mode:screen"/>
<circle cx="512" cy="232" r="330" fill="url(#shines)" opacity=".32" style="mix-blend-mode:screen"/>
<path d="M322 404H702L748 478Q750 486 740 486H284Q274 486 276 478Z" fill="#3a1f27" opacity=".5" transform="translate(4 8)" filter="url(#blur8)"/>
<path d="M322 404H702L748 474Q752 484 740 484H284Q272 484 276 474Z" fill="url(#mat)"/>
<path d="M334 412H690L728 470H296Z" fill="none" stroke="#5f3a1e" stroke-width="4" opacity=".65"/>
${bristles}
<ellipse cx="512" cy="446" rx="150" ry="15" fill="#2b1420" opacity=".55" filter="url(#blur8)"/>
<g transform="translate(${512 - 500 * K} ${450 - 930 * K}) scale(${K})">${globe}</g>
<g opacity=".95">${cloud(40, 250, 210, 0.85)}${cloud(150, 400, 190, 0.8)}${cloud(20, 420, 200, 0.9)}</g>
<ellipse cx="204" cy="466" rx="74" ry="11" fill="#2b1420" opacity=".5" filter="url(#blur8)"/>
<image href="${soxolo}" x="56" y="182" width="292" height="292"/>
<g>${cloud(92, 452, 150, 0.95)}${cloud(212, 492, 120, 0.85)}${cloud(84, 330, 96, 0.75)}${cloud(-6, 380, 150, 0.9)}</g>
<ellipse cx="836" cy="471" rx="112" ry="12" fill="#2b1420" opacity=".55" filter="url(#blur8)"/>
${placed(boot('big-b', ['#4f9d94', '#2b6f72', '#184a55'], '#173a45'), 772, 244, 0.78)}
${placed(boot('big', ['#7fd6c6', '#38968f', '#1f656c'], '#1d4b56'), 728, 250, 0.78)}
${placed(boot('small-b', ['#ffc85c', '#ee9d2c', '#bb6a1c'], '#8a4a18'), 874, 341, 0.45)}
${placed(boot('small', ['#ffe28a', '#ffc13d', '#df8a22'], '#a65a1c'), 844, 346, 0.45)}
</svg>`;

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  mkdirSync(target, { recursive: true });
  for (const [name, svg, width, height] of [
    ['graphic.png', graphic, 1024, 500],
    ['icon.png', icon.svg, 512, 512],
  ]) {
    await page.setViewportSize({ width, height });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:${width}px;height:${height}px;isolation:isolate}</style>${svg}`,
    );
    await page.waitForTimeout(200);
    writeFileSync(join(target, name), await page.screenshot());
    console.log(`  ${join(target, name)}, ${width} × ${height}`);
  }
} finally {
  await browser.close();
}
