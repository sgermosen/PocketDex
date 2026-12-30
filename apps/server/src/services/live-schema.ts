/**
 * The exact form of the live settings, as the console sends them. A field that this server does not know is refused:
 * swallowing it would lose what a colleague with a newer console has typed. What the settings mean, how long a text may
 * really be and which numbers make sense says `checkLive` in `@game/content`, in words.
 */
import type { LiveConfig, Objective, OfferDef, QuestDef, RealmTheme } from '@game/core';
import { ELEMENTS, GROUND_PATTERNS, MOODS, RARITIES, SEALS } from '@game/core';
import { z } from 'zod';
import { grantSchema } from './grant-schema.ts';

const keysOf = <T extends object>(table: T) =>
  z.enum(Object.keys(table) as [keyof T & string, ...Array<keyof T & string>]);

/** Ids of content. The names of icons and of music look the same, some of them with capital letters. */
const id = z
  .string()
  .max(80)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'must use lower-case letters, digits and dashes');
const ids = z.array(id).max(600);
const picture = z
  .string()
  .max(80)
  .regex(/^[a-z0-9][A-Za-z0-9-]*$/, 'is not the name of a picture or a tune');
const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'must be a colour like #ffb648');

/**
 * Signs that nobody sees: half a character breaks the database, another one turns a line around, and in the middle of a
 * word they hide it from the list of those that we do not write. Only inside of an emoji they have a meaning.
 */
// biome-ignore lint/complexity/useRegexLiterals: Node knows this flag, and TypeScript refuses to read it before ES2024
const UNSEEN = new RegExp(
  '(\\p{RGI_Emoji})|[\\p{Default_Ignorable_Code_Point}\\p{Cs}\\p{Co}\\u2800\\ufff9-\\ufffb]',
  'gv',
);
const readable = (typed: string): string =>
  typed
    .replace(/\r\n?|[\u2028\u2029]/g, '\n')
    .replace(UNSEEN, (_, emoji?: string) => emoji ?? '')
    .replace(/(?!\n)\p{Cc}/gu, ' ');
const text = z.string().max(500).transform(readable);
/** Has its place in a single line of the app. */
const line = text.transform((typed) => typed.replaceAll('\n', ' '));

const amount = z.number().int().min(0).max(1_000_000);
const times = z.number().int().min(1).max(1_000);

const kind = <K extends Objective['kind'], S extends z.ZodRawShape>(name: K, shape: S) =>
  z.strictObject({ kind: z.literal(name), ...shape });
const count = { count: amount };
const objective = z.discriminatedUnion('kind', [
  kind('walk', { meters: amount }),
  kind('purify', {
    ...count,
    element: z.enum(ELEMENTS).optional(),
    mood: z.enum(MOODS).optional(),
    rarity: z.enum(RARITIES).optional(),
    ring: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    realm: id.optional(),
    speciesId: id.optional(),
    eventId: id.optional(),
  }),
  kind('discover', { ...count, realm: id.optional() }),
  kind('softspot', count),
  kind('ribbon', { ...count, seal: z.enum(SEALS).optional() }),
  kind('feeling', { ...count, mood: z.enum(MOODS).optional() }),
  kind('well', count),
  kind('feed', count),
  kind('hearts', count),
  kind('levelup', count),
  kind('glowup', count),
  kind('hatch', count),
  kind('match', count),
  kind('together', count),
]);

const quest = z.strictObject({
  id,
  title: line,
  text,
  objective,
  rewards: z.array(grantSchema).max(20),
  tier: keysOf({
    walk: 0,
    purify: 0,
    care: 0,
    together: 0,
    family: 0,
    event: 0,
  } satisfies Record<QuestDef['tier'], 0>),
  order: amount.optional(),
  eventId: id.optional(),
});

