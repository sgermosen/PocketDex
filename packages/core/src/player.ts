/** Creating, migrating and levelling a player. */
import type { AgeBand, ElementId, RealmId } from './ids.ts';
import type { GameContent, RealmDef } from './content-types.ts';
import type { DayCounters, PlayerState, Profile, RealmProgress, SafetySettings, StageProgress } from './state.ts';
import { ELEMENTS } from './ids.ts';
import { DEFAULT_AVATAR } from './look.ts';
import { SCHEMA_VERSION } from './state.ts';
import { BALANCE, KID_BANDS } from './balance.ts';
import { hash32 } from './rng.ts';

/** Keeper XP needed to go from `level` to `level + 1`. */
export const xpToNext = (level: number): number => BALANCE.xp.forLevel(level);

export const hasPass = (state: PlayerState, now: number): boolean => state.passUntil > now;

export function lightCap(state: PlayerState, now: number): number {
  const l = BALANCE.light;
  return l.cap + Math.floor(state.level / 5) * l.capPer5Levels + (hasPass(state, now) ? l.passCapBonus : 0);
}

/** Age-appropriate starting rules. Every child starts without GPS and with purchases and friends' trades off. */
export function defaultSafety(ageBand: AgeBand): SafetySettings {
  const kid = KID_BANDS.includes(ageBand);
  const L = BALANCE.limits;
  return {
    radiusM: ageBand === 'little' ? 400 : BALANCE.reach.defaultGlobeM,
    quietFrom: L.quietFrom,
    quietTo: L.quietTo,
    dailyMinutes: kid ? L.defaultDailyMinutes : 0,
    outingMinutes: L.defaultOutingMinutes,
    modes: { steps: true, stroll: true, gps: false },
    requireHandshake: ageBand === 'little',
    gentle: false,
    purchases: 'off',
    monthlyCapCents: L.monthlyCapCents,
    trading: kid ? 'family' : 'approved',
  };
}

/** Keeps settings inside the product rules, whatever a client sends. */
export function clampSafety(s: SafetySettings): SafetySettings {
  const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(v) ? v : lo)));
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
  uses: {},
  goalsReached: 0,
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

/** Profile fields that a grown-up fills in; everything else has a default. */
export function newProfile(patch: Partial<Profile> = {}): Profile {
  const ageBand = patch.ageBand ?? 'kid';
  return {
    nickname: 'Little Lantern',
    avatar: DEFAULT_AVATAR,
    locale: 'en',
    helper: ageBand === 'little' ? 'little' : ageBand === 'kid' ? 'classic' : 'explorer',
    ...patch,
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
  const profile = newProfile(spec.profile);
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
    wallet: { buttons: 50, thread: 40 },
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
    quests: { dayKey: '', daily: [], dailyBonusClaimed: false, weekKey: '', weekly: [], events: {} },
    pots: Array.from({ length: BALANCE.garden.startPots }, (_, i) => ({ id: i + 1, seed: null })),
    seedBox: [],
    encounter: null,
    trails: [],
    personal: [],
    nextWalkBy: 60,
    nextWell: 220,
    walkWell: null,
    chime: null,
    boosts: [],
    passUntil: 0,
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

/**
 * Brings an older save to the current schema and adds realms that were released since.
 * Never removes anything a player owns.
 */
export function migrate(state: PlayerState, content: GameContent): PlayerState {
  const next = structuredCloneSafe(state);
  next.schema = SCHEMA_VERSION;
  const cleared = new Set(Object.entries(next.realms).filter(([, p]) => p.cleared).map(([id]) => id));
  const first = firstRealm(content);
  for (const r of content.realms) {
    next.realms[r.id] ??= newRealmProgress(false);
    if (r.id === first.id || (r.unlockAfter && cleared.has(r.unlockAfter))) next.realms[r.id]!.unlocked = true;
  }
  if (!content.realmById.has(next.realm)) next.realm = first.id;
  return next;
}

/** Hermes has no structuredClone; the state is plain JSON by design. */
const structuredCloneSafe = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Turns guest progress into account progress. Creatures become `bound`, so invented ones can never be traded.
 */
export function adoptGuest(state: PlayerState, id: string, content: GameContent): PlayerState {
  const next = migrate(state, content);
  next.id = id;
  next.guest = false;
  next.seeds = {};
  next.encounter = null;
  next.personal = [];
  next.trails = [];
  next.outing = null;
  next.passUntil = 0;
  for (const c of Object.values(next.creatures)) c.bound = true;
  return next;
}
