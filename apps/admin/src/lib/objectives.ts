/** Goals of quests and stages in words, and how a form edits them. */
import { RUNS_OUT } from '@game/content';
import type { Objective } from '@game/core';
import { distance, plural } from './format.ts';
import { festivalName, globeName, speciesName, title } from './names.ts';

export type ObjectiveKind = Objective['kind'];

const WHERE = ['on the porch', 'in the meadow', 'at the edge'] as const;

export function describeObjective(o: Objective): string {
  switch (o.kind) {
    case 'walk':
      return `Walk ${distance(o.meters)}`;
    case 'purify': {
      const kinds = [o.mood, o.element].filter((x) => x !== undefined).join(' ');
      const who = o.speciesId ? speciesName(o.speciesId) : plural(o.count, kinds ? `${kinds} Brumigo` : 'Brumigo');
      const more = [
        o.rarity ? `${o.rarity} or rarer` : '',
        o.ring ? WHERE[o.ring] : '',
        o.realm ? `in ${globeName(o.realm)}` : '',
        o.eventId ? `of the ${festivalName(o.eventId)}` : '',
      ].filter(Boolean);
      return ['Help', o.speciesId && o.count > 1 ? `${o.count} ×` : '', who, ...more].filter(Boolean).join(' ');
    }
    case 'discover':
      return `Fill ${plural(o.count, 'new album page')}${o.realm ? ` of ${globeName(o.realm)}` : ''}`;
    case 'softspot':
      return `Find ${plural(o.count, 'soft spot')}`;
    case 'ribbon':
      return `Draw ${plural(o.count, o.seal ? `${o.seal} ribbon` : 'ribbon')}`;
    case 'feeling':
      return `Name ${plural(o.count, 'feeling')} right${o.mood ? ` (${o.mood})` : ''}`;
    case 'well':
      return `Visit ${plural(o.count, 'wishing well')}`;
    case 'feed':
      return `Give ${plural(o.count, 'treat')}`;
    case 'hearts':
      return `Fill ${plural(o.count, 'heart')}`;
    case 'levelup':
      return `Let Brumigos grow ${plural(o.count, 'level')}`;
    case 'glowup':
      return `See ${plural(o.count, 'Glow-Up')}`;
    case 'hatch':
      return `Open ${plural(o.count, 'dream seed')}`;
    case 'match':
      return `Win ${plural(o.count, 'Cheer-Off')}`;
    case 'together':
      return `Do ${plural(o.count, 'thing')} together`;
  }
}

export const OBJECTIVE_KINDS: ReadonlyArray<{ value: ObjectiveKind; label: string }> = [
  { value: 'walk', label: 'Walk a distance' },
  { value: 'purify', label: 'Help Brumigos' },
  { value: 'discover', label: 'Fill new album pages' },
  { value: 'softspot', label: 'Find soft spots' },
  { value: 'feeling', label: 'Name feelings right' },
  { value: 'ribbon', label: 'Draw ribbons' },
  { value: 'well', label: 'Visit wishing wells' },
  { value: 'feed', label: 'Give treats' },
  { value: 'hearts', label: 'Fill hearts' },
  { value: 'levelup', label: 'Let Brumigos grow' },
  { value: 'glowup', label: 'See Glow-Ups' },
  { value: 'hatch', label: 'Open dream seeds' },
  { value: 'match', label: 'Win Cheer-Offs' },
  { value: 'together', label: 'Do things together' },
];

/** What a festival may ask for. It comes back every year, so the content check refuses what runs out one day. */
export const FESTIVAL_GOALS = OBJECTIVE_KINDS.filter(({ value }) => !RUNS_OUT.has(value));

/** Another kind of goal keeps the number where that makes sense. */
export function changeKind(old: Objective, kind: ObjectiveKind): Objective {
  if (kind === 'walk') return { kind, meters: 800 };
  return { kind, count: old.kind === 'walk' ? 1 : old.count };
}

export const kindName = (kind: string): string => OBJECTIVE_KINDS.find((k) => k.value === kind)?.label ?? title(kind);
