/** The rules of all eight games by their name. */
import type { MiniGameId } from '@game/core';
import { bigBreaths } from './big-breaths.ts';
import { lullaby } from './lullaby.ts';
import { copycat, nightLights } from './row.ts';
import { statue } from './statue.ts';
import { tickleBubbles } from './tickle-bubbles.ts';
import { tippyTap } from './tippy-tap.ts';
import { warmHeart } from './warm-heart.ts';

export const MODELS = {
  'big-breaths': bigBreaths,
  'warm-heart': warmHeart,
  statue,
  'night-lights': nightLights,
  'tickle-bubbles': tickleBubbles,
  'tippy-tap': tippyTap,
  copycat,
  lullaby,
} as const satisfies Record<MiniGameId, object>;
