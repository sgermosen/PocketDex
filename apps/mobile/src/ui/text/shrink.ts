/**
 * Only for the test harness: browsers do not know adjustsFontSizeToFit. Here one-line texts shrink as they do on a phone,
 * so that a picture from the harness shows what a phone shows. On phones shrink.native.ts takes the place of this file.
 */
import type { ComponentRef, Ref } from 'react';
import { useCallback, useLayoutEffect, useRef } from 'react';
import type { Text } from 'react-native';
import { CLOSING, OPENING } from './hyphens.ts';
import { SMALLER } from './torn.ts';

type Node = ComponentRef<typeof Text>;

const WORD = new RegExp(`${OPENING}[\\p{L}\\p{N}]{2,}${CLOSING}`, 'gu');
/** A word that has letters in two lines, or has lost the sign behind it to the next one. */
function tearsIn(node: HTMLElement): boolean {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const part = document.createRange();
  for (let one = walker.nextNode(); one; one = walker.nextNode())
    for (const word of (one.textContent ?? '').matchAll(WORD)) {
      part.setStart(one, word.index);
      part.setEnd(one, word.index + word[0].length);
      const boxes = [...part.getClientRects()].filter((box) => box.width > 0);
      if (boxes.some((box) => box.top > boxes[0]!.top + boxes[0]!.height / 2)) return true;
    }
  return false;
}

/** The words that together.tsx keeps in one line. */
const hyphenated = (node: HTMLElement): HTMLElement[] =>
  [...node.querySelectorAll('span')].filter((one) => one.style.whiteSpace);
/** Such a word is longer than its line. A phone would break it anywhere, a browser lets it stand out. */
function standsOut(node: HTMLElement, words: readonly HTMLElement[]): boolean {
  const room = node.getBoundingClientRect().width;
  return words.some((one) => one.getBoundingClientRect().width > room + 0.01);
}

/**
 * A phone also shrinks a line that is higher than the room around it. The height of a line does not shrink with its letters, so nothing stops that
 * before they are a dot of four points: adjustSpannableFontToFit on Android, scaleFontSizeToFitSize on an iPhone. Neither knows minimumFontScale.
 * Whatever has a fixed height needs a smallest height instead, or letters that grow less.
 */
const DOT = 4;
/**
 * Phones measure a line in whole pixels and its box not, so with a fixed height of exactly one line it is a matter of the phone. Where nobody has said
 * a height, the box is as high as what is in it, and only we have to be careful with rounded numbers.
 */
const isFixed = (box: HTMLElement): boolean => String(box.computedStyleMap?.().get('height') ?? 'auto') !== 'auto';
/** The box that is too low for this line. A page that scrolls has room without end, and a box that floats does not ask who is around it. */
function squeezedBy(node: HTMLElement): HTMLElement | null {
  const line = Number.parseFloat(getComputedStyle(node).lineHeight);
  for (let box: HTMLElement | null = node; box; box = box.parentElement) {
    const { display, position, overflowY, paddingTop, paddingBottom } = getComputedStyle(box);
    // where things in a column have too little room, a browser takes it from the texts, and a phone lets them stand out a little
    if (display === 'contents' || (box === node && !isFixed(node))) continue;
    if (box !== node && (overflowY === 'auto' || overflowY === 'scroll')) return null;
    const room = box.clientHeight - Number.parseFloat(paddingTop) - Number.parseFloat(paddingBottom);
    if (room < line + (isFixed(box) ? 0.5 : -0.5)) return box;
    if (room > line * 4 || position === 'absolute' || position === 'fixed') return null;
  }
  return null;
}

/** Several lines: letters may shrink to `least` of their size until no word is torn apart any more. line = height of a line. As in whole.native.ts. */
export interface KeepWhole {
  least: number;
  line: number;
}

export function useShrink(
  ref: Ref<Node> | undefined,
  size: number,
  least: number | null,
  whole: KeepWhole | null = null,
): Ref<Node> | undefined {
  const text = useRef<Node | null>(null);
  useLayoutEffect(() => {
    const node = text.current as unknown as HTMLElement | null;
    if (least === null || !node) return;
    // clientWidth and scrollWidth are whole points, and half a letter too much is a cut word
    const words = document.createRange();
    const share = (): number => {
      words.selectNodeContents(node);
      const [room, long] = [node.getBoundingClientRect().width, words.getBoundingClientRect().width];
      const cut = node.clientWidth / node.scrollWidth;
      // a hundredth of a point too much, and the browser puts three dots in the place of two letters
      return long > room + 0.01 ? Math.min(room / long, cut, 0.998) : cut;
    };
    const fit = (): void => {
      node.style.fontSize = `${size}px`;
      if (node.clientWidth === 0) return;
      const low = squeezedBy(node);
      if (low) {
        node.style.fontSize = `${DOT}px`;
        // it may only be on its way open
        watch.observe(low);
        return;
      }
      // some browsers round every letter to whole points, so half the size is not half the width: look again after every step
      for (let now = size, left = share(); left < 0.999 && now > size * least; left = share()) {
        now = Math.max(size * least, Math.min(now * left * 0.98, now - 0.25));
        node.style.fontSize = `${now}px`;
      }
    };
    const watch = new ResizeObserver(fit);
    fit();
    watch.observe(node);
    return () => watch.disconnect();
  });
  const [smallest, line] = [whole?.least ?? null, whole?.line ?? 0];
  useLayoutEffect(() => {
    const node = text.current as unknown as HTMLElement | null;
    if (smallest === null || !node) return;
    const fit = (): void => {
      let now = 1;
      const show = (): void => {
        node.style.fontSize = `${size * now}px`;
        node.style.lineHeight = `${line * now}px`;
      };
      const shrinkWhile = (wrong: () => boolean): void => {
        now = 1;
        show();
        while (now > smallest && wrong()) {
          now = Math.max(smallest, now * SMALLER);
          show();
        }
      };
      const words = hyphenated(node);
      for (const one of words) one.style.whiteSpace = 'nowrap';
      show();
      if (node.clientWidth === 0) return;
      shrinkWhile(() => standsOut(node, words) || tearsIn(node));
      if (!standsOut(node, words)) return;
      for (const one of words) one.style.whiteSpace = 'normal';
      shrinkWhile(() => tearsIn(node));
    };
    fit();
    // only a new width is a reason to look again: the height follows from what is done here
    let width = node.clientWidth;
    const watch = new ResizeObserver(() => {
      if (node.clientWidth === width) return;
      width = node.clientWidth;
      fit();
    });
    watch.observe(node);
    return () => watch.disconnect();
  });
  return useCallback(
    (node: Node | null) => {
      text.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
}
