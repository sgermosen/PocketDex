/** What the answers of the server mean for the player on this phone. */
import type { PlayerResponse, PlayerState } from '@game/core';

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

/** Is everything that somebody would miss from this phone in the account as well: the steps, the friends, all that was ever done? */
export function hasAll(account: PlayerState, here: PlayerState): boolean {
  const friends = ({ creatures }: PlayerState): Map<string, number> => {
    const count = new Map<string, number>();
    for (const { speciesId } of Object.values(creatures)) count.set(speciesId, (count.get(speciesId) ?? 0) + 1);
    return count;
  };
  const there = friends(account);
  return (
    (Object.keys(here.stats) as Array<keyof PlayerState['stats']>).every(
      (key) => account.stats[key] >= here.stats[key],
    ) && [...friends(here)].every(([speciesId, count]) => (there.get(speciesId) ?? 0) >= count)
  );
}
