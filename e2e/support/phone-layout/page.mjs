/**
 * Runs inside the page: lays everything that is open out a second time as a phone does, and says what comes out differently.
 * The styles are the ones that the app has written. They hang in the fibres of React; the browser itself only knows what react-native-web has made of
 * them. The letters are measured by the browser, and the engine is Yoga, which lays React Native out on every phone.
 */
import { Direction, Edge, Errata, loadYoga, PositionType } from 'yoga-layout/load';
import { dress, length } from './dress.mjs';
import { ruler, twinOf } from './ruler.mjs';

/** Letters are rounded in another way. A mistake is a gap, a line or the whole screen: nothing on our screens is closer together than 8 points. */
const TOLERANCE = 6;
/** Pixels of the screen for one of our points, on the phone of tools/look.mjs. */
const SHARPNESS = 2.625;
const SIDES = ['Left', 'Right', 'Top', 'Bottom'];

/** React keeps what it knows about an element on the element: two versions in turns, and its newest properties say which one counts. */
function fibreOf(element) {
  const kept = (start) => element[Object.keys(element).find((key) => key.startsWith(start)) ?? ''];
  const [fibre, newest] = [kept('__reactFiber$'), kept('__reactProps$')];
  // whoever is just leaving has lost its fibre already
  return fibre?.alternate && fibre.alternate.memoizedProps === newest ? fibre.alternate : fibre;
}
function nameOf(type) {
  if (!type || typeof type === 'string') return '';
  return type.displayName || type.name || nameOf(type.render ?? type.type);
}
/** The components that belong to this element alone, from the inside to the outside. */
function* componentsOf(element) {
  for (let at = fibreOf(element)?.return; at && typeof at.type !== 'string'; at = at.return)
    yield { name: nameOf(at.type), props: at.memoizedProps };
}

/** 2 = these letters are twice as large as usual, because somebody needs that. `Words` writes the usual size first, and the browser may have taken some back. */
function grownIn(element, style) {
  const usual = [style].flat(Number.POSITIVE_INFINITY).find((one) => one?.fontSize)?.fontSize;
  return Math.max(1, Number.parseFloat(getComputedStyle(element).fontSize) / usual || 1);
}

/** What a phone would make of it. null = a wrapper or a drawing that only the browser has. */
function nativeOf(element) {
  for (const { name, props } of componentsOf(element)) {
    if (name !== 'View' && name !== 'Text' && name !== 'TextInput') continue;
    const style = Object.assign({}, ...[props.style].flat(Number.POSITIVE_INFINITY).filter(Boolean));
    // what moves has written its newest size into the element
    for (const key of ['width', 'height', 'top', 'left', 'right', 'bottom'])
      if (typeof style[key] === 'number') style[key] = length(element.style[key]) ?? style[key];
    return { kind: name, style, shrinks: !!props.adjustsFontSizeToFit, grown: grownIn(element, props.style) };
  }
  return null;
}
/** The rules that `Layout` in apps/mobile/src/ui/controls/Toy.tsx hands to React Native for this element and everything in it. */
const rulesOf = (element) => [...componentsOf(element)].find(({ name }) => name === 'Layout')?.props.mode;

/** Whoever wrote it: names of our own components, from the inside to the outside. */
function authorsOf(element) {
  const names = [];
  for (let at = fibreOf(element)?.return; at && names.length < 4; at = at.return) {
    const name = nameOf(at.type);
    const ours =
      name.length > 2 &&
      !/^(View|Text|Pressable|Layout|Animated|ForwardRef|ScrollView|Gesture|Styled|Virtualized)/.test(name);
    if (ours && names.at(-1) !== name) names.push(name);
  }
  return names.join(' in ');
}
const wordsOf = (element) => {
  const words = (element.getAttribute('aria-label') || element.textContent || '').trim().replace(/\s+/g, ' ');
  return words ? `"${words.slice(0, 40)}"` : 'something without words';
};

const isSeen = (element) => element.checkVisibility({ opacityProperty: true });
const isHidden = (element) => getComputedStyle(element).display === 'none';
const isOurs = (element) => !!nativeOf(element) || [...element.children].some(isOurs);

/** A box for this element and for everything in it. */
function build(element, above, rules, yoga, pieces) {
  if (isHidden(element)) return [];
  const mode = rulesOf(element) ?? rules;
  const inside = (piece) => [...element.children].flatMap((child) => build(child, piece, mode, yoga, pieces));
  const css = getComputedStyle(element);
  if (css.display === 'contents') return inside(above);

  const native = nativeOf(element);
  const box = yoga.Node.create(yoga.rules[mode]);
  const piece = { element, box, above, ...native };
  pieces.push(piece);
  if (native) {
    dress(box, native.style);
    // a border of 1.5 points is one pixel here. A phone keeps the half, and a name that needs it goes into the next line there: that is no mistake
    for (const side of SIDES) box.setBorder(Edge[side], Number.parseFloat(css[`border${side}Width`]));
  }
  if (native?.kind === 'Text') {
    piece.twin = twinOf(element);
    box.setMeasureFunc(ruler(piece.twin, { grown: native.grown }));
    return [box];
  }
  if (native?.kind === 'TextInput') {
    if (length(native.style.height) === undefined) box.setHeight(element.offsetHeight);
    return [box];
  }
  if (!native && (css.position === 'absolute' || css.position === 'fixed')) box.setPositionType(PositionType.Absolute);
  if (!native && !isOurs(element)) {
    // a drawing or a picture: as large as it is
    box.setWidth(element.offsetWidth ?? length(css.width));
    box.setHeight(element.offsetHeight ?? length(css.height));
    return [box];
  }
  if (!native) {
    for (const edge of SIDES) {
      const place = length(element.style[edge.toLowerCase()]);
      if (place !== undefined) box.setPosition(Edge[edge], place);
    }
    if (Number(css.flexGrow) > 0) box.setFlexGrow(Number(css.flexGrow));
    if (element.style.height.endsWith('%')) box.setHeight(element.style.height);
    if (element.style.width.endsWith('%')) box.setWidth(element.style.width);
  }
  inside(piece).forEach((child, i) => box.insertChild(child, i));
  return [box];
}

