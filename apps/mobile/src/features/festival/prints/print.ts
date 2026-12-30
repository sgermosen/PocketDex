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
  /** Round and round, around `about`. */
  | 'turn'
  /** Comes and goes, like a star. */
  | 'twinkle'
  /** Falls and is gone, and the next one follows. */
  | 'fall'
  /** Rises and fades, like steam. */
  | 'rise';

/** One sheet of the picture. The first one lies at the back. */
export interface Layer {
  marks: Drawing;
  /** Without it the layer keeps still. */
  life?: Life;
  /** The nail, the wick, the middle: what does not move. In points of the sheet. */
  about?: Point;
  /** 0-1: where in its movement it begins, so that neighbours do not move together. */
  after?: number;
}

export interface Print {
  /** How its name is set. */
  bend: Bend;
  inks: {
    /** Lines and letters. Dark enough to read on the paper of the poster. */
    key: string;
    /** The shade behind the letters, the thread, the ornaments. */
    second: string;
    /** One more, for the ornaments of the edge. */
    third: string;
  };
  layers: readonly Layer[];
}
