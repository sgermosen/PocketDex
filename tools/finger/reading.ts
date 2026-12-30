/** What stands on the screen of a phone, as a screen reader finds it. Nothing here needs a phone. */

/** One view of Android. */
export interface Thing {
  /** Place in the list of the view around it, -1 = there is none. */
  in: number;
  /** left, top, right, bottom */
  at: [number, number, number, number];
  /** The testID of React Native. */
  id?: string;
  label?: string;
  text?: string;
  state?: string;
  /** It answers to a touch. */
  press?: boolean;
  /** A screen reader stops here, or reads it together with what is around it. */
  read?: boolean;
  scroll?: boolean;
  write?: boolean;
  /** It is there, but does not answer now. */
  off?: boolean;
}
/** One window: the app, a question of the system above it, the bar with the time. The one in front comes first. */
export interface Pane {
  app: string;
  system: boolean;
  things: Thing[];
}

const children = (things: readonly Thing[], place: number): number[] =>
  things.flatMap((one, i) => (one.in === place ? [i] : []));

/** What a screen reader says for this one: its label, its text, or everything inside that has no voice of its own. */
export function spoken(things: readonly Thing[], place: number): string {
  const { label, text } = things[place]!;
  const own = label ?? text;
  if (own?.trim()) return own.trim();
  return children(things, place)
    .filter((i) => !things[i]!.press)
    .map((i) => spoken(things, i))
    .filter(Boolean)
    .join(', ');
}

/** Whoever cannot see the picture would only hear "button" here. */
export const nameless = (things: readonly Thing[]): Thing[] =>
  things.filter((one, i) => one.press && one.read && !spoken(things, i));

/** What somebody looks for in the code: its own name, or how large it is and the closest name around it. */
export function whereabouts(things: readonly Thing[], one: Thing): string {
  if (one.id) return one.id;
  let around = things[one.in];
  while (around && !around.id) around = things[around.in];
  const [left, top, right, bottom] = one.at.map(Math.round) as Thing['at'];
  return `something of ${right - left} × ${bottom - top} at ${left},${top} in ${around?.id ?? 'the window'}`;
}

/** Android cuts off what lies outside of the window, so what is left can be so thin that no finger meets it. */
const MEETS = 8;
export const canBeMet = ({ at: [left, top, right, bottom] }: Thing): boolean =>
  right - left >= MEETS && bottom - top >= MEETS;

/** The last one with this name: what was opened later lies above what was there before. */
export const find = (things: readonly Thing[], id: string): Thing | undefined =>
  things.findLast((one) => one.id === id && canBeMet(one));

export const middle = ({ at: [left, top, right, bottom] }: Pick<Thing, 'at'>): { x: number; y: number } => ({
  x: Math.round((left + right) / 2),
  y: Math.round((top + bottom) / 2),
});

/** One line for each thing that has a name for us or for a screen reader, for whoever has to find out why a play got stuck. */
export const listed = (things: readonly Thing[]): string[] =>
  things.flatMap((one, i) => {
    const words = one.read ? spoken(things, i) : '';
    if (!one.id && !(one.press && words)) return [];
    return [`${one.id ?? '?'}${one.press ? ' (press)' : ''}${one.off ? ' (off)' : ''}${words ? `: ${words}` : ''}`];
  });
