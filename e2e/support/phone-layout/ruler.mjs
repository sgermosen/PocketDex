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

/** Asks a twin beside the text. Nobody ever sees it: it is gone again before the browser paints. */
export function twinOf(text) {
  const twin = text.cloneNode(true);
  Object.assign(twin.style, BARE);
  const known = new Map();
  return (width) => {
    if (!known.has(width)) {
      twin.style.width = width;
      text.parentNode.appendChild(twin);
      // not getBoundingClientRect: a drawing that is shown smaller than it is would make its words smaller, too
      const [wide, high] = ['width', 'height'].map((what) => Number.parseFloat(getComputedStyle(twin)[what]));
      // to the hundredth: names are drawn by lot, and one that just fits into its line has to fit here as well
      known.set(width, { width: wide, height: high });
      twin.remove();
    }
    return known.get(width);
  };
}

/**
 * ask: the twin. higher: 1.01 = every line is a hundredth higher than it is written.
 * heard: is told how much room there is for the height, each time that there is an end to it.
 */
export function ruler(ask, higher = 1, heard = () => undefined) {
  return (width, how, height, howHigh) => {
    if (howHigh !== MeasureMode.Undefined) heard(height);
    const free = ask('max-content');
    const fits = how === MeasureMode.Undefined || free.width <= width + 0.05;
    const lines = higher * (fits ? free : ask(`${Math.max(1, width)}px`)).height;
    const most = howHigh === MeasureMode.AtMost ? Math.min(lines, height) : lines;
    return {
      width: how === MeasureMode.Exactly || !fits ? width : free.width,
      height: howHigh === MeasureMode.Exactly ? height : most,
    };
  };
}
/** As wide as this it has to be, so that no word is torn apart. */
export const longestWord = (text) => twinOf(text)('min-content').width;
