/**
 * Checks a change of the running game before it goes out: the content check plus the rules for what people type into the
 * console. The page asks here with every key, and the server once more before it saves anything, so both say no with the
 * same words. A phone loads this file as well: nothing may run before somebody asks.
 */
import type { DevicePlatform, EventDef, LiveConfig, OfferDef, RawContent } from '@game/core';
import { BALANCE, compareVersions, DEFAULT_LIVE, isVersion, PLATFORMS } from '@game/core';
import { translations } from './languages.ts';
import { festivalsTogether, offerProblems, offersTogether, questProblems } from './live-gifts.ts';
import type { ContentProblem } from './validate.ts';
import { validateContent } from './validate.ts';
import type { Why } from './words.ts';
import { FORBIDDEN_WORDS, forbiddenWord, heardInName, WHY_NOT } from './words.ts';

export interface LiveCheck {
  /** Publishing is not possible until these are solved. */
  errors: ContentProblem[];
  /** Allowed, but worth a second look. */
  warnings: ContentProblem[];
}

export const MULTIPLIER_NAMES: Record<keyof LiveConfig['multipliers'], string> = {
  light: 'Light from walking',
  buttons: 'Buttons',
  xp: 'Experience',
  spawn: 'Creatures on the map',
};
export const PLATFORM_NAMES: Record<DevicePlatform, string> = {
  ios: 'iPhone and iPad',
  android: 'Android',
  web: 'Browser',
};
export const MULTIPLIER_LIMITS = BALANCE.live;
export const BONUS_LIMITS = BALANCE.live.bonus;
/** What the app can show. */
export const ANNOUNCEMENT_LIMITS = { title: 40, body: 220 } as const;

// ---------------------------------------------------------------- the shipped content with the changes

type ById = { id: string };
const byId = <T extends ById>(list: readonly T[], id: string): T | undefined => list.find((x) => x.id === id);

/** Changed entries stand where the shipped ones stood, new ones at the end. */
function merged<T extends ById>(shipped: readonly T[], changed: readonly T[]): T[] {
  const all = new Map(shipped.map((x) => [x.id, x]));
  for (const entry of changed) all.set(entry.id, entry);
  return [...all.values()];
}

/** All festivals with the live changes, also the ones that are switched off. */
export const festivalsOf = (raw: RawContent, live: LiveConfig): EventDef[] => merged(raw.events, live.events);
/** All offers with the live changes, also the hidden ones. */
export const offersOf = (raw: RawContent, live: LiveConfig): OfferDef[] => merged(raw.offers, live.offers);

/** What the content check looks at: everything, nothing switched off. A festival that rests still owes its rewards. */
export const contentWithDraft = (raw: RawContent, live: LiveConfig): RawContent => ({
  ...raw,
  events: festivalsOf(raw, live),
  offers: offersOf(raw, live),
});

const sameProblem = (a: ContentProblem, b: ContentProblem): boolean =>
  a.level === b.level && a.where === b.where && a.message === b.message;

/** The shipped content never changes while the program runs, and the page asks with every key that is typed. */
const checked = new WeakMap<RawContent, ContentProblem[]>();

/** What the content check finds in `changed` but not already in `base`. */
export function newProblems(base: RawContent, changed: RawContent): ContentProblem[] {
  const known = checked.get(base) ?? validateContent(base);
  checked.set(base, known);
  return validateContent(changed).filter((p) => !known.some((k) => sameProblem(k, p)));
}

// ---------------------------------------------------------------- words

const languageName = (code: string): string => new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
/** The languages of the app besides English, in words. Texts that are typed into the console exist in English only. */
const otherLanguages = (): string => Object.keys(translations).map(languageName).join(', ');

function wordProblems(where: string, text: string, language: string, whys?: readonly Why[]): ContentProblem[] {
  const bad = forbiddenWord(text, language, whys);
  if (!bad) return [];
  const list = language === 'en' ? 'the list' : `the ${languageName(language)} list`;
  return [{ level: 'error', where, message: `uses "${bad.word}", which is on ${list} of forbidden words: it ${WHY_NOT[bad.why]}` }];
}

