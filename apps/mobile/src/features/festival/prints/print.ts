/** What a printer hands over for one festival. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import type { Bend } from '../type/headline.ts';

/** How a part of the picture lives. All of them are slow and small, and calm mode stops them. */
export type Life =
  /** Swings like something that hangs, around `about`. */
  | 'sway'
  /** Like a flame: grows and leans, around `about`. */
  | 'flicker'
  /** Up and down, like a boat. */
  | 'bob'
  /** Two little hops and a rest, like somebody who marches. */
  | 'hop'
  /** Round and round. */
  | 'turn'
  /** Comes and goes, like a star. */
  | 'twinkle'
  /** Falls through the picture and begins again above. */
  | 'fall'
  /** Rises and fades, like steam. */
  | 'rise'
  /** Shuts for a moment, like an eye. */
  | 'blink';

export interface Part {
  marks: Drawing;
  life: Life;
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
    /** The shade behind the letters, the threads, the ornaments. */
    second: string;
    /** One more, for the ornaments of the edge. */
    third: string;
  };
  still: Drawing;
  parts?: readonly Part[];
  /** Lies above the parts: grass in front of feet, the frame of a window. */
  front?: Drawing;
}
