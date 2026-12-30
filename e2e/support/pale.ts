/**
 * Words that are too pale for old eyes, for a phone in the sun, or for anybody. A browser does not know what lies behind a text,
 * so this looks at a picture of the page: the colour that fills most of the place of a line is its ground.
 */
import type { Page } from '@playwright/test';

/**
 * WCAG 2, level AA: 4.5 : 1, and 3 : 1 for large letters (24 points, or 18.5 when they are bold). A picture has its colours in whole numbers and light
 * from above on every card, so a colour that was chosen for exactly 4.5 may measure a little less.
 */
export async function pale(page: Page): Promise<string[]> {
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64');
  return page.evaluate(async (picture) => {
    type Rgb = readonly [number, number, number];
    const bytes = Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0));
    const map = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const paint = new OffscreenCanvas(map.width, map.height).getContext('2d', { willReadFrequently: true })!;
    paint.drawImage(map, 0, 0);

    const light = ([r, g, b]: Rgb): number => {
      const [x, y, z] = [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const contrast = (a: Rgb, b: Rgb): number => {
      const [high, low] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
      return (high + 0.05) / (low + 0.05);
    };
    /** What fills most of the place, how much of it, and whether something of this colour is drawn on it at all. */
    const groundOf = (box: DOMRect, ink: (ground: Rgb) => Rgb): { ground: Rgb; share: number } | null => {
      const [left, top] = [Math.max(0, Math.floor(box.left)), Math.max(0, Math.floor(box.top))];
      const [wide, high] = [
        Math.min(map.width, Math.ceil(box.right)) - left,
        Math.min(map.height, Math.ceil(box.bottom)) - top,
      ];
      if (wide < 4 || high < 4) return null;
      const { data } = paint.getImageData(left, top, wide, high);
      const bins = new Map<number, { count: number; sum: [number, number, number] }>();
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const bin = bins.get(key) ?? { count: 0, sum: [0, 0, 0] };
        bin.count++;
        bin.sum[0] += r;
        bin.sum[1] += g;
        bin.sum[2] += b;
        bins.set(key, bin);
      }
      const most = [...bins.values()].reduce((a, b) => (b.count > a.count ? b : a));
      const ground = most.sum.map((v) => v / most.count) as [number, number, number];
      // A page that is still sliding has its words somewhere else, and under a soft edge they are hidden. Then no point goes halfway from the
      // ground to the ink. When both are nearly the same, nothing can be seen because that is so, and it has to be said
      const way = ink(ground).map((v, i) => v - ground[i]!);
      const long = way.reduce((sum, v) => sum + v * v, 0);
      let far = long < 100 ? 1 : 0;
      for (let i = 0; i < data.length && far < 0.5; i += 4)
        far = Math.max(far, way.reduce((sum, v, k) => sum + v * (data[i + k]! - ground[k]!), 0) / long);
      return far < 0.5 ? null : { ground, share: most.count / (wide * high) };
    };

    const found = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const part = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? '').trim();
      const element = node.parentElement;
      if (!text || !element || ['SCRIPT', 'STYLE'].includes(element.tagName)) continue;
      if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (element.closest('[id^=harness],[data-testid^=harness],[aria-disabled=true]')) continue;
      const style = getComputedStyle(element);
      if (style.textShadow !== 'none') continue; // stands on a picture, and has an edge of its own
      const ink = (element instanceof SVGElement ? style.fill : style.color).match(/[\d.]+/g)?.map(Number);
      if (!ink || ink.length < 3) continue;
      part.selectNodeContents(node);
      const box = [...part.getClientRects()].sort((a, b) => b.width - a.width)[0];
      if (!box || box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) continue;
      // what scrolls under an edge is drawn half: only what is there as a whole can be judged
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (top && !top.contains(element) && !element.contains(top)) continue;
      let alpha = ink[3] ?? 1;
      for (let one: Element | null = element; one; one = one.parentElement)
        alpha *= Number(getComputedStyle(one).opacity);
      const on = (ground: Rgb) => ground.map((v, i) => ink[i]! * alpha + v * (1 - alpha)) as unknown as Rgb;
      const place = groundOf(box, on);
      if (!place) continue;
      const drawn = on(place.ground);
      const size = Number.parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.5 && Number(style.fontWeight) >= 700);
      const is = contrast(drawn, place.ground);
      if (is >= (large ? 2.9 : 4.4)) continue;
      const hex = (one: Rgb) => `#${one.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
      found.add(
        `"${text.slice(0, 40)}" is too pale: ${is.toFixed(1)} : 1 (${hex(drawn)} on ${hex(place.ground)}, ${Math.round(place.share * 100)} % of its place, ${Math.round(size)} px)`,
      );
    }
    return [...found];
  }, picture);
}
