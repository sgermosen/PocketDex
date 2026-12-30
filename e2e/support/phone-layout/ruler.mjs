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

/** Pixels of the screen for one of our points, on the phone of tools/look.mjs. */
export const SHARPNESS = 2.625;
/** How high a line of this text is on that phone: Android counts it in whole pixels, rounded up. NaN = nobody has said it, its letters do. */
export const lineOf = (text) =>
  Math.ceil(Number.parseFloat(getComputedStyle(text).lineHeight) * SHARPNESS - 0.01) / SHARPNESS;

/** Asks a twin beside the text. Nobody ever sees it: it is gone again before the browser paints. */
function twinOf(text) {
  const twin = text.cloneNode(true);
  Object.assign(twin.style, BARE);
  const higher = lineOf(text) / Number.parseFloat(getComputedStyle(text).lineHeight) || 1;
  const known = new Map();
  return (width) => {
    if (!known.has(width)) {
      twin.style.width = width;
      text.parentNode.appendChild(twin);
      // not getBoundingClientRect: a drawing that is shown smaller than it is would make its words smaller, too
      const [wide, high] = ['width', 'height'].map((what) => Number.parseFloat(getComputedStyle(twin)[what]));
      known.set(width, { width: Math.ceil(wide - 0.01), height: high * higher });
      twin.remove();
    }
    return known.get(width);
  };
}

/** heard: is told how much room there is for its height, each time that there is an end to it. */
export function ruler(text, heard) {
  const ask = twinOf(text);
  return (width, how, height, howHigh) => {
    if (howHigh !== MeasureMode.Undefined) heard(height);
    const free = ask('max-content');
    const fits = how === MeasureMode.Undefined || free.width <= width + 0.01;
    const lines = fits ? free.height : ask(`${Math.max(1, width)}px`).height;
    const most = howHigh === MeasureMode.AtMost ? Math.min(lines, height) : lines;
    return {
      width: how === MeasureMode.Exactly || !fits ? width : free.width,
      height: howHigh === MeasureMode.Exactly ? height : most,
    };
  };
}
/** As wide as this it has to be, so that no word is torn apart. */
export const longestWord = (text) => twinOf(text)('min-content').width;
