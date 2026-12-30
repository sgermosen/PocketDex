/** Creating, migrating and levelling a player. */

import { BALANCE, KID_BANDS } from './balance.ts';
import type { GameContent, RealmDef } from './content-types.ts';
import type { AgeBand, ElementId, RealmId } from './ids.ts';
import { AGE_BANDS, ELEMENTS } from './ids.ts';
import { DEFAULT_AVATAR, drawable, dressedAs } from './look.ts';
import { isNickname, nickname } from './nicknames.ts';
import { isKnownGoal } from './objectives.ts';
import { hash32 } from './rng.ts';
import type {
  DayCounters,
  PlayerState,
  Profile,
  QuestState,
  RealmProgress,
  SafetySettings,
  StageProgress,
} from './state.ts';
import { SCHEMA_VERSION } from './state.ts';
import { DAY } from './time.ts';

/** Keeper XP needed to go from `level` to `level + 1`. */
export const xpToNext = (level: number): number => BALANCE.xp.forLevel(level);

export const hasPass = ({ passDays, day }: PlayerState): boolean => passDays > 0 || day.pass;

export function lightCap(state: PlayerState): number {
  const l = BALANCE.light;
  return l.cap + Math.floor(state.level / 5) * l.capPer5Levels + (hasPass(state) ? l.passCapBonus : 0);
}

/**
 * Age-appropriate starting rules. Every child starts without GPS, with quiet hours and with purchases and friends' trades
 * off. A grown-up may look into the globe at any time of day: equal start and end mean "no quiet hours".
 */
export function defaultSafety(ageBand: AgeBand): SafetySettings {
  const kid = KID_BANDS.includes(ageBand);
  const L = BALANCE.limits;
  return {
    radiusM: ageBand === 'little' ? 400 : BALANCE.reach.defaultGlobeM,
    quietFrom: kid ? L.quietFrom : 0,
    quietTo: kid ? L.quietTo : 0,
    dailyMinutes: kid ? L.defaultDailyMinutes : 0,
    outingMinutes: L.defaultOutingMinutes,
    modes: { steps: true, stroll: true, gps: false },
    // most children under ten need a grown-up in the street
    requireHandshake: ageBand === 'little' || ageBand === 'kid',
    gentle: false,
    purchases: 'off',
    monthlyCapCents: L.monthlyCapCents,
    trading: kid ? 'family' : 'approved',
  };
}

/** Keeps settings inside the product rules, whatever a client sends. */
export function clampSafety(s: SafetySettings): SafetySettings {
  const clamp = (v: number, lo: number, hi: number): number =>
    Math.min(hi, Math.max(lo, Math.round(Number.isFinite(v) ? v : lo)));
  const L = BALANCE.limits;
  return {
    radiusM: clamp(s.radiusM, BALANCE.reach.minGlobeM, BALANCE.reach.maxGlobeM),
    quietFrom: clamp(s.quietFrom, 0, 1439),
    quietTo: clamp(s.quietTo, 0, 1439),
    dailyMinutes: s.dailyMinutes === 0 ? 0 : clamp(s.dailyMinutes, 15, 240),
    outingMinutes: clamp(s.outingMinutes, 15, 60),
    modes: { gps: !!s.modes.gps, steps: !!s.modes.steps, stroll: !!s.modes.stroll },
    requireHandshake: !!s.requireHandshake,
    gentle: !!s.gentle,
    purchases: s.purchases === 'on' ? 'on' : 'off',
    monthlyCapCents: clamp(s.monthlyCapCents, 0, L.monthlyCeilingCents),
    trading: s.trading === 'approved' || s.trading === 'off' ? s.trading : 'family',
  };
}

export const newDay = (dayKeyValue: string): DayCounters => ({
  dayKey: dayKeyValue,
  meters: 0,
  activeMs: 0,
  purified: 0,
  strollPurified: 0,
  talks: 0,
  outings: 0,
  pass: false,
  uses: {},
});

