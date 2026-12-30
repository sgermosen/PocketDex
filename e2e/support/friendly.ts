/** Rules of docs/UX_BLUEPRINT.md, section 1, that a machine can check on every picture. */
import type { Locator, Page } from '@playwright/test';
import type { ScreenId } from '../../apps/mobile/src/contracts/nav.ts';

/** Smallest side of a place to touch in points: TOUCH of ui/theme/tokens.ts for children, and what Android asks for in the rooms of the grown-ups. */
export const THUMB = { child: 56, grownUp: 48 };

export const complaints = (page: Page, thumbs = { child: 44, grownUp: 44 }): Promise<string[]> =>
  page.evaluate((thumbs) => {
    /** Questions, HUD and tabs belong to the screen in front. */
    const thumbOf = (element: Element): number => {
      const game = globalThis.__game;
      if (!game) return thumbs.child;
      const mark = element.closest<HTMLElement>('[data-testid^="screen-"],[data-testid^="tray-"]')?.dataset.testid;
      const screen = mark?.replace(/^(screen|tray)-/, '') ?? game.nav.current;
      return game.screens()[screen as ScreenId]?.grownUp ? thumbs.grownUp : thumbs.child;
    };
    const found: string[] = [];
    const width = document.documentElement.clientWidth;
    const TOUCHABLE =
      '[role=button],[role=link],[role=switch],[role=checkbox],[role=radio],[role=tab],[role=slider],[role=menuitem],button,a[href],input';
    const short = (text: string) => (text.length > 60 ? `${text.slice(0, 60)}...` : text);

    const style = (element: Element) => getComputedStyle(element);
    /** Seen by somebody: not hidden, not transparent, not behind something else. */
    const seen = (element: Element): DOMRect | null => {
      const box = element.getBoundingClientRect();
      if (box.width < 1 || box.height < 1 || box.bottom <= 0 || box.top >= innerHeight) return null;
      for (let e: Element | null = element; e; e = e.parentElement) {
        const { visibility, display, opacity } = style(e);
        if (visibility === 'hidden' || display === 'none' || Number(opacity) < 0.05) return null;
        if (
          e.getAttribute('aria-hidden') === 'true' ||
          e.id.startsWith('harness') ||
          (e as HTMLElement).dataset.testid?.startsWith('harness')
        )
          return null;
      }
      return box;
    };
    const scrolls = (element: Element, axis: 'x' | 'y'): boolean => {
      for (let e = element.parentElement; e; e = e.parentElement) {
        const how = axis === 'x' ? style(e).overflowX : style(e).overflowY;
        if (how === 'auto' || how === 'scroll') return true;
      }
      return false;
    };

    /** What is left of it in the windows that it scrolls in. */
    const visible = (element: Element, whole: DOMRect): DOMRect => {
      let { left, top, right, bottom } = whole;
      for (let e = element.parentElement; e; e = e.parentElement) {
        if (style(e).overflowX === 'visible' && style(e).overflowY === 'visible') continue;
        const window = e.getBoundingClientRect();
        [left, right] = [Math.max(left, window.left), Math.min(right, window.right)];
        [top, bottom] = [Math.max(top, window.top), Math.min(bottom, window.bottom)];
      }
      return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
    };

    const touchables: Array<{ name: string; box: DOMRect; element: Element }> = [];
    for (const element of document.querySelectorAll(TOUCHABLE)) {
      const box = seen(element);
      if (!box) continue;
      const labelled = element.getAttribute('aria-labelledby');
      const name = (
        element.getAttribute('aria-label') ??
        (labelled
          ? labelled
              .split(' ')
              .map((id) => document.getElementById(id)?.textContent ?? '')
              .join(' ')
          : null) ??
        (element as HTMLInputElement).labels?.[0]?.textContent ??
        element.textContent ??
        ''
      ).trim();
      if (!name) {
        found.push(
          `a control without a name at ${Math.round(box.x)},${Math.round(box.y)} (${Math.round(box.width)} x ${Math.round(box.height)})`,
        );
        continue;
      }
      const disabled = element.getAttribute('aria-disabled') === 'true';
      const thumb = thumbOf(element);
      if (!disabled && (box.width < thumb - 0.5 || box.height < thumb - 0.5))
        found.push(`"${short(name)}" is only ${Math.round(box.width)} x ${Math.round(box.height)} points big`);
      if (!scrolls(element, 'x') && (box.left < -1 || box.right > width + 1))
        found.push(`"${short(name)}" sticks out of the screen`);
      touchables.push({ name, box: visible(element, box), element });
    }
    /** The dark ground behind a sheet closes it, wherever it is touched. */
    const ground = ({ box }: { box: DOMRect }) => box.width >= width && box.height >= innerHeight;
    for (const [i, a] of touchables.entries())
      for (const b of touchables.slice(i + 1)) {
        if (a.element.contains(b.element) || b.element.contains(a.element) || ground(a) || ground(b)) continue;
        const wide = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const high = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        const smaller = Math.min(a.box.width * a.box.height, b.box.width * b.box.height);
        if (wide <= 0 || high <= 0 || (wide * high) / smaller < 0.25) continue;
        // a sheet lies over the screen below on purpose: only what can still be reached counts
        const x = (Math.max(a.box.left, b.box.left) + Math.min(a.box.right, b.box.right)) / 2;
        const y = (Math.max(a.box.top, b.box.top) + Math.min(a.box.bottom, b.box.bottom)) / 2;
        const top = document.elementFromPoint(x, y);
        const middle = (box: DOMRect) => document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        const reached = (t: { box: DOMRect; element: Element }) =>
          t.element.contains(middle(t.box)) || middle(t.box)?.contains(t.element);
        if (top && reached(a) && reached(b))
          found.push(`"${short(a.name)}" and "${short(b.name)}" lie on top of each other`);
      }

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const done = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? '').trim();
      const element = node.parentElement;
      if (!text || !element || done.has(element) || ['SCRIPT', 'STYLE'].includes(element.tagName)) continue;
      done.add(element);
      const box = seen(element);
      if (!box) continue;
      // a browser writes it all the same. On a phone only <Text> can hold words
      if (style(element).display === 'flex' && !(element instanceof SVGElement))
        found.push(`a text lies outside of <Text>, and no phone shows it: "${short(text)}"`);
      // the last one is the key of a text without its text; the name of a web page only looks like that
      if (/\bundefined\b|\bNaN\b|\[object |\{\w+\}|^(?!.*\.(?:com|eu|gov|org|uk)$)\w+(\.\w+){2,}$/.test(text))
        found.push(`a text is not finished: "${short(text)}"`);
      const { overflow, textOverflow } = style(element);
      const cut = element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0;
      // round letters reach a little over their line; only a whole hidden line is a mistake
      const size = Number.parseFloat(style(element).fontSize);
      const low = element.clientHeight > 0 && element.scrollHeight - element.clientHeight > size * 0.8;
      if ((overflow.includes('hidden') || textOverflow === 'ellipsis') && (cut || low))
        found.push(`a text is cut: "${short(text)}"`);
      if (!scrolls(element, 'x') && (box.left < -2 || box.right > width + 2))
        found.push(`a text sticks out of the screen: "${short(text)}"`);
      if (size < 11.5) found.push(`a text is too small to read (${size} px): "${short(text)}"`);
    }
    return [...new Set(found)];
  }, thumbs);

