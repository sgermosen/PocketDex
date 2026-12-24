/** The five stores of the app. Screens read them with selectors and call their actions; they never write them directly. */
import type {
  ApprovalInfo,
  Command,
  EmoteId,
  FamilyInfo,
  GameContent,
  GameEvent,
  Match,
  MatchAction,
  MatchEvent,
  MemberRole,
  PartyMember,
  PlayerState,
  RegisterRequest,
  Result,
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
  /** Everything that happened, in order. Sounds, toasts and celebrations listen here. */
  onEvents(listener: (events: GameEvent[], player: PlayerState) => void): Unsubscribe;
  startGuest(profile: Partial<PlayerState['profile']>): void;
  /** guest = this phone only; synced; waiting = commands not sent yet; offline. */
  sync: 'guest' | 'synced' | 'waiting' | 'offline';
  syncNow(): Promise<void>;
  /** Erases the player from this phone. */
  forget(): Promise<void>;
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
}
/** useDevice: what belongs to this phone and never leaves it. */
export interface DeviceStore {
  settings: DeviceSettings;
  change(patch: Partial<DeviceSettings>): void;
  /** Where the grown-up placed the globe. null = the invented meadow. */
  globe: PlacedGlobe | null;
  /** Saves the place, loads its region packs and tells the engine the flavour. Grown-ups only. */
  placeGlobe(globe: PlacedGlobe): Promise<void>;
  removeGlobe(): Promise<void>;
  /** Until this time the parent area stays open. */
  parentUntil: number;
  /** Asks for a grown-up (services.device.confirmGrownUp) unless the parent area is still open. */
  askGrownUp(reason: string): Promise<boolean>;
  closeParentArea(): void;
}

/** useSession: the family account. A guest has none. */
export interface SessionStore {
  status: 'guest' | 'signedIn';
  role: MemberRole | null;
  playerId: string | null;
  family: FamilyInfo | null;
  friendCode: string | null;
  emailVerified: boolean;
  approvals: ApprovalInfo[];
  /** Creates the family and moves the guest's progress into it. */
  register(input: Omit<RegisterRequest, 'work' | 'avatar' | 'locale' | 'nickname' | 'acceptTerms'>): Promise<void>;
  login(input: { email: string; password: string }): Promise<void>;
  pair(code: string): Promise<void>;
  refresh(): Promise<void>;
  logout(): Promise<void>;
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
  near: Neighbour[];
  wells: WellPlace[];
  /** ok = sensors work; asking or denied = explain and offer another mode. */
  sensors: 'idle' | 'ok' | 'asking' | 'denied' | 'weak';
  start(mode: WalkMode): Promise<void>;
  stop(): void;
  /** Stroll mode: walk to a tapped place. */
  strollTo(pos: Vec2): void;
}

/** useParty: realtime with family and approved friends. */
export interface PartyStore {
  code: string | null;
  members: PartyMember[];
  emotes: Array<{ from: string; id: EmoteId; at: number }>;
  coop: null | { stage: StageId; ready: string[]; lane: number; match: Match | null; events: MatchEvent[]; result: null | { won: boolean } };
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
