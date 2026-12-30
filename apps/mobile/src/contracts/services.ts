/**
 * Native capabilities behind plain interfaces. Every service has a native version and a harness version
 * (EXPO_PUBLIC_HARNESS=1), so that screens and tests never touch sensors, stores or the network directly.
 */
import type {
  ApiError,
  AttestDeviceRequest,
  ClientMessage,
  ConfirmOrderRequest,
  CreateOrderResponse,
  IntegrityProof,
  LatLng,
  OfferId,
  RouteBody,
  RouteId,
  RouteParams,
  RouteQuery,
  RouteReply,
  ServerMessage,
  StoreProvider,
} from '@game/core';
import type { MusicId, SoundId } from '@game/sound-factory/ids';

export type Unsubscribe = () => void;
/** 'unasked' also after a "no", as long as the phone would show its question again. 'denied' = only the settings of the phone help. */
export type Permission = 'granted' | 'denied' | 'unasked' | 'unavailable';

export interface ClockService {
  now(): number;
  /** Minutes to add to UTC to get local time. */
  tz(): number;
}

export interface GpsFix extends LatLng {
  accuracyM: number;
  speed?: number;
  t: number;
}
/** Positions go into @game/globe and nowhere else: never into a store, a log, a command or a request. */
export interface LocationService {
  /** false in builds without location (LOCATION=off): the permission is not even in the manifest. */
  readonly supported: boolean;
  status(): Promise<Permission>;
  request(): Promise<Permission>;
  watch(onFix: (fix: GpsFix) => void): Unsubscribe;
  /** One position, only for the grown-up who places the globe. */
  once(): Promise<LatLng | null>;
}
export interface StepService {
  status(): Promise<Permission>;
  request(): Promise<Permission>;
  watch(onSteps: (sample: { steps: number; t: number }) => void): Unsubscribe;
}
export interface CompassService {
  watch(onHeading: (headingDeg: number) => void): Unsubscribe;
}

/**
 * Only the question whether the camera may be used. Ask before AR or <CodeScanner> opens, with a reason on the screen.
 * What the camera sees is shown by those two and never leaves the phone.
 */
export interface CameraService {
  status(): Promise<Permission>;
  request(): Promise<Permission>;
}

export interface AudioService {
  /** Must be called from the first tap. */
  unlock(): void;
  /** Cross-fades. wonder 0-1 mixes in the second layer during encounters. */
  music(id: MusicId | null, options?: { wonder?: number }): void;
  /** step: position in the row for sounds that rise (STEP_SOUND_IDS), 0 = first. Other sounds vary by themselves. */
  play(id: SoundId, options?: { volume?: number; rate?: number; step?: number }): void;
  loop(
    id: SoundId,
    options?: { volume?: number; rate?: number },
  ): { set(change: { volume?: number; rate?: number }): void; stop(): void };
  setVolumes(volumes: { music: number; sounds: number }): void;
}
export interface HapticsService {
  /** Follows the setting of the phone's owner; useDevice does this. */
  enable(on: boolean): void;
  play(kind: 'tick' | 'soft' | 'light' | 'medium' | 'success' | 'warning'): void;
  /** A resting heart, until it is stopped. onBeat keeps the picture in step with the hand, also when the phone may not shake. */
  heartbeat(onBeat?: () => void): Unsubscribe;
}

export interface PaidReceipt {
  receipt: ConfirmOrderRequest['receipt'];
  /** Tell the store that the content was delivered. Only after the server has granted it. */
  finish(): Promise<void>;
}
export interface StorePrice {
  /** Exactly as the store writes it: "MX$59.00". The only thing that is ever shown beside an offer. */
  text: string;
  /** The same as a number, and the ISO code of its money. Only to say about how much a limit is: payments.about. */
  amount: number;
  currency: string;
}
export interface StoreService {
  readonly provider: StoreProvider;
  /** Local prices as the store shows them, by offer id. Offers the store does not know are missing. */
  prices(offers: OfferId[]): Promise<Record<OfferId, StorePrice>>;
  buy(order: CreateOrderResponse): Promise<
    | { status: 'paid'; paid: PaidReceipt }
    | { status: 'cancelled' | 'pending' }
    /** before = the sheet for paying was never open, so no money can be on its way. */
    | { status: 'failed'; message: string; before?: boolean }
  >;
  /** Payments that were not finished (app closed, no network). */
  unfinished(): Promise<Array<PaidReceipt & { orderId: string }>>;
  /** A payment arrived outside of buy(), for example because a parent agreed later. Look at unfinished(). */
  onUnfinished(listener: () => void): Unsubscribe;
}

export interface IntegrityService {
  /** Answers the server's challenge once per installation. */
  attest(challenge: string): Promise<AttestDeviceRequest>;
  /** Proof for one sensitive request. hash = SHA-256 of canonicalRequest(). */
  prove(hash: Uint8Array): Promise<IntegrityProof | null>;
}

export interface NotificationService {
  status(): Promise<Permission>;
  request(): Promise<Permission>;
  /** Local notifications only; ids replace each other. */
  schedule(note: { id: string; title: string; body: string; at: number }): Promise<void>;
  cancel(id: string): Promise<void>;
}