/**
 * Words that are broken in the middle because they are longer than their line, and words such as "grown-up" that end a line behind their hyphen.
 * A sign belongs to its word: "caminamos" and a "?" alone in the next line is torn, too.
 * An address and a number with its unit may break.
 * And words that end at the edge of the screen or in three dots where `complaints` does not look: a screen reader hears them from somebody else.
 */
export const torn = (layer: Locator): Promise<string[]> =>
  layer.evaluate((root) => {
    const found = new Set<string>();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const part = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!element?.checkVisibility({ visibilityProperty: true }) || ['SCRIPT', 'STYLE'].includes(element.tagName))
        continue;
      const text = node.textContent ?? '';
      const { fontSize, textOverflow } = getComputedStyle(element);
      const high = Number.parseFloat(fontSize);
      const box = element.getBoundingClientRect();
      const pulled = (one: Element | null): boolean =>
        !!one && (['auto', 'scroll'].includes(getComputedStyle(one).overflowX) || pulled(one.parentElement));
      if (text.trim() && element.closest('[aria-hidden=true]') && !pulled(element)) {
        if (box.width && (box.left < -2 || box.right > innerWidth + 2))
          found.add(`a text sticks out of the screen: "${text.trim().slice(0, 50)}"`);
      }
      if (textOverflow === 'ellipsis' && box.width) {
        part.selectNodeContents(element);
        // the browser says that everything is there when only a hundredth of a point is missing, and draws three dots
        if (part.getClientRects().length === 1 && part.getBoundingClientRect().width > box.width + 0.01)
          found.add(`a text is cut: "${text.trim().slice(0, 50)}"`);
      }
      for (const word of text.matchAll(
        /[¿¡(«“]*[\p{L}\p{M}\p{N}’']+(?:-[\p{L}\p{M}\p{N}’']+)*(?:[?!…,;:)»”]|\.(?![\p{L}\p{N}]))*/gu,
      )) {
        if (word[0].length < 2) continue;
        // part of an address
        const end = word.index + word[0].length;
        if (
          /[/@.]\p{L}/u.test(text.slice(word.index - 1, word.index + 1)) ||
          /^(?:[/@]|\.\p{L})/u.test(text.slice(end, end + 2))
        )
          continue;
        part.setStart(node, word.index);
        part.setEnd(node, word.index + word[0].length);
        const tops = [...part.getClientRects()].filter((box) => box.width > 0).map((box) => box.top);
        if (Math.max(...tops) - Math.min(...tops) > high * 0.5)
          found.add(`the word "${word[0]}" is torn apart in "${text.trim().slice(0, 50)}"`);
      }
    }
    return [...found];
  });

