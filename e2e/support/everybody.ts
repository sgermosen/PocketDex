/**
 * The way through every screen of the app, for tests that try all of them as somebody: with large letters, in calm mode, by ear.
 * Whoever builds a screen adds its line to WAYS. Without it nothing compiles.
 *
 *   await game.open(openAs());
 *   await everywhere(game, ALL_SCREENS, async (screen, place) => { await game.picture(place); });
 */
import { content } from '@game/content';
import type {
  ApprovalInfo,
  Creature,
  FriendInfo,
  GiftInfo,
  OfferedCreature,
  RouteId,
  RouteReply,
  TradeInfo,
} from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import type { Locator } from '@playwright/test';
import type { ScreenId, Screens } from '../../apps/mobile/src/contracts/nav.ts';
import type { GameControls } from '../../apps/mobile/src/debug/controls.ts';
import type { Game, OpenOptions } from './game.ts';
import { expect } from './game.ts';
import { goToStage } from './journey.ts';

/** The third day of the big autumn festival, a Friday afternoon. */
const DAY = '2026-10-30T15:00';
const HERE = [
  ...['snoozle', 'soxolo', 'mallowink', 'plumpo', 'fortling', 'grandoze', 'escargogo'],
  ...['flaplet', 'blockle', 'pillowallop', 'lampkin'],
];
const uidOf = (speciesId: string): string => `${speciesId}-0`;

/** guest: nobody has an account. family: four people at one table, and a server that answers with ANSWERS. */
type Home = 'new' | 'guest' | 'family';
interface Way<S extends ScreenId> {
  home: Home;
  params?: Screens[S];
  /** What has to be true first. Runs inside of the app: it knows nothing but `g`. */
  before?: (g: GameControls) => unknown;
  /** The screen itself uses up what `before` has made, so that nobody comes back to it without that. */
  once?: true;
  /** Leaves the world as it was. */
  after?: (g: GameControls) => unknown;
  /** The mark of what comes a moment later, when the greeting is over. */
  until?: string;
  /** Other pages of the same screen that look nothing like the first one, by a short name: somebody writes there, or answers. */
  more?: Record<string, Page<S>>;
}
interface Page<S extends ScreenId> {
  params?: Screens[S];
  /** The mark of the button that leads there. */
  touch?: string;
}
/** A screen, or one more page of it: "account", "account-login". The name of its pictures. */
export type Place = ScreenId | `${ScreenId}-${string}`;
const screenOf = (place: Place): Screen => place.split('-')[0] as Screen;
/** Who nobody has built yet is left out by itself. The order is the order of the visit: a walk and an account do not go away again. */
const WAYS: { [S in Exclude<ScreenId, 'gallery'>]: Way<S> } = {
  welcome: { home: 'new' },
  globe: { home: 'guest' },
  ways: { home: 'guest' },
  quests: { home: 'guest' },
  album: { home: 'guest' },
  species: { home: 'guest', params: { id: 'snoozle' } },
  creature: { home: 'guest', params: { uid: uidOf('soxolo') } },
  glowUp: { home: 'guest', params: { uid: uidOf('snoozle') } },
  garden: { home: 'guest' },
  bag: { home: 'guest' },
  shop: { home: 'guest' },
  wardrobe: { home: 'guest' },
  photo: { home: 'guest', params: { uids: [uidOf('snoozle'), uidOf('plumpo')] } },
  saga: { home: 'guest' },
  stage: { home: 'guest', params: { id: 'ch-04' } },
  match: { home: 'guest', params: { stage: 'ch-04' } },
  story: { home: 'guest', params: { beats: 'intro', realm: 'cozy-hollow' } },
  // the confetti of the first visit would fall over the next screens, too
  festival: { home: 'guest', after: () => new Promise((done) => setTimeout(done, 3_000)) },
  settings: { home: 'guest' },
  credits: { home: 'guest' },
  legal: {
    home: 'guest',
    params: { text: 'privacy-for-children' },
    more: { grownUps: { params: { text: 'privacy-notice' } } },
  },
  account: { home: 'guest', params: { step: 'register' }, more: { login: { params: { step: 'login' } } } },
  joinFamily: {
    home: 'guest',
    more: {
      read: { touch: 'pairing-join-child' },
      code: { params: { code: 'ABCD2345' }, touch: 'pairing-join-child' },
    },
  },
  placeGlobe: { home: 'guest' },
  handshake: { home: 'guest' },
  encounter: {
    home: 'guest',
    before: async (g) => {
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('flaplet') }, mode: 'steps' });
    },
    until: 'feeling-question',
    after: (g) => g.run({ type: 'purify.leave' }),
  },
  campfire: {
    home: 'guest',
    once: true,
    before: async (g) => {
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      await g.walk(320, 45);
    },
  },
  coop: { home: 'family', params: { stage: 'ch-04' }, until: 'know-code' },
  family: { home: 'family' },
  friends: { home: 'family' },
  trades: { home: 'family' },
  gifts: { home: 'family' },
  parents: { home: 'family' },
  safety: { home: 'family' },
  report: { home: 'family' },
  approvals: { home: 'family' },
  familyStore: { home: 'family' },
  pairPhone: {
    home: 'family',
    more: { code: { params: { kid: 'p1' } }, add: { params: { add: true } }, invite: { touch: 'pairing-invite' } },
  },
};

