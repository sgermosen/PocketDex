import type { Objective } from '@game/core';
import { targetOf } from '@game/core';

/** A goal in a few words for the terminal: "purify 3 rare", "walk 900 m". */
export function asksFor(o: Objective): string {
  const { kind, count, meters, ...rest } = o as Record<string, unknown>;
  const which = Object.entries(rest).map(([k, v]) =>
    k === 'ring' ? `ring ${v}` : k === 'eventId' ? 'festival' : String(v),
  );
  return [kind, targetOf(o), ...(o.kind === 'walk' ? ['m'] : which)].join(' ');
}
