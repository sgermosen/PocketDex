/**
 * Every HTTP route with its body and reply. The server registers exactly these, the app and the admin console
 * call exactly these, and TypeScript keeps the three in step. Path parameters are written as ':name'.
 *
 * Access levels: public (no session), player (signed session), adult (signed session of a grown-up),
 * proof (like player, plus a fresh integrity proof in production) and admin roles.
 */
import type {
  AdminGrantRequest,
  AdminLoginRequest,
  AdminMetrics,
  AdminOrder,
  AdminPlayerDetail,
  AdminPlayerRow,
  AdminRole,
  AdminSession,
  ApprovalInfo,
  AssetManifest,
  AtlasPack,
  AttestDeviceRequest,
  AttestDeviceResponse,
  AuditRow,
  ChallengeResponse,
  ChangeKidRequest,
  ConfirmOrderRequest,
  CreateKidRequest,
  CreateOrderRequest,
  CreateOrderResponse,
  CreateTradeRequest,
  DevicePlatform,
  DeviceTrust,
  EmoteId,
  FamilyInfo,
  FamilyQuestInfo,
  FamilyReport,
  FriendInfo,
  GiftInfo,
  HealthResponse,
  ImportRequest,
  LoginRequest,
  MemberInfo,
  MeResponse,
  OrderInfo,
  PairCode,
  PairRequest,
  PauseReason,
  PlayerResponse,
  RegisterRequest,
  RiskSignal,
  SessionInfo,
  SignedManifest,
  SyncRequest,
  SyncResponse,
  TradeInfo,
} from './api.ts';
import type { LiveConfig } from './content-types.ts';
import type { ItemId } from './ids.ts';
import type { SafetySettings } from './state.ts';

export interface Ok {
  ok: true;
}
/** A page of a list. Send `cursor` back to get the next one. */
export interface Page<T> {
  rows: T[];
  next?: string;
}
export interface DeviceSession {
  id: string;
  platform: DevicePlatform;
  trust: DeviceTrust;
  playerId: string;
  createdAt: number;
  lastDay: string;
  current: boolean;
}
/** A grant that is large enough to need a second pair of eyes. */
export interface PendingGrant extends AdminGrantRequest {
  id: string;
  playerId: string;
  requestedBy: string;
  createdAt: number;
}
export interface StaffMember {
  id: string;
  email: string;
  role: AdminRole;
  otp: boolean;
  disabled: boolean;
  createdAt: number;
}
/** `reason`: words for our log, which the family can read in its export. */
export type PauseRequest = { suspended: true; reason: string; why: PauseReason } | { suspended: false; reason: string };
/** How many letters are on their way to grown-ups of the family. */
export type PauseReply = Ok & { letters: number };
export interface RiskRow extends AdminPlayerRow {
  signals: RiskSignal[];
}

export interface ApiRoutes {
  // ---------------------------------------------------------------- public
  'GET /healthz': { reply: HealthResponse };
  'GET /v1/live': { reply: { live: LiveConfig } };
  'POST /v1/device/challenge': { body: { deviceId: string }; reply: ChallengeResponse };
  'POST /v1/device/attest': { body: AttestDeviceRequest & { deviceId: string }; reply: AttestDeviceResponse };
  /** familyCode joins an existing family as its second grown-up. */
  'POST /v1/auth/register': { body: RegisterRequest & { deviceId: string; familyCode?: string }; reply: SessionInfo };
  'POST /v1/auth/login': { body: LoginRequest & { deviceId: string }; reply: SessionInfo };
  /** A child's phone joins with the code that the grown-up shows. */
  'POST /v1/auth/pair': { body: PairRequest & { deviceId: string }; reply: SessionInfo };
  /** Always answers ok, whether the address is known or not. */
  'POST /v1/auth/forgot': { body: { email: string }; reply: Ok };
  'POST /v1/auth/reset': { body: { token: string; password: string }; reply: Ok };
  'POST /v1/auth/verify-email': { body: { token: string }; reply: Ok };
  /**
   * The next five are for the pages behind the links in our letters, without the app. This one only looks: which child the
   * second letter speaks of, since when we have a yes, and who stands behind it. Nobody does when that grown-up has left:
   * then the page asks for a new one, to the text of this `version`.
   */
  'POST /v1/auth/consent': {
    body: { token: string };
    reply: { nickname: string; at: number; from: 'you' | 'somebody' | 'nobody'; version: string };
  };
  /** The new yes. Changes nothing when somebody stands behind the last one. */
  'POST /v1/auth/consent/renew': { body: { token: string; version: string }; reply: Ok };
  /** Deletes the profile of this child at once. */
  'POST /v1/auth/consent/take-back': { body: { token: string }; reply: Ok };
  /** Always answers ok, whether the address is known or not. */
  'POST /v1/auth/leave-link': { body: { email: string }; reply: Ok };
  /** The same as DELETE /v1/account, for whoever can read the letters to this address. */
  'POST /v1/auth/leave': { body: { token: string }; reply: { deleteAfter: number } };
  'GET /v1/assets/manifest': { reply: SignedManifest };
  /** Region pack of one zoom 12 tile. Never logged together with a session or an address. */
  'GET /v1/atlas/12/:x/:y': { reply: AtlasPack };

