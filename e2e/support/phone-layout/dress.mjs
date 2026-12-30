/** Gives a box of Yoga, the layout engine of React Native, the style that the app has written for it. */
import {
  Align,
  BoxSizing,
  Display,
  Edge,
  FlexDirection,
  Gutter,
  Justify,
  Overflow,
  PositionType,
  Wrap,
} from 'yoga-layout/load';

const EDGES = {
  '': Edge.All,
  Left: Edge.Left,
  Right: Edge.Right,
  Top: Edge.Top,
  Bottom: Edge.Bottom,
  Start: Edge.Start,
  End: Edge.End,
  Horizontal: Edge.Horizontal,
  Vertical: Edge.Vertical,
  Inline: Edge.Horizontal,
  Block: Edge.Vertical,
  InlineStart: Edge.Start,
  InlineEnd: Edge.End,
  BlockStart: Edge.Top,
  BlockEnd: Edge.Bottom,
};
const CHOICES = {
  alignItems: Align,
  alignSelf: Align,
  alignContent: Align,
  justifyContent: Justify,
  flexDirection: FlexDirection,
  flexWrap: Wrap,
  display: Display,
  boxSizing: BoxSizing,
};
const LENGTHS = ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'flexBasis'];
const NUMBERS = ['flex', 'flexGrow', 'flexShrink'];
const GAPS = { gap: Gutter.All, rowGap: Gutter.Row, columnGap: Gutter.Column };

/** flex-start → FlexStart, minWidth → MinWidth: the names that Yoga uses. */
const named = (word) => String(word).replace(/(?:^|-)(\w)/g, (_, letter) => letter.toUpperCase());
/** Points, a percentage or 'auto'. Everything else means nothing to a phone. */
export function length(value) {
  if (typeof value === 'number' || value === 'auto') return value;
  if (/^-?[\d.]+%$/.test(value ?? '')) return value;
  return /^-?[\d.]+px$/.test(value ?? '') ? Number.parseFloat(value) : undefined;
}
const points = (value) => (typeof length(value) === 'number' ? length(value) : undefined);

/** Where it floats: `left`, `insetInlineStart` and all the other names of the same four edges. */
const placeOf = (style, end) => style[end ? `${end[0].toLowerCase()}${end.slice(1)}` : 'inset'] ?? style[`inset${end}`];

function ratioOf(value) {
  const [wide, high = 1] = String(value ?? '')
    .split('/')
    .map(Number);
  return wide / high;
}

export function dress(box, style) {
  for (const [end, edge] of Object.entries(EDGES)) {
    const [margin, padding, place] = [style[`margin${end}`], style[`padding${end}`], placeOf(style, end)].map(length);
    if (margin !== undefined) box.setMargin(edge, margin);
    if (padding !== undefined) box.setPadding(edge, padding);
    if (place !== undefined) box.setPosition(edge, place);
    const border = points(style[`border${end}Width`]);
    if (border !== undefined) box.setBorder(edge, border);
  }
  for (const name of LENGTHS) {
    const value = length(style[name]);
    if (value !== undefined) box[`set${named(name)}`](value);
  }
  for (const name of NUMBERS) if (Number.isFinite(style[name])) box[`set${named(name)}`](style[name]);
  for (const [name, words] of Object.entries(CHOICES)) {
    const choice = words[named(style[name])];
    if (typeof choice === 'number') box[`set${named(name)}`](choice);
  }
  for (const [name, gutter] of Object.entries(GAPS)) {
    const value = points(style[name]);
    if (value !== undefined) box.setGap(gutter, value);
  }
  if (style.position === 'absolute' || style.position === 'fixed') box.setPositionType(PositionType.Absolute);
  if (style.position === 'static') box.setPositionType(PositionType.Static);
  const windows = [style.overflow, style.overflowX, style.overflowY];
  if (windows.includes('scroll') || windows.includes('auto')) box.setOverflow(Overflow.Scroll);
  else if (windows.includes('hidden')) box.setOverflow(Overflow.Hidden);
  if (ratioOf(style.aspectRatio) > 0) box.setAspectRatio(ratioOf(style.aspectRatio));
}
