import type { HapticsService } from '../../contracts/services.ts';
import { services } from '../../services/index.ts';
import { FRAME } from '../numbers.ts';

let last = Number.NEGATIVE_INFINITY;

/**
 * A small touch in the hand. What happens at the same moment is one touch and not two: the last step of a game and the joy about it, or
 * two bubbles under two thumbs. Otherwise the phone would only buzz.
 */
export function nudge(kind: Parameters<HapticsService['play']>[0]): void {
  const now = services.clock.now();
  if (Math.abs(now - last) < FRAME.nudge) return;
  last = now;
  services.haptics.play(kind);
}