export const newRealmProgress = (unlocked: boolean): RealmProgress => ({
  unlocked,
  stage: 0,
  stages: {},
  cleared: false,
  introSeen: false,
});

export const newStageProgress = (goals: number, bonus: number): StageProgress => ({
  goals: Array<number>(goals).fill(0),
  bonus: Array<number>(bonus).fill(0),
  cleared: false,
  stars: 0,
  bonusClaimed: false,
});

export const firstRealm = (content: GameContent): RealmDef => {
  const realm = [...content.realms].sort((a, b) => a.order - b.order)[0];
  if (!realm) throw new Error('Content has no realms');
  return realm;
};

export const HELPERS = ['little', 'classic', 'explorer'] as const;
export const helperFor = (ageBand: AgeBand): Profile['helper'] =>
  ageBand === 'little' ? 'little' : ageBand === 'kid' ? 'classic' : 'explorer';

export const isLocale = (text: unknown): text is string =>
  typeof text === 'string' && /^[a-z]{2}(-[A-Z]{2})?$/.test(text);

/**
 * Profile fields that a grown-up fills in; everything else has a default. Whatever is not on offer is left out:
 * the nickname and the figure are seen by other families.
 */
export function newProfile(patch: Partial<Profile> = {}, seed = 0): Profile {
  const ageBand = AGE_BANDS.includes(patch.ageBand!) ? patch.ageBand! : 'kid';
  const wanted = Object.entries({ ...patch.avatar }).filter(([part, v]) => dressedAs(DEFAULT_AVATAR, { [part]: v }));
  return {
    nickname: isNickname(patch.nickname) ? patch.nickname : nickname(seed),
    avatar: { ...DEFAULT_AVATAR, ...dressedAs(DEFAULT_AVATAR, Object.fromEntries(wanted)) },
    locale: isLocale(patch.locale) ? patch.locale : 'en',
    helper: HELPERS.includes(patch.helper!) ? patch.helper! : helperFor(ageBand),
    ageBand,
  };
}

export interface NewPlayer {
  id: string;
  now: number;
  profile?: Partial<Profile>;
  /** true on a device without an account. */
  guest?: boolean;
}

/** A fresh player. The first 'tick' fills in the day, quests and seeds. */
export function newPlayer(content: GameContent, spec: NewPlayer): PlayerState {
  const profile = newProfile(spec.profile, hash32(spec.id, 'nickname'));
  const first = firstRealm(content);
  const realms: Record<RealmId, RealmProgress> = {};
  for (const r of content.realms) realms[r.id] = newRealmProgress(r.id === first.id);
  const charms = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<ElementId, number>;
  return {
    schema: SCHEMA_VERSION,
    id: spec.id,
    guest: spec.guest ?? false,
    seeds: {},
    flavour: hash32(spec.id, 'flavour') % 64,
    createdAt: spec.now,
    updatedAt: spec.now,
    rng: 1,
    seq: 0,
    nextUid: 1,
    profile,
    xp: 0,
    level: 1,
    wallet: { ...BALANCE.start },
    light: { current: BALANCE.light.start, carryMeters: 0 },
    bag: {},
    wardrobe: { owned: content.cosmetics.filter((c) => c.source === 'starter').map((c) => c.id), equipped: {} },
    creatures: {},
    team: [],
    buddy: null,
    album: {},
    charms,
    realm: first.id,
    realms,
    quests: { walk: [], page: 0, stitches: 0, family: [], familyNumber: 0, familyWeek: '', weekKey: '', events: {} },
    walkGoal: { meters: 0, reached: 0 },
    pots: Array.from({ length: BALANCE.garden.startPots }, (_, i) => ({ id: i + 1, seed: null })),
    seedBox: [],
    encounter: null,
    trails: [],
    personal: [],
    nextWalkBy: BALANCE.spawn.firstWalkByM,
    nextWell: BALANCE.well.firstWalkWellM,
    walkWell: null,
    chime: null,
    boosts: [],
    passDays: 0,
    day: newDay(''),
    claims: {},
    safety: defaultSafety(profile.ageBand),
    outing: null,
    trail: { outings: 0, weekKey: '', thisWeek: 0, lastDay: '' },
    flags: {},
    finder: null,
    stats: {
      meters: 0,
      gpsMeters: 0,
      stepMeters: 0,
      strollMeters: 0,
      purified: 0,
      slipped: 0,
      softSpots: 0,
      ribbons: 0,
      duets: 0,
      feelingsAsked: 0,
      feelingsRight: 0,
      wells: 0,
      hatched: 0,
      glowUps: 0,
      matchesWon: 0,
      together: 0,
      trades: 0,
      gifts: 0,
      outings: 0,
    },
  };
}

