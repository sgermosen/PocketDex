/**
 * What a phone lays out in another way on a picture, but in a file that somebody is working on. Each one also stands in the task beside it.
 * Whoever repairs it deletes the line here; a repaired one that is still in this list makes nothing red.
 */
const WAITS: ReadonlyArray<readonly [task: string, what: RegExp]> = [
  // a note with two lines is as wide as its picture and its words together, and that is wider than the screen
  ['T-314', /in Note in Toasts\) is \d+ points wider/],
];

export const waits = (what: string): boolean => WAITS.some(([, words]) => words.test(what));
