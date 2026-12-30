/** The five stores of the app. Screens read them with selectors and call their actions; they never write them directly. */
import type {
  ApprovalInfo,
  AtlasPack,
  Command,
  EmoteId,
  FamilyInfo,
  GameContent,
  GameErrorCode,
  GameEvent,
  LatLng,
  Match,
  MatchAction,
  MatchEvent,
  MemberRole,
  PartyMember,
  PlayerState,
  RegisterRequest,
  Result,
  SpeciesId,
  StageId,
  Vec2,
  WalkMode,
} from '@game/core';
import type { GlobeMap, Neighbour, PlacedGlobe, WellPlace } from '@game/globe';
import type { Locale } from '@game/i18n';
import type { Unsubscribe } from './services.ts';

/** useGame: the player and the rules. */
export interface GameStore {
  /** loading = reading the phone; new = nobody has played here yet; playing = there is a player. */
  phase: 'loading' | 'new' | 'playing';
  content: GameContent;
  player: PlayerState;
  /** Runs the rules now and puts the command into the queue for the server. */
  run(cmd: Command, options?: { parent?: boolean }): Result;
  /** What the rules would answer, without doing it. null = it would work. For buttons that shall not be offered in vain. */
  wouldRefuse(cmd: Command, options?: { parent?: boolean }): GameErrorCode | null;
  /** Everything that happened, in order. Sounds, toasts and celebrations listen here. */
  onEvents(listener: (events: GameEvent[], player: PlayerState) => void): Unsubscribe;
  startGuest(profile: Partial<PlayerState['profile']>): void;
  /**
   * guest = this phone only; synced; waiting = commands not sent yet; offline; outdated = our server needs a newer app. Then the game goes on
   * as without a network, everything waits on this phone, and useNewer() of nav/index.ts knows what is to be said about it.
   */
  sync: 'guest' | 'synced' | 'waiting' | 'offline' | 'outdated';
  syncNow(): Promise<void>;
  /**
   * For every call that changes the player on the server (gifts, trades, orders): sends the waiting commands first and
   * takes over the player afterwards. Resolves with the reply, rejects with a NetError.
   *   await useGame.getState().onServer(() => services.net.call('POST /v1/gifts/:id/open', { params: { id } }));
   */
  onServer<T>(call: () => Promise<T>): Promise<T>;
  /**
   * Who was met out there and could not come home, because the server does not allow it, for example more friends from the sofa than a day has.
   * clock = the clock of this phone was ahead meanwhile. Somebody has to say it. null = everybody has come home.
   */
  wentBack: { species: SpeciesId[]; clock: boolean } | null;
  /** Erases the player from this phone. */
  forget(): Promise<void>;
}

/** days as in Date.getDay(), 0 = Sunday, the one that was chosen first in front. minute = after midnight. */
export interface Reminder {
  days: number[];
  minute: number;
}
export interface DeviceSettings {
  locale: Locale | 'auto';
  music: number;
  sounds: number;
  haptics: boolean;
  /** Fewer particles, no camera moves, no shaking. */
  calmMotion: boolean;
  /** Big buttons instead of gestures in mini games and ribbons. */
  bigButtons: boolean;
  readAloud: boolean;
  leftHanded: boolean;
  /** Prefer the real room (AR) for encounters when the phone can do it. */
  arEncounters: boolean;
  batterySaver: boolean;
  /** Reminder of a walk that a grown-up has asked for. Belongs to this phone. null = off. */
  reminder: Reminder | null;
}
/** useDevice: what belongs to this phone and never leaves it. */
export interface DeviceStore {
  settings: DeviceSettings;
  /** The language that is really used, as a tag such as 'es-MX': the setting, or the best one for this phone. */
  locale: string;
  change(patch: Partial<DeviceSettings>): void;
  /** Where the grown-up placed the globe. null = the invented meadow. */
  globe: PlacedGlobe | null;
  /** The map around the globe. missing = no network yet, it comes by itself; until then there is a meadow. */
  region: 'none' | 'loading' | 'ready' | 'missing';
  /**
   * Tells the engine the flavour, saves the place and loads its region packs. Grown-ups only: throws while the parent
   * area is closed. Only the globe of another phone brings its `salt` along; otherwise the old one stays as long as the
   * middle has not moved, and a new place gets a new one. Rejects with the refused Result (`dailyCap`) when the globe has
   * moved often enough today: nothing has changed then. Rejects with a NetError when the map could not be loaded; the
   * globe is placed all the same. `seen`: squares from lookAround, so that nobody loads them twice.
   */
  placeGlobe(place: { center: LatLng; radiusM: number; salt?: string }, seen?: readonly AtlasPack[]): Promise<void>;
  /**
   * The map of one square ('12/x/y', see atlasPacks), for looking around before the globe stands. It comes from the phone
   * when it is there and otherwise from the server, and nothing is kept. Takes no position, so none can get lost.
   */
  lookAround(square: string): Promise<AtlasPack>;
  removeGlobe(): Promise<void>;
  /** So many places has the grown-up of this phone taken out with "not here". */
  quietPlaces: number;
  /**
   * Nobody waits around this place any more, on this phone and at once, also in the middle of a walk. `pos` in metres on the map. Ask for
   * a grown-up first (askOnce). No request ever carries it.
   */
  keepQuiet(pos: Vec2): Promise<void>;
  /** Everybody may wait everywhere again, except where our server says no. */
  forgetQuiet(): Promise<void>;
  /** Until this time the parent area stays open. */
  parentUntil: number;
  /** Asks for a grown-up (services.device.confirmGrownUp) unless the parent area is still open. */
  askGrownUp(reason: string): Promise<boolean>;
  closeParentArea(): void;
}

