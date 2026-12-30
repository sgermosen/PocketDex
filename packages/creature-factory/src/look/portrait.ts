import type { Look } from './types.ts';

export interface Moment {
  clip: string;
  /** Seconds inside the clip. */
  at: number;
  face: string;
  /** Turn of the model in degrees. */
  yaw: number;
}

/** The moment in which everybody stands in the album: the hand is up in the greeting. A recipe may choose another one. */
export const portraitOf = ({ yaw = -18, portrait }: Pick<Look, 'yaw' | 'portrait'>): Moment => ({
  clip: 'wave',
  at: 0.62,
  face: 'open',
  yaw,
  ...portrait,
});
