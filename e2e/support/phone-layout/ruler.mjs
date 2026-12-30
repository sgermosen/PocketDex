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
function twinOf(text) {
  const twin = text.cloneNode(true);
  Object.assign(twin.style, BARE);
  const known = new Map();
  return (width) => {
    if (!known.has(width)) {
      twin.style.width = width;
      text.parentNode.appendChild(twin);
      // not getBoundingClientRect: a drawing that is shown smaller than it is would make its words smaller, too
      const wide = Number.parseFloat(getComputedStyle(twin).width);
      known.set(width, { width: Math.ceil(wide - 0.01), height: twin.offsetHeight });
      twin.remove();
    }
    return known.get(width);
  };
}

/** heard: gets every height that the text has to do with. */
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