  // ---------------------------------------------------------------- account and family
  'GET /v1/me': { reply: MeResponse };
  'POST /v1/auth/logout': { reply: Ok };
  'GET /v1/sessions': { reply: DeviceSession[] };
  'DELETE /v1/sessions/:id': { reply: Ok };
  'PATCH /v1/family': { body: { name: string }; reply: FamilyInfo };
  'POST /v1/family/kids': { body: CreateKidRequest; reply: MemberInfo };
  /** A grown-up corrects the name, the figure or the age group of a child. */
  'PATCH /v1/family/players/:id': { body: ChangeKidRequest; reply: MemberInfo };
  'DELETE /v1/family/players/:id': { body: { password: string }; reply: Ok };
  /** For a child's phone. */
  'POST /v1/family/players/:id/pair-code': { reply: PairCode };
  /** For a second grown-up, who then may do everything. So a phone that lies around is not enough: whoever invites says the own password. */
  'POST /v1/family/invite': { body: { password: string }; reply: PairCode };
  'PUT /v1/family/players/:id/safety': { body: Partial<SafetySettings>; reply: SafetySettings };
  'GET /v1/family/players/:id/safety': { reply: SafetySettings };
  'GET /v1/family/report': { query: { days?: string }; reply: FamilyReport };
  'GET /v1/family/quest': { reply: FamilyQuestInfo | null };
  /** Sends the mail that confirms the address again. */
  'POST /v1/account/verification': { reply: Ok };
  'GET /v1/account/export': { reply: Record<string, unknown> };
  'DELETE /v1/account': { body: { password: string }; reply: { deleteAfter: number } };
  'POST /v1/account/keep': { reply: Ok };

  // ---------------------------------------------------------------- game
  'GET /v1/player': { reply: PlayerResponse };
  'POST /v1/player/sync': { body: SyncRequest; reply: SyncResponse };
  /** Moves guest progress into a new account, once. */
  'POST /v1/player/import': { body: ImportRequest; reply: PlayerResponse };

  // ---------------------------------------------------------------- friends, gifts, trades
  /** The family first, then everybody else. player: a grown-up looks at the friends of an own child. */
  'GET /v1/friends': { query: { player?: string }; reply: FriendInfo[] };
  'POST /v1/friends': { body: { code: string }; reply: FriendInfo };
  'POST /v1/friends/:id/accept': { reply: FriendInfo };
  /** No thank you, taking back and ending are the same. player: a grown-up does it for an own child. */
  'DELETE /v1/friends/:id': { query: { player?: string }; reply: Ok };
  'GET /v1/gifts': { reply: GiftInfo[] };
  /** item: one treat from the own bag. Without it only the picture message is sent. */
  'POST /v1/gifts': { body: { to: string; emote: EmoteId; item?: ItemId }; reply: Ok };
  'POST /v1/gifts/:id/open': { reply: PlayerResponse };
  'GET /v1/trades': { reply: TradeInfo[] };
  'POST /v1/trades': { body: CreateTradeRequest; reply: TradeInfo };
  'POST /v1/trades/:id/answer': { body: { giveUid: string }; reply: TradeInfo };
  /** getUid: who lay on the other side when this player nodded. Somebody else lies there now: conflict. */
  'POST /v1/trades/:id/confirm': { body: { getUid: string }; reply: TradeInfo };
  'DELETE /v1/trades/:id': { reply: Ok };
  'GET /v1/approvals': { reply: ApprovalInfo[] };
  'POST /v1/approvals/:id': { body: { approve: boolean }; reply: Ok };

