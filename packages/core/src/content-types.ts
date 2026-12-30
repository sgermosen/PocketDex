/** Shapes of all authored data. Content lives in @game/content; the engine only knows these types. */

import type { DevicePlatform } from './api.ts';
import type { SoftSpot } from './chart.ts';
import type {
  CosmeticId,
  CosmeticSlot,
  Daypart,
  ElementId,
  EventId,
  ItemId,
  MoodId,
  OfferId,
  QuestId,
  Rarity,
  RealmId,
  Ring,
  SealId,
  SpeciesId,
  StageId,
} from './ids.ts';
import type { PropSpec } from './look.ts';

// ---------------------------------------------------------------- creatures

/** Evolution. Some lines have two glow-ups, some one, some none. */
export interface GlowUp {
  to: SpeciesId;
  /** Full hearts required (1-5). */
  hearts: number;
  /** Thread cost. */
  thread: number;
  /** Optional extra requirement, always explained in the UI. */
  item?: ItemId;
  when?: 'day' | 'night' | 'together' | 'walked1km';
}

export interface Species {
  /** Album number, unique and gap-free. */
  no: number;
  id: SpeciesId;
  name: string;
  element: ElementId;
  mood: MoodId;
  seal: SealId;
  rarity: Rarity;
  /** Realm id, or 'festival' for event-only creatures. */
  realm: RealmId;
  /** Required for festival creatures. */
  eventId?: EventId;
  /** Id of the first form of this family (its own id for first forms and singles). */
  line: SpeciesId;
  stage: 1 | 2 | 3;
  glowUp?: GlowUp;
  /** What only this one needs, in addition to the two soft spots of its element. Counts in meetings, never in a Cheer-Off. */
  softSpot?: SoftSpot;
  /** Favourite treat (item id of kind 'treat'). Works like a strong soft spot. */
  treat: ItemId;
  /** Ring where it feels at home. It may also show up elsewhere, less often. */
  ring: Ring;
  daypart?: Daypart;
  /** 'guardian' = final match of a realm, 'wild' = normal, 'gift' = only from stages/seeds. */
  role?: 'wild' | 'guardian' | 'gift';
  /** The little family moment it was born from. One sentence, warm, for kids and parents. */
  moment: string;
  /** What it does while it is misted. Funny, harmless. */
  mischief: string;
  /** What it does once it is purified. */
  gift: string;
  /** Conversation starter for the child and the grown-up. */
  askTogether: string;
  /** Signature animation. */
  trick: { id: TrickId; name: string };
  /** Base stats, 20-120 each. */
  stats: { heart: number; glow: number; zip: number };
  /** Main and accent colour (hex) for cards, particles and the ribbon. The 3D model is looks/creatures/<id>.json. */
  tint: [main: string, accent: string];
}

/** Signature animations implemented by the client. */
export const TRICKS = [
  'spin',
  'backflip',
  'bubbles',
  'hearts',
  'fireworks',
  'snowfall',
  'petals',
  'confetti',
  'notes',
  'stars',
  'puff',
  'split',
  'grow',
  'shrink',
  'rainbow',
  'float',
  'dance',
  'wink',
  'sneeze',
  'juggle',
  'peekaboo',
  'glow',
  'splash',
  'sparks',
] as const;
export type TrickId = (typeof TRICKS)[number];

// ---------------------------------------------------------------- items, shop, wardrobe

export type ItemKind =
  'treat' | 'light' | 'chime' | 'seed' | 'boost' | 'glowup' | 'finder' | 'ride' | 'gate' | 'memory';

export type ItemEffect =
  | { type: 'treat'; power: number }
  | { type: 'light'; amount: number }
  | { type: 'chime'; minutes: number; everyMeters: number; element?: ElementId }
  | { type: 'seed'; pool: string; meters: number }
  | { type: 'boost'; stat: BoostStat; multiplier: number; minutes: number }
  | { type: 'glowup' }
  | { type: 'finder'; radiusM: number; minutes: number }
  /**
   * Brings an outer-ring creature next to the player (sick days, bad weather, low mobility). The visitors of the day
   * are shown before and the player chooses one, see rideGuests(): never a surprise, because rides can be bought.
   */
  | { type: 'ride'; ring: Ring }
  /** Opens the walking goal of the current stage (rainy week). */
  | { type: 'gate' }
  /** Calls a festival creature that is still missing in the album. */
  | { type: 'memory' };

