/** Checks a draft before it goes to the server: the content check of the game plus the rules for live changes. */

import type { ContentProblem } from '@game/content';
import { translations, validateContent } from '@game/content';
import type { EventDef, LiveConfig, RawContent } from '@game/core';
import { BALANCE } from '@game/core';
import { plural } from '../lib/format.ts';
import { globeName } from '../lib/names.ts';
import { byId, contentWithDraft } from './config.ts';
import { MULTIPLIER_NAMES } from './diff.ts';

export interface DraftCheck {
  /** Publishing is not possible until these are solved. */
  errors: ContentProblem[];
  /** Allowed, but worth a second look. */
  warnings: ContentProblem[];
}

/** `calm` is the range that was played through with the simulator. */
export const MULTIPLIER_LIMITS = { ...BALANCE.live, calm: [0.5, 2] } as const;
export const BONUS_LIMITS = { min: 0.5, max: 3 } as const;
export const ANNOUNCEMENT_LIMITS = { title: 40, body: 220 } as const;

const sameProblem = (a: ContentProblem, b: ContentProblem): boolean =>
  a.level === b.level && a.where === b.where && a.message === b.message;

/** The shipped content never changes while the console is open, and this runs with every key that is typed. */
const checked = new WeakMap<RawContent, ContentProblem[]>();

/** What the content check finds in `changed` but not already in `base`. */
export function newProblems(base: RawContent, changed: RawContent): ContentProblem[] {
  const known = checked.get(base) ?? validateContent(base);
  checked.set(base, known);
  return validateContent(changed).filter((p) => !known.some((k) => sameProblem(k, p)));
}

