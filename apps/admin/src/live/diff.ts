/** Says in words what a draft changes. Everything that differs shows up, also fields that no form knows. */
import { MULTIPLIER_NAMES, PLATFORM_NAMES } from '@game/content';
import type { Announcement, AppVersions, EventDef, LiveConfig, OfferDef, QuestDef, RawContent } from '@game/core';
import { PLATFORMS } from '@game/core';
import { dateTime, dayOf, decimal, monthDay, percent, price } from '../lib/format.ts';
import { describeGrants } from '../lib/grants.ts';
import { festivalName, offerName, speciesName, title } from '../lib/names.ts';
import { describeObjective } from '../lib/objectives.ts';
import { byId, sameData } from './config.ts';

export type Area = 'multipliers' | 'flags' | 'shop' | 'creatures' | 'announcements' | 'apps' | 'festivals';

export interface FieldChange {
  field: string;
  before: string | undefined;
  after: string | undefined;
}

export interface Change {
  area: Area;
  kind: 'added' | 'removed' | 'changed';
  title: string;
  /** Present for changes with more than a yes or no. */
  fields: FieldChange[];
}

export const AREA_NAMES: Record<Area, string> = {
  multipliers: 'Multipliers',
  flags: 'Switches',
  shop: 'Shop',
  creatures: 'Creatures',
  announcements: 'Announcements',
  apps: 'Versions of the app',
  festivals: 'Festivals',
};

export { MULTIPLIER_NAMES, PLATFORM_NAMES };

/** Named texts of one entry, in reading order. */
type Fields = Array<[field: string, text: string]>;

export const windowText = (w: EventDef['window']): string =>
  'start' in w ? `${monthDay(w.start)} to ${monthDay(w.end)}, every year` : `${dayOf(w.from)} to ${dayOf(w.to)}, once`;

const bonusText = (bonus: EventDef['bonus']): string =>
  Object.entries(bonus ?? {})
    .map(([stat, times]) => `${title(stat)} × ${decimal(times)}`)
    .join(', ');

/** Whatever has no wording of its own is shown as it is stored. */
const rest = (prefix: string, value: object, known: readonly string[]): Fields =>
  Object.entries(value)
    .filter(([key, v]) => !known.includes(key) && v !== undefined)
    .map(([key, v]) => [`${prefix}${key}`, typeof v === 'string' ? v : JSON.stringify(v)]);

/**
 * Quests are called by their title. If two share one, or it is still empty, only the id is clear. Of several versions
 * of a quest the last one gives the name.
 */
function questNames(quests: readonly QuestDef[]): (id: string) => string {
  const titles = new Map(quests.map((q) => [q.id, q.title]));
  const isClear = (text: string | undefined): boolean =>
    !!text && [...titles.values()].filter((other) => other === text).length === 1;
  return (id) => (isClear(titles.get(id)) ? `Quest "${titles.get(id)}"` : `Quest ${id}`);
}

function festivalFields(e: EventDef, nameOfQuest: (id: string) => string): Fields {
  return [
    ['Name', e.name],
    ['Tagline', e.tagline],
    ['Description', e.description],
    ['Time', windowText(e.window)],
    ['Share of wild creatures', percent(e.spawnShare)],
    ['Bonus', bonusText(e.bonus)],
    ['Creatures', e.species.map(speciesName).join(', ')],
    ...Object.entries(e.theme).map(([key, v]): [string, string] => [
      `Look: ${key}`,
      Array.isArray(v) ? v.join(' to ') : String(v),
    ]),
    ...e.quests.flatMap((q): Fields => {
      const at = nameOfQuest(q.id);
      return [
        [`${at}: place on the path`, q.order === undefined ? '' : String(q.order)],
        [`${at}: title`, q.title],
        [`${at}: text`, q.text],
        [`${at}: goal`, describeObjective(q.objective)],
        [`${at}: rewards`, describeGrants(q.rewards)],
        ...rest(`${at}: `, q, ['id', 'title', 'text', 'objective', 'rewards', 'eventId', 'tier', 'order']),
      ];
    }),
    ...rest('', e, [
      'id',
      'name',
      'tagline',
      'description',
      'window',
      'spawnShare',
      'bonus',
      'species',
      'theme',
      'quests',
    ]),
  ];
}

const announcementFields = (a: Announcement): Fields => [
  ['Title', a.title],
  ['Text', a.body],
  ['Shown from', dateTime(a.from)],
  ['Shown until', dateTime(a.to)],
];

const versionFields = (app: AppVersions | undefined): Fields =>
  app
    ? [
        ['Newest in the store', app.newest],
        ['Oldest that still saves', app.oldest],
      ]
    : [];

const offerFields = (o: OfferDef): Fields => [
  ['Name', o.name],
  ['Description', o.description],
  ['Price', price(o.price)],
  ['Contents', describeGrants(o.grants)],
  ...rest('', o, ['id', 'name', 'description', 'price', 'grants']),
];

/** Fields whose text differs. Empty and missing are the same. */
export function compareFields(before: Fields, after: Fields): FieldChange[] {
  const old = new Map(before);
  const now = new Map(after);
  return [...new Set([...now.keys(), ...old.keys()])]
    .map((field) => ({ field, before: old.get(field) || undefined, after: now.get(field) || undefined }))
    .filter((f) => f.before !== f.after);
}

