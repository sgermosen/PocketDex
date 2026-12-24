/** Measures of the design system: distances, corners, shadows and springs. */
import type { WithSpringConfig, WithTimingConfig } from 'react-native-reanimated';
import { colours } from './colours.ts';

export const SPACE = { hair: 2, tiny: 4, small: 8, medium: 12, normal: 16, large: 24, huge: 32, giant: 48 } as const;

/** Corners. Everything is moulded, nothing has a sharp edge. */
export const ROUND = { small: 10, medium: 16, large: 24, huge: 32, full: 999 } as const;

/** Every touch target. A child's thumb in winter gloves. */
export const TOUCH = 56;
/** The one big next step of a screen. */
export const TOUCH_BIG = 72;
/** Content never gets wider than this, so that a tablet does not stretch the toys. */
export const READING_WIDTH = 560;

const warm = (opacity: number): string => `rgba(74,42,18,${opacity})`;
/** Warm shadows, as if a lamp stood on the upper left of the table. */
export const SHADOW = {
  /** Lies flat on the paper. */
  low: `1px 2px 4px ${warm(0.16)}`,
  /** A toy on the table. */
  toy: `2px 5px 10px ${warm(0.2)}`,
  /** Sheets and dialogs. */
  high: `0px -4px 28px ${warm(0.28)}`,
  /** Floats over the 3D picture. */
  float: `2px 6px 18px ${warm(0.32)}`,
  /** Pressed into the surface. */
  pressedIn: `inset 1px 2px 4px ${warm(0.26)}`,
} as const;

/** The dashed line of thread on felt and paper. */
export const seam = (colour: string = colours.stitch, inset = 6, radius: number = ROUND.large) =>
  ({
    position: 'absolute',
    top: inset,
    right: inset,
    bottom: inset,
    left: inset,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colour,
    borderRadius: Math.max(4, radius - inset),
    pointerEvents: 'none',
  }) as const;

/** How toys move: quick to answer, soft to come to rest. */
export const SPRING = {
  /** Finger down and up. */
  press: { stiffness: 900, damping: 32, mass: 0.7 },
  /** Something appears or wants to be seen. One little overshoot. */
  pop: { stiffness: 420, damping: 17, mass: 0.8 },
  /** Sheets, doors, large things. */
  settle: { stiffness: 260, damping: 27, mass: 0.9 },
  /** Hanging things: medals, lanterns, tags. */
  sway: { stiffness: 120, damping: 9, mass: 0.9 },
} as const satisfies Record<string, WithSpringConfig>;
export type SpringName = keyof typeof SPRING;

export const DURATION = { quick: 140, normal: 240, scene: 420, celebration: 1400 } as const;
/** Calm mode: everything fades or moves straight to its place. */
export const CALM_TIMING: WithTimingConfig = { duration: DURATION.normal };
