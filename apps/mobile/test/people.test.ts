import type { FriendInfo, MemberInfo, ServerMessage } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { describe, expect, it } from 'vitest';
import { NetError } from '../src/contracts/services.ts';
import { createLoaded, isNews } from '../src/state/loaded.ts';
import { peopleOf } from '../src/state/people-of.ts';

const member = (playerId: string): MemberInfo => ({
  playerId,
  role: 'kid',
  nickname: `Brave ${playerId}`,
  ageBand: 'kid',
  avatar: DEFAULT_AVATAR,
  level: 3,
});
const friend = (playerId: string, status: FriendInfo['status'] = 'friend', family = false): FriendInfo => ({
  playerId,
  nickname: `Kind ${playerId}`,
  avatar: DEFAULT_AVATAR,
  level: 2,
  family,
  status,
});
const family = { members: [member('grandma'), member('me'), member('brother')] };
const names = (people: ReturnType<typeof peopleOf>): string[] => people.map(({ playerId }) => playerId);

describe('the people around a player', () => {
  it('are the family without me, then the friends, each in their order', () => {
    expect(peopleOf(family, 'me', [friend('zoe'), friend('ana')])).toEqual([
      { playerId: 'grandma', nickname: 'Brave grandma', avatar: DEFAULT_AVATAR, family: true },
      { playerId: 'brother', nickname: 'Brave brother', avatar: DEFAULT_AVATAR, family: true },
      { playerId: 'zoe', nickname: 'Kind zoe', avatar: DEFAULT_AVATAR, family: false },
      { playerId: 'ana', nickname: 'Kind ana', avatar: DEFAULT_AVATAR, family: false },
    ]);
  });

  it('nobody comes twice, whether the server lists the family among the friends or not', () => {
    const listed = [friend('grandma', 'friend', true), friend('brother', 'friend', true), friend('zoe')];
    expect(names(peopleOf(family, 'me', listed))).toEqual(['grandma', 'brother', 'zoe']);
    expect(names(peopleOf(family, 'me', [friend('grandma'), friend('zoe'), friend('zoe')]))).toEqual([
      'grandma',
      'brother',
      'zoe',
    ]);
    // the family of the session is not there yet: nobody becomes a friend for that time
    expect(names(peopleOf(null, 'me', listed))).toEqual(['zoe']);
  });

  it('whoever is still asked or asking is not among them', () => {
    const open = [friend('a', 'incoming'), friend('b', 'outgoing'), friend('c', 'waitingParent'), friend('me')];
    expect(peopleOf({ members: [member('me')] }, 'me', open)).toEqual([]);
    expect(peopleOf(null, null, [])).toEqual([]);
  });
});

/** A server that answers when the test says so. */
function slowServer() {
  const open: Array<{ yes(list: string[]): void; no(error: unknown): void }> = [];
  const source = createLoaded<readonly string[]>([], () => new Promise((yes, no) => open.push({ yes, no })));
  const see = (playerId: string | null) => source.look(source.shelf.getState(), playerId);
  return { source, see, open, answered: () => new Promise((go) => setTimeout(go)) };
}
const asleep = new NetError('offline', 'The server cannot be reached');

describe('a list of the server', () => {
  it('is loading until the first answer, and stays visible while it loads again', async () => {
    const { source, see, open, answered } = slowServer();
    expect(see('me').state).toBe('loading');
    void source.load('me');
    expect(see('me')).toMatchObject({ value: [], state: 'loading' });
    open[0]!.yes(['zoe']);
    await answered();
    expect(see('me')).toEqual({ value: ['zoe'], state: 'ready', error: null });
    void source.load('me');
    expect(see('me')).toMatchObject({ value: ['zoe'], state: 'ready' });
    open[1]!.yes(['zoe', 'ana']);
    await answered();
    expect(see('me').value).toEqual(['zoe', 'ana']);
  });

  it('keeps what it had when the next answer is a no, and shows that somebody tries again', async () => {
    const { source, see, open, answered } = slowServer();
    void source.load('me');
    open[0]!.yes(['zoe']);
    await answered();
    void source.load('me');
    open[1]!.no(asleep);
    await answered();
    expect(see('me')).toEqual({ value: ['zoe'], state: 'problem', error: asleep });
    // by itself: nothing moves on the screen. Because somebody wants it: it can be seen
    void source.load('me');
    expect(see('me').state).toBe('problem');
    void source.load('me', { again: true });
    expect(see('me')).toMatchObject({ value: ['zoe'], state: 'loading' });
    open[3]!.yes([]);
    await answered();
    expect(see('me')).toEqual({ value: [], state: 'ready', error: null });
  });

  it('believes only the answer to the newest question', async () => {
    const { source, see, open, answered } = slowServer();
    void source.load('me');
    void source.load('me');
    open[1]!.yes(['new']);
    await answered();
    open[0]!.yes(['old']);
    await answered();
    expect(see('me').value).toEqual(['new']);
    void source.load('me');
    void source.load('me');
    open[2]!.no(asleep);
    await answered();
    expect(see('me').state).toBe('ready');
  });

  it('lets whoever waits for an answer wait for the newest one', async () => {
    const { source, see, open, answered } = slowServer();
    let seen: readonly string[] | null = null;
    // somebody is about to pay and has to know what the others have bought
    void source.load('me').then(() => {
      seen = see('me').value;
    });
    // the network has just come back, and the page asks by itself
    void source.load('me');
    open[0]!.yes(['old']);
    await answered();
    expect(seen).toBeNull();
    open[1]!.yes(['new']);
    await answered();
    expect(seen).toEqual(['new']);
  });

  it('belongs to one player: nobody sees the friends of somebody else, not even late ones', async () => {
    const { source, see, open, answered } = slowServer();
    void source.load('sister');
    open[0]!.yes(['zoe']);
    await answered();
    // already before the first question of the new player
    expect(see('me')).toMatchObject({ value: [], state: 'loading' });
    void source.load('sister');
    void source.load('me');
    open[1]!.yes(['zoe', 'ana']);
    await answered();
    expect(see('me')).toMatchObject({ value: [], state: 'loading' });
    void source.load(null);
    open[2]!.yes(['zoe']);
    await answered();
    expect(see(null)).toEqual({ value: [], state: 'ready', error: null });
  });

  it('a guest asks nobody, and a server that does not know the list has an empty one', async () => {
    const { source, see, open, answered } = slowServer();
    void source.load(null);
    expect(open).toHaveLength(0);
    expect(see(null).state).toBe('ready');
    void source.load('me');
    open[0]!.no(new NetError('notFound', 'Not found', 404));
    await answered();
    expect(see('me')).toEqual({ value: [], state: 'ready', error: null });
    // the same word with another number is about something else
    void source.load('me');
    open[1]!.no(new NetError('notFound', 'Not found', 400));
    await answered();
    expect(see('me').state).toBe('problem');
  });

  it('loads again when the server names it, and when the live line was away for a while', () => {
    const said: ServerMessage[] = [
      { t: 'ready', playerId: 'me' },
      { t: 'notify', topic: 'gift' },
      { t: 'notify', topic: 'friend' },
      // the last thing that the server says when a line opens: whatever came meanwhile was not heard
      { t: 'notify', topic: 'state' },
      { t: 'party.closed' },
    ];
    expect(said.map((message) => isNews(message, 'friend'))).toEqual([false, false, true, true, false]);
  });
});