interface Kind<T> {
  area: Area;
  name: (entry: T) => string;
  /** `versions`: the new and then the old entry. Both sides use the same names, and the published ones are known. */
  fields: (entry: T, versions: readonly T[]) => Fields;
}

/** Entries with an id: added, removed or changed. `shipped` is what the app falls back to. */
function compareEntries<T extends { id: string }>(
  kind: Kind<T>,
  before: readonly T[],
  after: readonly T[],
  shipped: readonly T[],
): Change[] {
  const ids = [...new Set([...before, ...after].map((x) => x.id))];
  return ids.flatMap((id): Change[] => {
    const old = byId(before, id) ?? byId(shipped, id);
    const now = byId(after, id) ?? byId(shipped, id);
    if (sameData(old, now)) return [];
    const change = now ? (old ? 'changed' : 'added') : 'removed';
    const versions = [now, old].filter((x) => x !== undefined);
    const textsOf = (entry: T | undefined): Fields => (entry ? kind.fields(entry, versions) : []);
    const fields = change === 'removed' ? [] : compareFields(textsOf(old), textsOf(now));
    // Two different entries can read the same. Then the stored data says what is different.
    if (change === 'changed' && !fields.length)
      fields.push({ field: 'Data', before: JSON.stringify(old), after: JSON.stringify(now) });
    return [{ area: kind.area, kind: change, title: kind.name((now ?? old)!), fields }];
  });
}

/** Ids that were added to a list or removed from it. */
function compareIds(
  area: Area,
  before: readonly string[],
  after: readonly string[],
  added: (id: string) => string,
  removed: (id: string) => string,
): Change[] {
  const make = (id: string, titleOf: (id: string) => string): Change => ({
    area,
    kind: 'changed',
    title: titleOf(id),
    fields: [],
  });
  return [
    ...after.filter((id) => !before.includes(id)).map((id) => make(id, added)),
    ...before.filter((id) => !after.includes(id)).map((id) => make(id, removed)),
  ];
}

const flagText = (value: boolean | undefined): string => (value === undefined ? 'not set' : value ? 'on' : 'off');

export function describeChanges(before: LiveConfig, after: LiveConfig, raw: RawContent): Change[] {
  const multipliers = (Object.keys(MULTIPLIER_NAMES) as Array<keyof LiveConfig['multipliers']>)
    .filter((key) => before.multipliers[key] !== after.multipliers[key])
    .map((key): Change => {
      const field = {
        field: 'Factor',
        before: decimal(before.multipliers[key]),
        after: decimal(after.multipliers[key]),
      };
      return { area: 'multipliers', kind: 'changed', title: MULTIPLIER_NAMES[key], fields: [field] };
    });
  const flags = [...new Set([...Object.keys(before.flags), ...Object.keys(after.flags)])]
    .filter((key) => before.flags[key] !== after.flags[key])
    .map((key): Change => {
      const field = { field: 'Switch', before: flagText(before.flags[key]), after: flagText(after.flags[key]) };
      return { area: 'flags', kind: 'changed', title: key, fields: [field] };
    });
  const nameOf = (id: string): string => (byId(after.events, id) ?? byId(before.events, id))?.name ?? festivalName(id);
  const offerNameOf = (id: string): string =>
    (byId(after.offers, id) ?? byId(before.offers, id))?.name ?? offerName(id);
  return [
    ...multipliers,
    ...flags,
    ...compareIds(
      'shop',
      before.hiddenOffers,
      after.hiddenOffers,
      (id) => `Hide "${offerNameOf(id)}"`,
      (id) => `Show "${offerNameOf(id)}" again`,
    ),
    ...compareEntries(
      { area: 'shop', name: (o) => o.name, fields: offerFields },
      before.offers,
      after.offers,
      raw.offers,
    ),
    ...compareIds(
      'creatures',
      before.disabledSpecies,
      after.disabledSpecies,
      (id) => `${speciesName(id)} stops appearing`,
      (id) => `${speciesName(id)} appears again`,
    ),
    ...compareEntries(
      { area: 'announcements', name: (a) => a.title, fields: announcementFields },
      before.announcements,
      after.announcements,
      [],
    ),
    ...PLATFORMS.flatMap((platform): Change[] => {
      const [old, now] = [before.apps[platform], after.apps[platform]];
      if (sameData(old, now)) return [];
      const kind = old && now ? 'changed' : now ? 'added' : 'removed';
      const fields = now ? compareFields(versionFields(old), versionFields(now)) : [];
      return [{ area: 'apps', kind, title: PLATFORM_NAMES[platform], fields }];
    }),
    ...compareIds(
      'festivals',
      before.disabledEvents,
      after.disabledEvents,
      (id) => `Switch off "${nameOf(id)}"`,
      (id) => `Switch on "${nameOf(id)}"`,
    ),
    ...compareEntries(
      {
        area: 'festivals',
        name: (e) => e.name,
        fields: (e, versions) => festivalFields(e, questNames(versions.flatMap((v) => v.quests))),
      },
      before.events,
      after.events,
      raw.events,
    ),
  ];
}