export type BoostStat = 'light' | 'thread' | 'hearts' | 'xp';

export interface ItemDef {
  id: ItemId;
  name: string;
  plural: string;
  description: string;
  kind: ItemKind;
  rarity: Rarity;
  effect: ItemEffect;
  /** Icon id drawn by the client icon set. */
  icon: string;
  /** Max uses per local day. Keeps paid shortcuts from replacing walking. */
  dailyCap?: number;
}

export interface CosmeticDef {
  id: CosmeticId;
  slot: CosmeticSlot;
  name: string;
  description: string;
  rarity: Rarity;
  source: 'starter' | 'shop' | 'level' | 'stage' | 'event' | 'pass';
  /** Keeper level that gives it, for source 'level'. */
  unlockLevel?: number;
  /**
   * How the app shows it. hat, outfit, pack, lantern: `model` names a wearable model.
   * ribbon, trail, globe: `colors` and `fx` drive an effect.
   */
  style: { model?: string; colors?: string[]; fx?: string };
}

export type Grant =
  | { type: 'item'; id: ItemId; qty: number }
  | { type: 'buttons'; amount: number }
  | { type: 'thread'; amount: number }
  | { type: 'light'; amount: number }
  | { type: 'xp'; amount: number }
  | { type: 'cosmetic'; id: CosmeticId }
  /** A creature that joins directly (starter, stage gift). */
  | { type: 'creature'; speciesId: SpeciesId }
  /** A creature that waits for the player: an encounter without Light cost, for as long as it takes. */
  | { type: 'meet'; speciesId: SpeciesId }
  /** A seed whose content is always shown before it is bought or planted. */
  | { type: 'seed'; speciesId: SpeciesId; meters: number }
  | { type: 'pot' }
  | { type: 'pass'; days: number };

export type Price =
  /** Earned by playing. Can never be bought. */
  | { currency: 'buttons'; amount: number }
  /**
   * Real money, always shown as a real price. Only reachable from the parent area,
   * bought by a verified grown-up. There is no purchasable virtual currency.
   */
  | { currency: 'real'; cents: number };

export interface OfferDef {
  id: OfferId;
  /** 'family' is the parent store (real money); all other sections cost buttons. */
  section: 'supplies' | 'seeds' | 'wardrobe' | 'family';
  name: string;
  description: string;
  icon: string;
  price: Price;
  grants: Grant[];
  /** Max purchases per local day. */
  dailyCap?: number;
  /** Max purchases ever. */
  lifetimeCap?: number;
  /** Only visible while this event is running. */
  eventId?: EventId;
  /** Keeper level from which it can be bought. Before that a shop shows it asleep. */
  minLevel?: number;
  /**
   * Replaces walking to some degree (light, rides). Always needs a dailyCap.
   * Real-money shortcuts are only listed while the live flag 'sellShortcuts' is on.
   */
  shortcut?: boolean;
}

// ---------------------------------------------------------------- objectives, quests, realms

export type Objective =
  | { kind: 'walk'; meters: number }
  | {
      kind: 'purify';
      count: number;
      element?: ElementId;
      mood?: MoodId;
      /** Minimum rarity. */
      rarity?: Rarity;
      /** Minimum ring. */
      ring?: Ring;
      realm?: RealmId;
      speciesId?: SpeciesId;
      eventId?: EventId;
    }
  /** New album pages. */
  | { kind: 'discover'; count: number; realm?: RealmId }
  | { kind: 'softspot'; count: number }
  /** Ribbons drawn, optionally of one shape. Never depends on accuracy or speed. */
  | { kind: 'ribbon'; count: number; seal?: SealId }
  /** Feelings named right on the first try. */
  | { kind: 'feeling'; count: number; mood?: MoodId }
  | { kind: 'well'; count: number }
  | { kind: 'feed'; count: number }
  | { kind: 'hearts'; count: number }
  | { kind: 'levelup'; count: number }
  | { kind: 'glowup'; count: number }
  | { kind: 'hatch'; count: number }
  | { kind: 'match'; count: number }
  /** Two-person actions: handshake, talk prompt, duet ribbon, family cheer-off, Glow-Up together. */
  | { kind: 'together'; count: number };

