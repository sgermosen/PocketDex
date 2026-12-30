/** What a printer hands over for one festival. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import type { Bend } from '../type/headline.ts';

/** How a part of the picture lives. All of them are small and slow, and calm mode stops them. */
export type Life =
  /** Swings like something that hangs, around `about`. */
  | 'sway'
  /** Like a flame: grows and leans, around `about`. */
  | 'flicker'
  /** Up and down, like a boat. */
  | 'bob'
  /** Two little hops and a rest, like somebody who marches. */
  | 'hop'
  /** Slowly around `about`. After a twelfth of the way it looks as before. */
  | 'turn'
  /** Comes and goes, like a star. */
  | 'twinkle'
  /** Goes on and on `by` this much, and looks as before then: rain. */
  | 'stream'
  /** Goes `by` this much and is gone, and the next one follows half a way behind it: a drop. It is shorter than that. */
  | 'pass'
  /** Goes `by` this much and is gone. Then it begins again, and its neighbours are there meanwhile: a wisp of steam. */
  | 'rise';

/** One sheet of the picture. The first one lies at the back. */
export interface Layer {
  marks: Drawing;
  /** Without it the layer keeps still. */
  life?: Life;
  /** The nail, the wick, the middle: what does not move. In points of the sheet. */
  about?: Point;
  /** How far 'stream', 'pass' and 'rise' go. */
  by?: Point;
  /** 0-1: where in its movement it begins, so that neighbours do not move together. */
  after?: number;
}

export interface Inks {
  /** Lines and letters. Dark enough to read on the paper of the poster. */
  key: string;
  /** The shade behind the letters, ribbons, ornaments. */
  second: string;
  /** One more, for the ornaments of the edge. */
  third: string;
}

export interface Print {
  /** How its name is set. */
  bend: Bend;
  inks: Inks;
  layers: readonly Layer[];
}
