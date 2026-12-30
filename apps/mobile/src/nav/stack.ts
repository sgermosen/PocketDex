/** The pile of open screens as plain data. Every function returns a new pile; nothing here knows React. */
import type { ScreenId } from '../contracts/nav.ts';

export interface Entry {
  key: number;
  id: ScreenId;
  params: unknown;
  /** Lies over the screen below, which stays visible. */
  sheet: boolean;
  grownUp: boolean;
  /** Plays its way out. gone() takes it away afterwards. */
  leaving: boolean;
  /** A sheet without a name of its own. It has the id of the screen below, so everybody who asks for the front screen gets that one. */
  tray?: { component: React.ComponentType<{ params: unknown }>; tall: boolean };
}
export type Stack = readonly Entry[];

/** Nobody goes back further than this, and every open screen costs memory. */
export const DEEPEST = 10;

export const alive = (stack: Stack): Entry[] => stack.filter((one) => !one.leaving);
export const front = (stack: Stack): Entry | undefined => alive(stack).at(-1);
/** The full screen that is seen right now, below its sheets. */
export const floor = (stack: Stack): Entry | undefined => alive(stack).findLast((one) => !one.sheet);
const same = (a: Entry, b: Entry): boolean =>
  a.id === b.id &&
  a.tray?.component === b.tray?.component &&
  JSON.stringify(a.params ?? null) === JSON.stringify(b.params ?? null);

/** Is it part of what can be seen: the last full screen and everything above it. */
export function isShown(stack: Stack, entry: Entry): boolean {
  if (entry.leaving) return false;
  const open = alive(stack);
  return open.indexOf(entry) >= open.findLastIndex((one) => !one.sheet);
}

/** What can be seen plays its way out, what is hidden goes at once. */
function close(stack: Stack, which: (entry: Entry) => boolean): Entry[] {
  return stack.flatMap((one) => {
    if (one.leaving || !which(one)) return [one];
    return isShown(stack, one) ? [{ ...one, leaving: true }] : [];
  });
}

/** Asked for without any wish while it is in front already: the jar in the HUD, touched inside of the stall. */
const isThere = (top: Entry, entry: Entry): boolean =>
  top.id === entry.id && !top.tray && !entry.tray && (entry.params ?? null) === null;

/** A second tap on the same button must not open the same screen twice. */
export function push(stack: Stack, entry: Entry): Stack {
  const top = front(stack);
  if (top && (same(top, entry) || isThere(top, entry))) return stack;
  const next = [...stack, entry];
  const open = alive(next);
  if (open.length <= DEEPEST) return next;
  // the first screen always stays: it is the way home. The next one goes, together with the trays that lie on it
  const end = open.findIndex((one, i) => i > 1 && !one.tray);
  const tooDeep = open.slice(1, end);
  return next.filter((one) => !tooDeep.includes(one));
}

/** The new screen is the only one. Is it already there at the bottom, everything above it is closed. */
export function reset(stack: Stack, entry: Entry): Stack {
  const [root] = alive(stack);
  if (root && same(root, entry)) return close(stack, (one) => one.key !== root.key);
  return [...close(stack, () => true), entry];
}

/** Closes one screen, by default the front one. The last screen stays. */
export function pop(stack: Stack, key = front(stack)?.key): Stack {
  const open = alive(stack);
  if (open.length < 2 || !open.some((one) => one.key === key)) return stack;
  return close(stack, (one) => one.key === key);
}

/** The grown-up has given the phone back. */
export const dropGrownUp = (stack: Stack): Stack =>
  alive(stack).some((one) => one.grownUp) ? close(stack, (one) => one.grownUp) : stack;

/** Was that the last page of the grown-ups? A page for everybody above one of them, such as a legal text, does not count: the way back leads into the room. */
export const leftTheRoom = (before: Stack, now: Stack): boolean =>
  alive(before).some((one) => one.grownUp) && !alive(now).some((one) => one.grownUp);

export const gone = (stack: Stack, key: number): Stack => stack.filter((one) => one.key !== key || !one.leaving);
