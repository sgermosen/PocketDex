/**
 * What somebody has who plays: eyes and fingers, legs, and a phone. The real phone offers it (hand.ts, legs.ts, phone.ts), and so does the browser
 * (e2e/support/finger.ts). So the same first day is played on both.
 */
import type { Vec2 } from '@game/core';
import type { Pane } from './reading.ts';

export interface Hand {
  look(): Promise<Pane[]>;
  /** Every line has a finger of its own, and all of them are on the glass from the beginning to the end. */
  draw(ms: number, ...lines: (readonly Vec2[])[]): Promise<void>;
  /** All looks so far, and how long they took together. A busy phone needs seconds for one. */
  readonly looks: { count: number; ms: number };
  end(): void;
}

export interface Legs {
  /** Steps since the beginning. */
  steps(): number;
  /** Walks until stand(). */
  walk(): void;
  stand(): Promise<void>;
  end(): void;
}

export interface Phone {
  app: string;
  width: number;
  height: number;
  /** Pixels of one point. */
  density: number;
  /** So many milliseconds may go by before something that has to come is missing. */
  patience: number;
  open(): unknown;
  /** As if somebody had wiped it away: nothing of it is left in the memory. */
  close(): unknown;
  back(): unknown;
  /** The screen as a PNG. */
  photo(): Promise<Buffer> | Buffer;
  /** Who keeps it busy at this moment, in a few words. */
  busy(): string;
  /** What it felt last of a walk, and who listens to that, for somebody who wonders where the steps have gone. */
  felt(): string[];
  /** The phone itself has ended, and that is no news about the app. */
  gone(): boolean;
}
