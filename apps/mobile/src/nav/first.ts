/** Which screen comes first: when the app starts, when the welcome is over, when somebody signs in and when a player is erased. */
import type { ScreenId } from '../contracts/nav.ts';
import type { Stack } from './stack.ts';
import { alive } from './stack.ts';

export interface FirstScreenInput {
  /** Somebody plays on this phone and has gone through the door of the welcome. */
  met: boolean;
  stack: Stack;
  /** This build has the screen `welcome`. */
  hasWelcome: boolean;
}

/**
 * The screen that has to be opened now. null = the one that is open is right: the welcome leaves by its own door and may have
 * opened the handshake already.
 */
export function firstScreen({ met, stack, hasWelcome }: FirstScreenInput): ScreenId | null {
  const open = alive(stack);
  const inside = open.some((one) => one.id === 'welcome');
  if (!met) return inside ? null : hasWelcome ? 'welcome' : open.length ? null : 'globe';
  return open.length === 0 || inside ? 'globe' : null;
}
