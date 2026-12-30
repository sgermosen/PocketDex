import { content } from '@game/content';
import type { FriendInfo, GiftInfo } from '@game/core';
import { BALANCE, DEFAULT_AVATAR } from '@game/core';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import { NetError } from '../../src/contracts/services.ts';
import {
  forReading,
  inHalves,
  inRows,
  isLarge,
  isLow,
  mayTryAgain,
  outcomeOf,
  readCode,
  seatsIn,
  sorted,
  whyNot,
} from '../../src/features/friends/friends.ts';
import type { Opening, Shake } from '../../src/features/friends/gifts.ts';
import {
  giveTo,
  hadEnough,
  lyingThere,
  NOTHING_GIVEN,
  opening,
  STILL,
  shake,
  treatsOf,
} from '../../src/features/friends/gifts.ts';
import type { Drawer, Kept } from '../../src/features/friends/hands.ts';
import { createHands, handsOf } from '../../src/features/friends/hands.ts';
import { LEGAL } from '../../src/generated/legal.ts';
import { inviteLink } from '../../src/nav/invite.ts';

const en = createTranslator('en');
const es = createTranslator('es-MX');
const CODE = 'BCDF2345';

const info = (nickname: string, more: Partial<FriendInfo> = {}): FriendInfo => ({
  playerId: nickname,
  nickname,
  avatar: DEFAULT_AVATAR,
  level: 7,
  family: false,
  status: 'friend',
  ...more,
});
const names = (friends: readonly FriendInfo[]): string[] => friends.map(({ nickname }) => nickname);