  // ---------------------------------------------------------------- family store
  'GET /v1/shop/orders': { reply: OrderInfo[] };
  'POST /v1/shop/orders': { body: CreateOrderRequest; reply: CreateOrderResponse };
  /** The payment sheet was closed: the limit of the month is free again. Never while the store still decides. */
  'DELETE /v1/shop/orders/:id': { reply: Ok };
  /** The store has the order, and somebody still has to agree or to pay in cash. It counts for the limit for three days. */
  'POST /v1/shop/orders/:id/waits': { reply: Ok };
  'POST /v1/shop/orders/:id/confirm': {
    body: ConfirmOrderRequest;
    reply: { order: OrderInfo; player?: PlayerResponse };
  };
  'POST /v1/store/apple/notifications': { body: { signedPayload: string }; reply: Ok };
  'POST /v1/store/google/notifications': { body: Record<string, unknown>; reply: Ok };

  // ---------------------------------------------------------------- admin console
  'POST /admin/api/login': { body: AdminLoginRequest; reply: AdminSession };
  'POST /admin/api/logout': { reply: Ok };
  'GET /admin/api/me': {
    reply: { email: string; role: AdminRole; needsOtpSetup: boolean; needsPasswordChange?: boolean };
  };
  /** uri is an otpauth:// address for an authenticator app. */
  'POST /admin/api/otp/setup': { reply: { secret: string; uri: string } };
  /** `password`, the current one, when another app is linked already: a stolen session alone must not replace it. */
  'POST /admin/api/otp/confirm': { body: { otp: string; password?: string }; reply: { recoveryCodes: string[] } };
  'GET /admin/api/metrics': { query: { days?: string }; reply: AdminMetrics };
  'GET /admin/api/players': { query: { query?: string; cursor?: string }; reply: Page<AdminPlayerRow> };
  'GET /admin/api/players/:id': { reply: AdminPlayerDetail };
  'POST /admin/api/players/:id/grant': { body: AdminGrantRequest; reply: { status: 'granted' | 'pending' } };
  /** One player, never the family. `reason` is for our log and never for the letter, `why` chooses the letter. */
  'POST /admin/api/players/:id/suspend': { body: PauseRequest; reply: PauseReply };
  /** Everybody in the family of this player. Whoever was paused alone before stays paused when the family plays again. */
  'POST /admin/api/players/:id/suspend-family': { body: PauseRequest; reply: PauseReply };
  'GET /admin/api/grants': { reply: PendingGrant[] };
  'POST /admin/api/grants/:id': { body: { approve: boolean }; reply: Ok };
  /** Whoever a person should look at, most points first, and behind them everybody who is paused, the longest pause first. */
  'GET /admin/api/risk': { reply: RiskRow[] };
  'POST /admin/api/risk/:id': {
    body: { decision: 'suspend'; note: string; why: PauseReason } | { decision: 'clear'; note: string };
    reply: PauseReply;
  };
  'GET /admin/api/orders': { query: { status?: string; cursor?: string }; reply: Page<AdminOrder> };
  'POST /admin/api/orders/:id/refund': { body: { reason: string }; reply: AdminOrder };
  'GET /admin/api/live': { reply: LiveConfig };
  /** Refused with a list of problems when the content check fails. */
  'PUT /admin/api/live': { body: LiveConfig; reply: LiveConfig };
  'GET /admin/api/audit': { query: { cursor?: string }; reply: Page<AuditRow> };
  'GET /admin/api/staff': { reply: StaffMember[] };
  /** The new member gets a one-time password that must be changed at the first login. */
  'POST /admin/api/staff': {
    body: { email: string; role: AdminRole };
    reply: { member: StaffMember; oneTimePassword: string };
  };
  /** newPassword: the old one was forgotten. The answer has a one-time password, and the authenticator app stays linked. */
  'PATCH /admin/api/staff/:id': {
    body: { role?: AdminRole; disabled?: boolean; resetOtp?: boolean; newPassword?: boolean };
    reply: StaffMember & { oneTimePassword?: string };
  };
  'POST /admin/api/password': { body: { current: string; next: string }; reply: Ok };
  'GET /admin/api/assets': { reply: AssetManifest };
  'GET /admin/api/health': {
    reply: HealthResponse & {
      jobs: Array<{ name: string; lastRun?: number; ok: boolean; detail?: string }>;
      integrityMode: string;
      storeProviders: string[];
    };
  };
}