/** useSession: the family account. A guest has none. */
export interface SessionStore {
  status: 'guest' | 'signedIn';
  /**
   * expired = the server does not know this session any more: sign in again, everything on the phone is kept.
   * suspended = paused by the support team. importRefused = the account could not take over the guest's progress.
   */
  problem: null | 'expired' | 'suspended' | 'importRefused';
  role: MemberRole | null;
  playerId: string | null;
  family: FamilyInfo | null;
  friendCode: string | null;
  emailVerified: boolean;
  /** Own address of a grown-up. Only in memory, never on the phone: null until the server has answered. */
  email: string | null;
  /** A higher limit of the month that waits for its 24 hours. Only grown-ups are told. */
  nextCap: { cents: number; at: number } | null;
  /** Set while the account waits for its deletion. */
  deleteAfter: number | null;
  approvals: ApprovalInfo[];
  /** Creates the family and moves the guest's progress into it. familyCode = as second grown-up of an existing family. */
  register(
    input: Omit<RegisterRequest, 'work' | 'avatar' | 'locale' | 'nickname' | 'acceptTerms'> & { familyCode?: string },
  ): Promise<void>;
  /** The player of the account replaces the guest on this phone. */
  login(input: { email: string; password: string }): Promise<void>;
  /** A child's phone. A guest's progress moves into the child's player if that one is still new. */
  pair(code: string): Promise<void>;
  refresh(): Promise<void>;
  logout(): Promise<void>;
  /**
   * The game of this phone goes on without the account, with everybody who is here. Only when the problem is 'expired', otherwise it rejects,
   * and never by itself: a session also ends when somebody chooses a new password. Screens take playOnHere() in state/play-on.ts.
   */
  playOn(): Promise<void>;
}

/** useWorld: the player inside the globe. Positions stay in memory. */
export interface WorldStore {
  map: GlobeMap | null;
  mode: WalkMode;
  /** Metres from the centre of the globe: x east, y north. */
  pos: Vec2;
  headingDeg: number;
  moving: boolean;
  outside: boolean;
  tooFast: boolean;
  /** Slow enough to stop for somebody. Encounters open only then: nobody looks at a screen while walking. */
  calm: boolean;
  near: Neighbour[];
  wells: WellPlace[];
  /** Stroll mode: the way that is still ahead, for a dotted line: x, y, x, y... Empty while standing. */
  route: number[];
  /**
   * ok = sensors work; asking or denied = explain and offer another mode. weak = no good satellite signal right now.
   * noMap = the live map waits until the real streets are here: real feet must not follow an invented meadow.
   */
  sensors: 'idle' | 'ok' | 'asking' | 'denied' | 'weak' | 'noMap';
  /** Somebody has said no, but the phone would show its question again: one touch is enough. */
  askable: boolean;
  /** ask: false = the phone keeps its question to itself. For everything that nobody has touched, because a second "no" is for good on Android. */
  start(mode: WalkMode, options?: { ask: boolean }): Promise<void>;
  stop(): void;
  /** Stroll mode: walk to a tapped place. */
  strollTo(pos: Vec2): void;
}

/** useParty: realtime with family and approved friends. */
export interface PartyStore {
  code: string | null;
  /** Code of the last refusal, for example 'code' when nobody knows this party. null again after the next success. */
  problem: string | null;
  members: PartyMember[];
  emotes: Array<{ from: string; id: EmoteId; at: number }>;
  coop: null | {
    stage: StageId;
    ready: string[];
    lane: number;
    match: Match | null;
    events: MatchEvent[];
    result: null | { won: boolean };
  };
  create(): void;
  join(code: string): void;
  leave(): void;
  emote(id: EmoteId): void;
  openCoop(stage: StageId): void;
  ready(uids: string[]): void;
  begin(): void;
  act(action: MatchAction): void;
  closeCoop(): void;
}
