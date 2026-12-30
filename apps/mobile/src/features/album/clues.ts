/** Where somebody can be found, in one or two short sentences. Pure. Never "go there now": a clue makes curious and sends nobody out. */
import type { Daypart, EventDef, GameContent, PlayerState, Ring, Species } from '@game/core';
import { FESTIVAL_REALM } from '@game/core';
import type { Translator } from '@game/i18n';
import { lookOf } from './book.ts';

export type Clue =
  | { key: 'guardian'; globe: string }
  | { key: 'legend'; globe: string; awake: boolean }
  | { key: 'festivalLegend'; festival: string }
  | { key: 'festival'; festival: string; window: EventDef['window'] }
  /** A festival that this version of the game does not know. */
  | { key: 'someFestival' }
  | { key: 'grows'; name: string }
  | { key: 'place'; ring: Ring; daypart?: Daypart }
  | { key: 'present' };

type Known = Pick<PlayerState, 'album' | 'realms'>;
type Around = Pick<GameContent, 'realmById' | 'eventById' | 'lines'>;

/** Where this one belongs, whoever asks. */
export function homeOf(species: Species, { realms }: Pick<Known, 'realms'>, content: Around): Clue {
  if (species.realm === FESTIVAL_REALM) {
    const festival = content.eventById.get(species.eventId ?? '');
    if (!festival) return { key: 'someFestival' };
    return species.rarity === 'legendary'
      ? { key: 'festivalLegend', festival: festival.name }
      : { key: 'festival', festival: festival.name, window: festival.window };
  }
  const globe = content.realmById.get(species.realm)?.name;
  if (globe && species.role === 'guardian') return { key: 'guardian', globe };
  if (globe && species.rarity === 'legendary')
    return { key: 'legend', globe, awake: realms[species.realm]?.cleared ?? false };
  if (species.role === 'gift' || !RINGS[species.ring]) return { key: 'present' };
  return { key: 'place', ring: species.ring, ...(species.daypart ? { daypart: species.daypart } : {}) };
}

/** What helps to find somebody who is not a friend yet: who knows its little sister has the best way already. */
export function clueOf(species: Species, player: Known, content: Around): Clue {
  const home = homeOf(species, player, content);
  if (home.key !== 'place' && home.key !== 'present') return home;
  const before = content.lines.get(species.line)?.find(({ stage }) => stage === species.stage - 1);
  return before && lookOf(player, before.id) === 'friend' ? { key: 'grows', name: before.name } : home;
}

const RINGS = { 0: 'porch', 1: 'meadow', 2: 'edge' } as const;

export function tellClue(clue: Clue, t: Translator): string {
  switch (clue.key) {
    case 'guardian':
      return t('album.clue.guardian', { globe: clue.globe });
    case 'legend':
      return t(clue.awake ? 'album.clue.legendAwake' : 'album.clue.legendAsleep', { globe: clue.globe });
    case 'festivalLegend':
      return t('album.clue.festivalLegend', { festival: clue.festival });
    case 'festival': {
      const { window } = clue;
      const everyYear = 'start' in window;
      const [from, to] = everyYear ? [window.start, window.end] : [window.from, window.to];
      const words = { festival: clue.festival, from: t.date(from), to: t.date(to) };
      return t(everyYear ? 'album.clue.festival' : 'album.clue.festivalOnce', words);
    }
    case 'grows':
      return t('album.clue.grows', { name: clue.name });
    case 'place': {
      const place = t(`album.clue.ring.${RINGS[clue.ring]}`);
      return clue.daypart ? `${place} ${t(`album.clue.daypart.${clue.daypart}`)}` : place;
    }
    default:
      return t(`album.clue.${clue.key}`);
  }
}
