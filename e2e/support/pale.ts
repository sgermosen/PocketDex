/**
 * Words that are too pale for old eyes, for a phone in the sun, or for anybody. A browser does not know what lies behind a word, so this takes two
 * pictures of the page: one without its words, that is the ground, and one with all of them in a colour that is used nowhere else, that is the place
 * where something of them can really be seen. What is hidden, still sliding or half under a soft edge is not judged.
 */
import type { Page } from '@playwright/test';

/** none = no words, loud = all of them, alone = only the one that is suspected: where it seems to be, another word may lie above it. */
type Look = 'none' | 'loud' | 'alone';
interface Suspect {
  mark: number;
  said: string;
}

const HIDDEN = ':is([data-words="none"], [data-words="alone"])';
/**
 * The attribute of the page keeps every rule away as soon as it is taken off again. Only texts lose their transition ([dir], as react-native-web makes
 * them): a picture that is just fading in would never come.
 */
const STYLE = `
[data-words] [dir] { transition: none !important; }
${HIDDEN} *, ${HIDDEN} *::placeholder { -webkit-text-fill-color: transparent !important; }
${HIDDEN} svg :is(text, tspan) { fill: transparent !important; }
[data-words="loud"] *, [data-words="loud"] *::placeholder { -webkit-text-fill-color: #f0f !important; }
[data-words="loud"] svg :is(text, tspan) { fill: #f0f !important; }
[data-words="alone"] *[data-alone], [data-words="alone"] *[data-alone]::placeholder { -webkit-text-fill-color: #f0f !important; }
[data-words="alone"] svg :is(text, tspan)[data-alone] { fill: #f0f !important; }`;

async function picture(page: Page, look: Look): Promise<string> {
  await page.evaluate((look) => {
    document.documentElement.dataset.words = look;
  }, look);
  return (await page.screenshot({ scale: 'css' })).toString('base64');
}

/**
 * WCAG 2, level AA: 4.5 : 1, and 3 : 1 for large letters (24 points, or 18.5 when they are bold). A picture has its colours in whole numbers and light
 * from above on every card, so a colour that was chosen for exactly 4.5 may measure a little less.
 */
export async function pale(page: Page): Promise<string[]> {
  const style = await page.addStyleTag({ content: STYLE });
  try {
    const bare = await picture(page, 'none');
    const found: string[] = [];
    for (const { mark } of await page.evaluate(measure, { bare, marked: await picture(page, 'loud'), only: null })) {
      await page.evaluate((mark) => {
        document.querySelector('[data-alone]')?.removeAttribute('data-alone');
        document.querySelector(`[data-pale="${mark}"]`)?.setAttribute('data-alone', '');
      }, mark);
      const marked = await picture(page, 'alone');
      for (const { said } of await page.evaluate(measure, { bare, marked, only: mark })) found.push(said);
    }
    return [...new Set(found)];
  } finally {
    await page.evaluate(() => {
      delete document.documentElement.dataset.words;
      for (const name of ['data-pale', 'data-alone'])
        for (const one of document.querySelectorAll(`[${name}]`)) one.removeAttribute(name);
    });
    await style.evaluate((one) => (one as Element).remove());
  }
}