type Screen = keyof typeof WAYS;

const LOOKS = [
  DEFAULT_AVATAR,
  { ...DEFAULT_AVATAR, skin: 's2', hair: 'bun', hairColor: 'ginger', color: '#17918b' },
  { ...DEFAULT_AVATAR, skin: 's5', hair: 'curly', hairColor: 'black', color: '#ffbf3a' },
  { ...DEFAULT_AVATAR, skin: 's1', hair: 'long', hairColor: 'blond', color: '#d2437a' },
] satisfies Array<typeof DEFAULT_AVATAR>;
/** Long names, because short ones fit everywhere. */
const [MUM, KID, LITTLE, GRANDPA] = [
  { playerId: 'p0', nickname: 'Whistling Hedgehog', avatar: LOOKS[0]!, level: 12 },
  { playerId: 'p1', nickname: 'Brave Lantern', avatar: LOOKS[1]!, level: 9 },
  { playerId: 'p2', nickname: 'Sunny Acorn', avatar: LOOKS[2]!, level: 4 },
  { playerId: 'p3', nickname: 'Dancing Teapot', avatar: LOOKS[3]!, level: 7 },
] as const;
const shown = (uid: string, speciesId: string): OfferedCreature => ({
  uid,
  speciesId,
  level: 8,
  prismatic: false,
  size: 'normal',
  metRealm: 'cozy-hollow',
});

type Answers = { [R in RouteId]?: RouteReply<R> };
function answers(now: number): Answers {
  const friends: FriendInfo[] = [
    { ...KID, family: true, status: 'friend' },
    { ...LITTLE, family: true, status: 'friend' },
    { ...GRANDPA, family: true, status: 'friend' },
    { ...FRIEND, playerId: 'f1', status: 'friend' },
    { ...FRIEND, playerId: 'f2', nickname: 'Humming Pebble', level: 0, status: 'incoming' },
  ];
  const gifts: GiftInfo[] = [
    {
      id: 'g1',
      from: KID,
      emote: 'hug',
      grants: [{ type: 'item', id: 'strawberry', qty: 1 }],
      createdAt: now - 3_600_000,
    },
  ];
  const trades: TradeInfo[] = [
    {
      id: 't1',
      from: { ...KID, offer: shown('x1', 'flaplet'), confirmed: false },
      to: { ...MUM, offer: shown('blockle-0', 'blockle'), confirmed: false },
      status: 'answered',
      createdAt: now - 3_600_000,
      expiresAt: now + 86_400_000,
    },
  ];
  const approvals: ApprovalInfo[] = [
    { id: 'a1', kind: 'friend', kid: KID, title: '', detail: '', createdAt: now, other: { ...FRIEND, playerId: 'f3' } },
    {
      id: 'a2',
      kind: 'trade',
      kid: LITTLE,
      title: '',
      detail: '',
      createdAt: now,
      other: { ...FRIEND, playerId: 'f1' },
      trade: { give: shown('x2', 'plumpo'), get: shown('x3', 'mallowink') },
    },
  ];
  const day = (ago: number) => new Date(now - ago * 86_400_000).toISOString().slice(0, 10);
  const days = Array.from({ length: 7 }, (_, i) => ({
    dayKey: day(6 - i),
    meters: [0, 1240, 0, 860, 2105, 0, 640][i]!,
    minutes: [0, 34, 0, 22, 51, 0, 18][i]!,
    purified: [0, 6, 0, 4, 9, 0, 3][i]!,
    talks: [0, 2, 0, 1, 1, 0, 1][i]!,
  }));
  return {
    'GET /v1/friends': friends,
    'GET /v1/gifts': gifts,
    'GET /v1/trades': trades,
    'GET /v1/approvals': approvals,
    'GET /v1/family/report': {
      days: 7,
      members: [MUM, KID, LITTLE, GRANDPA].map(({ playerId, nickname }, i) => ({
        playerId,
        nickname,
        role: i === 0 || i === 3 ? 'adult' : 'kid',
        days,
      })),
    },
    'GET /v1/shop/orders': [],
    'GET /v1/sessions': [],
    'POST /v1/family/players/:id/pair-code': { code: 'ABCD2345', expiresAt: now + 600_000 },
  };
}
/** Nobody has a longer name, in either language: it is made of two words of the lists. */
const FRIEND = { nickname: 'Whistling Ladybird', avatar: LOOKS[3]!, level: 15, family: false };

