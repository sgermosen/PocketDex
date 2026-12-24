/** What the answers of the server mean for the player on this phone. */
import type { PlayerResponse } from '@game/core';

/** The server cannot read the request, so sending the same again never helps. */
export const UNREADABLE = new Set(['invalid', 'privacy', 'tooLarge']);
/** The account keeps its own progress, or the server will never take this save. */
export const NO_IMPORT = new Set(['alreadyImported', 'importRefused', ...UNREADABLE]);

/** Many answers bring the whole player along, some of them inside of something else. */
export function playerIn(reply: unknown): PlayerResponse | null {
  const isPlayer = (v: unknown): v is PlayerResponse =>
    typeof v === 'object' && v !== null && 'state' in v && 'rev' in v && 'live' in v;
  if (isPlayer(reply)) return reply;
  const inner = (reply as { player?: unknown } | null | undefined)?.player;
  return isPlayer(inner) ? inner : null;
}
