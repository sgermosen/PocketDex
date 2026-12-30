/** Everything that is saved for one player. Plain JSON, versioned, never contains coordinates. */

import type { BoostStat, Objective } from './content-types.ts';
import type {
  AgeBand,
  CosmeticId,
  CosmeticSlot,
  ElementId,
  EventId,
  ItemId,
  MoodId,
  QuestId,
  RealmId,
  Ring,
  SpeciesId,
  StageId,
  WalkMode,
} from './ids.ts';
import type { AvatarLook } from './look.ts';

export const SCHEMA_VERSION = 2;

export type SpawnKind =
  /** World spawn, the same for everyone nearby. */
  | 'wild'
  /** Personal spawn earned by walking. */
  | 'walkby'
  /** A creature that slipped away and can be found again by walking. */
  | 'trail'
  /** Called with a chime, a cloud ride or a memory lantern. */
  | 'called'
  /** Given by a stage or a guardian victory. */
  | 'stage';

export type SizeClass = 'tiny' | 'normal' | 'big';

/** One creature owned by the player. */
export interface Creature {
  uid: string;
  speciesId: SpeciesId;
  level: number;
  /** Friendship points; heartsOf() turns them into 0-5 hearts. */
  love: number;
  /** Rare shimmering colour variant. Purely cosmetic. */
  prismatic: boolean;
  size: SizeClass;
  nickname?: string;
  favourite?: boolean;
  metAt: number;
  metRealm: RealmId;
  origin: SpawnKind | 'seed' | 'trade' | 'gift' | 'starter';
  /** Metres walked while it was the buddy. */
  buddyMeters: number;
  /** Metres walked with it as buddy since its last glow-up. */
  sinceGlowUp: number;
  /** Can never be traded: starters, guest progress, store gifts. */
  bound?: boolean;
  /** Local day of the last treat that gave love, and how many that day. */
  fedDay?: string;
  fedCount?: number;
}

/** What another family sees of a creature that is offered for a trade: no invented name, no times, no metres. */
export type OfferedCreature = Pick<Creature, 'uid' | 'speciesId' | 'level' | 'prismatic' | 'size' | 'metRealm'>;

export interface AlbumEntry {
  seen: number;
  purified: number;
  prismatic: number;
  firstAt?: number;
  /** The family answered its conversation prompt. */
  talked?: boolean;
}

/** feel -> soothe (1-4 rounds) -> ribbon. */
export type EncounterPhase = 'feel' | 'soothe' | 'ribbon';

/** The running purify encounter. */
export interface Encounter {
  id: string;
  speciesId: SpeciesId;
  kind: SpawnKind;
  ring: Ring;
  prismatic: boolean;
  size: SizeClass;
  /** Mist left. At 0 the seal can be drawn and the creature is always purified. */
  mist: number;
  mistMax: number;
  round: number;
  rounds: number;
  phase: EncounterPhase;
  /** Feelings to choose from in "How does it feel?". Contains the right one. */
  feelings: MoodId[];
  /** null = not answered yet, right = first try, helped = found after a hint. */
  feeling: null | 'right' | 'helped';
  /** Charms offered this round. Always contains at least one soft spot. */
  charms: ElementId[];
  /** Best results so far, used for rewards. */
  softHits: number;
  bestScore: number;
  startedAt: number;
  /** Set for guardian encounters and stage gifts. */
  stageId?: StageId;
  /** Came to the door. It counts for its ring, but joins as small as somebody from around the corner. */
  atHome?: true;
  /** Was waiting in the save of a guest, which nobody has checked: it can never be traded. */
  bound?: true;
  mode: WalkMode;
}

export interface Trail {
  id: string;
  speciesId: SpeciesId;
  prismatic: boolean;
  size: SizeClass;
  ring: Ring;
  /** Metres left to walk until it shows up again. */
  metersLeft: number;
  /** Mist it still had, as a share 0-1. */
  mistShare: number;
  /** Years away: resting costs nothing. At the end of its trail it waits until there is room next to the player. */
  expiresAt: number;
  /** Was on its way in the save of a guest, which nobody has checked: it can never be traded. */
  bound?: true;
}

/** A personal spawn waiting near the player. Position is decided on the device. */
export interface PersonalSpawn {
  id: string;
  speciesId: SpeciesId;
  kind: SpawnKind;
  /** Guardian or gift of this stage. */
  stageId?: StageId;
  ring: Ring;
  prismatic: boolean;
  size: SizeClass;
  /** Seed for the client to place it 12-28 m around the player. */
  placeSeed: number;
  bornAt: number;
  expiresAt: number;
  mistShare?: number;
  /** Came by Cloud Ride or Memory Lantern. Counts among the few of a day that can be met without walking. */
  atHome?: true;
  /** Was waiting in the save of a guest, which nobody has checked: it can never be traded. */
  bound?: true;
}