/** Somebody who has played for some weeks: friends, a full bag, a globe that waits for its Cheer-Off, and one friend that may glow up. */
async function furnish(game: Game): Promise<void> {
  await game.do(
    (g, { here, bag }) => {
      // written, not given: gifts are announced with notes, and those would lie over the pictures
      g.stores.game.setState(({ player, content }) => {
        const creature = (speciesId: string): Creature => ({
          uid: `${speciesId}-0`,
          speciesId,
          level: 24,
          love: 800,
          prismatic: false,
          size: 'normal',
          metAt: g.now() - 864e5,
          metRealm: 'cozy-hollow',
          origin: 'wild',
          buddyMeters: 2_400,
          sinceGlowUp: 2_400,
        });
        const met = content.species.slice(0, 60).map(({ id }) => id);
        return {
          player: {
            ...player,
            creatures: Object.fromEntries(here.map((id) => [`${id}-0`, creature(id)])),
            team: here.slice(0, 3).map((id) => `${id}-0`),
            buddy: `${here[1]}-0`,
            album: Object.fromEntries([...met, ...here].map((id) => [id, { seen: 2, purified: 1, prismatic: 0 }])),
            bag,
            wallet: { thread: 4_800, buttons: 1_250 },
            pots: player.pots.map((pot) => ({
              ...pot,
              seed: {
                speciesId: here[5]!,
                pool: content.seedPools[0]!.species,
                meters: 800,
                walked: 260,
                plantedAt: g.now(),
              },
            })),
          },
        };
      });
    },
    { here: HERE, bag: Object.fromEntries(content.items.map(({ id }, i) => [id, (i % 3) + 1])) },
  );
  await goToStage(game, 'ch-04', { ready: true });
}

/** Four people at one table, without an account: nobody can fill a real one in a test that has one phone. */
async function sitDown(game: Game): Promise<void> {
  const now = await game.do((g) => g.now());
  await game.do(
    (g, { me, members, answers }) => {
      g.offline(true);
      const { net } = g.services;
      const real = net.call.bind(net) as (...all: unknown[]) => Promise<unknown>;
      const replies: Answers = { ...answers, 'GET /v1/family/players/:id/safety': g.state().player.safety };
      net.call = ((route: RouteId, ...rest: unknown[]) =>
        route in replies ? Promise.resolve(replies[route]) : real(route, ...rest)) as never;
      g.run({ type: 'sys.family', week: '2026-W44', others: 9, number: 0 });
      g.stores.session.setState({
        status: 'signedIn',
        role: 'adult',
        problem: null,
        playerId: me,
        emailVerified: true,
        email: 'lantern@family.test',
        friendCode: 'WXYZ6789',
        approvals: answers['GET /v1/approvals'] ?? [],
        family: { id: 'f1', name: 'Cosy Kettle', members },
      });
    },
    {
      me: MUM.playerId,
      answers: answers(now),
      members: [MUM, KID, LITTLE, GRANDPA].map((one, i) => ({
        ...one,
        role: i === 0 || i === 3 ? ('adult' as const) : ('kid' as const),
        ageBand: (['adult', 'kid', 'little', 'adult'] as const)[i]!,
      })),
    },
  );
}