/**
 * Of a page, a mailbox or a chat: "https://…", "www.…", "name@…", "somewhere.com", "t.me/somebody". Not "2.30", "e.g." or "4.99".
 * A name is only looked at from its first letter on: in one word of 500 letters everything else takes a hundred times as long.
 */
const ADDRESS = /\S@\S|:\/\/|\bwww\.|(?<![\p{L}\d-])[\p{L}\d-]{3,}\.\p{L}{2,}|\S\.\p{L}{2,}\//iu;
/** Somebody to call, however the digits are grouped. The eight digits of a day are not enough. */
const TELEPHONE = /[+(]?\p{Nd}(?:[\s()./-]{0,2}\p{Nd}){8,}/u;

/** With the stolen log-in of one editor somebody could lead every family to a stranger. The way to us stands in the app itself. */
function strangerProblems(where: string, text: string): ContentProblem[] {
  const found = text.split(/\s+/).find((word) => ADDRESS.test(word)) ?? TELEPHONE.exec(text)?.[0];
  if (!found) return [];
  return [
    { level: 'error', where, message: `contains "${found}": addresses and telephone numbers do not belong here, because nobody sees whose they are` },
  ];
}

/**
 * A family that plays in another language reads these texts, too, and somebody may type them in that language. So every list
 * has its say. The content check itself has compared them with the English one.
 */
const FOREIGN_LISTS = Object.keys(FORBIDDEN_WORDS).filter((language) => language !== 'en');
const textProblems = (where: string, text: string): ContentProblem[] => [
  ...FOREIGN_LISTS.flatMap((language) => wordProblems(where, text, language)),
  ...strangerProblems(where, text),
];

/** The same for an invented name, in which somebody may hear a word that is not written there. */
const nameProblems = (where: string, name: string): ContentProblem[] => [
  ...textProblems(where, name),
  ...FOREIGN_LISTS.flatMap((language): ContentProblem[] => {
    const heard = heardInName(name, language);
    return heard ? [{ level: 'error', where, message: `lets people hear "${heard}", and that ${WHY_NOT.rude}` }] : [];
  }),
];

const typedTexts = (live: LiveConfig): ContentProblem[] => [
  ...live.events.flatMap((e) => [
    ...nameProblems(`festival ${e.id} name`, e.name),
    ...textProblems(`festival ${e.id} tagline`, e.tagline),
    ...textProblems(`festival ${e.id} description`, e.description),
    ...e.quests.flatMap((q) => [...textProblems(`quest ${q.id} title`, q.title), ...textProblems(`quest ${q.id} text`, q.text)]),
  ]),
  ...live.offers.flatMap((o) => [...textProblems(`offer ${o.id} name`, o.name), ...textProblems(`offer ${o.id} description`, o.description)]),
];

// ---------------------------------------------------------------- festivals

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

/** What is wrong with the time window of a festival, if anything. */
export function windowProblem(w: EventDef['window']): string | undefined {
  if ('start' in w) return isMonthDay(w.start) && isMonthDay(w.end) ? undefined : 'needs a first and a last day';
  if (!isDay(w.from) || !isDay(w.to)) return 'needs a first and a last day';
  return w.from <= w.to ? undefined : 'ends before it starts';
}

function festivalProblems(e: EventDef, raw: RawContent, live: LiveConfig): ContentProblem[] {
  const where = `festival ${e.id}`;
  const problems: ContentProblem[] = [];
  const error = (message: string): void => void problems.push({ level: 'error', where, message });
  const time = windowProblem(e.window);
  if (time) error(time);
  const wild = e.species.filter((id) => byId(raw.species, id)?.rarity !== 'legendary' && !live.disabledSpecies.includes(id));
  // Families would read of guests who never come. Switched off it promises nothing: that has to work in an emergency.
  if (e.spawnShare > 0 && !wild.length && !live.disabledEvents.includes(e.id))
    error('has no creatures that may appear, so its share of wild creatures must be 0');
  for (const [stat, times] of Object.entries(e.bonus ?? {})) {
    if (!(times >= BONUS_LIMITS.min && times <= BONUS_LIMITS.max))
      error(`has a bonus for ${stat} outside ${BONUS_LIMITS.min} to ${BONUS_LIMITS.max}`);
  }
  if (!e.quests.length && !Object.keys(e.bonus ?? {}).length && !wild.length)
    problems.push({ level: 'warning', where, message: 'has no creatures, no quests and no bonus: families will hardly notice it' });
  const isTyped = !!byId(live.events, e.id);
  const others = isTyped && otherLanguages();
  if (others)
    problems.push({ level: 'warning', where, message: `will be in English for everybody, also for families who play in another language (${others})` });
  return isTyped ? [...problems, ...questProblems(e, raw)] : problems;
}

// ---------------------------------------------------------------- announcements

/** They follow the same rules for length and words as festival texts, so the same check reads them. */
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
  const nothing = { species: [], realms: [], items: [], cosmetics: [], offers: [], quests: [], seedPools: [], starters: [] };
  const found = validateContent({ ...nothing, events });
  return live.announcements.flatMap((a, i) => {
    const where = `announcement "${a.title || i + 1}"`;
    const texts = [
      { at: `${where} title`, text: a.title },
      { at: `${where} text`, text: a.body },
    ];
    const problems = [
      ...found
        .filter((p) => p.where.startsWith(`festival announcement-${i} `))
        .map((p): ContentProblem => ({ level: p.level, where: `${where} ${p.where.endsWith(' name') ? 'title' : 'text'}`, message: p.message })),
      ...texts.flatMap(({ at, text }) => textProblems(at, text)),
      // it is written for grown-ups, but a child looks over their shoulder: nobody asks for secrets or praises keeping them
      ...texts.flatMap(({ at, text }) => Object.keys(FORBIDDEN_WORDS).flatMap((language) => wordProblems(at, text, language, ['secrets']))),
    ];
    if (!(a.from < a.to)) problems.push({ level: 'error', where, message: 'must end after it starts' });
    else if (a.to < now) problems.push({ level: 'warning', where, message: 'is already over' });
    return problems;
  });
}