/** Everything to touch that nobody can bring into the picture by scrolling. */
export const unreachable = (layer: Locator): Promise<string[]> =>
  layer.evaluate((root) => {
    const found: string[] = [];
    const windows = [...root.querySelectorAll<HTMLElement>('*')].filter(
      (one) => one.scrollHeight > one.clientHeight + 1,
    );
    const places = windows.map((one) => [one, one.scrollTop] as const);
    const scrolls = (one: Element) => ['auto', 'scroll'].includes(getComputedStyle(one).overflowY);
    for (const one of root.querySelectorAll<HTMLElement>(
      '[role=button],[role=switch],[role=checkbox],[role=radio],input',
    )) {
      if (one.closest('[aria-hidden=true]') || one.getAttribute('aria-disabled') === 'true') continue;
      if (!one.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      one.scrollIntoView({ block: 'center', inline: 'center' });
      // a browser also pushes what no finger can push
      for (const window of windows) if (!scrolls(window)) window.scrollTop = 0;
      const { left, top, right, bottom, width, height } = one.getBoundingClientRect();
      const name = (one.getAttribute('aria-label') ?? one.textContent ?? '').slice(0, 60);
      const inside = top > -1 && left > -1 && bottom < innerHeight + 1 && right < innerWidth + 1;
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      // what is higher than its window can be read in parts
      const reached = hit && one.contains(hit);
      if (!inside && !reached && height < innerHeight)
        found.push(`"${name}" stays outside of the picture, also after scrolling`);
      else if (hit && !one.contains(hit) && !hit.contains(one)) found.push(`something always lies over "${name}"`);
    }
    for (const [one, top] of places) one.scrollTop = top;
    return found;
  });

/** What stands in a window that is too low for it, so that somebody has to pull to read it to its end. */
export const lowWindows = (layer: Locator): Promise<string[]> =>
  layer.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>('*')]
      .filter((one) => ['auto', 'scroll'].includes(getComputedStyle(one).overflowY))
      .filter((one) => one.checkVisibility({ visibilityProperty: true }) && one.scrollHeight > one.clientHeight + 1)
      .map((one) => (one.textContent ?? '').slice(0, 80)),
  );

/** About so many letters of a line can be read without losing the place, and wider than so many points a button is a beam. */
const LINE = { letters: 75, button: 600 };
/** On a tablet: a line of text that is too long to be read, and a button that is as wide as the table. */
export const stretched = (layer: Locator): Promise<string[]> =>
  layer.evaluate((root, most) => {
    const found = new Set<string>();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const line = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      if (text.length <= most.letters || !node.parentElement?.checkVisibility({ visibilityProperty: true })) continue;
      let [begins, top] = [0, Number.NaN];
      for (let i = 0; i <= text.length; i++) {
        line.setStart(node, Math.min(i, text.length - 1));
        line.setEnd(node, Math.min(i + 1, text.length));
        const now = i === text.length ? Number.POSITIVE_INFINITY : line.getBoundingClientRect().top;
        if (now === top) continue;
        if (Math.abs(now - top) > 4 && text.slice(begins, i).trim().length > most.letters)
          found.add(
            `a line of ${text.slice(begins, i).trim().length} letters: "${text.slice(begins, begins + 40)}..."`,
          );
        if (!(Math.abs(now - top) <= 4)) [begins, top] = [i, now];
      }
    }
    for (const one of root.querySelectorAll<HTMLElement>('[role=button],[role=switch],[role=slider],input')) {
      const { width, height } = one.getBoundingClientRect();
      // a picture that can be touched as a whole is no button: it is as high as wide
      if (width > most.button && height < 160 && one.checkVisibility({ visibilityProperty: true }))
        found.add(
          `"${(one.getAttribute('aria-label') ?? one.textContent ?? '').slice(0, 40)}" is ${Math.round(width)} points wide`,
        );
    }
    return [...found];
  }, LINE);
