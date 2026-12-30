/** How this family walks: what was chosen last, as long as the grown-up still allows it. */
import type { PlayerState, WalkMode } from '@game/core';
import { WALK_MODES } from '@game/core';

export const WAY_FLAG = 'ui:mode';

export function wayOf({ flags, safety }: Pick<PlayerState, 'flags' | 'safety'>): WalkMode {
  const chosen = WALK_MODES[flags[WAY_FLAG] ?? WALK_MODES.indexOf('steps')] ?? 'steps';
  // the live map is never chosen for somebody
  return safety.modes[chosen] ? chosen : (WALK_MODES.find((one) => one !== 'gps' && safety.modes[one]) ?? 'steps');
}