/** 'MM-DD' of a day that exists. 29 February is allowed: in other years it simply never comes. */
export const isMonthDay = (text: string): boolean => {
  if (!/^\d\d-\d\d$/.test(text)) return false;
  const at = new Date(`2024-${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(5, 10) === text;
};
export const isDay = (text: string): boolean => {
  if (!/^\d{4}-\d\d-\d\d$/.test(text)) return false;
  const at = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === text;
};

/** The time window of a festival, or what is wrong with it. */
export function windowProblem(w: EventDef['window']): string | undefined {
  if ('start' in w) return isMonthDay(w.start) && isMonthDay(w.end) ? undefined : 'needs a first and a last day';
  if (!isDay(w.from) || !isDay(w.to)) return 'needs a first and a last day';
  return w.from <= w.to ? undefined : 'ends before it starts';
}

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });
/** The languages of the app besides English, in words. Texts that are written here exist in English only. */
const otherLanguages = Object.keys(translations)
  .map((code) => languageNames.of(code) ?? code)
  .join(', ');

function festivalProblems(e: EventDef, raw: RawContent, live: LiveConfig): ContentProblem[] {
  const where = `festival ${e.id}`;
  const problems: ContentProblem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', where, message });
  const time = windowProblem(e.window);
  if (time) error(time);
  const wild = e.species.filter(
    (id) => byId(raw.species, id)?.rarity !== 'legendary' && !live.disabledSpecies.includes(id),
  );
  // The engine first picks the festival, then one of its creatures. With nobody to pick, no creature could appear at all.
  if (e.spawnShare > 0 && !wild.length)
    error('has no creatures that may appear, so its share of wild creatures must be 0');
  for (const [stat, times] of Object.entries(e.bonus ?? {})) {
    if (!(times >= BONUS_LIMITS.min && times <= BONUS_LIMITS.max))
      error(`has a bonus for ${stat} outside ${BONUS_LIMITS.min} to ${BONUS_LIMITS.max}`);
  }
  if (!e.quests.length && !Object.keys(e.bonus ?? {}).length && !wild.length) {
    problems.push({
      level: 'warning',
      where,
      message: 'has no creatures, no quests and no bonus: families will hardly notice it',
    });
  }
  if (otherLanguages && byId(live.events, e.id)) {
    problems.push({
      level: 'warning',
      where,
      message: `will be in English for everybody, also for families who play in another language (${otherLanguages})`,
    });
  }
  return problems;
}

/** Announcements follow the same rules for length and words as festival texts, so the same check reads them. */
function announcementProblems(live: LiveConfig, now: number): ContentProblem[] {
  const events = live.announcements.map(
    (a, i): EventDef => ({
      id: `announcement-${i}`,
      name: a.title,
      tagline: 'A line that is always fine',
      description: a.body,
      window: { start: '01-01', end: '01-01' },
      theme: { icon: 'none' },
      species: [],
      spawnShare: 0,
      quests: [],
    }),
  );
  const nothing = {
    species: [],
    realms: [],
    items: [],
    cosmetics: [],
    offers: [],
    quests: [],
    seedPools: [],
    starters: [],
  };
  const found = validateContent({ ...nothing, events });
  return live.announcements.flatMap((a, i) => {
    const where = `announcement "${a.title || i + 1}"`;
    const problems = found
      .filter((p) => p.where.startsWith(`festival announcement-${i} `))
      .map(
        (p): ContentProblem => ({
          level: p.level,
          where: `${where} ${p.where.endsWith(' name') ? 'title' : 'text'}`,
          message: p.message,
        }),
      );
    if (!(a.from < a.to)) problems.push({ level: 'error', where, message: 'must end after it starts' });
    else if (a.to < now) problems.push({ level: 'warning', where, message: 'is already over' });
    return problems;
  });
}

function multiplierProblems(live: LiveConfig): ContentProblem[] {
  const { min, max, calm } = MULTIPLIER_LIMITS;
  return (Object.keys(MULTIPLIER_NAMES) as Array<keyof LiveConfig['multipliers']>).flatMap((key): ContentProblem[] => {
    const value = live.multipliers[key];
    const where = `multiplier "${MULTIPLIER_NAMES[key]}"`;
    if (!(value >= min && value <= max))
      return [{ level: 'error', where, message: `must be between ${min} and ${max}` }];
    if (value < calm[0] || value > calm[1])
      return [{ level: 'warning', where, message: 'is far away from the balance that was tested' }];
    return [];
  });
}

/** Every globe needs enough creatures that walk around. */
function creatureProblems(live: LiveConfig, raw: RawContent): ContentProblem[] {
  const off = new Set(live.disabledSpecies);
  return raw.realms.flatMap((realm): ContentProblem[] => {
    const wild = raw.species.filter(
      (s) => s.realm === realm.id && (s.role ?? 'wild') === 'wild' && s.rarity !== 'legendary',
    );
    const left = wild.filter((s) => !off.has(s.id)).length;
    const where = `globe ${globeName(realm.id)}`;
    if (wild.length && !left) return [{ level: 'error', where, message: 'has no creature left that may appear' }];
    if (left < wild.length / 2)
      return [{ level: 'warning', where, message: `keeps only ${plural(left, 'creature')} of ${wild.length}` }];
    return [];
  });
}

function unknownIds(live: LiveConfig, raw: RawContent): ContentProblem[] {
  const all = contentWithDraft(raw, live);
  const check = (what: string, ids: readonly string[], list: ReadonlyArray<{ id: string }>): ContentProblem[] =>
    ids
      .filter((id) => !byId(list, id))
      .map((id) => ({ level: 'warning', where: what, message: `"${id}" is not in this version of the game` }));
  return [
    ...check('hidden offer', live.hiddenOffers, all.offers),
    ...check('resting creature', live.disabledSpecies, all.species),
    ...check('switched off festival', live.disabledEvents, all.events),
  ];
}

export function checkDraft(live: LiveConfig, raw: RawContent, now: number): DraftCheck {
  const changed = contentWithDraft(raw, live);
  const problems = [
    ...multiplierProblems(live),
    ...newProblems(raw, changed),
    ...changed.events.flatMap((e) =>
      byId(live.events, e.id) || e.species.some((id) => live.disabledSpecies.includes(id))
        ? festivalProblems(e, raw, live)
        : [],
    ),
    ...announcementProblems(live, now),
    ...creatureProblems(live, raw),
    ...unknownIds(live, raw),
  ];
  return {
    errors: problems.filter((p) => p.level === 'error'),
    warnings: problems.filter((p) => p.level === 'warning'),
  };
}