const theme = z.strictObject({
  icon: picture,
  sky: z.tuple([colour, colour]).optional(),
  ground: colour.optional(),
  groundAlt: colour.optional(),
  floor: z
    .strictObject({ pattern: keysOf(GROUND_PATTERNS), colours: z.array(colour).max(8) })
    // the app paints one part of the pattern with each of them
    .refine((floor) => floor.colours.length === GROUND_PATTERNS[floor.pattern], 'needs one colour for each part')
    .optional(),
  path: colour.optional(),
  water: colour.optional(),
  accent: colour.optional(),
  fog: colour.optional(),
  particles: keysOf({
    petals: 0,
    snow: 0,
    fireflies: 0,
    bubbles: 0,
    crumbs: 0,
    confetti: 0,
    dust: 0,
    stars: 0,
    leaves: 0,
    rain: 0,
  } satisfies Record<RealmTheme['particles'], 0>).optional(),
  music: picture.optional(),
});

const day = z.string().max(10);
const factor = z.number();
const festival = z.strictObject({
  id,
  name: line,
  tagline: line,
  description: text,
  window: z.union([z.strictObject({ start: day, end: day }), z.strictObject({ from: day, to: day })]),
  theme,
  species: ids,
  spawnShare: z.number(),
  quests: z.array(quest).max(40),
  bonus: z
    .strictObject({
      light: factor.optional(),
      thread: factor.optional(),
      hearts: factor.optional(),
      xp: factor.optional(),
      buttons: factor.optional(),
    })
    .optional(),
});

const price = z.number().max(1_000_000);
const offer = z.strictObject({
  id,
  section: keysOf({ supplies: 0, seeds: 0, wardrobe: 0, family: 0 } satisfies Record<OfferDef['section'], 0>),
  name: line,
  description: text,
  icon: picture,
  price: z.discriminatedUnion('currency', [
    z.strictObject({ currency: z.literal('buttons'), amount: price }),
    z.strictObject({ currency: z.literal('real'), cents: price }),
  ]),
  grants: z.array(grantSchema).max(20),
  dailyCap: times.optional(),
  lifetimeCap: times.optional(),
  eventId: id.optional(),
  minLevel: times.optional(),
  shortcut: z.boolean().optional(),
});

/** Whoever reads a date later on can rely on it being one. */
const moment = z
  .number()
  .int()
  .min(0)
  .max(Date.UTC(2100, 0, 1));
const announcement = z.strictObject({ id, title: line, body: text, from: moment, to: moment });
const version = z.string().max(20);
const app = z.strictObject({ newest: version, oldest: version }).optional();

export const liveSchema = z.strictObject({
  /** One more has to fit into the column as well. */
  version: z.number().int().min(0).max(2_147_483_646),
  multipliers: z.strictObject({ light: factor, buttons: factor, xp: factor, spawn: factor }),
  events: z.array(festival).max(60),
  disabledEvents: ids,
  disabledSpecies: ids,
  offers: z.array(offer).max(200),
  hiddenOffers: ids,
  announcements: z.array(announcement).max(20),
  apps: z.strictObject({ ios: app, android: app, web: app }),
  flags: z
    .record(z.string().regex(/^[a-z][A-Za-z0-9]{2,40}$/, 'is not the name of a switch'), z.boolean())
    .refine((flags) => Object.keys(flags).length <= 100, 'has more than 100 switches'),
}) satisfies z.ZodType<LiveConfig>;

/** The names of all fields inside of a type: 'events.quests.title'. */
type Fields<T, Path extends string = ''> = T extends readonly (infer Item)[]
  ? Fields<Item, Path>
  : T extends object
    ? { [K in keyof T & string]-?: `${Path}${K}` | Fields<NonNullable<T[K]>, `${Path}${K}.`> }[keyof T & string]
    : never;
type Known = Fields<z.input<typeof liveSchema>>;
/** Compile-time alarm: names a field that core has and this file does not, or the other way round. */
type Different = Exclude<Fields<LiveConfig>, Known> | Exclude<Known, Fields<LiveConfig>>;
const nothingForgotten: [Different] extends [never] ? true : Different = true;
void nothingForgotten;
/** The same for a value that core allows and this file would refuse: a new kind of weather, or a field that may be missing. */
const everythingFits: LiveConfig extends z.input<typeof liveSchema> ? true : 'liveSchema refuses something' = true;
void everythingFits;