export type RouteId = keyof ApiRoutes;
export type RouteBody<R extends RouteId> = ApiRoutes[R] extends { body: infer B } ? B : undefined;
export type RouteReply<R extends RouteId> = ApiRoutes[R]['reply'];
export type RouteQuery<R extends RouteId> = ApiRoutes[R] extends { query: infer Q } ? Q : undefined;

type ParamsOf<Path extends string> = Path extends `${string}:${infer Name}/${infer Rest}`
  ? Name | ParamsOf<Rest>
  : Path extends `${string}:${infer Name}`
    ? Name
    : never;
export type RouteParams<R extends RouteId> = Record<ParamsOf<R>, string>;

/** Fills ':name' parameters and the query: ['POST', '/v1/gifts/abc/open']. */
export function routeUrl<R extends RouteId>(
  route: R,
  params?: Partial<RouteParams<R>>,
  query?: Record<string, string | undefined>,
): [method: string, url: string] {
  const [method, path] = route.split(' ') as [string, string];
  const filled = path.replace(/:(\w+)/g, (_, name: string) => {
    const value = (params as Record<string, string> | undefined)?.[name];
    if (value === undefined) throw new Error(`Missing route parameter "${name}"`);
    return encodeURIComponent(value);
  });
  const search = Object.entries(query ?? {})
    .filter((e): e is [string, string] => e[1] !== undefined)
    // a browser sends ' as %27, and the signature is about what arrives
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v).replaceAll("'", '%27')}`)
    .join('&');
  return [method, search ? `${filled}?${search}` : filled];
}

/** Routes that need a fresh integrity proof besides the signature, see docs/SECURITY.md. */
export const PROOF_ROUTES: readonly RouteId[] = [
  'POST /v1/player/import',
  'POST /v1/shop/orders',
  'POST /v1/shop/orders/:id/confirm',
  'POST /v1/trades',
  'POST /v1/trades/:id/answer',
  'POST /v1/trades/:id/confirm',
  'POST /v1/gifts',
  'POST /v1/approvals/:id',
  'DELETE /v1/account',
  'DELETE /v1/family/players/:id',
];

// ---------------------------------------------------------------- admin access

export type AdminRouteId = Extract<RouteId, `${string} /admin/api/${string}`>;

/** Ordered: every role may also do what the roles before it may do. */
export const ADMIN_ROLES: readonly AdminRole[] = ['viewer', 'support', 'editor', 'owner'];

/**
 * Lowest role that may call each admin route. The server refuses the others, the console does not even show them.
 * Viewers see numbers and content, but no families. Support helps families. Editors change the running game.
 * Owners look after the staff and read the audit log.
 */
export const ADMIN_ACCESS: Record<Exclude<AdminRouteId, 'POST /admin/api/login'>, AdminRole> = {
  'POST /admin/api/logout': 'viewer',
  'GET /admin/api/me': 'viewer',
  'POST /admin/api/otp/setup': 'viewer',
  'POST /admin/api/otp/confirm': 'viewer',
  'POST /admin/api/password': 'viewer',
  'GET /admin/api/metrics': 'viewer',
  'GET /admin/api/health': 'viewer',
  'GET /admin/api/live': 'viewer',
  'GET /admin/api/assets': 'viewer',
  'GET /admin/api/players': 'support',
  'GET /admin/api/players/:id': 'support',
  'POST /admin/api/players/:id/grant': 'support',
  'POST /admin/api/players/:id/suspend': 'support',
  'POST /admin/api/players/:id/suspend-family': 'support',
  'GET /admin/api/grants': 'support',
  'POST /admin/api/grants/:id': 'support',
  'GET /admin/api/risk': 'support',
  'POST /admin/api/risk/:id': 'support',
  'GET /admin/api/orders': 'support',
  'POST /admin/api/orders/:id/refund': 'support',
  'PUT /admin/api/live': 'editor',
  'GET /admin/api/audit': 'owner',
  'GET /admin/api/staff': 'owner',
  'POST /admin/api/staff': 'owner',
  'PATCH /admin/api/staff/:id': 'owner',
};

export const adminMay = (role: AdminRole, route: keyof typeof ADMIN_ACCESS): boolean =>
  ADMIN_ROLES.indexOf(role) >= ADMIN_ROLES.indexOf(ADMIN_ACCESS[route]);
