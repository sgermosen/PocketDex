/** All numbers of the eight games. Seconds are seconds of the clock in clock.ts, distances are points of the screen. */

/** The same for all games. */
export const FRAME = {
  /** Nobody has touched anything yet: the clock starts by itself. */
  waits: 4,
  /** One frame never counts more than this, so a phone that is slow or was put away costs nobody anything. */
  longestFrame: 0.1,
  /** From then on the game can be ended by hand. */
  enough: 8,
  /** A small celebration, then the game is over. */
  joy: 0.6,
  /** The end of it, in which everything fades. A game that nobody has played only fades: night and Mist never go out like a lamp. */
  fade: 0.25,
  /** From one touch in the hand to the next one at least. Milliseconds of the phone. */
  nudge: 80,
} as const;

/** big-breaths. `speed` does not count: nobody shall breathe faster. */
export const BREATHS = {
  longest: 6.5,
  /** Left over at the end of the game. */
  spare: 2,
  /** Share of a breath that goes in. */
  inward: 0.45,
  /** Free time after each change, times `tolerance`. */
  grace: 0.4,
  /** Big buttons: a touch counts fully within this time after a change, times `tolerance`. */
  answer: 0.8,
  /** Big buttons: whoever sees the change coming may be a little early. */
  early: 0.35,
  late: 0.6,
} as const;

/** warm-heart */
export const HEART = {
  /** Points of rubbing for one step, divided by `tolerance`. */
  rub: 300,
  /** Steps per second at most, rubbed or patted: a wild hand warms no better than a gentle one, and the heart has time to wake up. */
  perSecond: 1.5,
  /** Without a hand on it. */
  coolsAfter: 1,
  coolsPerSecond: 0.25,
  /** What is full stays full. */
  parts: 4,
} as const;

/** statue */
export const STATUE = {
  /** All peeks together, as a share of `seconds`. */
  peeks: 0.6,
  /** A pause, as a share of one peek. */
  pause: 0.5,
  /** A finger may tremble this far, times `tolerance`. */
  still: 14,
  /** Until somebody who has ducked comes back. */
  back: 0.8,
  /** Mist while it hides and while it peeks. With less than 1 the edge of a painted friend shines through. */
  hidden: 1,
  shown: 0.3,
} as const;

/** night-lights and copycat: something is shown, then it is repeated. */
export const ROW = {
  /** Before the first one is shown. */
  breath: 0.8,
  /** One lantern, divided by `speed`. */
  lantern: 0.7,
  /** One move, divided by `speed`. */
  move: 0.75,
  /** Share of this time in which it can be seen. The rest is a pause, so that two in a row are two. */
  lit: 0.74,
  /** The right one blinks after this time. */
  help: 3,
  /** Wrong lanterns flash so often in one second at most, all together. The right one blinks once, and nobody may ever see more than three. */
  flashes: 2,
  /** Big buttons: a longer row visits some lanterns twice. */
  mostLanterns: 4,
  /** A swipe for copycat. */
  swipe: 40,
} as const;

/** tickle-bubbles */
export const BUBBLES = {
  /** From the lower edge to the upper one, divided by `speed`. */
  rise: 3.2,
  /** The first one waits for a finger at this share of its way. */
  hovers: 0.38,
  most: 5,
  /** With fewer than this many in the air the next one comes sooner. */
  few: 3,
  soon: 0.34,
  /** One of so many has a cold. */
  sneezy: 5,
  /** A sneeze is funny, not wrong. */
  sneeze: 0.1,
  /** Big buttons and calm motion: fixed places, where a bubble stays for this time, divided by `speed`. */
  places: 3,
  stays: 2.2,
  pause: 0.4,
} as const;

/** tippy-tap */
export const TAPS = {
  /** The ring closes, divided by `speed`. */
  closes: 1.1,
  /** Half of the time that fits, times `tolerance`, and what it is worth. */
  great: { within: 0.12, worth: 1 },
  good: { within: 0.25, worth: 0.7 },
  soft: 0.3,
  /** Big buttons and calm motion: dots instead of a ring, and more time. */
  dots: 4,
  wider: 1.6,
  /** It is in the air and cannot hop again. */
  air: 0.35,
} as const;

/** lullaby. `speed` does not count: nobody falls asleep faster. */
export const LULLABY = {
  /** One swing. */
  way: 110,
  /** At least so many seconds, divided by `tolerance`. */
  slow: 0.8,
  /** Big buttons: the cradle needs this time from one cushion to the other. */
  sways: 1,
  /** A finger that turns back this far has turned. */
  turns: 10,
  /** Wick asks for more calm this often at most, and not before his first sentence is over. The voice needs so long for a whole one. */
  whispers: 5,
  first: 2.5,
} as const;