/** Hermes has no structuredClone; the state is plain JSON by design. */
const copyOf = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Groups whose fields all have to exist, unlike lists and look-ups that may be empty. */
const GROUPS = [
  'wallet',
  'light',
  'day',
  'trail',
  'stats',
  'safety',
  'quests',
  'wardrobe',
  'charms',
  'profile',
] as const;

/** Before schema 2 a pass ended at a moment. What was left of it when the family played last is theirs, rounded up. */
function daysOfOldPass({ passUntil, updatedAt }: Plain): number {
  return typeof passUntil === 'number' ? Math.max(0, Math.ceil((passUntil - Number(updatedAt)) / DAY)) || 0 : 0;
}

/**
 * Brings an older save to the current schema: adds what is new since then, globes included, and forgets creatures
 * on the map that do not exist any more. Never removes anything a player owns.
 */
export function migrate(state: PlayerState, content: GameContent): PlayerState {
  const old = copyOf(state);
  const { ageBand } = newProfile(old.profile);
  const blank = newPlayer(content, { id: old.id, now: old.createdAt, guest: !!old.guest, profile: { ageBand } });
  const next: PlayerState = { ...blank, ...old, schema: SCHEMA_VERSION };
  for (const group of GROUPS) {
    Object.assign(next, { [group]: { ...(blank[group] as object), ...(isPlain(old[group]) ? old[group] : {}) } });
  }

  if (old.passDays === undefined) next.passDays = daysOfOldPass(old as unknown as Plain);
  delete (next as unknown as Plain)['passUntil'];

  const cleared = new Set(
    Object.entries(next.realms)
      .filter(([, p]) => p.cleared)
      .map(([id]) => id),
  );
  const first = firstRealm(content);
  for (const r of content.realms) {
    next.realms[r.id] ??= newRealmProgress(false);
    if (r.id === first.id || (r.unlockAfter && cleared.has(r.unlockAfter))) next.realms[r.id]!.unlocked = true;
  }
  if (!content.realmById.has(next.realm)) next.realm = first.id;

  for (const pot of next.pots) if (pot.seed && !content.speciesById.has(pot.seed.speciesId)) pot.seed = null;
  return withoutStrangers(next, content);
}

/**
 * Leaves out whoever waits on the map, follows a trail, lies in the seed box or stands in front of the player and is not known here, tasks
 * that nobody can do yet and colours that were mixed later: there are neither words nor pictures for them. An app that is older than the
 * server does that with every answer. The server keeps them all.
 */
export function withoutStrangers(state: PlayerState, content: GameContent): PlayerState {
  const exists = (x: { speciesId: string }): boolean => content.speciesById.has(x.speciesId);
  const doable = (board: QuestState[]): QuestState[] => board.filter(({ objective }) => isKnownGoal(objective));
  const { encounter, quests, profile } = state;
  return {
    ...state,
    profile: { ...profile, avatar: drawable(profile.avatar) },
    encounter: encounter && exists(encounter) ? encounter : null,
    personal: state.personal.filter(exists),
    trails: state.trails.filter(exists),
    seedBox: state.seedBox.filter(exists),
    quests: {
      ...quests,
      walk: doable(quests.walk),
      family: doable(quests.family),
      events: Object.fromEntries(Object.entries(quests.events).map(([run, board]) => [run, doable(board)])),
    },
  };
}