// ---------------------------------------------------------------- versions of the app

/** One number too high in `oldest`, and phones that cannot get anything newer yet stop saving. */
function versionProblems(live: LiveConfig, published: LiveConfig): ContentProblem[] {
  return PLATFORMS.flatMap((platform): ContentProblem[] => {
    const app = live.apps[platform];
    if (!app) return [];
    const named = [
      { where: `newest version for ${PLATFORM_NAMES[platform]}`, version: app.newest },
      { where: `oldest version for ${PLATFORM_NAMES[platform]}`, version: app.oldest },
    ] as const;
    const unreadable = named.filter(({ version }) => !isVersion(version));
    if (unreadable.length) return unreadable.map(({ where }) => ({ level: 'error', where, message: 'needs three numbers, for example 1.2.0' }));
    const { where } = named[1];
    if (compareVersions(app.oldest, app.newest) > 0)
      return [{ level: 'error', where, message: `is above ${app.newest}: nobody could get an app that is new enough` }];
    const before = published.apps[platform]?.oldest;
    if (before && compareVersions(app.oldest, before) <= 0) return [];
    return [
      {
        level: 'warning',
        where,
        message: `becomes ${app.oldest}. Phones with an older version stop saving to our server. Is the new one in both stores for two weeks?`,
      },
    ];
  });
}

// ---------------------------------------------------------------- numbers, creatures and ids

