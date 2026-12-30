/** Measures letters for Yoga, as the system of a phone does there: how wide and how high is this text in so much room? */
import { MeasureMode } from 'yoga-layout/load';

/** Takes everything away from the twin that belongs to its place and not to its words. */
const BARE = {
  position: 'absolute',
  visibility: 'hidden',
  inset: 'auto',
  top: '0',
  left: '0',
  height: 'auto',
  minWidth: '0',
  minHeight: '0',
  maxWidth: 'none',
  maxHeight: 'none',
  margin: '0',
  padding: '0',
  borderWidth: '0',
  transition: 'none',
  animation: 'none',
};
/** not getBoundingClientRect: a drawing that is shown smaller than it is would make its words smaller, too */
const sizeOf = (twin) => {
  const { width, height } = getComputedStyle(twin);
  return { width: Number.parseFloat(width), height: Number.parseFloat(height) };
};

/** An address goes on in the next line behind its signs, and nobody calls that torn: isTorn in apps/mobile/src/ui/text/torn.ts. */
const WORD = /[\p{L}\p{N}]+/gu;
function widestWord(twin) {
  const part = document.createRange();
  const texts = document.createTreeWalker(twin, NodeFilter.SHOW_TEXT);
  let widest = 0;
  while (texts.nextNode())
    for (const { index, 0: word } of texts.currentNode.textContent.matchAll(WORD)) {
      part.setStart(texts.currentNode, index);
      part.setEnd(texts.currentNode, index + word.length);
      widest = Math.max(widest, part.getBoundingClientRect().width);
    }
  return widest * (sizeOf(twin).width / twin.getBoundingClientRect().width || 1);
}

/**
 * A twin beside the text answers. Nobody ever sees it: it is gone again before the browser paints.
 * sizeIn('120px'): how large it is in so much room, to the hundredth. Names are drawn by lot, and one that just fits into its line has to fit here as well.
 * longestWord(): as wide as this it has to be, so that no word is torn apart.
 */
export function twinOf(text) {
  const twin = text.cloneNode(true);
  Object.assign(twin.style, BARE);
  const lookAt = (width, look) => {
    twin.style.width = width;
    text.parentNode.appendChild(twin);
    const seen = look(twin);
    twin.remove();
    return seen;
  };
  const known = new Map();
  let longest;
  return {
    sizeIn(width) {
      if (!known.has(width)) known.set(width, lookAt(width, sizeOf));
      return known.get(width);
    },
    longestWord() {
      longest ??= lookAt('max-content', widestWord);
      return longest;
    },
  };
}

/**
 * A phone takes back what it has enlarged until no word is torn apart (apps/mobile/src/ui/text/whole.native.ts): as many lines as if the line were as wide
 * as the longest word. grown: 2 = the letters are twice as large as usual, and smaller than usual they never get.
 */
function roomIn({ sizeIn, longestWord }, width, grown) {
  const tight = grown > 1 && sizeIn('min-content').width > width;
  return Math.max(1, width, tight ? Math.min(longestWord(), width * grown) : 0);
}

/**
 * grown: how much larger than usual the letters are. higher: 1.01 = every line is a hundredth higher than it is written.
 * heard: is told how much room there is for the height, each time that there is an end to it.
 * @param {{ sizeIn: (width: string) => { width: number, height: number }, longestWord: () => number }} twin
 * @param {{ grown?: number, higher?: number, heard?: (height: number) => void }} [options]
 */
export function ruler(twin, { grown = 1, higher = 1, heard } = {}) {
  return (width, how, height, howHigh) => {
    if (howHigh !== MeasureMode.Undefined) heard?.(height);
    const free = twin.sizeIn('max-content');
    const fits = how === MeasureMode.Undefined || free.width <= width + 0.05;
    const lines = higher * (fits ? free : twin.sizeIn(`${roomIn(twin, width, grown)}px`)).height;
    const most = howHigh === MeasureMode.AtMost ? Math.min(lines, height) : lines;
    return {
      width: how === MeasureMode.Exactly || !fits ? width : free.width,
      height: howHigh === MeasureMode.Exactly ? height : most,
    };
  };
}