/** Speaking characters that are not creatures. */
export const CHARACTERS = ['wick', 'nana', 'hurry', 'rushling', 'narrator'] as const;

export interface StoryBeat {
  /** One of CHARACTERS or a species id. */
  speaker: string;
  face?: 'happy' | 'worried' | 'laughing' | 'sad' | 'surprised' | 'proud' | 'grumpy' | 'calm';
  text: string;
}

export interface FoeDef {
  /** Creature that is misted by Count Hurry, or one of his helpers. */
  speciesId: SpeciesId;
  level: number;
  /** Multiplies its hearts, and makes it a little brighter. Guardians use 1.5 to 2.5. */
  toughness?: number;
}

export interface MatchDef {
  id: string;
  name: string;
  foes: FoeDef[];
  /** Guardian fights end in a purify encounter with the last foe. */
  guardian?: boolean;
}

export type StageKind = 'walk' | 'purify' | 'well' | 'care' | 'album' | 'together' | 'match' | 'guardian';

export interface StageDef {
  id: StageId;
  title: string;
  kind: StageKind;
  /** All must be met to clear the stage (first star). */
  goals: Objective[];
  /** Up to two extra goals; each one adds a star. */
  bonus?: Objective[];
  match?: MatchDef;
  /** Shown before the stage starts. */
  intro?: StoryBeat[];
  /** Shown when it is cleared. */
  outro?: StoryBeat[];
  rewards: Grant[];
  bonusRewards?: Grant[];
}

export type RealmRuleId =
  | 'none'
  /** Water level changes every hour and favours different creatures. */
  | 'tide'
  /** Stronger spawns after sunset. */
  | 'moonlight'
  /** Creatures repeat: the last element you purified is more common for a while. */
  | 'echo'
  /** Snowfall hides creatures until you are close. */
  | 'snowfall'
  /** Wind moves creatures a few metres every window. */
  | 'windy'
  /** Lucky hour: twice as many sparkling creatures. */
  | 'carnival';

/** What the ground of a globe is made of, seen from above, and how many colours it needs. `pattern.ts` in packages/globe draws them. */
export const GROUND_PATTERNS = {
  quilt: 4,
  mown: 2,
  sand: 3,
  check: 3,
  tent: 2,
  boards: 4,
  drifts: 3,
  page: 1,
} as const;
export type GroundPattern = keyof typeof GROUND_PATTERNS;

export interface RealmTheme {
  sky: [top: string, bottom: string];
  ground: string;
  groundAlt: string;
  /** The ground of the streets and of the meadow. Its colours belong together and differ in lightness. Without it: two kinds of felt. */
  floor?: { pattern: GroundPattern; colours: string[] };
  path: string;
  water: string;
  accent: string;
  fog: string;
  /** Falling/ambient particles inside the dome. */
  particles: 'petals' | 'snow' | 'fireflies' | 'bubbles' | 'crumbs' | 'confetti' | 'dust' | 'stars' | 'leaves' | 'rain';
  music: string;
}

export interface RealmDef {
  id: RealmId;
  order: number;
  name: string;
  tagline: string;
  description: string;
  theme: RealmTheme;
  elements: ElementId[];
  rule: RealmRuleId;
  /** Previous realm whose guardian must be cleared. */
  unlockAfter?: RealmId;
  guardian: SpeciesId;
  /** Name shown for the item stops in this realm. */
  wellName: string;
  intro: StoryBeat[];
  outro: StoryBeat[];
  stages: StageDef[];
  /** Decoration scattered on the map. */
  props: PropSpec[];
}