/** Runs in the page, so it can use nothing from outside. */
async function measure(pictures: { bare: string; marked: string; only: number | null }): Promise<Suspect[]> {
  // the colours of the words themselves
  delete document.documentElement.dataset.words;
  type Rgb = [number, number, number];
  const LOUD: Rgb = [255, 0, 255];
  const read = async (picture: string): Promise<ImageData> => {
    const bytes = Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0));
    const map = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const paint = new OffscreenCanvas(map.width, map.height).getContext('2d', { willReadFrequently: true })!;
    paint.drawImage(map, 0, 0);
    return paint.getImageData(0, 0, map.width, map.height);
  };
  const [bare, marked] = [await read(pictures.bare), await read(pictures.marked)];
  const at = ({ data, width }: ImageData, x: number, y: number): Rgb => {
    const i = (y * width + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
  const light = (one: Rgb): number => {
    const [r, g, b] = one.map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as Rgb;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: Rgb, b: Rgb): number => {
    const [high, low] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
    return (high + 0.05) / (low + 0.05);
  };
  const mix = (from: Rgb, to: Rgb, share: number): Rgb => from.map((v, i) => v + (to[i]! - v) * share) as Rgb;
  /** How much of a letter lies on this point: 0 nothing, 1 all of it. Something else that has moved meanwhile does not turn into the loud colour. */
  const covered = (ground: Rgb, now: Rgb): number => {
    const way = LOUD.map((v, i) => v - ground[i]!);
    const long = way.reduce((sum, v) => sum + v * v, 0);
    const share = way.reduce((sum, v, i) => sum + v * (now[i]! - ground[i]!), 0) / long;
    const off = mix(ground, LOUD, share).reduce((sum, v, i) => sum + Math.abs(v - now[i]!), 0);
    return off < 45 ? share : 0;
  };

  const found: Suspect[] = [];
  const judge = (text: string, element: Element, boxes: Iterable<DOMRect>, ink: string): void => {
    if (pictures.only !== null && element.getAttribute('data-pale') !== `${pictures.only}`) return;
    const [r, g, b, clear = 1] = (ink.match(/[\d.]+/g) ?? []).map(Number);
    if (r === undefined || g === undefined || b === undefined) return;
    let alpha = clear;
    for (let one: Element | null = element; one; one = one.parentElement)
      alpha *= Number(getComputedStyle(one).opacity);
    const drawn: Array<{ is: number; colour: Rgb; ground: Rgb }> = [];
    for (const box of boxes) {
      const [left, top] = [Math.max(0, Math.floor(box.left)), Math.max(0, Math.floor(box.top))];
      const [right, bottom] = [
        Math.min(bare.width, Math.ceil(box.right)),
        Math.min(bare.height, Math.ceil(box.bottom)),
      ];
      for (let y = top; y < bottom; y++)
        for (let x = left; x < right; x++) {
          const ground = at(bare, x, y);
          if (covered(ground, at(marked, x, y)) < 0.7 * alpha) continue;
          const colour = mix(ground, [r, g, b], alpha);
          drawn.push({ is: contrast(colour, ground), colour, ground });
        }
    }
    // a few points of a word that comes out from under an edge
    if (drawn.length < 6) return;
    const { fontSize, fontWeight } = getComputedStyle(element);
    const size = Number.parseFloat(fontSize);
    const large = size >= 24 || (size >= 18.5 && Number(fontWeight) >= 700);
    // a word that lies half on something dark has to be readable there as well
    const { is, colour, ground } = drawn.sort((a, b) => a.is - b.is)[Math.floor(drawn.length / 4)]!;
    if (is >= (large ? 2.9 : 4.4)) return;
    const hex = (one: Rgb) => `#${one.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    const mark = pictures.only ?? found.length;
    element.setAttribute('data-pale', `${mark}`);
    found.push({
      mark,
      said: `"${text.slice(0, 40)}" is too pale: ${is.toFixed(1)} : 1 (${hex(colour)} on ${hex(ground)}, ${Math.round(size)} px)`,
    });
  };
  const counts = (element: Element): boolean =>
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
    !element.closest('[id^=harness],[data-testid^=harness],[aria-disabled=true]') &&
    // stands on a picture, and has an edge of its own
    getComputedStyle(element).textShadow === 'none';

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const part = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node.textContent ?? '').trim();
    const element = node.parentElement;
    if (!text || !element || ['SCRIPT', 'STYLE'].includes(element.tagName) || !counts(element)) continue;
    part.selectNodeContents(node);
    const style = getComputedStyle(element);
    judge(text, element, part.getClientRects(), element instanceof SVGElement ? style.fill : style.color);
  }
  for (const field of document.querySelectorAll<HTMLInputElement>('input,textarea')) {
    if (!counts(field) || field.disabled) continue;
    const { color } = getComputedStyle(field, field.value ? undefined : '::placeholder');
    judge(field.value || field.placeholder, field, [field.getBoundingClientRect()], color);
  }
  return found;
}