function multiplierProblems(live: LiveConfig): ContentProblem[] {
  const { min, max, calm } = MULTIPLIER_LIMITS;
  return (Object.keys(MULTIPLIER_NAMES) as Array<keyof LiveConfig['multipliers']>).flatMap((key): ContentProblem[] => {
    const value = live.multipliers[key];
    const where = `multiplier "${MULTIPLIER_NAMES[key]}"`;
    if (!(value >= min && value <= max)) return [{ level: 'error', where, message: `must be between ${min} and ${max}` }];
    if (value < calm[0] || value > calm[1]) return [{ level: 'warning', where, message: 'is far away from the balance that was tested' }];
    return [];
  });
}

/** Every globe needs enough creatures that walk around. */
function creatureProblems(live: LiveConfig, raw: RawContent): ContentProblem[] {
  const off = new Set(live.disabledSpecies);
  return raw.realms.flatMap((realm): ContentProblem[] => {
    const wild = raw.species.filter((s) => s.realm === realm.id && (s.role ?? 'wild') === 'wild' && s.rarity !== 'legendary');
    const left = wild.filter((s) => !off.has(s.id)).length;
    const where = `globe ${realm.name}`;
    if (wild.length && !left) return [{ level: 'error', where, message: 'has no creature left that may appear' }];
    if (left < wild.length / 2)
      return [{ level: 'warning', where, message: `keeps only ${left} ${left === 1 ? 'creature' : 'creatures'} of ${wild.length}` }];
    return [];
  });
}

function unknownIds(live: LiveConfig, raw: RawContent): ContentProblem[] {
  const all = contentWithDraft(raw, live);
  const check = (what: string, ids: readonly string[], list: readonly ById[]): ContentProblem[] =>
    ids
      .filter((id) => !byId(list, id))
      .map((id) => ({ level: 'warning', where: what, message: `"${id}" is not in this version of the game` }));
  return [
    ...check('hidden offer', live.hiddenOffers, all.offers),
    ...check('resting creature', live.disabledSpecies, all.species),
    ...check('switched off festival', live.disabledEvents, all.events),
  ];
}

/** The page shows the first of two with the same id, and the game would play the second one. */
const twice = (what: string, list: readonly ById[]): ContentProblem[] => {
  const again = new Set(list.filter((x, i) => list.findIndex((other) => other.id === x.id) < i).map((x) => x.id));
  return [...again].map((id) => ({ level: 'error', where: `${what} ${id}`, message: 'exists twice' }));
};

/** `raw` is the shipped content in English, `now` decides which announcements are over, `published` is what is on right now. */
export function checkLive(live: LiveConfig, raw: RawContent, now: number, published: LiveConfig = DEFAULT_LIVE): LiveCheck {
  const changed = contentWithDraft(raw, live);
  const problems = [
    ...twice('festival', live.events),
    ...twice('offer', live.offers),
    ...twice('announcement', live.announcements),
    ...multiplierProblems(live),
    // it reads every creature again and takes a tenth of a second: who only types news or turns a switch does not wait for it
    ...(live.events.length || live.offers.length ? newProblems(raw, changed) : []),
    ...typedTexts(live),
    ...changed.events.flatMap((e) =>
      byId(live.events, e.id) || e.species.some((id) => live.disabledSpecies.includes(id)) ? festivalProblems(e, raw, live) : [],
    ),
    ...live.offers.flatMap((offer) => offerProblems(offer, raw)),
    // whoever takes one out to make room for another one gets the room
    ...festivalsTogether(live.events.filter((e) => !live.disabledEvents.includes(e.id) && !windowProblem(e.window)), raw),
    ...offersTogether(live.offers.filter((o) => !live.hiddenOffers.includes(o.id)), raw),
    ...announcementProblems(live, now),
    ...versionProblems(live, published),
    ...creatureProblems(live, raw),
    ...unknownIds(live, raw),
  ];
  return {
    errors: problems.filter((p) => p.level === 'error'),
    warnings: problems.filter((p) => p.level === 'warning'),
  };
}