export interface Pot {
  id: number;
  seed: null | {
    /** Decided when planted; hidden seeds list their possible species in the UI. */
    speciesId: SpeciesId;
    pool: SpeciesId[];
    meters: number;
    walked: number;
    plantedAt: number;
    bound?: boolean;
  };
}

/** A seed with known content (shop, stage and event seeds). Mystery seeds are bag items. */
export interface NamedSeed {
  id: string;
  speciesId: SpeciesId;
  meters: number;
  /** From the family store: the creature inside cannot be traded. */
  bound?: boolean;
}

/**
 * Boosts, chimes and the looking glass run until `until`. What is left at the campfire rests in `left` (milliseconds)
 * and goes on with the next outing, so that going home never wastes anything.
 */
interface Lasting {
  until: number;
  left?: number;
}

export interface Boost extends Lasting {
  stat: BoostStat;
  multiplier: number;
}

export interface Chime extends Lasting {
  everyMeters: number;
  metersToNext: number;
  element?: ElementId;
}

/** Looking glass: creatures are visible from farther away. */
export interface Finder extends Lasting {
  radiusM: number;
}

export interface QuestState {
  id: QuestId;
  /** Copied from the template so that later edits do not change running quests. */
  objective: Objective;
  progress: number;
  /** Progress of the other family members, sent by the server. Only for the family quest, whose goal is the same for all. */
  others?: number;
  claimed: boolean;
  /** Was begun in the save of a guest, which nobody has checked: whoever comes for it can never be traded. */
  bound?: true;
}

/** Nothing here is tied to a day. Whoever stays away for a month finds everything as it was. */
export interface QuestBoard {
  /** For the next walk: three that everybody can do alone and one for two. Each of them waits until it is done. */
  walk: QuestState[];
  /** How often fresh quests were put up. Decides which ones come. */
  page: number;
  /** Stitches on the button card. Every third quest of one's own fills it and pays the bonus. */
  stitches: number;
  /** The quest of the whole family, the same for every member. It waits too. */
  family: QuestState[];
  /** Which of the family quests it is, counted from 0. */
  familyNumber: number;
  /** The week in which it was put up. The next one comes in a later week, once this one is done. */
  familyWeek: string;
  weekKey: string;
  events: Record<EventId, QuestState[]>;
}

/** The way to the next walking goal. Three goals are one round, then a new round begins. Midnight changes nothing. */
export interface WalkGoal {
  meters: number;
  reached: number;
}

export interface StageProgress {
  /** Parallel to stage.goals. */
  goals: number[];
  /** Parallel to stage.bonus. */
  bonus: number[];
  cleared: boolean;
  stars: 0 | 1 | 2 | 3;
  bonusClaimed: boolean;
}

export interface RealmProgress {
  unlocked: boolean;
  /** Index of the first stage that is not cleared. Equal to stages.length when finished. */
  stage: number;
  stages: Record<StageId, StageProgress>;
  cleared: boolean;
  clearedAt?: number;
  introSeen: boolean;
}

export interface SafetySettings {
  /** Globe radius in metres chosen by the grown-up, 200-2000. */
  radiusM: number;
  /** Minutes of the local day between which outdoor play sleeps. */
  quietFrom: number;
  quietTo: number;
  /** Active play minutes per local day. 0 = no limit. */
  dailyMinutes: number;
  /** Daylight of one outing in minutes, 15-60. */
  outingMinutes: number;
  modes: Record<WalkMode, boolean>;
  /** Every adventure starts with the two-person handshake. */
  requireHandshake: boolean;
  /** For children who cannot walk much: the joystick counts fully, with its own daily cap. */
  gentle: boolean;
  /** Real-money purchases for this family. Off until a grown-up turns them on. */
  purchases: 'off' | 'on';
  monthlyCapCents: number;
  trading: 'family' | 'approved' | 'off';
}

export interface DayCounters {
  dayKey: string;
  meters: number;
  activeMs: number;
  purified: number;
  /** New faces met without walking: with the joystick, by Cloud Ride or by Memory Lantern. */
  strollPurified: number;
  talks: number;
  outings: number;
  /** A walk of today has used up a day of the Keeper Pass. The pass is there until the day ends, also when that was its last one. */
  pass: boolean;
  /** Uses of capped items, offers and rewards today. */
  uses: Record<string, number>;
}