describe('the table of the friends', () => {
  it('puts everybody into the group that says who decides now', () => {
    const table = sorted(
      [
        info('Brave Otter', { status: 'incoming' }),
        info('Kind Kite', { status: 'waitingParent' }),
        info('Swift Acorn', { status: 'outgoing' }),
        info('Merry Comet'),
      ],
      en,
    );
    expect(names(table.asking)).toEqual(['Brave Otter']);
    expect(names(table.waiting)).toEqual(['Kind Kite']);
    expect(names(table.asked)).toEqual(['Swift Acorn']);
    expect(names(table.close)).toEqual(['Merry Comet']);
  });

  it('never shows the own family, whatever the server says about it', () => {
    const table = sorted(
      (['friend', 'incoming', 'outgoing', 'waitingParent'] as const).map((status) =>
        info(`Kind ${status}`, { family: true, status }),
      ),
      en,
    );
    expect(Object.values(table).flat()).toEqual([]);
  });

  it('sits in the order of the names that people see, never of levels or of days', () => {
    const friends = [
      info('Brave Pancake', { level: 40 }),
      info('Kind Acorn', { level: 0 }),
      info('Merry Lantern', { level: 3 }),
    ];
    expect(names(sorted(friends, en).close)).toEqual(['Brave Pancake', 'Kind Acorn', 'Merry Lantern']);
    // the same three in Spanish, where the noun comes first
    const spanish = names(sorted(friends, es).close).map(es.nickname);
    expect(spanish).toEqual([...spanish].sort((a, b) => a.localeCompare(b, 'es')));
    expect(spanish).not.toEqual(friends.map(({ nickname }) => es.nickname(nickname)));
  });

  it('leaves questions in the order in which they came, so that none slides away from under a finger', () => {
    const asks = ['Merry Lantern', 'Brave Pancake'].map((name) => info(name, { status: 'incoming' }));
    expect(names(sorted(asks, en).asking)).toEqual(['Merry Lantern', 'Brave Pancake']);
  });

  it('has three seats side by side on every phone, more on a tablet, and two with big letters', () => {
    expect([288, 358, 560].map((width) => seatsIn(width, 1))).toEqual([3, 3, 5]);
    expect(seatsIn(288, 1.4)).toBe(2);
    expect(seatsIn(40, 1.7)).toBe(1);
    expect(inRows([1, 2, 3, 4, 5], 3)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(inRows([], 3)).toEqual([]);
    expect([320, 430, 700, 744, 1024].map(isLarge)).toEqual([false, false, false, true, true]);
    expect([480, 568, 640, 844].map(isLow)).toEqual([true, true, false, false]);
  });
});

describe('the rules that everybody reads together', () => {
  it.each(['en', 'es'] as const)('begin with the first rule in %s, and nothing of the text is lost', (language) => {
    const text = LEGAL[language]['community-rules'];
    const { title, blocks } = forReading(text);
    expect(title.length).toBeGreaterThan(5);
    expect(blocks).toHaveLength(text.blocks.length - 1);
    expect(new Set(blocks)).toEqual(new Set(text.blocks.slice(1)));
    expect(JSON.stringify(blocks.at(-1))).toContain(text.version);
    expect(JSON.stringify(blocks.slice(0, -1))).not.toContain(text.version);
    expect(blocks[1]).toMatchObject({ kind: 'list', style: 'numbers' });
  });
});

describe('what the camera has seen', () => {
  it('is the code of somebody, however it was typed', () => {
    for (const typed of [CODE, 'bcdf2345', 'BCDF 2345', ' bcdf-2345 ']) expect(readCode(typed)).toEqual({ code: CODE });
  });

  it('is not the key for a family, which looks the same', () => {
    expect(readCode(inviteLink(CODE))).toEqual({ family: true });
  });

  it('is nothing at all when it is a page of somebody, half a code, or a sign that no code has', () => {
    for (const text of ['', 'https://example.com/BCDF2345', 'BCDF234', 'BCDF23456', 'BCDF2341', 'AEIOU234'])
      expect(readCode(text)).toBeNull();
  });

  it('is shown in two halves', () => {
    expect(inHalves(CODE)).toBe('BCDF 2345');
    expect(readCode(inHalves(CODE))).toEqual({ code: CODE });
  });
});

describe('what has become of a letter', () => {
  it('says whose yes is missing', () => {
    const child = info('Kind Kite', { status: 'waitingParent' });
    expect(outcomeOf(child, [])).toBe('both');
    expect(outcomeOf(child, [child])).toBe('both');
    // they were quicker, and a grown-up over there has agreed already
    expect(outcomeOf(child, [info('Kind Kite', { status: 'incoming' })])).toBe('mine');
    expect(outcomeOf(info('Kind Kite', { status: 'outgoing' }), [])).toBe('other');
  });
  it('is a friendship at once when the others have said yes before', () => {
    expect(outcomeOf(info('Kind Kite'), [info('Kind Kite', { status: 'incoming' })])).toBe('made');
    expect(outcomeOf(info('Kind Kite'), [])).toBe('made');
  });
  it('was not needed for a friend, and not for the own family', () => {
    expect(outcomeOf(info('Kind Kite'), [info('Kind Kite')])).toBe('already');
    expect(outcomeOf(info('Kind Kite', { family: true }), [info('Kind Kite', { family: true })])).toBe('relative');
  });
});

describe('a no of the server', () => {
  const said = (code: string, status = 409): string => whyNot(en, new NetError(code, 'For developers', status));

  it('means something else here than on other pages', () => {
    expect(said('code', 404)).toBe(en('friends.find.code'));
    expect(said('invalid', 400)).toBe(en('friends.find.own'));
    expect(said('busy')).toContain(`${BALANCE.limits.friendRequestsOpen} letters`);
    expect(said('lifetimeCap')).toContain(`${BALANCE.limits.friendsMax} friends`);
  });
  it('is a tired server, not five letters, when everything there is busy', () => {
    expect(said('busy', 503)).not.toContain('letters');
  });
  it('can only be asked once more when nobody has answered', () => {
    const again = (code: string, status = 0): boolean => mayTryAgain(new NetError(code, 'For developers', status));
    expect(again('offline') && again('timeout') && again('http502', 502) && again('busy', 503)).toBe(true);
    expect(again('code', 404) || again('invalid', 400) || again('slowDown', 429) || again('busy', 409)).toBe(false);
    expect(mayTryAgain(new Error('something else'))).toBe(false);
  });
  it('has the words of all pages for everything else', () => {
    expect(said('offline', 0)).toBe(en('problems.offline'));
    expect(said('slowDown', 429)).not.toContain('slowDown');
    expect(whyNot(es, new NetError('code', 'For developers', 404))).toBe(es('friends.find.code'));
  });
});

describe('treats to give', () => {
  it('are those in the bag, most first, and nothing else from it', () => {
    const [few, many, gone] = content.items.filter(({ kind }) => kind === 'treat');
    const other = content.items.find(({ kind }) => kind !== 'treat')!;
    const bag = { [few!.id]: 1, [many!.id]: 6, [gone!.id]: 0, [other.id]: 9, 'from-the-future': 3 };
    expect(treatsOf(content, bag)).toEqual([
      { item: many, count: 6 },
      { item: few, count: 1 },
    ]);
    expect(treatsOf(content, {})).toEqual([]);
  });
});

describe('the parcels that lie there', () => {
  const parcel = (id: string, day: number): GiftInfo => ({
    id,
    from: { playerId: 'p2', nickname: 'Kind Kite' },
    emote: 'hi',
    grants: [],
    createdAt: day * 86_400_000,
  });
  it('come oldest first, and stay away once they were opened here', () => {
    const list = [parcel('new', 3), parcel('old', 1), parcel('same day', 1)];
    expect(lyingThere(list, new Set()).map(({ id }) => id)).toEqual(['old', 'same day', 'new']);
    expect(lyingThere(list, new Set(['old'])).map(({ id }) => id)).toEqual(['same day', 'new']);
  });
  it('wait for the next version when this one does not know their picture', () => {
    const newer = { ...parcel('newer', 1), emote: 'a dragon' as GiftInfo['emote'] };
    expect(lyingThere([newer, parcel('known', 2)], new Set()).map(({ id }) => id)).toEqual(['known']);
  });
});

describe('shaking', () => {
  const after = (...way: number[]): Shake => way.reduce(shake, STILL);

  it('counts every time the finger turns round', () => {
    expect(after(20, 45).turns).toBe(0);
    expect(after(45, 10, -20).turns).toBe(1);
    expect(after(45, -20, 45).turns).toBe(2);
    expect(after(-45, 20, -45, 20).turns).toBe(3);
  });
  it('measures a turn from the furthest place, so a small hand that moves far counts like a big one', () => {
    expect(after(60, 90, 61).turns).toBe(0);
    expect(after(60, 90, 60).turns).toBe(1);
  });
  it('takes no notice of a finger that trembles, or that only pulls', () => {
    expect(after(12, -12, 14, -9, 11, -15).turns).toBe(0);
    expect(after(30, 60, 90, 140, 200).turns).toBe(0);
  });
});

describe('a parcel', () => {
  const after = (...actions: Parameters<typeof opening>[1][]): Opening => actions.reduce(opening, 'closed' as Opening);

  it('opens with the second shake', () => {
    expect(after('shake')).toBe('loose');
    expect(after('shake', 'answer')).toBe('ready');
    expect(after('shake', 'answer', 'shake')).toBe('open');
  });
  it('waits for a slow answer, and then opens by itself', () => {
    expect(after('shake', 'shake')).toBe('wait');
    expect(after('shake', 'shake', 'shake')).toBe('wait');
    expect(after('shake', 'shake', 'answer')).toBe('open');
  });
  it('is closed again when nobody answered', () => {
    expect(after('shake', 'problem')).toBe('closed');
    expect(after('shake', 'shake', 'problem')).toBe('closed');
    expect(after('shake', 'problem', 'shake', 'answer', 'shake')).toBe('open');
  });
  it('stays open, whatever comes', () => {
    for (const late of ['shake', 'answer', 'problem'] as const) expect(opening('open', late)).toBe('open');
  });
});

describe('the parcel in the hands', () => {
  const parcel: GiftInfo = {
    id: 'g1',
    from: { playerId: 'p2', nickname: 'Kind Kite' },
    emote: 'hi',
    grants: [],
    createdAt: 0,
  };
  /** What stays on the phone when the app is closed. */
  function createDrawer(): Drawer & { kept: Kept | null } {
    const drawer = {
      kept: null as Kept | null,
      get: async () => drawer.kept,
      set: async (kept: Kept) => {
        drawer.kept = kept;
      },
      remove: async () => {
        drawer.kept = null;
      },
    };
    return drawer;
  }
  /** A server that answers when the test says so. The same drawer once more = the app was closed and opened again. */
  function withServer(drawer: Drawer = createDrawer()) {
    const waiting: { id: string; answer(): void; refuse(error: unknown): void }[] = [];
    const hands = createHands(
      (id) => new Promise((answer, refuse) => waiting.push({ id, answer: () => answer(null), refuse })),
      drawer,
    );
    const settle = () => new Promise((done) => setTimeout(done, 0));
    return { hands, waiting, settle, now: (playerId = 'me') => handsOf(hands.store.getState(), playerId) };
  }

  it('asks the server once, with the first shake, however often it is shaken', async () => {
    const { hands, waiting, settle, now } = withServer();
    for (let i = 0; i < 4; i++) hands.shake('me', parcel);
    expect(waiting.map(({ id }) => id)).toEqual(['g1']);
    expect(now().state).toBe('wait');
    waiting[0]!.answer();
    await settle();
    expect(now()).toMatchObject({ state: 'open', parcel });
  });

  it('is still there with loose paper when somebody has left after the first shake', async () => {
    const { hands, waiting, settle, now } = withServer();
    hands.shake('me', parcel);
    waiting[0]!.answer();
    await settle();
    expect(now()).toMatchObject({ state: 'ready', parcel });
    hands.shake('me', parcel);
    expect(now().state).toBe('open');
    hands.putAway(parcel.id);
    expect(now()).toMatchObject({ parcel: null, state: 'closed' });
    expect(lyingThere([parcel], now().away)).toEqual([]);
  });

  it('is closed again when the postman sleeps, says why, and asks anew at the next shake', async () => {
    const { hands, waiting, settle, now } = withServer();
    const offline = new NetError('offline', 'For developers');
    hands.shake('me', parcel);
    waiting[0]!.refuse(offline);
    await settle();
    expect(now()).toMatchObject({ state: 'closed', error: offline, parcel });
    hands.shake('me', parcel);
    expect(now()).toMatchObject({ state: 'loose', error: null });
    expect(waiting).toHaveLength(2);
  });

  it('is put away without a word when the friendship has ended in the meantime', async () => {
    const { hands, waiting, settle, now } = withServer();
    hands.shake('me', parcel);
    waiting[0]!.refuse(new NetError('notFound', 'For developers', 404));
    await settle();
    expect(now()).toMatchObject({ parcel: null, error: null });
    expect(now().away.has(parcel.id)).toBe(true);
  });

  it('is never seen by somebody else on the same phone', () => {
    const { hands, now } = withServer();
    hands.shake('me', parcel);
    expect(now('sister')).toMatchObject({ parcel: null, state: 'closed' });
    expect(now('me').parcel).toBe(parcel);
  });

  it('comes back with its bow tied when the app was closed after the first shake: the server does not tell of it again', async () => {
    const drawer = createDrawer();
    withServer(drawer).hands.shake('me', parcel);
    const { hands, waiting, settle, now } = withServer(drawer);
    expect(hands.store.getState().owner, 'nobody has looked into the drawer yet').toBeNull();
    await hands.find('me');
    expect(hands.store.getState()).toMatchObject({ owner: 'me', parcel, state: 'closed' });
    hands.shake('me', parcel);
    expect(waiting.map(({ id }) => id)).toEqual(['g1']);
    waiting[0]!.answer();
    await settle();
    hands.shake('me', parcel);
    expect(now().state).toBe('open');
    hands.putAway(parcel.id);
    expect(drawer.kept, 'it was seen, so nothing of it stays on the phone').toBeNull();
  });

  it('does not come back once its picture was on the screen, even when the app is closed in that moment', async () => {
    const drawer = createDrawer();
    const { hands, waiting, settle, now } = withServer(drawer);
    hands.shake('me', parcel);
    hands.shake('me', parcel);
    waiting[0]!.answer();
    await settle();
    expect(now().state).toBe('open');
    expect(drawer.kept, 'the sheet may have been closed in the meantime').not.toBeNull();
    hands.seen();
    expect(drawer.kept).toBeNull();
  });

  it('does not come back to somebody else, and does not stay on the phone then', async () => {
    const drawer = createDrawer();
    withServer(drawer).hands.shake('me', parcel);
    const { hands, now } = withServer(drawer);
    await hands.find('sister');
    expect(hands.store.getState().owner).toBe('sister');
    expect(now('sister').parcel).toBeNull();
    expect(drawer.kept).toBeNull();
  });

  it('stays in the drawer when only this version of the game does not know its picture', async () => {
    const drawer = createDrawer();
    drawer.kept = { owner: 'me', parcel: { ...parcel, emote: 'a dragon' as GiftInfo['emote'] } };
    const { hands, now } = withServer(drawer);
    await hands.find('me');
    expect(now().parcel).toBeNull();
    expect(drawer.kept).not.toBeNull();
  });

  it('opens on a phone that can keep nothing', async () => {
    const full = () => Promise.reject(new Error('The phone is full'));
    const { hands, waiting, settle, now } = withServer({ get: full, set: full, remove: full });
    await hands.find('me');
    hands.shake('me', parcel);
    hands.shake('me', parcel);
    waiting[0]!.answer();
    await settle();
    expect(now().state).toBe('open');
    hands.putAway(parcel.id);
    await settle();
    expect(now().parcel).toBeNull();
  });

  it('is not changed for another one by a drawer that opens slowly', async () => {
    const drawer = createDrawer();
    drawer.kept = { owner: 'me', parcel };
    const { hands, now } = withServer(drawer);
    const finding = hands.find('me');
    const other = { ...parcel, id: 'g2' };
    hands.shake('me', other);
    await finding;
    expect(now()).toMatchObject({ parcel: other, state: 'loose' });
  });
});

describe('one parcel a day for each person', () => {
  it('is known before somebody has packed for nothing', () => {
    const given = giveTo(NOTHING_GIVEN, '2026-05-30', 'ana');
    expect(hadEnough(given, '2026-05-30', 'ana')).toBe(true);
    expect(hadEnough(given, '2026-05-30', 'zoe')).toBe(false);
  });
  it('and only so many in all', () => {
    const people = Array.from({ length: BALANCE.limits.giftsPerDay }, (_, i) => `person ${i}`);
    const given = people.reduce((so, to) => giveTo(so, '2026-05-30', to), NOTHING_GIVEN);
    expect(hadEnough(given, '2026-05-30', 'zoe')).toBe(true);
  });
  it('is forgotten on the next day', () => {
    const given = giveTo(NOTHING_GIVEN, '2026-05-30', 'ana');
    expect(hadEnough(given, '2026-05-31', 'ana')).toBe(false);
    expect(giveTo(given, '2026-05-31', 'zoe')).toEqual({ page: '2026-05-31', to: ['zoe'] });
  });
});
