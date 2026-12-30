/** HTTP and WebSocket contracts shared by the server, the native app and the admin console. */

import type { Command, GameErrorCode } from './commands.ts';
import type { Grant, LiveConfig, Objective, Price } from './content-types.ts';
import type { AgeBand, OfferId, Rarity, SpeciesId, StageId } from './ids.ts';
import type { AvatarLook } from './look.ts';
import type { Match, MatchAction, MatchEvent } from './match-types.ts';
import type { OfferedCreature, PlayerState, SafetySettings } from './state.ts';

export const API_VERSION = 'v1';

export interface ApiError {
  error: string;
  message: string;
  /** Seconds to wait, for rate limits. */
  retryAfter?: number;
  /** What the content check found, when 'PUT /admin/api/live' is refused. Same shape as ContentProblem in @game/content. */
  problems?: Array<{ level: 'error' | 'warning'; where: string; message: string }>;
  /**
   * With 'outdated': what a phone needs to go on playing without us, for weeks perhaps. The seeds of the coming days, or nobody would wait on
   * its map any more, and the rules of the grown-up, which count on every phone. Apps read this for as long as they exist: it only ever grows.
   */
  alone?: { seeds?: Record<string, number>; safety?: SafetySettings };
}

/** Values of ApiError.error that a client can react to. A refused game command carries its GameErrorCode instead. */
export const API_ERROR_CODES = [
  // --- the request itself
  /** 400: does not have the expected form. */
  'invalid',
  /** 400: contains something that looks like a position. */
  'privacy',
  /** 413 */
  'tooLarge',
  /** 404 */
  'notFound',
  /** 409: something changed in the meantime, load it again. */
  'conflict',
  /** 429: wait `retryAfter` seconds. */
  'slowDown',
  /** 503: try again in a moment. */
  'busy',
  /** 500: our mistake. The message contains a reference for the log. */
  'internal',
  // --- session and device
  /** 401: log in again. */
  'session',
  /** 401: the clock of the phone is wrong. Take the time from the Date header of this reply and sign again. */
  'clock',
  /** 401 */
  'signature',
  /** 401: this nonce was used before. */
  'replay',
  /** 403: needs a proof of the genuine app on a genuine device. */
  'integrity',
  /** 403: the challenge is unknown, used or too old. Ask for a new one. */
  'challenge',
  /** 403: a solved work challenge is missing or wrong. */
  'work',
  /** 403: paused by the support team. Export and deletion still work. */
  'suspended',
  /** 426: this app is older than the server takes, see LiveConfig.apps. Asking again never helps; everything waits on the phone. */
  'outdated',
  // --- accounts (adult-only routes answer 'parentOnly')
  /** 401: address or password is wrong. */
  'credentials',
  /** 403: the age gate said no. */
  'notAdult',
  /** 409: this address cannot be used for a new account. */
  'emailTaken',
  /** 400: too short or too common. */
  'weakPassword',
  /** 403: the grown-up has to confirm the email address first. */
  'emailUnverified',
  /** 400: the link from the email is wrong, used or too old. */
  'token',
  /** 403: the pairing code or invitation is wrong, used or too old. */
  'code',
  /** 409 */
  'familyFull',
  // --- guest progress
  /** 409: only once per player. */
  'alreadyImported',
  /** 422: this save cannot be from the real game. */
  'importRefused',
  // --- family store
  /** 403: purchases are switched off for this family. */
  'purchasesOff',
  /** 403: would go over the monthly limit. */
  'monthlyCap',
  /** 409: not on sale, already owned or bought often enough. */
  'offerUnavailable',
  /** 422: the store says that this receipt is not valid for this order. */
  'receiptRefused',
  /** 409: this receipt already paid for something else. */
  'receiptUsed',
  /** 503: the store is not reachable or the payment is still pending. Try again after `retryAfter` seconds. */
  'receiptPending',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

// ---------------------------------------------------------------- request signing and device integrity

/**
 * After login every request is signed with a per-session secret and carries a fresh nonce, so a captured
 * request cannot be changed or replayed. Sensitive requests also carry a proof from the operating system
 * that they come from the genuine app on a genuine device.
 *
 * signature = base64url(HMAC-SHA256(secret, canonicalRequest(...)))
 *
 * The session token travels as 'authorization: Bearer <token>', the timestamp is epoch milliseconds as decimal text
 * and the secret is used as it is (UTF-8 text, not decoded).
 */
export const HEADERS = {
  timestamp: 'x-game-timestamp',
  nonce: 'x-game-nonce',
  signature: 'x-game-signature',
  integrity: 'x-game-integrity',
  client: 'x-game-client',
} as const;

/** The exact text that is signed. bodyHash is the lowercase hex SHA-256 of the raw body ('' when empty). */
export const canonicalRequest = (
  method: string,
  pathWithQuery: string,
  timestamp: string,
  nonce: string,
  bodyHash: string,
): string => [method.toUpperCase(), pathWithQuery, timestamp, nonce, bodyHash].join('\n');

/** Largest clock difference that a signed request may have. */
export const SIGNATURE_WINDOW_MS = 5 * 60_000;

export type DevicePlatform = 'ios' | 'android' | 'web';

/**
 * Sent base64url(JSON) in HEADERS.integrity. The proof covers hash = sha256(canonicalRequest). Where the system wants a
 * text, the 32 bytes are written as base64url without padding: this is what @expo/app-integrity gets in
 * generateAssertionAsync(keyId, text) and requestIntegrityCheckAsync(text).
 */
export type IntegrityProof =
  /** iOS App Attest assertion made with a registered key. */
  | { kind: 'appattest'; keyId: string; assertion: string }
  /** Google Play Integrity standard token whose requestHash is the hash above. */
  | { kind: 'playintegrity'; token: string }
  /**
   * mac = base64url(HMAC-SHA256(development key, hash)).
   * Only accepted while the server runs with INTEGRITY_MODE=dev (containers, tests, web harness).
   */
  | { kind: 'dev'; mac: string };

/**
 * Key of the 'dev' proof as long as INTEGRITY_DEV_KEY is not set, so that app, tests and server agree without setup.
 * It protects nothing: the server refuses to start in staging and production while dev proofs are accepted.
 */
export const DEV_INTEGRITY_KEY = 'mirabrilla-development-only';

/** verified = proven by Apple or Google. basic = solved a work challenge only. */
export type DeviceTrust = 'verified' | 'basic';

export interface ChallengeResponse {
  challenge: string;
  /** Leading zero bits that sha256(challenge + ':' + answer) must have. 0 when no work is needed. */
  difficulty: number;
  expiresAt: number;
}
export interface WorkAnswer {
  challenge: string;
  answer: string;
}
export interface AttestDeviceRequest {
  platform: DevicePlatform;
  challenge: string;
  /** iOS App Attest key id and attestation object. */
  keyId?: string;
  attestation?: string;
  /**
   * Android: Play Integrity token with the challenge itself as request hash.
   * Development (INTEGRITY_MODE=dev): base64url(HMAC-SHA256(development key, sha256(challenge))).
   */
  token?: string;
}
export interface AttestDeviceResponse {
  trust: DeviceTrust;
}

// ---------------------------------------------------------------- accounts and family

export type MemberRole = 'adult' | 'kid';

export interface MemberInfo {
  playerId: string;
  role: MemberRole;
  nickname: string;
  ageBand: AgeBand;
  avatar: AvatarLook;
  level: number;
  /** Local day of the last visit, never an exact time or place. */
  lastDay?: string;
  /** Paused by the support team. Only grown-ups are told this about somebody. */
  suspended?: true;
}

export interface FamilyInfo {
  id: string;
  name: string;
  members: MemberInfo[];
}

/** How many of each have room at the table of one family. */
export const FAMILY_CHAIRS = { adult: 4, kid: 8 } as const satisfies Record<MemberRole, number>;

export interface SessionInfo {
  token: string;
  /** Key for request signatures. Sent once, kept in the device's secure storage. */
  secret: string;
  expiresAt: number;
  playerId: string;
  role: MemberRole;
}

/** Characters of a password. Longer is better than complicated. */
export const PASSWORD_LENGTH = { min: 10, max: 128 } as const;

/** Only grown-ups register. Kids never give an email. */
export interface RegisterRequest {
  email: string;
  password: string;
  nickname: string;
  avatar: AvatarLook;
  locale: string;
  /** Neutral age gate; only the result (adult or not) is stored. */
  birthYear: number;
  acceptTerms: true;
  /** Required from devices that are not verified. */
  work?: WorkAnswer;
}
export interface LoginRequest {
  email: string;
  password: string;
  work?: WorkAnswer;
}
export interface PairRequest {
  code: string;
}
export interface PairCode {
  code: string;
  expiresAt: number;
}
export interface CreateKidRequest {
  nickname: string;
  ageBand: Exclude<AgeBand, 'adult'>;
  avatar: AvatarLook;
  /** Parental consent text version that was accepted. */
  consentVersion: string;
}
/** What a grown-up corrects about a child. Only what has changed; name and figure come from the lists of the game. */
export interface ChangeKidRequest {
  ageBand?: Exclude<AgeBand, 'adult'>;
  nickname?: string;
  avatar?: AvatarLook;
}

export interface MeResponse {
  me: MemberInfo;
  family: FamilyInfo;
  safety: SafetySettings;
  emailVerified: boolean;
  /** Own address, only for grown-ups. The phone shows it and never stores it. */
  email?: string;
  /** The code of this player: children hold it in front of a camera, grown-ups can type it. Their yes comes afterwards. */
  friendCode: string;
  pendingApprovals: number;
  /** A higher limit of the month that waits for its 24 hours. */
  nextCap?: { cents: number; at: number };
  /** Set while the account waits for its deletion. 'POST /v1/account/keep' takes it back. */
  deleteAfter?: number;
  /** Paused by the support team. Account, export and deletion still work, everything else is refused. */
  suspended?: true;
}

// ---------------------------------------------------------------- game state

export interface QueuedCommand {
  /** Client-generated id; makes retries safe. */
  id: string;
  at: number;
  tz: number;
  cmd: Command;
  /** The clock of this phone was ahead and has been put right since: this is what it showed. `at` is when it really was. */
  shownAt?: number;
}
export interface SyncRequest {
  /** Revision the client's queue starts from. */
  rev: number;
  commands: QueuedCommand[];
}
export interface SyncResponse {
  rev: number;
  results: Array<{ id: string; ok: boolean; error?: GameErrorCode }>;
  /** Present when the client must replace its state (first load, conflict, server-side grants). */
  state?: PlayerState;
  liveVersion: number;
}
export interface PlayerResponse {
  rev: number;
  state: PlayerState;
  live: LiveConfig;
}
export interface ImportRequest {
  state: PlayerState;
}

// ---------------------------------------------------------------- social

export interface FriendInfo {
  playerId: string;
  nickname: string;
  avatar: AvatarLook;
  /** 0 until the friendship exists: before that, name and figure are enough to recognise each other. */
  level: number;
  family: boolean;
  /**
   * incoming: somebody asks, and a grown-up on their side has agreed. waitingParent: a grown-up on my side still
   * decides. outgoing: my side is complete, the other one is not.
   */
  status: 'friend' | 'incoming' | 'outgoing' | 'waitingParent';
}

export interface TradeInfo {
  id: string;
  from: { playerId: string; nickname: string; offer: OfferedCreature; confirmed: boolean };
  to: { playerId: string; nickname: string; offer: OfferedCreature | null; confirmed: boolean };
  wants?: SpeciesId;
  status: 'open' | 'answered' | 'waitingParent' | 'done' | 'cancelled' | 'expired';
  /** Both are noon (UTC) of their day: at what time another child plays is nobody's business. */
  createdAt: number;
  expiresAt: number;
}
export interface CreateTradeRequest {
  to: string;
  giveUid: string;
  wants?: SpeciesId;
}

/** Fixed picture messages. There is no free text between players anywhere. */
export const EMOTES = [
  'hi',
  'heart',
  'laugh',
  'wow',
  'lets-go',
  'wait',
  'thanks',
  'hug',
  'dance',
  'snack',
  'home',
  'cheer',
] as const;
export type EmoteId = (typeof EMOTES)[number];

export interface GiftInfo {
  id: string;
  from: { playerId: string; nickname: string };
  emote: EmoteId;
  grants: Grant[];
  /** Noon (UTC) of the day on which it was given: at what time another child plays is nobody's business. */
  createdAt: number;
}

/** Nobody asks for a purchase: children see no store, and there is nothing that they could ask for (charter E9). */
export type ApprovalKind = 'friend' | 'trade';
export interface ApprovalInfo {
  id: string;
  kind: ApprovalKind;
  kid: { playerId: string; nickname: string };
  title: string;
  detail: string;
  /** Noon (UTC) of its day: the last nod to a trade may be the one of the other child. */
  createdAt: number;
  /** Who the child would like to be with. */
  other?: { playerId: string; nickname: string; avatar: AvatarLook };
  /** Only for a trade, seen from the child. */
  trade?: { give: OfferedCreature; get: OfferedCreature };
}

/** The jar of the whole family. It names nobody: who did how much of it is nobody's business (charter E12). */
export interface FamilyQuestInfo {
  /** Week in which this quest came. It has no end and waits until the jar is full: never show it. */
  weekKey: string;
  title: string;
  text: string;
  objective: Objective;
  progress: number;
  rewards: Grant[];
}

export interface ReportDay {
  dayKey: string;
  meters: number;
  minutes: number;
  purified: number;
  talks: number;
}
export interface FamilyReport {
  days: number;
  members: Array<{ playerId: string; nickname: string; role: MemberRole; days: ReportDay[] }>;
}

// ---------------------------------------------------------------- store (real money, grown-ups only)

export type StoreProvider = 'apple' | 'google' | 'sandbox';

/** Product id in App Store Connect and Google Play Console. */
export const storeProductId = (offerId: OfferId): string => offerId.replace(/[^a-z0-9]+/g, '_');

/** Step 1: the server checks caps and creates the order. */
export interface CreateOrderRequest {
  offerId: OfferId;
  forPlayerId: string;
  provider: StoreProvider;
  /**
   * Whoever pays knows that the same thing for the same player is on its way already, and wants a second one. Without it the server answers
   * 'conflict' then: another grown-up may have paid while this one was still being asked.
   */
  again?: true;
}
export interface CreateOrderResponse {
  /** UUID. Passed to the store as appAccountToken / obfuscatedAccountId and checked in the receipt. */
  orderId: string;
  productId: string;
  provider: StoreProvider;
}
/** Step 2: the device pays with the store. Step 3: the server verifies the signed receipt and grants. */
export interface ConfirmOrderRequest {
  receipt:
    | { provider: 'apple'; jws: string }
    | { provider: 'google'; productId: string; purchaseToken: string }
    | { provider: 'sandbox'; decision: 'approve' | 'decline' };
}
export interface OrderInfo {
  id: string;
  offerId: OfferId;
  forPlayerId: string;
  price: Price;
  status: 'created' | 'paid' | 'granted' | 'refunded' | 'failed' | 'expired';
  /** Paid, and it can never arrive: it is there already, or the player has left. The money goes back. */
  needless?: true;
  /** Cash, or the yes of somebody else: it may still cost money. Whoever pays for the same thing now pays twice. */
  waits?: true;
  createdAt: number;
  provider: StoreProvider;
}

// ---------------------------------------------------------------- downloadable assets

/** One content-addressed file of an asset pack, for example a creature model. */
export interface AssetFile {
  path: string;
  sha256: string;
  bytes: number;
}
export interface AssetPack {
  /** 'core', a realm id or an event id. */
  id: string;
  bytes: number;
  files: AssetFile[];
}
export interface AssetManifest {
  version: string;
  createdAt: number;
  packs: AssetPack[];
}
/** The app refuses packs whose manifest is not signed with the embedded Ed25519 key. */
export interface SignedManifest {
  /** The exact JSON text that was signed. */
  payload: string;
  signature: string;
  keyId: string;
}

// ---------------------------------------------------------------- map atlas

/**
 * street, path: a child may walk there. major: big roads and the tracks of railways and trams. They are drawn, but
 * nothing waits near them, and nothing calls a child from the other side.
 */
export type RoadClass = 'major' | 'street' | 'path';
export type SpotKind = 'park' | 'playground' | 'plaza' | 'library' | 'fountain' | 'museum' | 'garden' | 'sport';

/**
 * Region pack: simplified OpenStreetMap geometry for one web-mercator tile at zoom 12
 * (95 km2 at the equator, 43 in Munich, 24 in Oslo, so that asking for it does not reveal where a family lives).
 * Downloaded when a grown-up places the globe, then kept on the device. Once a day the phone asks whether there is a newer one.
 */
export interface AtlasPack {
  /** "12/x/y" */
  id: string;
  /** Tile origin (south-west corner) in degrees. */
  origin: { lat: number; lng: number };
  /** Coordinates are metres east/north of the origin, rounded to 1 m. Flat arrays [x0,y0,x1,y1...]. */
  roads: Array<{ c: RoadClass; p: number[] }>;
  /**
   * Outlines without a repeated last point. An island is part of the outline of its lake: a cut leads to it and back,
   * and it is walked the other way round. Fill by the winding number.
   */
  parks: number[][];
  water: number[][];
  /** Building footprints with height in metres. */
  buildings: Array<{ h: number; p: number[] }>;
  /** Public, walkable places where wells and gates may stand. */
  spots: Array<{ x: number; y: number; k: SpotKind }>;
  /**
   * Names of streets, for the map on which a grown-up places the globe and for nothing else. They come from outside: anybody can write anything
   * into the map. Missing in older squares, and where no street has a name.
   */
  names?: StreetName[];
  /** Here nobody waits: circles in metres around places that are not safe. Missing when there is none. */
  quiet?: QuietCircle[];
  attribution: string;
  fetchedAt: number;
}

/** One word on the map. A long street has it every 400 m. */
export interface StreetName {
  c: RoadClass;
  /** As on the sign at the corner, at most 40 letters. */
  t: string;
  /** Middle of the word, in metres as everything else in the square. */
  x: number;
  y: number;
  /** Direction of the street in whole degrees, counter-clockwise from the east: -89 to 90, so that no word stands on its head. */
  a: number;
  /** The street is straight around this place for so many metres. A word that is longer has no room here. */
  l: number;
}

/** Middle and radius in metres. The middle may lie outside of the square. */
export interface QuietCircle {
  x: number;
  y: number;
  r: number;
}

// ---------------------------------------------------------------- realtime

/** Without a level: that one is for friends, and at this table may sit the sister of one. */
export interface PartyMember {
  playerId: string;
  nickname: string;
  avatar: AvatarLook;
  host: boolean;
}

export type ClientMessage =
  | { t: 'auth'; token: string; timestamp: string; nonce: string; signature: string }
  | { t: 'ping' }
  | { t: 'party.create' }
  | { t: 'party.join'; code: string }
  | { t: 'party.leave' }
  | { t: 'emote'; id: EmoteId }
  /** Host opens a cheer-off for the party; it starts when the host says so, never by a countdown. */
  | { t: 'coop.open'; stage: StageId }
  | { t: 'coop.ready'; uids: string[] }
  | { t: 'coop.begin' }
  | { t: 'coop.act'; action: MatchAction };

export type ServerMessage =
  | { t: 'ready'; playerId: string }
  | { t: 'pong' }
  | { t: 'party'; code: string; members: PartyMember[] }
  | { t: 'party.closed' }
  | { t: 'emote'; from: string; id: EmoteId }
  | { t: 'coop.room'; stage: StageId; ready: string[] }
  | { t: 'coop.start'; stage: StageId; match: Match; lane: number }
  | { t: 'coop.update'; match: Match; events: MatchEvent[] }
  | { t: 'coop.end'; stage: StageId; won: boolean }
  /** Something changed on the server: refresh the matching screen. */
  | { t: 'notify'; topic: 'gift' | 'trade' | 'approval' | 'friend' | 'family' | 'state' | 'live' | 'safety' }
  | { t: 'error'; code: string; message: string };

// ---------------------------------------------------------------- admin

export type AdminRole = 'viewer' | 'support' | 'editor' | 'owner';

export interface AdminLoginRequest {
  email: string;
  password: string;
  /** Time-based one-time code. Mandatory in production. */
  otp?: string;
}
export interface AdminSession {
  token: string;
  secret: string;
  expiresAt: number;
  email: string;
  role: AdminRole;
  /** true until a one-time-code app is linked. */
  needsOtpSetup: boolean;
  /** true until the one-time password from the owner was replaced with an own one. */
  needsPasswordChange?: boolean;
}
/**
 * Sums over everybody. How many they are and what was paid is always there. What they did is `null` when it would be about
 * fewer than BALANCE.limits.smallGroup families: that says nothing about the game, only something about people whom we know.
 */
export interface AdminMetrics {
  days: Array<{
    dayKey: string;
    activePlayers: number;
    activeFamilies: number;
    newFamilies: number;
    revenueCents: number;
    kilometres: number | null;
    /** With the game in front, on an outing. More of them and the same metres is a bad day. */
    screenMinutes: number | null;
    /** Real outings (isRealOuting) that ended on this day, and how many of them at the campfire and begun by two. */
    ended: number | null;
    campfires: number | null;
    outingsTogether: number | null;
    purified: number | null;
    talks: number | null;
    trades: number | null;
  }>;
  /**
   * Since the start. What was done, also in `topSpecies` and `rarity`, is added up without the days that are `null` above:
   * otherwise whoever compares two evenings would know what the only family of that day did.
   */
  totals: {
    players: number;
    families: number;
    revenueCents: number;
    kilometres: number | null;
    purified: number | null;
    /** So many days are missing in it. */
    daysLeftOut: number;
  };
  /** Families where a grown-up and a kid were both active the same day, last 7 days. 0-1 of those that played. */
  playedTogetherShare: number | null;
  /** What a family that was out walked in the last 7 full days, on average. */
  kilometresPerFamily: number | null;
  /** What docs/ENGAGEMENT.md steers by, over the last 28 full days. Shares are 0-1, in whole percents. */
  charter: {
    /** Outings that began with two thumbs. */
    together: number | null;
    /** Outings that ended at the campfire, and not by themselves hours later. */
    campfire: number | null;
    /** Metres for each minute with the game in front, and the same for the 28 days before. */
    metersPerMinute: number | null;
    metersPerMinuteBefore: number | null;
    /** Metres in week 6 divided by metres in week 2, of all families that began 6 to 12 weeks ago. Who has left walks 0. */
    weekSix: { share: number; families: number } | null;
  };
  topSpecies: Array<{ speciesId: SpeciesId; count: number }> | null;
  rarity: Record<Rarity, number> | null;
}
/**
 * Why somebody is paused. It chooses the letter to the family: `danger` sends none, because it could harm somebody.
 * `takenOver` also logs out every phone of this player and forgets the password.
 */
export const PAUSE_REASONS = ['robot', 'app', 'receipt', 'contact', 'takenOver', 'danger'] as const;
export type PauseReason = (typeof PAUSE_REASONS)[number];
export interface PauseInfo {
  at: number;
  /** Missing: somebody was paused before we wrote letters. */
  why?: PauseReason;
  /** Paused together with everybody in the family, and plays again together with them. */
  family?: true;
}
export interface AdminPlayerRow {
  playerId: string;
  familyId: string;
  role: MemberRole;
  nickname: string;
  level: number;
  createdAt: number;
  lastDay?: string;
  suspended: boolean;
  /** While `suspended`. */
  pause?: PauseInfo;
  /** 0-100, see the anomaly rules in docs/SECURITY.md. */
  risk: number;
}
/** What the support team sees of an order. */
export interface AdminOrder extends OrderInfo {
  /** Why it was not delivered, or who has paid it back. In the words of our server, never of a person. */
  note?: string;
}
/** The yes of a grown-up to a friendship. `by` is missing when this grown-up has left the game since then. */
export interface GrownUpYes {
  at: number;
  by?: Pick<AdminPlayerRow, 'playerId' | 'nickname'>;
}
/** Somebody of another family whom this player knows, and which grown-ups have agreed to that. */
export interface AdminFriend extends Pick<AdminPlayerRow, 'playerId' | 'nickname'> {
  /** ended: they were friends until not long ago. The line stays for 90 days, and nobody but the support team sees it. */
  status: 'friend' | 'waiting' | 'ended';
  /** When they became friends, or when the first of the two has asked. */
  since: number;
  /** Only when it has ended. `by` is one of the two, or a grown-up for an own child. Missing: they have left the game. */
  ended?: { at: number; by?: Pick<AdminPlayerRow, 'playerId' | 'nickname'> };
  /** In the family of this player, and in the other one. Missing: nobody there has said yes yet. */
  yesHere?: GrownUpYes;
  yesThere?: GrownUpYes;
}
export interface AdminPlayerDetail extends AdminPlayerRow {
  /** How many players the family has, how many of them are not paused, and whether somebody was paused with all of them. */
  household: { players: number; playing: number; paused: boolean };
  state: PlayerState;
  friends: AdminFriend[];
  orders: AdminOrder[];
  ledger: Array<{ at: number; currency: string; delta: number; reason: string }>;
  signals: RiskSignal[];
  devices: Array<{ id: string; platform: DevicePlatform; trust: DeviceTrust; lastDay: string }>;
}
/** One reason why an account looks automated. Never blocks by itself; a person decides. */
export interface RiskSignal {
  at: number;
  rule: string;
  points: number;
  detail: string;
}
export interface AdminGrantRequest {
  grants: Grant[];
  reason: string;
}
export interface AuditRow {
  id: string;
  at: number;
  actor: string;
  action: string;
  target?: string;
  detail?: unknown;
}
export interface HealthResponse {
  ok: boolean;
  version: string;
  db: boolean;
  uptimeS: number;
}