/**
 * An outing is one trip with a beginning (plan + handshake) and an end (campfire).
 * The globe has its own daylight: when it sets, creatures go to sleep and nothing is lost.
 */
export interface Outing {
  startedAt: number;
  /** Active milliseconds so far; pauses while the app is in the background without walking. */
  activeMs: number;
  /** Active milliseconds until sunset. */
  daylightMs: number;
  /** The grown-up already added extra daylight once. */
  extended: boolean;
  together: boolean;
  meters: number;
  purified: SpeciesId[];
  newPages: number;
  wells: number;
  talks: number;
  /** Set when daylight is over; only home activities until the next outing. */
  sunset: boolean;
  /** Last command while it was running. An outing that nobody ended ends by itself after some hours. */
  seenAt?: number;
  /** So much the clock of the phone was ahead at that moment. Missing = it was right. See Engine.seen. */
  aheadBy?: number;
}

/** Family Trail: counts outings, never drops, never punishes a pause. */
export interface FamilyTrail {
  outings: number;
  weekKey: string;
  thisWeek: number;
  lastDay: string;
}

export interface LifetimeStats {
  meters: number;
  gpsMeters: number;
  stepMeters: number;
  strollMeters: number;
  purified: number;
  slipped: number;
  softSpots: number;
  ribbons: number;
  duets: number;
  feelingsAsked: number;
  feelingsRight: number;
  wells: number;
  hatched: number;
  glowUps: number;
  matchesWon: number;
  together: number;
  trades: number;
  gifts: number;
  outings: number;
}

export interface Profile {
  nickname: string;
  ageBand: AgeBand;
  avatar: AvatarLook;
  locale: string;
  /** little = bigger hints, softer timing. explorer = five charms instead of three, fewer hints. */
  helper: 'little' | 'classic' | 'explorer';
}

export interface PlayerState {
  schema: number;
  id: string;
  /**
   * true while this device plays without a family account. A guest creates its own seeds, and everything
   * it owns becomes `bound` when it is imported into an account.
   */
  guest: boolean;
  /** Seed per local day. Decides every wild creature of that day together with slot, window and ring. */
  seeds: Record<string, number>;
  createdAt: number;
  updatedAt: number;
  /** Counter mixed into every random draw. Makes command replays deterministic. */
  rng: number;
  /** Commands applied so far. */
  seq: number;
  profile: Profile;
  xp: number;
  level: number;
  wallet: { buttons: number; thread: number };
  light: { current: number; carryMeters: number };
  bag: Record<ItemId, number>;
  wardrobe: { owned: CosmeticId[]; equipped: Partial<Record<CosmeticSlot, CosmeticId>> };
  creatures: Record<string, Creature>;
  /** Up to three uids, in battle order. */
  team: string[];
  buddy: string | null;
  album: Record<SpeciesId, AlbumEntry>;
  /** Mastery points per charm. */
  charms: Record<ElementId, number>;
  /** The globe that is placed right now. */
  realm: RealmId;
  realms: Record<RealmId, RealmProgress>;
  quests: QuestBoard;
  walkGoal: WalkGoal;
  pots: Pot[];
  seedBox: NamedSeed[];
  encounter: Encounter | null;
  trails: Trail[];
  personal: PersonalSpawn[];
  /** Metres until the next walk-by creature and the next walk-by well. */
  nextWalkBy: number;
  nextWell: number;
  walkWell: null | { id: string; placeSeed: number; bornAt: number; expiresAt: number };
  chime: Chime | null;
  boosts: Boost[];
  /** Days of the Keeper Pass that are left. A day with a walk uses one up, a day at home none. */
  passDays: number;
  day: DayCounters;
  /** Spawns ('s:slot:window') and wells ('w:slot') already used -> expiry time. */
  claims: Record<string, number>;
  safety: SafetySettings;
  /** The outing that is running, if any. */
  outing: Outing | null;
  trail: FamilyTrail;
  /** Tutorial steps, seen dialogs and other one-off markers. */
  flags: Record<string, number>;
  /** Neighbourhood flavour 0-63: which species are more common here. Says nothing about the place. */
  flavour: number;
  finder: Finder | null;
  /** Last element purified. */
  lastElement?: ElementId;
  /** For the "echo" realm rule: last element purified in each of the latest spawn windows. See echoIn(). */
  echoes?: Array<{ window: number; element: ElementId }>;
  /** Counter for creature ids. */
  nextUid: number;
  stats: LifetimeStats;
}
