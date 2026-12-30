import type { ClientMessage, Match, ServerMessage } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Party } from '../src/state/party/store.ts';
import { createParty } from '../src/state/party/store.ts';

const matchWith = (...players: string[]): Match =>
  ({ lanes: players.map((playerId) => ({ playerId })) }) as unknown as Match;

describe('playing together', () => {
  let party: Party;
  let sent: ClientMessage[];
  let time: number;
  const now = () => party.store.getState();
  const hear = (message: ServerMessage): void => party.hear(message);

  beforeEach(() => {
    sent = [];
    time = 1_000_000;
    party = createParty({
      realtime: () => ({
        connect: () => undefined,
        close: () => undefined,
        send: (m) => void sent.push(m),
        listen: () => () => undefined,
        state: () => 'open',
      }),
      clock: () => ({ now: () => time, tz: () => 0 }),
      playerId: () => 'me',
    });
  });

  it('opens a party and lets others in', () => {
    now().create();
    expect(sent).toEqual([{ t: 'party.create' }]);
    hear({ t: 'party', code: 'FERN', members: [{ playerId: 'me' }, { playerId: 'you' }] as never });
    expect(now()).toMatchObject({ code: 'FERN', problem: null });
    expect(now().members).toHaveLength(2);
    now().leave();
    expect(sent.at(-1)).toEqual({ t: 'party.leave' });
    expect(now()).toMatchObject({ code: null, members: [] });
  });

  it('accepts a code as people type it and says when nobody knows it', () => {
    now().join(' fern ');
    expect(sent).toEqual([{ t: 'party.join', code: 'FERN' }]);
    hear({ t: 'error', code: 'code', message: 'Nobody has this code' });
    expect(now().problem).toBe('code');
    now().join('moss');
    expect(now().problem).toBeNull();
    // whoever then lays a table of their own does not hear once more that nobody knows those pictures
    hear({ t: 'error', code: 'code', message: 'Nobody has this code' });
    now().create();
    expect(now().problem).toBeNull();
  });

  it('shows picture messages for a moment', () => {
    for (let i = 0; i < 20; i++) hear({ t: 'emote', from: 'you', id: 'wave' as never });
    expect(now().emotes).toHaveLength(12);
    time += 10_000;
    hear({ t: 'emote', from: 'you', id: 'heart' as never });
    expect(now().emotes).toEqual([{ from: 'you', id: 'heart', at: time }]);
  });

  it('plays a shared Cheer-Off from the first to the last round', () => {
    hear({ t: 'coop.room', stage: 'ch-01' as never, ready: ['you'] });
    expect(now().coop).toMatchObject({ stage: 'ch-01', ready: ['you'], match: null, result: null });
    hear({ t: 'coop.start', stage: 'ch-01' as never, match: matchWith('you', 'me'), lane: 1 });
    expect(now().coop).toMatchObject({ lane: 1, ready: ['you'] });
    hear({ t: 'coop.update', match: matchWith('you', 'me'), events: [{ t: 'any' }] as never });
    expect(now().coop!.events).toHaveLength(1);
    hear({ t: 'coop.end', stage: 'ch-01' as never, won: true });
    expect(now().coop!.result).toEqual({ won: true });
    now().closeCoop();
    expect(now().coop).toBeNull();
  });

  it('finds its own place again after a tunnel', () => {
    hear({ t: 'coop.start', stage: 'ch-01' as never, match: matchWith('you', 'me'), lane: 1 });
    hear({ t: 'coop.update', match: matchWith('me', 'you'), events: [] });
    expect(now().coop!.lane).toBe(0);
  });

  it('forgets the last refusal as soon as the server has opened something', () => {
    const refuse = (): void => hear({ t: 'error', code: 'notReady', message: 'Not everybody is ready' });
    refuse();
    expect(now().problem).toBe('notReady');
    hear({ t: 'coop.room', stage: 'ch-01' as never, ready: [] });
    expect(now().problem).toBeNull();
    refuse();
    hear({ t: 'coop.start', stage: 'ch-01' as never, match: matchWith('me'), lane: 0 });
    expect(now().problem).toBeNull();
  });

  it('begins anew with a new line: the match may have ended in the tunnel', () => {
    hear({ t: 'party', code: 'FERN', members: [{ playerId: 'me' }] as never });
    hear({ t: 'coop.start', stage: 'ch-01' as never, match: matchWith('me'), lane: 0 });
    hear({ t: 'ready', playerId: 'me' });
    expect(now()).toMatchObject({ code: 'FERN', coop: null });
    hear({ t: 'coop.start', stage: 'ch-01' as never, match: matchWith('you', 'me'), lane: 1 });
    expect(now().coop).toMatchObject({ stage: 'ch-01', lane: 1 });
  });

  it('forgets the guests of a host who has gone home, but never a match that is running', () => {
    const sit = (...ids: string[]): void =>
      hear({ t: 'party', code: 'FERN', members: ids.map((playerId, i) => ({ playerId, host: i === 0 })) as never });
    sit('mum', 'you', 'me');
    hear({ t: 'coop.room', stage: 'ch-01' as never, ready: ['mum', 'me'] });
    sit('mum', 'me');
    expect(now().coop, 'only a guest has gone').toMatchObject({ stage: 'ch-01' });
    sit('me');
    expect(now().coop).toBeNull();
    sit('mum', 'me');
    hear({ t: 'coop.start', stage: 'ch-01' as never, match: matchWith('mum', 'me'), lane: 1 });
    sit('me');
    expect(now().coop!.match).not.toBeNull();
  });

  it('ignores a match that nobody has opened here', () => {
    hear({ t: 'coop.update', match: matchWith('you'), events: [] });
    expect(now().coop).toBeNull();
  });
});