/** How far the phone is off, in points: { width: 34, left: -17 }. */
function differences({ element, box, above, kind, shrinks, grown, twin }) {
  // what nobody sees needs no place either: a picture for which there is no room at all, a note that has not come yet
  if (element.offsetWidth === undefined || !isSeen(element)) return [];
  const { left, top, width, height } = box.getComputedLayout();
  const off = { width: width - element.offsetWidth, height: height - element.offsetHeight };
  // here the longest word stands out of a box that is too narrow. A phone makes its letters smaller, usual ones only when they have a single line
  const word = twin && off.width < 0 ? twin.longestWord() : 0;
  const mayShrink = shrinks || width * grown > word - 1;
  const standsOut = word && mayShrink && element.offsetWidth <= word + 1 ? -off.width : 0;
  if (standsOut) off.width = 0;
  const around = above?.element;
  if (kind && around && element.offsetParent === around) {
    off.left = left - element.offsetLeft - around.clientLeft;
    // on both sides when it is centred
    if (off.left > 0 && off.left <= standsOut + 1) off.left = 0;
    off.top = top - element.offsetTop - around.clientTop;
  }
  // a browser makes a line lower when its box is too low, a phone lets it stand out above and below: both write the same, or see dotsIn
  const line = kind === 'Text' ? Number.parseFloat(getComputedStyle(element).lineHeight) || 0 : 0;
  const enough = { height: Math.max(TOLERANCE, line - 1), top: Math.max(TOLERANCE, line / 2) };
  return Object.entries(off).filter(([what, by]) => Math.abs(by) > (enough[what] ?? TOLERANCE));
}
const NAMES = { width: 'wider', height: 'higher', left: 'further right', top: 'further down' };
const LESS = { width: 'narrower', height: 'lower', left: 'further left', top: 'further up' };
const nameIt = (element) =>
  `${wordsOf(element)} (${[element.dataset.testid, authorsOf(element)].filter(Boolean).join(': ')})`;
const inWords = ({ element }, off) =>
  `${nameIt(element)} is ${off
    .map(([what, by]) => `${Math.abs(Math.round(by))} points ${(by > 0 ? NAMES : LESS)[what]}`)
    .join(' and ')} on a phone than here`;

/**
 * Phones make the letters of a line smaller until it fits, also into its height. But a line stays as high as it is however small its letters get, so in a
 * box that is too low they end as a dot (apps/mobile/src/ui/text/shrink.ts draws it here, too).
 * Android counts a line in whole pixels, rounded up: a box that is exactly as high is too low on many phones. On a long page this adds up to 15 points and
 * is no mistake, so everything is laid out once more, for this question alone.
 */
function dotsIn(pieces, layOut) {
  for (const { box, style } of pieces) {
    if (!style) continue;
    // here every half point counts
    for (const side of SIDES) box.setBorder(Edge[side], undefined);
    dress(box, style);
  }
  const texts = pieces.filter(({ twin }) => twin);
  for (const piece of texts) {
    const line = Number.parseFloat(getComputedStyle(piece.element).lineHeight);
    piece.line = Math.ceil(line * SHARPNESS - 0.01) / SHARPNESS;
    piece.room = Number.POSITIVE_INFINITY;
    const heard = (height) => {
      piece.room = Math.min(piece.room, height);
    };
    piece.box.setMeasureFunc(ruler(piece.twin, { grown: piece.grown, higher: piece.line / line || 1, heard }));
    piece.box.markDirty();
  }
  layOut();
  return texts
    .filter(({ element, shrinks, line, room }) => shrinks && line - room > 0.01 && isSeen(element))
    .map(({ element, line, room }) => {
      const missing = (line - room).toFixed(1);
      return `${nameIt(element)} is a dot on a phone: its box is ${missing} points lower than its line`;
    });
}

/** toys: false = as if `Layout` did nothing, to see whether a mistake would be found. */
globalThis.__layOutAsOnAPhone = async ({ toys = true } = {}) => {
  const yoga = await loadYoga();
  const made = (errata) => {
    const config = yoga.Config.create();
    config.setErrata(errata);
    config.setPointScaleFactor(SHARPNESS);
    config.setUseWebDefaults(false);
    return config;
  };
  const habits = made(Errata.All);
  yoga.rules = { compatibility: habits, strict: toys ? made(Errata.None) : habits };

  const root = yoga.Node.create(habits);
  root.setWidth(innerWidth);
  root.setHeight(innerHeight);
  const pieces = [];
  const top = document.getElementById('root');
  [...top.children]
    .flatMap((child) => build(child, null, 'compatibility', yoga, pieces))
    .forEach((child, i) => root.insertChild(child, i));
  const layOut = () => root.calculateLayout(innerWidth, innerHeight, Direction.LTR);
  layOut();

  // what lies in a box that is wrong is wrong as well: only the outermost one is worth a sentence
  const wrong = new Set();
  const said = [];
  for (const piece of pieces) {
    const off = differences(piece);
    if (!off.length) continue;
    wrong.add(piece);
    if (!wrong.has(piece.above)) said.push(inWords(piece, off));
  }
  said.push(...dotsIn(pieces, layOut));
  root.freeRecursive();
  return { known: pieces.filter(({ kind }) => kind).length, unlike: [...new Set(said)] };
};