/** One start of the app, and every screen that is built, one after the other. */
export async function everywhere(
  game: Game,
  screens: readonly ScreenId[],
  look: (screen: ScreenId, place: Place) => Promise<void>,
): Promise<void> {
  const built = await game.do((g) => Object.keys(g.screens()));
  const missing = Object.keys(WAYS).filter((id) => !built.includes(id));
  if (missing.length) console.log(`Not built yet, so nobody has seen: ${missing.join(', ')}`);
  let home: Home = 'new';
  for (const [id, way] of Object.entries(WAYS) as Array<[Screen, Way<Screen>]>) {
    if (!built.includes(id) || !screens.includes(id)) continue;
    if (way.home !== 'new' && home === 'new') {
      await game.do(async (g) => {
        g.guest({ ageBand: 'kid' });
        g.grownUp('yes');
        g.permit('camera', 'granted');
      });
      await furnish(game);
      // the HUD shows for a moment how much thread has come
      await game.page.waitForTimeout(3_000);
      home = 'guest';
    }
    if (way.home === 'family' && home === 'guest') {
      await sitDown(game);
      // the first quest of the family is done already, and stars come with it: everybody has read the notes before the visit goes on
      await game.do(({ nav }) => nav.reset('globe'));
      await game.page.waitForTimeout(1_200);
      await notesAreGone(game);
      home = 'family';
    }
    if (way.before) await game.do(way.before);
    for (const place of [id, ...Object.keys(way.more ?? {}).map((page) => `${id}-${page}` as const)]) {
      await enter(game, place);
      await look(id, place);
    }
    if (way.after) await game.do(way.after);
  }
}
/** Comes back to a screen that was left. */
export async function enterAgain(game: Game, place: Place): Promise<void> {
  const { once, before } = WAYS[screenOf(place)];
  if (once && before) await game.do(before);
  await enter(game, place);
}
/** Alone above the globe. */
async function enter(game: Game, place: Place): Promise<void> {
  const id = screenOf(place);
  const way: Way<Screen> = WAYS[id];
  const page = place === id ? null : way.more?.[place.slice(id.length + 1)];
  await game.do(
    ({ nav }, { id, params }) => {
      if (nav.current === id && id === 'welcome') return;
      nav.reset('globe');
      if (id !== 'globe') (nav.push as (screen: ScreenId, params?: unknown) => void)(id, params);
    },
    { id, params: page ? page.params : way.params },
  );
  await game.at(id);
  await expect(front(game)).toBeVisible();
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  if (page?.touch) {
    await game.page.getByTestId(page.touch).click();
    await expect(game.page.getByTestId(page.touch)).toHaveCount(0);
  }
  const { until } = way;
  if (until) await expect(game.page.getByTestId(until)).toBeVisible();
  await notesAreGone(game);
}
/** They come one after the other, with a breath in between, and would lie over the pictures. */
async function notesAreGone(game: Game): Promise<void> {
  const notes = game.page.getByTestId('toast');
  for (let quiet = 0; quiet < 3; quiet++) {
    if (await notes.count()) quiet = 0;
    await expect(notes).toHaveCount(0, { timeout: 20_000 });
    await game.page.waitForTimeout(120);
  }
}
/** What lies in front: the screen, or a small sheet over it. */
export const front = (game: Game): Locator =>
  game.page
    .locator('[data-testid^="screen-"]:not([aria-hidden=true]), [data-testid^="tray-"]:not([aria-hidden=true])')
    .last();

/** For somebody who opens the app for the first time. */
export const openAs = (options: OpenOptions = {}): OpenOptions => ({ as: 'new', at: DAY, ...options });
export const ALL_SCREENS = Object.keys(WAYS) as ScreenId[];