export interface QuestDef {
  id: QuestId;
  title: string;
  text: string;
  objective: Objective;
  rewards: Grant[];
  /** The board for the next walk has one of each of the first four. Family quests come one after the other, in this order. */
  tier: 'walk' | 'purify' | 'care' | 'together' | 'family' | 'event';
  /** Place on the festival's path. All of them count at the same time; the last one leads to the festival legend. */
  order?: number;
  eventId?: EventId;
}

export interface EventDef {
  id: EventId;
  name: string;
  tagline: string;
  description: string;
  /** Yearly window in local dates, inclusive. May wrap around new year. */
  window: { start: string; end: string } | { from: string; to: string };
  theme: Partial<RealmTheme> & { icon: string };
  species: SpeciesId[];
  /** Share of wild spawns that belong to the event, 0-0.6. */
  spawnShare: number;
  quests: QuestDef[];
  /** Multipliers while it runs. */
  bonus?: Partial<Record<BoostStat | 'buttons', number>>;
}

/** Possible content of a wild seed, always shown to the player as a list. */
export interface SeedPool {
  id: string;
  name: string;
  species: SpeciesId[];
}

// ---------------------------------------------------------------- live operations

export interface Announcement {
  id: string;
  title: string;
  body: string;
  from: number;
  to: number;
}

/** The versions of our app in one store. Everybody can read them. */
export interface AppVersions {
  /** Is really there, for everybody. */
  newest: string;
  /** Older ones play on without our server, see apps/mobile/src/state/game/age.ts. */
  oldest: string;
}

/** Changes made from the admin console. Merged over the shipped content by createContent(). */
export interface LiveConfig {
  version: number;
  multipliers: { light: number; buttons: number; xp: number; spawn: number };
  /** Added, or replacing a shipped event with the same id. */
  events: EventDef[];
  disabledEvents: EventId[];
  disabledSpecies: SpeciesId[];
  offers: OfferDef[];
  hiddenOffers: OfferId[];
  announcements: Announcement[];
  /** Empty until the first version is in a store. */
  apps: Partial<Record<DevicePlatform, AppVersions>>;
  flags: Record<string, boolean>;
}

export const DEFAULT_LIVE: LiveConfig = {
  version: 0,
  multipliers: { light: 1, buttons: 1, xp: 1, spawn: 1 },
  events: [],
  disabledEvents: [],
  disabledSpecies: [],
  offers: [],
  hiddenOffers: [],
  announcements: [],
  apps: {},
  flags: {},
};

/** Authored data as shipped. */
export interface RawContent {
  species: Species[];
  realms: RealmDef[];
  items: ItemDef[];
  cosmetics: CosmeticDef[];
  offers: OfferDef[];
  events: EventDef[];
  quests: QuestDef[];
  seedPools: SeedPool[];
  /** First friends to choose from. */
  starters: SpeciesId[];
}

/** Indexed content with live changes applied. Immutable. */
export interface GameContent extends RawContent {
  live: LiveConfig;
  speciesById: ReadonlyMap<SpeciesId, Species>;
  realmById: ReadonlyMap<RealmId, RealmDef>;
  itemById: ReadonlyMap<ItemId, ItemDef>;
  cosmeticById: ReadonlyMap<CosmeticId, CosmeticDef>;
  offerById: ReadonlyMap<OfferId, OfferDef>;
  /** Hidden offers too: what was paid is always delivered, even when the offer disappeared in the meantime. */
  allOffersById: ReadonlyMap<OfferId, OfferDef>;
  eventById: ReadonlyMap<EventId, EventDef>;
  questById: ReadonlyMap<QuestId, QuestDef>;
  /** Wild creatures per realm id (guardians and gift-only creatures excluded). */
  wildByRealm: ReadonlyMap<RealmId, Species[]>;
  /** Whole evolution family by its line id, ordered by stage. */
  lines: ReadonlyMap<SpeciesId, Species[]>;
}