/** Keychain / Keystore. For session secrets and the placed globe. Excluded from backups. */
export interface SecureStorage {
  /** null = there is nothing. Rejects when the phone does not give out its key at the moment: that is not the same. */
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}
/** Local database for game state, command queue and region packs. */
export interface LocalStorage {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

/** What a 3D view or an Image accepts as source. */
export type AssetSource = number | { uri: string };
export interface AssetService {
  /** Model by id: a species, prop, avatar part or character. null while its pack is not on the phone. */
  model(id: string): AssetSource | null;
  /** '<species>' portrait, '<species>.mist' silhouette, '<character>.<face>'. */
  image(id: string): AssetSource | null;
  /** `bounds` = the box around the model, which is one unit high. */
  info(id: string): { height: number; clips: Record<string, number>; bounds?: { min: number[]; max: number[] } } | null;
  pack(id: string): { state: 'missing' | 'loading' | 'ready'; progress: number };
  /** Downloads, checks signature and hashes, and stores a pack. Safe to call again. */
  ensure(id: string): Promise<void>;
  onChange(listener: () => void): Unsubscribe;
  /** Writes bytes made on the phone (map chunks, dressed keeper) to a file that the 3D view can open. */
  temporary(name: string, bytes: Uint8Array): Promise<AssetSource>;
  /**
   * Throws away what was written under this name: pictures of a room that nobody wants to keep. 'map-*' = everything that begins with "map-",
   * except what begins with one of `keep`.
   */
  discard(name: string, keep?: readonly string[]): Promise<void>;
}

export type CallOptions<R extends RouteId> = (RouteBody<R> extends undefined
  ? { body?: undefined }
  : { body: RouteBody<R> }) &
  (keyof RouteParams<R> extends never ? { params?: undefined } : { params: RouteParams<R> }) &
  (RouteQuery<R> extends undefined ? { query?: undefined } : { query?: RouteQuery<R> });

export class NetError extends Error {
  readonly code: string;
  readonly status: number;
  readonly retryAfter: number | undefined;
  /** With 'outdated': what this phone needs to go on playing without the server. */
  readonly alone: ApiError['alone'];
  constructor(code: string, message: string, status = 0, retryAfter?: number, alone?: ApiError['alone']) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
    this.alone = alone;
  }
}
/** Routes whose answers have a name (`etag`) on our server. */
type TaggedRoute = 'GET /v1/live' | 'GET /v1/assets/manifest' | 'GET /v1/atlas/12/:x/:y';
/** The only door to the network. Signs requests, adds proofs, refuses bodies with coordinates. */
export interface NetService {
  call<R extends RouteId>(
    route: R,
    ...options: {} extends CallOptions<R> ? [CallOptions<R>?] : [CallOptions<R>]
  ): Promise<RouteReply<R>>;
  /**
   * For something large that changes seldom and is on the phone already. `tag` names the answer that is there, null = none or unknown.
   * Answers null when it is still the same. Otherwise like `call`: same repeats, same limits of time, rejects with a NetError.
   */
  renew<R extends TaggedRoute>(
    route: R,
    options: CallOptions<R>,
    tag: string | null,
  ): Promise<{ reply: RouteReply<R>; tag: string | null } | null>;
  online(): boolean;
  onOnline(listener: (online: boolean) => void): Unsubscribe;
}
export interface RealtimeService {
  connect(): void;
  close(): void;
  send(message: ClientMessage): void;
  listen(listener: (message: ServerMessage) => void): Unsubscribe;
  state(): 'closed' | 'connecting' | 'open';
}

/** level = 0 to 1. null = the phone does not say it. */
export type BatteryState = { level: number; charging: boolean } | null;
export interface DeviceService {
  id(): Promise<string>;
  readonly platform: 'ios' | 'android' | 'web';
  readonly version: string;
  /** Languages of the phone, the favourite first: ['es-MX', 'en-US']. */
  locales(): string[];
  /** Can this phone show creatures in the real room? */
  arSupport(): Promise<'full' | 'none'>;
  keepAwake(on: boolean): void;
  /**
   * No screenshot of the window, and an empty page in the list of open apps. Answers when the phone has done it: true = the window is hidden now.
   * Only Android can do that, an iPhone always says false. Pages use useHidden() of nav/index.ts, nobody else calls this.
   */
  hidden(on: boolean): Promise<boolean>;
  /** Tells the state at once, and after every change. It stays on this phone. */
  onBattery(listener: (state: BatteryState) => void): Unsubscribe;
  /** Somebody has told the whole phone to save power. Tells it at once, and after every change. It stays on this phone. */
  onLowPower(listener: (on: boolean) => void): Unsubscribe;
  /**
   * Face, finger or phone code, or our own question when the phone has none. true = a grown-up.
   * question: always our own question, because the code of this phone belongs to a child.
   */
  confirmGrownUp(reason: string, options?: { question?: boolean }): Promise<boolean>;
  shareImage(uri: string): Promise<void>;
  saveImage(uri: string): Promise<boolean>;
  /** Opens a web page or a new letter outside of the app. Only openOutside() of nav/index.ts calls it: it asks a grown-up first. false = nothing on this phone can do that. */
  openLink(url: string): Promise<boolean>;
  /** The share sheet of the phone: save to files, send by mail. type = 'application/json'. false = this phone has none. */
  shareFile(uri: string, type: string): Promise<boolean>;
  openSettings(): void;
}

export interface Services {
  clock: ClockService;
  location: LocationService;
  steps: StepService;
  compass: CompassService;
  camera: CameraService;
  audio: AudioService;
  haptics: HapticsService;
  store: StoreService;
  integrity: IntegrityService;
  notifications: NotificationService;
  secure: SecureStorage;
  local: LocalStorage;
  assets: AssetService;
  net: NetService;
  realtime: RealtimeService;
  device: DeviceService;
}
