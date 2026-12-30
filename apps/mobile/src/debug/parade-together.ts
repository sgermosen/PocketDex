/**
 * Screens of the parade on which other people are. An emulator has no server, so a family and two others are invented here, and this file answers for
 * it. When the next page is asked for, everybody goes home again: what comes after it belongs to a guest.
 */
import type { MemberInfo, OfferedCreature, RouteId, RouteReply, SpeciesId } from '@game/core';
import { BALANCE, DAY, DEFAULT_AVATAR } from '@game/core';
import { navStore } from '../nav/nav.ts';
import { front } from '../nav/stack.ts';
import type { GameControls } from './controls.ts';

type Step = (g: GameControls) => unknown;
type Replies = { [R in RouteId]?: RouteReply<R> };
type Person = Pick<MemberInfo, 'playerId' | 'nickname' | 'avatar' | 'level'>;

const ME: MemberInfo = {
  playerId: 'p0',
  nickname: 'Whistling Hedgehog',
  avatar: DEFAULT_AVATAR,
  level: 1,
  role: 'adult',
  ageBand: 'adult',
};
const KID: MemberInfo = {
  playerId: 'p1',
  nickname: 'Brave Lantern',
  avatar: { ...DEFAULT_AVATAR, skin: 's2', hair: 'bun', hairColor: 'ginger', color: '#17918b' },
  level: 9,
  role: 'kid',
  ageBand: 'kid',
};
const FRIEND: Person = {
  playerId: 'p2',
  nickname: 'Dancing Teapot',
  avatar: { ...DEFAULT_AVATAR, skin: 's5', hair: 'curly', hairColor: 'black', color: '#ffbf3a' },
  level: 7,
};
const SOMEBODY: Person = {
  playerId: 'p3',
  nickname: 'Humming Pebble',
  avatar: { ...DEFAULT_AVATAR, skin: 's1', hair: 'long', hairColor: 'blond', color: '#d2437a' },
  // as the server tells it before both families have agreed
  level: 0,
};

const shown = (speciesId: SpeciesId, level: number): OfferedCreature => ({
  uid: `shown-${speciesId}`,
  speciesId,
  level,
  prismatic: false,
  size: 'normal',
  metRealm: 'cozy-hollow',
});

function answers(now: number): Replies {
  const lasts = { createdAt: now, expiresAt: now + BALANCE.limits.tradeDays * DAY };
  return {
    'GET /v1/friends': [
      { ...KID, family: true, status: 'friend' },
      { ...FRIEND, family: false, status: 'friend' },
      { ...SOMEBODY, family: false, status: 'incoming' },
    ],
    'GET /v1/gifts': [
      { id: 'g1', from: KID, emote: 'hug', grants: [{ type: 'item', id: 'strawberry', qty: 1 }], createdAt: now },
      { id: 'g2', from: FRIEND, emote: 'hi', grants: [{ type: 'item', id: 'strawberry', qty: 1 }], createdAt: now },
    ],
    'GET /v1/trades': [
      {
        // more than a new keeper can lead: the table says with which level it begins here
        id: 't1',
        from: { ...ME, offer: shown('blockle', 6), confirmed: false },
        to: { ...FRIEND, offer: shown('flaplet', 12), confirmed: false },
        status: 'answered',
        ...lasts,
      },
      {
        id: 't2',
        from: { ...KID, offer: shown('plumpo', 4), confirmed: false },
        to: { ...ME, offer: null, confirmed: false },
        status: 'open',
        ...lasts,
      },
    ],
    'GET /v1/approvals': [
      { id: 'a1', kind: 'friend', kid: KID, title: '', detail: '', createdAt: now, other: SOMEBODY },
      {
        id: 'a2',
        kind: 'trade',
        kid: KID,
        title: '',
        detail: '',
        createdAt: now,
        other: FRIEND,
        trade: { give: shown('mallowink', 5), get: shown('fortling', 3) },
      },
    ],
  };
}

/** Gives back how everybody goes home. */
function sitDown(g: GameControls): () => void {
  const { net } = g.services;
  const { session } = g.stores;
  const { call } = net;
  const before = session.getState();
  const replies = answers(g.now());
  g.offline(true);
  net.call = ((route: RouteId, ...rest: unknown[]) =>
    route in replies
      ? Promise.resolve(replies[route])
      : (call as (...all: unknown[]) => unknown).call(net, route, ...rest)) as typeof call;
  session.setState({
    status: 'signedIn',
    role: 'adult',
    playerId: ME.playerId,
    emailVerified: true,
    friendCode: 'WXYZ6789',
    approvals: replies['GET /v1/approvals'] ?? [],
    family: { id: 'f1', name: 'Cosy Kettle', members: [ME, KID] },
  });
  return () => {
    net.call = call;
    session.setState(before);
    g.offline(false);
  };
}

export const together =
  (step: Step): Step =>
  async (g) => {
    // whoever still sits there from the last picture goes first
    g.nav.reset('globe');
    const goHome = sitDown(g);
    await step(g);
    const page = front(navStore.getState().stack)?.key;
    const stop = navStore.subscribe(({ stack }) => {
      if (front(stack)?.key === page) return;
      stop();
      goHome();
    });
  };
